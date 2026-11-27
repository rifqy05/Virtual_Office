"""
Opuscar 3-Layer Audio Mixer (AI Studio HQ Edition — Pure NumPy + Edge-TTS + FFmpeg).
Adopted from lemomo-ai/lemo-opuscar (DIRECTOR.md §6 Sound is half the film & core/audio/sfx.py):
  Layer 1: Indonesian Neural VO (edge-tts WordBoundary timings + SRT export)
  Layer 2: Procedural material foley triggered at exact window.EV timestamps
           (click, pop, whoosh, thump, ding, cut, crystal, splash, snap)
  Layer 3: Style-matched original score (acoustic marimba/kalimba OR dark minimal pulse)
           with automatic ducking under VO AND genuine digital silence drops on EV type='silence'!
Outputs 48 kHz 16-bit stereo WAV ready for two-pass EBU R128 -14 LUFS mastering.
"""

import asyncio
import json
import math
import os
import subprocess
import sys
import wave
import numpy as np

sys.path.insert(0, r"D:\python-libs")
import edge_tts

SR = 48000
APP_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FFMPEG_BIN = (
    r"D:\tools\ffmpeg\ffmpeg.exe"
    if os.path.exists(r"D:\tools\ffmpeg\ffmpeg.exe")
    else os.path.join(APP_ROOT, "node_modules", "ffmpeg-static", "ffmpeg.exe")
)


def _rng_seed(seed=42):
    return np.random.default_rng(seed)


def _norm(x, peak=0.95):
    m = float(np.max(np.abs(x))) if len(x) else 0.0
    return (x * (peak / m)) if m > 1e-9 else x


def _moving_avg(x, n):
    if n <= 1 or len(x) < n:
        return x
    k = np.ones(n, dtype=np.float64) / n
    return np.convolve(x, k, mode="same")


def _lowpass(x, cutoff_hz):
    # Fast deterministic single-pole RC low-pass
    rc = 1.0 / (2.0 * math.pi * max(20.0, cutoff_hz))
    dt = 1.0 / SR
    alpha = dt / (rc + dt)
    out = np.empty_like(x, dtype=np.float64)
    y = 0.0
    for i in range(len(x)):
        y += alpha * (x[i] - y)
        out[i] = y
    return out


def _highpass(x, cutoff_hz):
    return x - _lowpass(x, cutoff_hz)


# === Procedural Material Foley (Zero external libs beyond numpy!) ===
def sfx_click(rng, pitch=1.0):
    d = 0.055
    t = np.arange(int(d * SR)) / SR
    tr = _highpass(rng.standard_normal(len(t)), 2200) * np.exp(-t / 0.002)
    res = (
        0.65 * np.sin(2 * np.pi * 2700 * pitch * t) * np.exp(-t / 0.011)
        + 0.40 * np.sin(2 * np.pi * 4300 * pitch * t) * np.exp(-t / 0.007)
        + 0.45 * np.sin(2 * np.pi * 210 * pitch * t) * np.exp(-t / 0.010)
    )
    return _norm(tr * 0.75 + res, 0.85)


def sfx_pop(rng, pitch=1.0):
    d = 0.16
    t = np.arange(int(d * SR)) / SR
    freq = (460.0 + 1350.0 * (t / d)) * pitch
    phase = 2 * np.pi * np.cumsum(freq) / SR
    return _norm(np.sin(phase) * np.exp(-t / 0.042) * np.minimum(1.0, t / 0.004), 0.82)


def sfx_whoosh(rng, dur=0.38):
    n = int(dur * SR)
    t = np.arange(n) / SR
    w = rng.standard_normal(n)
    # Soft filtered air sweep
    lo = _moving_avg(w, 26)
    hi = _moving_avg(w, 6) - _moving_avg(w, 42)
    sweep = np.sin(np.pi * t / dur)
    sig = (lo * 0.45 + hi * 0.95) * (sweep ** 1.8)
    # Subtle tonal air pitch
    air = np.sin(2 * np.pi * np.cumsum(260 + 620 * sweep) / SR) * 0.14 * (sweep ** 2)
    return _norm(sig + air, 0.78)


