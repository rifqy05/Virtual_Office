#!/usr/bin/env python3
"""
Last 30 Days Community Signal Radar (Zero-API-Key, Stdlib-Only, RAM-Safe).
Adapted from mvanhorn/last30days-skill (MIT License) for AI Studio HQ Research Team (Raka & Nadia).

Queries free public community sources strictly filtered to the past N days (default 30):
  - Hacker News (Algolia HN Search API)
  - Reddit (public search JSON)
  - GitHub (public repository search API)
  - Polymarket (public Gamma markets API)

Scores by real human engagement + recency decay, deduplicates across sources,
and emits citation-backed Markdown or JSON ready for Raka's synthesis & Nadia's scorer.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List

USER_AGENT = "AIStudioHQ-Last30DaysRadar/1.0 (local-research; +https://github.com/rifqy05/Virtual_Office)"


def utc_now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def parse_iso_date(raw: Any) -> dt.datetime | None:
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        try:
            return dt.datetime.fromtimestamp(float(raw), tz=dt.timezone.utc)
        except (ValueError, OSError):
            return None
    s = str(raw).strip()
    if not s:
        return None
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        parsed = dt.datetime.fromisoformat(s)
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=dt.timezone.utc)
    except ValueError:
        return None


def http_get_json(url: str, timeout: float = 8.0) -> Any:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = resp.read(512 * 1024)
        return json.loads(data.decode("utf-8", errors="replace"))


def filter_last_n_days(
    items: List[Dict[str, Any]],
    days: int = 30,
    now: dt.datetime | None = None,
) -> List[Dict[str, Any]]:
    ref = now or utc_now()
    cutoff = ref - dt.timedelta(days=max(1, int(days)))
    kept = []
    for it in items:
        published = parse_iso_date(it.get("published_at"))
        if not published:
            continue
        if published >= cutoff:
            age_days = max(0.0, (ref - published).total_seconds() / 86400.0)
            copy = dict(it)
            copy["published_date"] = published.strftime("%Y-%m-%d")
            copy["age_days"] = round(age_days, 1)
            kept.append(copy)
    return kept


def score_signal(item: Dict[str, Any], days: int = 30) -> float:
    """Engagement-weighted social relevancy with smooth recency decay (0..100)."""
    points = max(0.0, float(item.get("points") or 0))
    comments = max(0.0, float(item.get("comments") or 0))
    volume = max(0.0, float(item.get("volume_usd") or 0))
    age_days = max(0.0, float(item.get("age_days") or 0))

    raw_eng = (
        math.log1p(points) * 9.5
        + math.log1p(comments) * 8.0
        + math.log1p(volume / 100.0) * 6.5
    )
    recency_factor = max(0.35, 1.0 - (age_days / max(1.0, float(days))) * 0.55)
    return round(min(100.0, raw_eng * recency_factor), 2)


def _norm_key(title: str, url: str) -> str:
    clean_url = re.sub(r"^https?://(www\.)?", "", (url or "").strip().lower()).rstrip("/")
    clean_title = re.sub(r"[^a-z0-9]+", " ", (title or "").lower()).strip()
    return clean_url or clean_title[:72]


def dedupe_and_rank(
    items: List[Dict[str, Any]],
    days: int = 30,
    limit: int = 18,
    now: dt.datetime | None = None,
) -> List[Dict[str, Any]]:
    recent = filter_last_n_days(items, days=days, now=now)
    best_by_key: Dict[str, Dict[str, Any]] = {}
    for it in recent:
        scored = dict(it)
        scored["score"] = score_signal(scored, days=days)
        key = _norm_key(scored.get("title", ""), scored.get("url", ""))
        prev = best_by_key.get(key)
        if not prev or scored["score"] > prev["score"]:
            best_by_key[key] = scored
    ranked = sorted(best_by_key.values(), key=lambda x: (-x["score"], x.get("age_days", 99)))
    return ranked[: max(1, int(limit))]


def fetch_hacker_news(query: str, days: int = 30, limit: int = 10) -> List[Dict[str, Any]]:
    cutoff_ts = int((utc_now() - dt.timedelta(days=days)).timestamp())
    qs = urllib.parse.urlencode(
        {
            "query": query,
            "tags": "story",
            "numericFilters": f"created_at_i>{cutoff_ts}",
            "hitsPerPage": str(limit),
        }
    )
    data = http_get_json(f"https://hn.algolia.com/api/v1/search?{qs}")
    out = []
    for hit in data.get("hits") or []:
        url = hit.get("url") or f"https://news.ycombinator.com/item?id={hit.get('objectID')}"
        out.append(
            {
                "source": "hackernews",
                "title": (hit.get("title") or "").strip(),
                "url": url,
                "discussion_url": f"https://news.ycombinator.com/item?id={hit.get('objectID')}",
                "published_at": hit.get("created_at_i"),
                "points": hit.get("points") or 0,
                "comments": hit.get("num_comments") or 0,
                "author": hit.get("author") or "",
            }
        )
    return out


def fetch_reddit(query: str, days: int = 30, limit: int = 10) -> List[Dict[str, Any]]:
    t_param = "week" if days <= 7 else "month"
    qs = urllib.parse.urlencode({"q": query, "sort": "top", "t": t_param, "limit": str(limit)})
    data = http_get_json(f"https://www.reddit.com/search.json?{qs}")
    out = []
    for child in ((data.get("data") or {}).get("children")) or []:
        p = child.get("data") or {}
        permalink = p.get("permalink") or ""
        out.append(
            {
                "source": "reddit",
                "subreddit": p.get("subreddit") or "",
                "title": (p.get("title") or "").strip(),
                "url": f"https://www.reddit.com{permalink}" if permalink else (p.get("url") or ""),
                "published_at": p.get("created_utc"),
                "points": p.get("score") or 0,
                "comments": p.get("num_comments") or 0,
                "author": p.get("author") or "",
            }
        )
    return out


def fetch_github(query: str, days: int = 30, limit: int = 8) -> List[Dict[str, Any]]:
    since = (utc_now() - dt.timedelta(days=days)).strftime("%Y-%m-%d")
    qs = urllib.parse.urlencode(
        {"q": f"{query} pushed:>={since}", "sort": "stars", "order": "desc", "per_page": str(limit)}
    )
    data = http_get_json(f"https://api.github.com/search/repositories?{qs}")
    out = []
    for repo in data.get("items") or []:
        desc = (repo.get("description") or "").strip()
        title = f"{repo.get('full_name')}: {desc}" if desc else str(repo.get("full_name") or "")
        out.append(
            {
                "source": "github",
                "title": title[:160],
                "url": repo.get("html_url") or "",
                "published_at": repo.get("pushed_at") or repo.get("updated_at"),
                "points": repo.get("stargazers_count") or 0,
                "comments": repo.get("open_issues_count") or 0,
                "author": (repo.get("owner") or {}).get("login") or "",
            }
        )
    return out


def fetch_polymarket(query: str, limit: int = 6) -> List[Dict[str, Any]]:
    qs = urllib.parse.urlencode({"limit": "40", "active": "true", "closed": "false"})
    data = http_get_json(f"https://gamma-api.polymarket.com/markets?{qs}")
    tokens = [tok.lower() for tok in re.findall(r"[a-zA-Z0-9]{3,}", query)]
    out = []
    for m in (data if isinstance(data, list) else []):
        qtext = str(m.get("question") or "")
        low = qtext.lower()
        if tokens and not any(tok in low for tok in tokens):
            continue
        slug = m.get("slug") or ""
        out.append(
            {
                "source": "polymarket",
                "title": qtext.strip(),
                "url": f"https://polymarket.com/event/{slug}" if slug else "https://polymarket.com",
                "published_at": m.get("updatedAt") or m.get("createdAt") or utc_now().isoformat(),
                "points": 0,
                "comments": 0,
                "volume_usd": float(m.get("volumeNum") or m.get("volume") or 0),
            }
        )
        if len(out) >= limit:
            break
    return out


def render_markdown_brief(query: str, ranked: List[Dict[str, Any]], errors: List[str], days: int = 30) -> str:
    today = utc_now().strftime("%Y-%m-%d")
    lines = [
        f"# Last {days} Days Community Radar: {query}",
        "",
        f"- **Tanggal Pengumpulan:** {today}",
        f"- **Jendela Waktu:** {days} hari terakhir (engagement-ranked)",
        f"- **Total Sinyal Lolos Filter:** {len(ranked)}",
        "",
        "## EVIDENCE FOR SYNTHESIS",
    ]
    if not ranked:
        lines.append("- Belum ada sinyal komunitas yang berhasil diambil pada sesi ini.")
    for idx, it in enumerate(ranked, start=1):
        src = it.get("source", "web").upper()
        sub = f" r/{it['subreddit']}" if it.get("subreddit") else ""
        eng_bits = []
        if it.get("points"):
            eng_bits.append(f"{int(it['points'])} pts")
        if it.get("comments"):
            eng_bits.append(f"{int(it['comments'])} komentar")
        if it.get("volume_usd"):
            eng_bits.append(f"vol ${int(it['volume_usd']):,}")
        eng_str = " | ".join(eng_bits) if eng_bits else "sinyal aktif"
        lines.append(
            f"{idx}. **[{src}{sub}]** {it.get('title')} "
            f"(Skor {it.get('score')}/100 | {eng_str} | {it.get('published_date')}) -> {it.get('url')}"
        )
    if errors:
        lines.extend(["", "## Catatan Sumber Tidak Terjangkau"])
        for e in errors:
            lines.append(f"- {e}")
    return "\n".join(lines) + "\n"


def run_radar(query: str, days: int = 30, limit: int = 18) -> Dict[str, Any]:
    raw: List[Dict[str, Any]] = []
    errors: List[str] = []
    fetchers = [
        ("hackernews", lambda: fetch_hacker_news(query, days=days)),
        ("reddit", lambda: fetch_reddit(query, days=days)),
        ("github", lambda: fetch_github(query, days=days)),
        ("polymarket", lambda: fetch_polymarket(query)),
    ]
    for name, fn in fetchers:
        try:
            raw.extend(fn())
        except (urllib.error.URLError, TimeoutError, ValueError, OSError) as exc:
            errors.append(f"{name}: {exc}")

    ranked = dedupe_and_rank(raw, days=days, limit=limit)
    return {
        "query": query,
        "days": days,
        "collectedAt": utc_now().isoformat(),
        "totalRaw": len(raw),
        "totalRanked": len(ranked),
        "items": ranked,
        "errors": errors,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Last 30 Days Community Signal Radar (zero paid API keys)")
    parser.add_argument("query", nargs="?", default="", help="Topik riset")
    parser.add_argument("--days", type=int, default=30, help="Jendela hari terakhir (default: 30)")
    parser.add_argument("--limit", type=int, default=15, help="Jumlah sinyal teratas")
    parser.add_argument("--format", choices=["markdown", "json"], default="markdown")
    parser.add_argument("--self-test", action="store_true", help="Jalankan uji unit offline tanpa jaringan")
    args = parser.parse_args()

    if args.self_test:
        ref = dt.datetime(2026, 12, 1, 12, 0, tzinfo=dt.timezone.utc)
        sample = [
            {"source": "hackernews", "title": "Fresh Tool Launch", "url": "https://example.com/a", "published_at": "2026-11-28T10:00:00Z", "points": 240, "comments": 85},
            {"source": "reddit", "title": "Fresh Tool Launch Dup", "url": "https://example.com/a/", "published_at": "2026-11-28T12:00:00Z", "points": 50, "comments": 10},
            {"source": "github", "title": "Old Stale Repo", "url": "https://example.com/old", "published_at": "2025-05-01T00:00:00Z", "points": 9000, "comments": 120},
            {"source": "polymarket", "title": "AI Release Odds", "url": "https://polymarket.com/event/ai-test", "published_at": "2026-11-30T00:00:00Z", "volume_usd": 250000},
        ]
        ranked = dedupe_and_rank(sample, days=30, limit=10, now=ref)
        assert len(ranked) == 2, f"Expected 2 recent deduplicated items, got {len(ranked)}"
        assert ranked[0]["url"] == "https://example.com/a"
        assert all(x["title"] != "Old Stale Repo" for x in ranked), "Stale >30d item must be dropped"
        md = render_markdown_brief("AI Test", ranked, [], days=30)
        assert "EVIDENCE FOR SYNTHESIS" in md
        print(json.dumps({"ok": True, "rankedCount": len(ranked), "topScore": ranked[0]["score"]}))
        return 0

    if not args.query.strip():
        parser.error("Masukkan topik riset atau gunakan --self-test.")

    res = run_radar(args.query.strip(), days=args.days, limit=args.limit)
    if args.format == "json":
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        print(render_markdown_brief(args.query.strip(), res["items"], res["errors"], days=args.days))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