def sfx_cut(rng):
    # Clean architectural section-cut slice (metallic swish + crisp lock)
    d = 0.30
    n = int(d * SR)
    t = np.arange(n) / SR
    swish = (_moving_avg(rng.standard_normal(n), 4) - _moving_avg(rng.standard_normal(n), 18))
    env = np.sin(np.pi * t / d) ** 1.4
    ring = (
        0.35 * np.sin(2 * np.pi * 1680 * t) * np.exp(-t / 0.09)
        + 0.20 * np.sin(2 * np.pi * 3360 * t) * np.exp(-t / 0.05)
    )
    return _norm(swish * env * 0.85 + ring, 0.76)


def sfx_thump(rng, freq=72.0):
    d = 0.34
    t = np.arange(int(d * SR)) / SR
    body = np.sin(2 * np.pi * freq * t * (1.0 - 0.32 * t)) * np.exp(-t / 0.075)
    sub_n = _moving_avg(rng.standard_normal(len(t)), 45) * np.exp(-t / 0.025) * 0.45
    return _norm(body + sub_n, 0.90)


def sfx_ding(rng, pitch=1.0):
    d = 1.25
    t = np.arange(int(d * SR)) / SR
    x = (
        1.0 * np.sin(2 * np.pi * 1318.5 * pitch * t) * np.exp(-t / 0.48)
        + 0.45 * np.sin(2 * np.pi * 2637.0 * pitch * t) * np.exp(-t / 0.28)
        + 0.25 * np.sin(2 * np.pi * 3955.5 * pitch * t) * np.exp(-t / 0.16)
        + 0.22 * np.sin(2 * np.pi * 1975.5 * pitch * t) * np.exp(-t / 0.36)
    ) * np.minimum(1.0, t / 0.003)
    return _norm(x, 0.72)


def sfx_crystal(rng):
    # Shimmering mineral crystallization chimes (for self-healing concrete / science reveal)
    d = 1.15
    n = int(d * SR)
    out = np.zeros(n, dtype=np.float64)
    freqs = [1568.0, 2093.0, 2637.0, 3136.0, 3520.0]
    for idx, f in enumerate(freqs):
        start = int(idx * 0.11 * SR)
        seg_n = n - start
        if seg_n <= 0:
            continue
        t = np.arange(seg_n) / SR
        ping = (
            np.sin(2 * np.pi * f * t) * np.exp(-t / 0.24)
            + 0.35 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t / 0.11)
        ) * np.minimum(1.0, t / 0.003)
        out[start:] += ping * (0.45 + 0.08 * idx)
    return _norm(out, 0.72)


def sfx_splash(rng):
    d = 0.65
    n = int(d * SR)
    t = np.arange(n) / SR
    w = rng.standard_normal(n)
    foam = (_moving_avg(w, 5) - _moving_avg(w, 28)) * np.exp(-t / 0.22) * np.minimum(1.0, t / 0.025)
    body = _moving_avg(w, 55) * np.exp(-t / 0.14) * 0.6
    return _norm(foam + body, 0.74)


def sfx_snap(rng):
    # Clean UI snap-grid tick (for dark-keynote)
    d = 0.07
    t = np.arange(int(d * SR)) / SR
    x = (
        0.8 * np.sin(2 * np.pi * 1120 * t) * np.exp(-t / 0.014)
        + 0.45 * np.sin(2 * np.pi * 3200 * t) * np.exp(-t / 0.006)
        + 0.35 * np.sin(2 * np.pi * 165 * t) * np.exp(-t / 0.018)
    )
    return _norm(x, 0.80)


def add_stereo(buf, mono, at_sec, gain=1.0, pan=0.0):
    s = int(round(at_sec * SR))
    if s >= len(buf) or s + len(mono) <= 0:
        return
    if s < 0:
        mono = mono[-s:]
        s = 0
    e = min(len(buf), s + len(mono))
    pan = max(-1.0, min(1.0, float(pan)))
    l_g = math.cos((pan + 1.0) * math.pi / 4.0) * 1.414
    r_g = math.sin((pan + 1.0) * math.pi / 4.0) * 1.414
    seg = mono[: e - s] * gain
    buf[s:e, 0] += seg * l_g
    buf[s:e, 1] += seg * r_g


def synthesize_style_score(dur_sec, style_family="iso"):
    """Original style-matched instrumental bed (DIRECTOR.md §6: avoid generic piano+strings!)."""
    n = int(math.ceil(dur_sec * SR))
    t = np.arange(n, dtype=np.float64) / SR
    out = np.zeros((n, 2), dtype=np.float64)

    if style_family == "dark-keynote":
        # Minimalist Steve-Reich-inspired precision glass pulse + warm sub heartbeat (120 BPM)
        bpm = 120.0
        step = 60.0 / bpm / 2.0  # 8th notes
        notes = [293.66, 349.23, 440.00, 523.25, 440.00, 349.23, 392.00, 329.63]  # D minor 9 pulse
        steps = int(dur_sec / step)
        for k in range(steps):
            at = k * step
            f = notes[k % len(notes)]
            nd = 0.24
            tt = np.arange(int(nd * SR)) / SR
            env = np.exp(-tt / 0.065) * np.minimum(1.0, tt / 0.004)
            tone = (0.75 * np.sin(2 * np.pi * f * tt) + 0.18 * np.sin(2 * np.pi * f * 2 * tt)) * env
            pan = -0.28 if (k % 2 == 0) else 0.28
            add_stereo(out, tone, at, gain=0.19 if (k % 4 == 0) else 0.12, pan=pan)
        # Warm low pulse on bar downbeats
        bar = 60.0 / bpm * 2.0
        for b in range(int(dur_sec / bar)):
            at = b * bar
            bf = 73.42 if (b % 2 == 0) else 65.41
            tt = np.arange(int(0.65 * SR)) / SR
            bass = (
                0.7 * np.sin(2 * np.pi * bf * tt)
                + 0.28 * np.sin(2 * np.pi * bf * 2 * tt)
                + 0.12 * np.sin(2 * np.pi * bf * 3 * tt)
            ) * np.exp(-tt / 0.26) * np.minimum(1.0, tt / 0.012)
            add_stereo(out, bass, at, gain=0.22, pan=0.0)
    else:
        # Acoustic editorial kalimba / marimba / pizzicato groove (iso-infographic / flat-space / mechanism)
        bpm = 112.0
        beat = 60.0 / bpm
        chords = [
            [261.63, 329.63, 392.00, 493.88],  # Cmaj7
            [220.00, 261.63, 329.63, 392.00],  # Am7
            [174.61, 220.00, 261.63, 329.63],  # Fmaj7
            [196.00, 246.94, 293.66, 392.00],  # G6
        ]
        n_beats = int(dur_sec / (beat * 0.5))
        for k in range(n_beats):
            at = k * (beat * 0.5)
            ch = chords[(k // 8) % len(chords)]
            f = ch[k % len(ch)] * (2.0 if (k % 8 in (3, 7)) else 1.0)
            nd = 0.34
            tt = np.arange(int(nd * SR)) / SR
            env = np.exp(-tt / 0.085) * np.minimum(1.0, tt / 0.003)
            # Warm wooden marimba fundamental + soft 4th harmonic click
            marimba = (
                0.80 * np.sin(2 * np.pi * f * tt)
                + 0.14 * np.sin(2 * np.pi * f * 4.0 * tt) * np.exp(-tt / 0.018)
            ) * env
            pan = -0.32 if (k % 3 == 0) else (0.32 if (k % 3 == 1) else 0.0)
            add_stereo(out, marimba, at, gain=0.21 if (k % 2 == 0) else 0.13, pan=pan)

            # Plucked upright-style bass on downbeats (with 2nd+3rd harmonics for phone speakers! TECHNIQUE.md §5)
            if k % 4 == 0:
                bf = ch[0] * 0.5
                bt = np.arange(int(0.45 * SR)) / SR
                benv = np.exp(-bt / 0.16) * np.minimum(1.0, bt / 0.006)
                bass = (
                    0.65 * np.sin(2 * np.pi * bf * bt)
                    + 0.25 * np.sin(2 * np.pi * bf * 2 * bt)
                    + 0.10 * np.sin(2 * np.pi * bf * 3 * bt)
                ) * benv
                add_stereo(out, bass, at, gain=0.22, pan=0.0)

    # Gentle warm room ambience bed (low level, clear of 2.5-7kHz speech clarity band)
    fade = np.minimum(1.0, np.minimum(t / 0.8, np.maximum(0.0, (dur_sec - t) / 1.2)))
    out[:, 0] *= fade
    out[:, 1] *= fade
    return out


def format_srt_time(sec):
    ms = max(0, int(round(sec * 1000)))
    h = ms // 3600000
    m = (ms % 3600000) // 60000
    s = (ms % 60000) // 1000
    rem = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{rem:03d}"


def align_punctuation_to_words(clean_text, raw_words):
    """Attach punctuation & sentence-end flags from source Indonesian text onto edge-tts word timings."""
    src_tokens = [tok for tok in clean_text.split() if tok]
    if not raw_words:
        return []
    aligned = []
    src_idx = 0
    for i, w in enumerate(raw_words):
        raw_tok = str(w.get("word") or "").strip()
        disp = raw_tok
        sent_end = False
        clause_end = False
        norm_w = "".join(ch for ch in raw_tok.lower() if ch.isalnum())
        # Look ahead a few tokens in source text to attach original punctuation (., ?, !, ,)
        matched = None
        for look in range(src_idx, min(len(src_tokens), src_idx + 4)):
            cand = src_tokens[look]
            norm_c = "".join(ch for ch in cand.lower() if ch.isalnum())
            if norm_w and norm_c and (norm_c == norm_w or norm_c.startswith(norm_w) or norm_w.startswith(norm_c)):
                matched = cand
                src_idx = look + 1
                break
        if matched:
            disp = matched
        if disp.endswith((".", "!", "?", ":")):
            sent_end = True
        elif disp.endswith((",", ";")):
            clause_end = True
        if i == len(raw_words) - 1:
            sent_end = True
        aligned.append({
            "word": disp,
            "start": w["start"],
            "end": w["end"],
            "sentenceEnd": sent_end,
            "clauseEnd": clause_end,
        })
    return aligned


def build_sentence_aware_chunks(words, max_words=4):
    """Group timed words into clean subtitle cues that NEVER merge words across sentence boundaries."""
    chunks = []
    cur = []
    for w in words or []:
        cur.append(w)
        should_break = (
            bool(w.get("sentenceEnd"))
            or len(cur) >= max_words
            or (bool(w.get("clauseEnd")) and len(cur) >= 3)
        )
        if should_break:
            t0 = cur[0]["start"]
            t1 = max(t0 + 0.45, cur[-1]["end"] + 0.10)
            chunks.append({
                "start": round(t0, 3),
                "end": round(t1, 3),
                "text": " ".join(x["word"] for x in cur),
            })
            cur = []
    if cur:
        t0 = cur[0]["start"]
        t1 = max(t0 + 0.45, cur[-1]["end"] + 0.10)
        chunks.append({
            "start": round(t0, 3),
            "end": round(t1, 3),
            "text": " ".join(x["word"] for x in cur),
        })
    return chunks


def write_srt(scenes, out_srt):
    lines = []
    idx = 1
    for sc in scenes:
        chunks = sc.get("subtitleChunks") or build_sentence_aware_chunks(sc.get("words") or [], max_words=4)
        if not chunks:
            lines.append(f"{idx}\n{format_srt_time(sc['start'])} --> {format_srt_time(sc['end'])}\n{sc['vo']}\n")
            idx += 1
            continue
        for ch in chunks:
            lines.append(f"{idx}\n{format_srt_time(ch['start'])} --> {format_srt_time(ch['end'])}\n{ch['text']}\n")
            idx += 1
    with open(out_srt, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def decode_mp3_to_float48k(mp3_path):
    cmd = [
        FFMPEG_BIN, "-v", "error", "-i", mp3_path,
        "-ac", "1", "-ar", str(SR), "-f", "s16le", "pipe:1"
    ]
    proc = subprocess.run(cmd, capture_output=True, check=True)
    arr = np.frombuffer(proc.stdout, dtype=np.int16).astype(np.float64) / 32768.0
    return arr


async def synth_vo_scenes(scenes, voice, rate, out_dir):
    timeline_scenes = []
    all_words = []
    cursor = 0.35  # brief visual hook breath before first syllable
    parts = []

    for idx, sc in enumerate(scenes):
        clean_text = str(sc.get("vo") or "").strip().strip('"“”')
        if not clean_text:
            clean_text = str(sc.get("shot") or f"Adegan {idx + 1}")
        part_mp3 = os.path.join(out_dir, f"vo-scene-{idx + 1:02d}.mp3")
        comm = edge_tts.Communicate(text=clean_text, voice=voice, rate=rate, boundary="WordBoundary")
        words = []
        with open(part_mp3, "wb") as out_f:
            async for chunk in comm.stream():
                if chunk.get("type") == "audio":
                    out_f.write(chunk["data"])
                elif chunk.get("type") == "WordBoundary":
                    st = chunk["offset"] / 10_000_000.0
                    du = chunk["duration"] / 10_000_000.0
                    words.append({"word": chunk["text"], "start": round(st, 3), "end": round(st + du, 3)})

        pcm = decode_mp3_to_float48k(part_mp3)
        # Trim trailing dead air lightly so pacing stays tight
        nz = np.where(np.abs(pcm) > 0.008)[0]
        if len(nz):
            pcm = pcm[: min(len(pcm), int(nz[-1] + 0.14 * SR))]
        actual_dur = len(pcm) / SR

        if not words:
            toks = [w for w in clean_text.split() if w]
            step = max(0.22, actual_dur / max(1, len(toks)))
            for k, tok in enumerate(toks):
                words.append({"word": tok, "start": round(k * step, 3), "end": round((k + 1) * step, 3)})

        aligned_words = align_punctuation_to_words(clean_text, words)
        shifted = []
        for w in aligned_words:
            sw = {
                "word": w["word"],
                "start": round(cursor + w["start"], 3),
                "end": round(cursor + w["end"], 3),
                "sentenceEnd": bool(w.get("sentenceEnd")),
                "clauseEnd": bool(w.get("clauseEnd")),
                "sceneIdx": idx,
            }
            shifted.append(sw)
            all_words.append(sw)
        scene_chunks = build_sentence_aware_chunks(shifted, max_words=4)

        # Strategic dramatic breath/silence before climax scenes (DIRECTOR.md §6: >= 2 real silences!)
        gap_after = 0.45 if idx in (1, max(1, len(scenes) - 2)) else 0.28
        parts.append((cursor, pcm))
        timeline_scenes.append({
            "sceneIdx": idx,
            "no": sc.get("no") or f"{idx + 1:02d}",
            "start": round(cursor, 3),
            "end": round(cursor + actual_dur, 3),
            "slotEnd": round(cursor + actual_dur + gap_after, 3),
            "duration": round(actual_dur, 3),
            "gapAfter": gap_after,
            "vo": clean_text,
            "shot": sc.get("shot") or "",
            "words": shifted,
            "subtitleChunks": scene_chunks,
        })
        cursor += actual_dur + gap_after

    total_dur = round(cursor + 0.9, 3)  # clean bookend outro tail
    return timeline_scenes, all_words, parts, total_dur


async def mode_vo(spec_path, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    with open(spec_path, "r", encoding="utf-8") as f:
        spec = json.load(f)
    voice = spec.get("voice") or "id-ID-ArdiNeural"
    rate = spec.get("rate") or "+6%"
    scenes = spec.get("scenes") or []

    t_scenes, words, _parts, total_dur = await synth_vo_scenes(scenes, voice, rate, out_dir)
    all_chunks = []
    for sc in t_scenes:
        all_chunks.extend(sc.get("subtitleChunks") or [])
    manifest = {
        "voice": voice,
        "rate": rate,
        "totalDuration": total_dur,
        "scenes": t_scenes,
        "words": words,
        "subtitleChunks": all_chunks,
    }
    with open(os.path.join(out_dir, "vo-timeline.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    write_srt(t_scenes, os.path.join(out_dir, "subtitles_id.srt"))
    print(json.dumps({"ok": True, "totalDuration": total_dur, "wordCount": len(words)}))


def mode_mix(timeline_path, events_path, out_wav, style_family="iso"):
    with open(timeline_path, "r", encoding="utf-8") as f:
        tl = json.load(f)
    events = []
    if events_path and os.path.exists(events_path):
        with open(events_path, "r", encoding="utf-8") as f:
            ev_data = json.load(f)
            events = ev_data.get("events", ev_data) if isinstance(ev_data, dict) else ev_data

    dur_sec = float(tl.get("totalDuration") or 24.0)
    n = int(math.ceil(dur_sec * SR))
    out_dir = os.path.dirname(timeline_path)

    # 1. Assemble VO track + build smooth ducking envelope
    vo_mono = np.zeros(n, dtype=np.float64)
    vo_active = np.zeros(n, dtype=np.float64)
    for sc in tl.get("scenes") or []:
        part_mp3 = os.path.join(out_dir, f"vo-scene-{sc['sceneIdx'] + 1:02d}.mp3")
        if not os.path.exists(part_mp3):
            continue
        pcm = decode_mp3_to_float48k(part_mp3)
        # Gentle peak compression + 18ms anti-click head/tail fade on voice clips
        pcm = np.tanh(pcm * 1.45) / np.tanh(1.45)
        pcm = _norm(pcm, 0.84)
        fade_n = min(int(0.018 * SR), len(pcm) // 4)
        if fade_n > 4:
            ramp = np.linspace(0.0, 1.0, fade_n)
            pcm[:fade_n] *= ramp
            pcm[-fade_n:] *= ramp[::-1]
        s = int(round(sc["start"] * SR))
        e = min(n, s + len(pcm))
        if e > s:
            vo_mono[s:e] += pcm[: e - s]
            vo_active[s:e] = 1.0

    # Smooth ducking curve (music ducks ~8-9 dB = 0.36x whenever narrator speaks)
    duck_mask = _moving_avg(vo_active, int(0.18 * SR))
    music_gain = 1.0 - 0.64 * np.clip(duck_mask, 0.0, 1.0)

    # 2. Synthesize style-matched music bed
    score = synthesize_style_score(dur_sec, style_family=style_family)

    # Apply true digital silence drops (DIRECTOR.md §6: >= 2 silences before big turns!)
    for ev in events:
        if ev.get("type") == "silence":
            t0 = float(ev.get("t", 0.0))
            sd = float(ev.get("dur", 0.35))
            a = max(0, int((t0 - 0.02) * SR))
            b = min(n, int((t0 + sd) * SR))
            if b > a:
                music_gain[a:b] = 0.0

    score[:, 0] *= music_gain * 0.48
    score[:, 1] *= music_gain * 0.48

    # 3. Synthesize procedural foley synced to window.EV
    rng = _rng_seed(2026)
    foley = np.zeros((n, 2), dtype=np.float64)
    for ev in events:
        etype = str(ev.get("type") or "").lower()
        at = float(ev.get("t", 0.0))
        v = float(ev.get("v", 1.0))
        pan = float(ev.get("pan", 0.0))
        pitch = float(ev.get("pitch", 1.0))
        if etype == "click":
            add_stereo(foley, sfx_click(rng, pitch), at, gain=0.42 * v, pan=pan)
        elif etype == "pop":
            add_stereo(foley, sfx_pop(rng, pitch), at, gain=0.38 * v, pan=pan)
        elif etype == "whoosh":
            add_stereo(foley, sfx_whoosh(rng, float(ev.get("dur", 0.36))), at, gain=0.45 * v, pan=pan)
        elif etype == "cut":
            add_stereo(foley, sfx_cut(rng), at, gain=0.46 * v, pan=pan)
        elif etype == "thump":
            add_stereo(foley, sfx_thump(rng, float(ev.get("freq", 72.0))), at, gain=0.52 * v, pan=pan)
        elif etype == "ding":
            add_stereo(foley, sfx_ding(rng, pitch), at, gain=0.34 * v, pan=pan)
        elif etype == "crystal":
            add_stereo(foley, sfx_crystal(rng), at, gain=0.36 * v, pan=pan)
        elif etype == "splash":
            add_stereo(foley, sfx_splash(rng), at, gain=0.38 * v, pan=pan)
        elif etype == "snap":
            add_stereo(foley, sfx_snap(rng), at, gain=0.44 * v, pan=pan)

    # 4. Sum 3 layers cleanly (VO center front + foley stereo + ducked score)
    mix = np.zeros((n, 2), dtype=np.float64)
    mix[:, 0] = vo_mono * 0.92 + foley[:, 0] * 0.72 + score[:, 0]
    mix[:, 1] = vo_mono * 0.92 + foley[:, 1] * 0.72 + score[:, 1]

    # Soft safety ceiling before FFmpeg two-pass -14 LUFS loudnorm
    peak = float(np.max(np.abs(mix))) if len(mix) else 1.0
    if peak > 0.92:
        mix *= 0.92 / peak

    pcm16 = np.clip(mix * 32767.0, -32768, 32767).astype("<i2")
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm16.tobytes())

    print(json.dumps({"ok": True, "outWav": out_wav, "duration": round(dur_sec, 3), "foleyEvents": len(events)}))


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "vo":
        asyncio.run(mode_vo(sys.argv[2], sys.argv[3]))
    elif mode == "mix":
        mode_mix(sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5] if len(sys.argv) > 5 else "iso")
    else:
        raise SystemExit(f"Unknown mode: {mode}")
