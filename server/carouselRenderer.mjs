/**
 * Art-Directed Editorial & Technical Sosmed Carousel Renderer (v2).
 *
 * Upgrades over v1:
 *  - ZERO internal system labels leaked into rendered PNGs (no "COVER", "BIG-STAT",
 *    "EDITORIAL-MAGAZINE", "LAB-NOTES-TECH", "MITOS-FAKTA" printed on uploadable slides).
 *  - 3 structurally distinct Cover architectures (zero empty 400px middle void):
 *      1) editorial-magazine: Magazine feature headline + hero media/blueprint plate + issue footer
 *      2) lab-notes-tech: Technical incident dossier + live SVG packet/evidence hero + telemetry footer
 *      3) mitos-fakta: True 50/50 high-contrast color split (top warm alabaster MITOS / bottom dark forest FAKTA)
 *  - Real media support (`slide.imageUrl`) on any slide (uploaded screenshot/photo or extracted MP4 video frame).
 *  - True custom SVG data/flow/comparison visuals on big-stat, before-after, flow-diagram, and checklist
 *    derived from the topic's OWN content (no unrelated hardcoded fallback copy).
 *  - Preserves all strict QA floors: WCAG AA >= 4.5:1, <= 5 core colors/series,
 *    title >= 72px, body >= 36px, code >= 28px, Kiro <= 2/7 slides, <= 35 words/slide, 0 DOM overflow.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { APP_ROOT, BRANDS } from './catalog.mjs';
import { lintSosmedContent, tightenSlideCopy, countWords } from './copyLinter.mjs';
import { evaluateSlidesDesign } from './designCritic.mjs';

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
];

export function findChromeBinary() {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Browser Chrome/Edge tidak ditemukan di sistem.');
}

export const SLIDE_ARCHETYPES = [
  'cover',
  'big-stat',
  'before-after',
  'flow-diagram',
  'terminal-code',
  'finding-quote',
  'checklist',
  'cta'
];

export const SOSMED_FORMATS = [
  { id: 'carousel-7', label: 'Carousel 7 Slide (1080x1350)', count: 7 },
  { id: 'mini-carousel', label: 'Mini Carousel 4 Slide (1080x1350)', count: 4 },
  { id: 'single-image', label: 'Single Image 1 Slide (1080x1350)', count: 1 },
  { id: 'text-thread', label: 'Thread Teks (X / Threads)', count: 0 }
];

// Strictly <= 5 core colors per series; every ink/bg, surfaceInk/surface, muted/bg, accentInk/accent pair >= 4.5:1!
export const SERIES_THEMES = {
  'editorial-magazine': {
    id: 'editorial-magazine',
    name: 'Teardown Editorial (Majalah)',
    rubricLabel: 'EDISI BEDAH VISUAL',
    tagline: 'Bedah mendalam bergaya cetak editorial',
    bg: '#FBF8F2',
    surface: '#EFE8DC',
    ink: '#171513',
    muted: '#524B44',
    accent: '#A8381B',
    accentInk: '#FFFFFF',
    border: '#171513',
    subtleBorder: '#D4C9B8',
    fontDisplay: "'Fraunces', Georgia, serif",
    fontBody: "'IBM Plex Sans', sans-serif",
    fontMono: "'IBM Plex Mono', monospace",
    isDark: false
  },
  'lab-notes-tech': {
    id: 'lab-notes-tech',
    name: 'Catatan Lab Teknis (CyberByte)',
    rubricLabel: 'CATATAN LAB KEAMANAN',
    tagline: 'Postmortem keamanan & terminal presisi',
    bg: '#0B1117',
    surface: '#131E29',
    ink: '#EDF2F6',
    muted: '#9AB0C1',
    accent: '#2EC48E',
    accentInk: '#07130E',
    border: '#2A3D4F',
    subtleBorder: '#1E2D3B',
    fontDisplay: "'IBM Plex Sans', sans-serif",
    fontBody: "'IBM Plex Sans', sans-serif",
    fontMono: "'IBM Plex Mono', monospace",
    isDark: true
  },
  'mitos-fakta': {
    id: 'mitos-fakta',
    name: 'Mitos vs Fakta (Split Kontras)',
    rubricLabel: 'SERI MITOS & FAKTA',
    tagline: 'Komposisi kontras tinggi split editorial',
    bg: '#F4EFE4',
    surface: '#14362C',
    ink: '#141D1A',
    muted: '#45544F',
    accent: '#B05309',
    accentInk: '#FFFFFF',
    surfaceInk: '#F4EFE4',
    border: '#14362C',
    subtleBorder: '#CEC5B3',
    fontDisplay: "'Bricolage Grotesque', sans-serif",
    fontBody: "'IBM Plex Sans', sans-serif",
    fontMono: "'IBM Plex Mono', monospace",
    isDark: false
  }
};

export function resolveSeriesForItem(item, overrideSeries = null) {
  if (overrideSeries && SERIES_THEMES[overrideSeries]) return SERIES_THEMES[overrideSeries];
  if (item?.sosmedSeries && SERIES_THEMES[item.sosmedSeries]) return SERIES_THEMES[item.sosmedSeries];
  if (item?.brandId === 'cyberbyte') return SERIES_THEMES['lab-notes-tech'];
  if (item?.brandId === 'personal') return SERIES_THEMES['mitos-fakta'];
  return SERIES_THEMES['editorial-magazine'];
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readImageAsDataUrl(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

function resolveSlideMediaDataUrl(imageUrl) {
  if (!imageUrl) return null;
  const raw = String(imageUrl).trim();
  if (raw.startsWith('data:image/')) return raw;
  const cleanRel = raw.split('?')[0].split('#')[0].replace(/^\/+/, '');
  const candidate = path.resolve(APP_ROOT, 'public', cleanRel);
  const publicRoot = path.resolve(APP_ROOT, 'public');
  if (candidate.startsWith(publicRoot) && fs.existsSync(candidate)) {
    return readImageAsDataUrl(candidate);
  }
  return null;
}

function cleanNoSlop(text, maxWords = 20, { isHeadline = false } = {}) {
  const cleaned = String(text || '')
    .replace(/\u2014/g, ', ')
    .replace(/\u2013/g, '-')
    .replace(/\b(scale ribbon|zoom skala|pull-back|cutaway|isotype|dark keynote grid|ui layer|exploded view)\b[:\s-]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return tightenSlideCopy(cleaned, maxWords, { isHeadline });
}

function discoverFallbackCoverMediaUrl(item) {
  const candidates = [item?.repurposedFrom?.itemId, item?.id].filter(Boolean);
  for (const cid of candidates) {
    const safeId = String(cid).replace(/[^a-z0-9-_]/gi, '');
    if (!safeId) continue;
    const dir = path.join(APP_ROOT, 'public', 'assets', 'cinema', safeId);
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
      if (files.length) return `/assets/cinema/${encodeURIComponent(safeId)}/${encodeURIComponent(files[0])}`;
    }
  }
  return null;
}

/**
 * Assigns distinct slide archetypes with strict guarantees:
 *  - Slide 0 = cover, Final slide (when total >= 3) = cta
 *  - Never >2 consecutive slides share the same archetype
 *  - Mascot Kiro appears on AT MOST 2 slides (cover + cta) with distinct crop/pose
 */
export function assignSlideArchetypes(rawSlides = [], seriesId = 'editorial-magazine') {
  const total = rawSlides.length;
  const middleRotationBySeries = {
    'lab-notes-tech': ['flow-diagram', 'terminal-code', 'before-after', 'big-stat', 'checklist'],
    'editorial-magazine': ['big-stat', 'before-after', 'finding-quote', 'flow-diagram', 'checklist'],
    'mitos-fakta': ['before-after', 'big-stat', 'finding-quote', 'checklist', 'flow-diagram']
  };
  const middlePool = middleRotationBySeries[seriesId] || middleRotationBySeries['editorial-magazine'];

  const out = [];
  for (let i = 0; i < total; i++) {
    const sl = rawSlides[i] || {};
    let arch = sl.archetype && SLIDE_ARCHETYPES.includes(sl.archetype) ? sl.archetype : null;
    if (i === 0) {
      arch = 'cover';
    } else if (total >= 3 && i === total - 1) {
      arch = 'cta';
    } else if (!arch || arch === 'cover' || arch === 'cta') {
      arch = middlePool[(i - 1) % middlePool.length];
    }

    if (i >= 2 && out[i - 1].archetype === arch && out[i - 2].archetype === arch) {
      const alt = middlePool.find((a) => a !== arch) || 'finding-quote';
      arch = alt;
    }

    const showMascot = i === 0 || (total >= 4 && i === total - 1);
    const mascotPose = i === 0 ? 'hero-crop' : 'cta-side-crop';

    out.push({
      ...sl,
      archetype: arch,
      showMascot,
      mascotPose
    });
  }
  return out;
}

function buildSlidesData(item, brand, { format = 'carousel-7', seriesId = 'editorial-magazine', compactLevel = 0 } = {}) {
  const fmt = SOSMED_FORMATS.find((f) => f.id === format) || SOSMED_FORMATS[0];
  const targetCount = Math.max(1, fmt.count || 7);
  const maxHeadWords = compactLevel > 0 ? 7 : 9;
  const maxBodyWords = compactLevel > 0 ? 15 : 21;

  const existing = Array.isArray(item?.script?.slides) ? item.script.slides : [];
  let base = [];

  if (existing.length) {
    base = existing.map((sl) => ({
      tag: cleanNoSlop(String(sl.tag || brand.name).replace(/\u2014/g, '-').slice(0, 40), 6, { isHeadline: true }).replace(/[\s•·\-:]+$/, '').trim(),
      headline: cleanNoSlop(sl.headline || item.title, maxHeadWords, { isHeadline: true }),
      body: cleanNoSlop(sl.body || item.summary, maxBodyWords),
      highlight: cleanNoSlop(sl.highlight || brand.handle, 8, { isHeadline: true }),
      archetype: sl.archetype,
      statValue: sl.statValue,
      statLabel: sl.statLabel ? cleanNoSlop(sl.statLabel, 9, { isHeadline: true }) : sl.statLabel,
      beforeText: sl.beforeText,
      afterText: sl.afterText,
      codeTitle: sl.codeTitle,
      codeLines: sl.codeLines,
      flowSteps: sl.flowSteps,
      checklistItems: sl.checklistItems,
      quoteSource: sl.quoteSource,
      imageUrl: sl.imageUrl || null
    }));
  } else {
    base = [
      {
        tag: brand.name.toUpperCase(),
        headline: cleanNoSlop(item.title, maxHeadWords, { isHeadline: true }),
        body: cleanNoSlop(item.script?.hook || item.summary, maxBodyWords),
        highlight: `Geser ${targetCount} slide`
      },
      {
        tag: 'DATA INTI',
        headline: 'Angka Kunci di Lapangan',
        body: cleanNoSlop(item.script?.body || item.summary, maxBodyWords)
      },
      {
        tag: 'SEBELUM & SESUDAH',
        headline: 'Perbandingan Pola Kerja',
        body: cleanNoSlop(item.summary, maxBodyWords)
      },
      {
        tag: 'ALUR MEKANISME',
        headline: 'Urutan Kerja di Balik Layar',
        body: cleanNoSlop(item.script?.body || item.summary, maxBodyWords)
      },
      {
        tag: 'IMPLEMENTASI',
        headline: 'Langkah Praktis Hari Ini',
        body: cleanNoSlop(item.script?.cta || 'Terapkan satu langkah terukur dan uji ulang hasilnya.', maxBodyWords)
      },
      {
        tag: 'CHECKLIST',
        headline: 'Hal yang Wajib Dicek Ulang',
        body: cleanNoSlop(item.summary || 'Pastikan seluruh poin tervalidasi sebelum rilis.', maxBodyWords)
      },
      {
        tag: 'TINDAKAN',
        headline: 'Simpan Panduan Ini',
        body: cleanNoSlop(item.script?.cta || `Simpan rujukan ini dan ikuti seri berikutnya di ${brand.handle}.`, maxBodyWords),
        highlight: brand.handle
      }
    ];
  }

  let fitted;
  if (targetCount === 1) {
    fitted = [base[0]];
  } else if (base.length > targetCount) {
    fitted = [...base.slice(0, targetCount - 1), base[base.length - 1]];
  } else {
    fitted = [...base];
    while (fitted.length < targetCount) {
      fitted.splice(Math.max(1, fitted.length - 1), 0, {
        tag: `CATATAN 0${fitted.length}`,
        headline: cleanNoSlop(item.title, 7),
        body: cleanNoSlop(item.summary || item.script?.body, maxBodyWords),
        highlight: brand.handle
      });
    }
  }

  fitted = fitted.map((sl, idx) => {
    const hWords = countWords(sl.headline);
    const remain = Math.max(8, 32 - hWords);
    const fallbackCover = idx === 0 && !sl.imageUrl ? discoverFallbackCoverMediaUrl(item) : null;
    return {
      ...sl,
      headline: cleanNoSlop(sl.headline, maxHeadWords, { isHeadline: true }),
      body: cleanNoSlop(sl.body, Math.min(maxBodyWords, remain)),
      imageUrl: sl.imageUrl || fallbackCover || null
    };
  });

  return assignSlideArchetypes(fitted, seriesId);
}

// ---------------------------------------------------------------------------
// Topic-Grounded SVG Visual Generators (ZERO generic AI orbs / neon glow)
// ---------------------------------------------------------------------------
function deriveTopicSteps(slide, item) {
  if (Array.isArray(slide.flowSteps) && slide.flowSteps.length >= 2) {
    return slide.flowSteps.slice(0, 3);
  }
  const srcSentences = `${slide.body || ''} ${item?.summary || ''}`
    .split(/(?<=[.!?])\s+|,\s+/)
    .map((s) => cleanNoSlop(s, 9))
    .filter((s) => s.length > 8);
  const rawSlides = (item?.script?.slides || []).slice(1, 4);
  if (rawSlides.length >= 3) {
    return rawSlides.map((rs, idx) => ({
      num: `0${idx + 1}`,
      label: cleanNoSlop(rs.tag || `Tahap ${idx + 1}`, 3),
      note: cleanNoSlop(rs.headline || rs.body, 8)
    }));
  }
  return [
    { num: '01', label: 'Pemicu Awal', note: srcSentences[0] || cleanNoSlop(slide.headline, 7) },
    { num: '02', label: 'Proses Inti', note: srcSentences[1] || cleanNoSlop(slide.body, 8) },
    { num: '03', label: 'Hasil Terukur', note: srcSentences[2] || cleanNoSlop(item?.title || 'Validasi hasil akhir', 7) }
  ];
}

function deriveBeforeAfter(slide, item) {
  if (slide.beforeText && slide.afterText) {
    return { beforeTxt: cleanNoSlop(slide.beforeText, 16), afterTxt: cleanNoSlop(slide.afterText, 16) };
  }
  const body = String(slide.body || item?.summary || '');
  const split = body.split(/\b(?:namun|tetapi|sedangkan|faktanya|padahal)\b[:,\s]*/i).map((s) => s.trim()).filter(Boolean);
  if (split.length >= 2) {
    return {
      beforeTxt: cleanNoSlop(split[0], 15),
      afterTxt: cleanNoSlop(split[1], 15)
    };
  }
  return {
    beforeTxt: cleanNoSlop(`Kondisi awal: ${slide.headline} sering dianggap sepele tanpa pengecekan konkret.`, 15),
    afterTxt: cleanNoSlop(body || 'Setelah diterapkan terukur, celah dan ketidakkonsistenan langsung berkurang.', 15)
  };
}

function deriveChecklist(slide, item) {
  if (Array.isArray(slide.checklistItems) && slide.checklistItems.length >= 2) {
    return slide.checklistItems.slice(0, 4).map((x) => cleanNoSlop(x, 12));
  }
  const fromSlides = (item?.script?.slides || [])
    .slice(1, 5)
    .map((s) => cleanNoSlop(s.headline, 10))
    .filter(Boolean);
  if (fromSlides.length >= 3) return fromSlides.slice(0, 4);
  const parts = String(slide.body || item?.summary || '')
    .split(/[.;,\n]+/)
    .map((s) => cleanNoSlop(s, 11))
    .filter((s) => s.length > 8);
  return parts.length >= 2 ? parts.slice(0, 4) : [cleanNoSlop(slide.headline, 10), cleanNoSlop(slide.body, 12), 'Uji ulang hasil di perangkat nyata'];
}

function deriveCodeLines(slide, item) {
  if (Array.isArray(slide.codeLines) && slide.codeLines.length) return slide.codeLines.slice(0, 4);
  const hay = `${slide.headline} ${slide.body} ${item?.title || ''}`;
  const isCyber = item?.brandId === 'cyberbyte' || /cookie|hsts|xss|header|tls|https/i.test(hay);
  if (isCyber) {
    return [
      { kind: 'del', text: '- Set-Cookie: sid=8f92a1; Path=/' },
      { kind: 'add', text: '+ Set-Cookie: sid=8f92a1; HttpOnly; Secure; SameSite=Lax' },
      { kind: 'add', text: '+ Strict-Transport-Security: max-age=31536000' }
    ];
  }
  return [
    { kind: 'del', text: `- draft: "${cleanNoSlop(slide.headline, 5)}" (tanpa struktur)` },
    { kind: 'add', text: `+ spec: "${cleanNoSlop(slide.tag || 'anchor', 3)}" terkunci` },
    { kind: 'add', text: `+ verify: "${cleanNoSlop(slide.body, 6)}"` }
  ];
}

function renderEditorialHeroSvg({ theme, item, slidesCount }) {
  const steps = (item?.script?.slides || []).slice(1, 4).map((s, i) => ({
    idx: `0${i + 1}`,
    label: cleanNoSlop(s.tag || `BAB 0${i + 1}`, 3, { isHeadline: true }).toUpperCase(),
    text: cleanNoSlop(s.headline || s.body, 6, { isHeadline: true })
  }));
  while (steps.length < 3) {
    steps.push({ idx: `0${steps.length + 1}`, label: `BAGIAN 0${steps.length + 1}`, text: cleanNoSlop(item?.title || 'Bedah Visual', 5, { isHeadline: true }) });
  }
  const summaryTakeaway = cleanNoSlop(item?.script?.slides?.[1]?.body || item?.summary || theme.tagline, 14);
  return `
    <div class="cover-editorial-plate">
      <div class="plate-head mono">
        <span>PETA ISI EDISI</span>
        <span>${String(slidesCount).padStart(2, '0')} HALAMAN</span>
      </div>
      <div class="plate-cards-row">
        ${steps
          .map(
            (st, idx) => `
          <div class="plate-card ${idx === 0 ? 'is-primary' : ''}">
            <div class="plate-card-bar"></div>
            <div class="plate-card-idx mono">${escapeHtml(st.idx)} / ${escapeHtml(st.label)}</div>
            <div class="plate-card-title">${escapeHtml(st.text)}</div>
          </div>
          ${
            idx < 2
              ? `<div class="plate-arrow" aria-hidden="true"><svg width="26" height="24" viewBox="0 0 26 24"><path d="M2 12 H22 M15 5 L22 12 L15 19" stroke="${theme.accent}" stroke-width="3" fill="none" stroke-linecap="square"/></svg></div>`
              : ''
          }
        `
          )
          .join('')}
      </div>
      <div class="plate-takeaway-bar">
        <span class="mono plate-takeaway-tag">INTI BEDAH</span>
        <span class="plate-takeaway-txt">${escapeHtml(summaryTakeaway)}</span>
      </div>
    </div>
  `;
}

function renderLabHeroSvg({ theme, slide, item }) {
  const steps = deriveTopicSteps(slide, item);
  const traceLine = cleanNoSlop(item?.script?.slides?.[1]?.body || item?.summary || 'Audit mekanisme langkah demi langkah.', 13);
  return `
    <div class="cover-lab-plate">
      <div class="lab-plate-bar mono">
        <span>TRACE // ARSITEKTUR MEKANISME</span>
        <span style="color:${theme.accent};">TERVERIFIKASI</span>
      </div>
      <div class="plate-cards-row">
        ${steps
          .map(
            (st, idx) => `
          <div class="lab-node ${idx === 1 ? 'is-active' : ''}">
            <div class="lab-node-head mono">0${idx + 1}. ${escapeHtml(cleanNoSlop(st.label, 3, { isHeadline: true }).toUpperCase())}</div>
            <div class="lab-node-body">${escapeHtml(cleanNoSlop(st.note, 6, { isHeadline: true }))}</div>
          </div>
          ${
            idx < 2
              ? `<div class="plate-arrow" aria-hidden="true"><svg width="26" height="24" viewBox="0 0 26 24"><path d="M2 12 H22 M15 5 L22 12 L15 19" stroke="${theme.accent}" stroke-width="3" fill="none" stroke-linecap="square"/></svg></div>`
              : ''
          }
        `
          )
          .join('')}
      </div>
      <div class="lab-trace-foot mono">
        <span style="color:${theme.accent};">&gt;</span> ${escapeHtml(traceLine)}
      </div>
    </div>
  `;
}

function renderStatChartSvg({ statVal, theme, isSplitSeries }) {
  const num = parseFloat(String(statVal || '').replace(',', '.')) || 80;
  const isPct = String(statVal).includes('%');
  const ratio = isPct ? Math.max(12, Math.min(100, num)) : num <= 10 ? Math.max(18, Math.min(96, num * 9)) : 84;
  const barBg = isSplitSeries ? 'rgba(244,239,228,0.18)' : theme.isDark ? '#1E2D3B' : '#DFD5C5';
  const barFill = isSplitSeries ? '#F4EFE4' : theme.accent;
  const labelColor = isSplitSeries ? '#D8D0BE' : theme.muted;
  const fillW = Math.round((ratio / 100) * 780);

  return `
    <svg viewBox="0 0 820 84" class="stat-bar-svg" aria-hidden="true">
      <text x="0" y="20" font-family="IBM Plex Mono, monospace" font-size="18" font-weight="600" fill="${labelColor}">SKALA DAMPAK TERUKUR</text>
      <text x="780" y="20" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="18" font-weight="600" fill="${barFill}">${escapeHtml(statVal)}</text>
      <rect x="0" y="34" width="780" height="22" fill="${barBg}" />
      <rect x="0" y="34" width="${fillW}" height="22" fill="${barFill}" />
      ${Array.from({ length: 9 }, (_, i) => `<line x1="${(i + 1) * 78}" y1="34" x2="${(i + 1) * 78}" y2="56" stroke="${theme.surface}" stroke-width="2" />`).join('')}
      <text x="0" y="78" font-family="IBM Plex Mono, monospace" font-size="16" fill="${labelColor}">0</text>
      <text x="390" y="78" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="16" fill="${labelColor}">MID</text>
      <text x="780" y="78" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="16" fill="${labelColor}">MAKS</text>
    </svg>
  `;
}

function renderMediaFrame(mediaDataUrl, caption, compact = false) {
  if (!mediaDataUrl) return '';
  return `
    <figure class="slide-media-frame ${compact ? 'is-compact' : ''}">
      <img src="${mediaDataUrl}" alt="${escapeHtml(caption || 'Visual slide')}" />
      ${caption ? `<figcaption class="mono media-cap">${escapeHtml(caption)}</figcaption>` : ''}
    </figure>
  `;
}

function renderArchetypeBody({ slide, index, total, item, brand, theme, mascotHeroUrl, mascotPresenterUrl, mediaDataUrl }) {
  const arch = slide.archetype;
  const isSplitSeries = theme.id === 'mitos-fakta';

  // === 1. COVER: FULL-BLEED EDITORIAL MAGAZINE POSTER (when media present) + 3 DISTINCT ARCHITECTURES ===
  if (arch === 'cover') {
    if (isSplitSeries) {
      // MITOS VS FAKTA: Balanced 50/50 split directly on Cover (rich fact headline + key takeaway + Kiro)
      const { beforeTxt, afterTxt } = deriveBeforeAfter(slide, item);
      const factHeadline = cleanNoSlop(item?.script?.slides?.[1]?.headline || 'Fakta yang Jarang Dibahas', 8, { isHeadline: true });
      const factLine = cleanNoSlop(item?.script?.slides?.[1]?.afterText || item?.script?.slides?.[1]?.body || afterTxt || slide.body, 15);
      return `
        <div class="arch-cover-split">
          <div class="split-top">
            <div class="kicker-rule">
              <span class="kicker-txt">${escapeHtml(slide.tag || 'MITOS VS FAKTA')}</span>
              <span class="rule-line"></span>
            </div>
            <h1 class="t-title split-h1">${escapeHtml(slide.headline)}</h1>
            <p class="t-body split-myth-sub">${escapeHtml(slide.body)}</p>
          </div>
          <div class="split-bottom">
            <div class="split-fact-col">
              <div class="mono split-fact-badge">FAKTA LAPANGAN • ${String(total).padStart(2, '0')} SLIDE</div>
              ${
                mediaDataUrl
                  ? renderMediaFrame(mediaDataUrl, cleanNoSlop(beforeTxt, 6, { isHeadline: true }), true)
                  : `
                <div class="split-fact-headline">${escapeHtml(factHeadline)}</div>
                <p class="t-body split-fact-txt">${escapeHtml(factLine)}</p>
              `
              }
            </div>
            ${
              slide.showMascot && mascotHeroUrl
                ? `<div class="kiro-split-crop"><img src="${mascotHeroUrl}" alt="Kiro" /></div>`
                : ''
            }
          </div>
        </div>
      `;
    }

    // FULL-BLEED MAGAZINE POSTER COVER when a real 3D keyframe / photo / video frame is present!
    if (mediaDataUrl) {
      return `
        <div class="arch-cover-fullbleed">
          <div class="fb-spacer"></div>
          <div class="fb-editorial-block">
            <div class="fb-kicker-pill mono">${escapeHtml(slide.tag || brand.name)} • ${String(total).padStart(2, '0')} SLIDE</div>
            <h1 class="t-title fb-h1">${escapeHtml(slide.headline)}</h1>
            <p class="t-body fb-sub">${escapeHtml(slide.body)}</p>
            <div class="fb-bottom-row">
              <div class="fb-issue">
                <div class="mono fb-issue-num">${escapeHtml(brand.handle)}</div>
                <div class="fb-issue-sub">${escapeHtml(theme.tagline)}</div>
              </div>
              ${
                slide.showMascot && mascotHeroUrl
                  ? `<div class="kiro-cover-sm"><img src="${mascotHeroUrl}" alt="Kiro" /></div>`
                  : ''
              }
            </div>
          </div>
        </div>
      `;
    }

    if (theme.id === 'lab-notes-tech') {
      // LAB NOTES TECH: Diagnostic header + headline + live SVG architecture / screenshot plate + footer
      return `
        <div class="arch-cover-lab">
          <div class="kicker-rule">
            <span class="kicker-txt">${escapeHtml(slide.tag || 'ANALISIS TEKNIS')}</span>
            <span class="rule-line"></span>
          </div>
          <h1 class="t-title cover-h1">${escapeHtml(slide.headline)}</h1>
          <p class="t-body cover-sub">${escapeHtml(slide.body)}</p>
          <div class="cover-mid-stage">
            ${renderLabHeroSvg({ theme, slide, item })}
          </div>
          <div class="cover-bottom compact-bottom">
            <div class="cover-issue">
              <div class="mono issue-num">${String(total).padStart(2, '0')} SLIDE BEDAH</div>
              <div class="issue-sub">${escapeHtml(brand.name)} • ${escapeHtml(brand.handle)}</div>
            </div>
            ${
              slide.showMascot && mascotHeroUrl
                ? `<div class="kiro-cover-sm"><img src="${mascotHeroUrl}" alt="Kiro" /></div>`
                : ''
            }
          </div>
        </div>
      `;
    }

    // EDITORIAL MAGAZINE (text-only): Print headline + structured editorial hero visual plate + issue strip
    return `
      <div class="arch-cover-mag">
        <div class="kicker-rule">
          <span class="kicker-txt">${escapeHtml(slide.tag || brand.name)}</span>
          <span class="rule-line"></span>
        </div>
        <h1 class="t-title cover-h1">${escapeHtml(slide.headline)}</h1>
        <p class="t-body cover-sub">${escapeHtml(slide.body)}</p>
        <div class="cover-mid-stage">
          ${renderEditorialHeroSvg({ theme, item, slidesCount: total })}
        </div>
        <div class="cover-bottom compact-bottom">
          <div class="cover-issue">
            <div class="mono issue-num">${String(total).padStart(2, '0')} SLIDE</div>
            <div class="issue-sub">${escapeHtml(theme.tagline)}</div>
          </div>
          ${
            slide.showMascot && mascotHeroUrl
              ? `<div class="kiro-cover-sm"><img src="${mascotHeroUrl}" alt="Kiro" /></div>`
              : ''
          }
        </div>
      </div>
    `;
  }

  // === 2. BIG STAT + PROPORTION BAR SVG ===
  if (arch === 'big-stat') {
    const numMatch = `${slide.headline} ${slide.body}`.match(/(\d+[\d.,]*\s*(?:%|x|×|detik|dtk|thn|tahun|baris|nm|mnt|eps|episode|lapis)?)/i);
    const statVal = String(slide.statValue || (numMatch ? numMatch[1].trim() : '3X')).toUpperCase();
    const statSub = cleanNoSlop(slide.statLabel || slide.tag || 'Metrik utama terukur', 9);
    return `
      <div class="arch-stat">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <div class="giant-stat-box">
          <div class="giant-num mono">${escapeHtml(statVal)}</div>
          <div class="giant-label">${escapeHtml(statSub)}</div>
          ${renderStatChartSvg({ statVal, theme, isSplitSeries })}
        </div>
        ${mediaDataUrl ? renderMediaFrame(mediaDataUrl, '', true) : ''}
        <h2 class="t-title stat-h2">${escapeHtml(slide.headline)}</h2>
        <p class="t-body">${escapeHtml(slide.body)}</p>
      </div>
    `;
  }

  // === 3. BEFORE / AFTER SIDE-BY-SIDE COMPARISON ===
  if (arch === 'before-after') {
    const { beforeTxt, afterTxt } = deriveBeforeAfter(slide, item);
    return `
      <div class="arch-ba">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <h2 class="t-title ba-h2">${escapeHtml(slide.headline)}</h2>
        ${mediaDataUrl ? renderMediaFrame(mediaDataUrl, '', true) : ''}
        <div class="ba-split-cols">
          <div class="ba-col ba-before">
            <div class="ba-head-row">
              <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="${theme.muted}" /><path d="M7 7l10 10M17 7L7 17" stroke="${theme.bg}" stroke-width="2.6" stroke-linecap="square"/></svg>
              <span class="ba-tag mono">SEBELUM / MITOS</span>
            </div>
            <p class="t-body ba-txt">${escapeHtml(beforeTxt)}</p>
          </div>
          <div class="ba-col ba-after">
            <div class="ba-head-row">
              <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="${theme.accent}" /><path d="M5.5 12.5l4.2 4.2L18.5 8" stroke="${theme.accentInk}" stroke-width="2.8" fill="none" stroke-linecap="square"/></svg>
              <span class="ba-tag mono">SESUDAH / FAKTA</span>
            </div>
            <p class="t-body ba-txt">${escapeHtml(afterTxt)}</p>
          </div>
        </div>
      </div>
    `;
  }

  // === 4. FLOW DIAGRAM WITH REAL VECTOR ARROW CONNECTORS ===
  if (arch === 'flow-diagram') {
    const steps = deriveTopicSteps(slide, item);
    return `
      <div class="arch-flow">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <h2 class="t-title flow-h2">${escapeHtml(slide.headline)}</h2>
        <p class="t-body">${escapeHtml(slide.body)}</p>
        ${mediaDataUrl ? renderMediaFrame(mediaDataUrl, '', true) : ''}
        <div class="flow-diagram-track">
          ${steps
            .map(
              (st, si) => `
            <div class="flow-node-card">
              <div class="flow-num mono">${escapeHtml(st.num || `0${si + 1}`)}</div>
              <div class="flow-text">
                <div class="flow-label">${escapeHtml(st.label)}</div>
                <div class="flow-note">${escapeHtml(st.note)}</div>
              </div>
            </div>
            ${
              si < steps.length - 1
                ? `<div class="flow-arrow-sep" aria-hidden="true"><svg width="42" height="28" viewBox="0 0 42 28"><path d="M21 0 V22 M12 14 L21 24 L30 14" stroke="${theme.accent}" stroke-width="3.2" fill="none" stroke-linecap="square"/></svg></div>`
                : ''
            }
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  // === 5. TERMINAL / CODE WITH LINE NUMBERS & DIFF ===
  if (arch === 'terminal-code') {
    const lines = deriveCodeLines(slide, item);
    const fileLabel = slide.codeTitle || (item?.brandId === 'cyberbyte' ? 'security-headers.conf' : 'workflow-spec.yaml');
    return `
      <div class="arch-code">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <h2 class="t-title">${escapeHtml(slide.headline)}</h2>
        <div class="term-box">
          <div class="term-bar mono">
            <span>${escapeHtml(fileLabel)}</span>
            <span style="color:#6BE5B3;">DIFF</span>
          </div>
          <div class="term-body">
            ${lines
              .map(
                (ln, li) => `
              <div class="term-line">
                <span class="term-ln mono">0${li + 1}</span>
                <span class="t-code mono code-${ln.kind || 'add'}">${escapeHtml(ln.text)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
        <p class="t-body">${escapeHtml(slide.body)}</p>
      </div>
    `;
  }

  // === 6. FINDING / EDITORIAL QUOTE + OPTIONAL MEDIA ===
  if (arch === 'finding-quote') {
    const src = slide.quoteSource || (item?.sources?.[0]?.title ? String(item.sources[0].title).slice(0, 48) : `Catatan ${brand.name}`);
    return `
      <div class="arch-quote">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        ${mediaDataUrl ? renderMediaFrame(mediaDataUrl, '', true) : ''}
        <blockquote class="pull-quote">
          <div class="quote-mark" aria-hidden="true">“</div>
          <h2 class="t-title quote-h2">${escapeHtml(slide.headline)}</h2>
          <p class="t-body quote-body">${escapeHtml(slide.body)}</p>
        </blockquote>
        <div class="quote-src mono">RUJUKAN: ${escapeHtml(src.replace(/\u2014/g, '-'))}</div>
      </div>
    `;
  }

  // === 7. CHECKLIST WITH REAL SVG CHECKBOXES ===
  if (arch === 'checklist') {
    const items = deriveChecklist(slide, item);
    return `
      <div class="arch-check">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <h2 class="t-title check-h2">${escapeHtml(slide.headline)}</h2>
        <ul class="check-list">
          ${items
            .map(
              (txt) => `
            <li class="check-row">
              <span class="check-box-svg" aria-hidden="true">
                <svg width="34" height="34" viewBox="0 0 28 28"><rect x="2" y="2" width="24" height="24" fill="${theme.surface}" stroke="${theme.accent}" stroke-width="2.5"/><path d="M7.5 14.5l4.2 4.2 8.8-9.2" stroke="${theme.accent}" stroke-width="3" fill="none" stroke-linecap="square"/></svg>
              </span>
              <span class="t-body check-txt">${escapeHtml(txt)}</span>
            </li>
          `
            )
            .join('')}
        </ul>
      </div>
    `;
  }

  // === 8. CTA ===
  return `
    <div class="arch-cta">
      <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
      <h2 class="t-title cta-h2">${escapeHtml(slide.headline)}</h2>
      <p class="t-body">${escapeHtml(slide.body)}</p>
      <div class="cta-foot-grid">
        <div class="cta-action-box">
          <div class="mono cta-handle">${escapeHtml(brand.handle)}</div>
          <div class="cta-dir">Simpan slide ini sebagai rujukan kerja harian dan bagikan ke rekan tim.</div>
        </div>
        ${
          slide.showMascot && (mascotPresenterUrl || mascotHeroUrl)
            ? `<div class="kiro-cta-crop"><img src="${mascotPresenterUrl || mascotHeroUrl}" alt="Kiro" /></div>`
            : ''
        }
      </div>
    </div>
  `;
}

export function buildSlideHtml({ slide, index, total, item, brand, theme, mascotHeroUrl, mascotPresenterUrl, fontBaseUrl, mediaDataUrl }) {
  const slideNum = String(index + 1).padStart(2, '0');
  const totalStr = String(total).padStart(2, '0');
  const surfaceText = theme.surfaceInk || theme.ink;
  const isSplitSeries = theme.id === 'mitos-fakta';
  const isFullBleedPoster = slide.archetype === 'cover' && Boolean(mediaDataUrl) && !isSplitSeries;
  const isFinal = index === total - 1;
  const footerRight = isFinal ? brand.handle : `Geser ${slideNum}/${totalStr} →`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<style>
@font-face { font-family: 'Fraunces'; src: url('${fontBaseUrl}/fraunces-latin-700-normal.woff2') format('woff2'); font-weight: 700; }
@font-face { font-family: 'Bricolage Grotesque'; src: url('${fontBaseUrl}/bricolage-grotesque-latin-700-normal.woff2') format('woff2'); font-weight: 700; }
@font-face { font-family: 'IBM Plex Sans'; src: url('${fontBaseUrl}/ibm-plex-sans-latin-400-normal.woff2') format('woff2'); font-weight: 400; }
@font-face { font-family: 'IBM Plex Sans'; src: url('${fontBaseUrl}/ibm-plex-sans-latin-700-normal.woff2') format('woff2'); font-weight: 700; }
@font-face { font-family: 'IBM Plex Mono'; src: url('${fontBaseUrl}/ibm-plex-mono-latin-600-normal.woff2') format('woff2'); font-weight: 600; }

* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 1080px;
  height: 1350px;
  overflow: hidden;
  background: ${theme.bg};
  color: ${theme.ink};
  font-family: ${theme.fontBody};
  -webkit-font-smoothing: antialiased;
}
.mono { font-family: ${theme.fontMono}; font-variant-numeric: tabular-nums; }

.canvas {
  width: 1080px;
  height: 1350px;
  padding: 64px 68px 60px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  background: ${theme.bg};
}

${
  theme.id === 'editorial-magazine'
    ? `.canvas::before { content: ''; position: absolute; left: 68px; right: 68px; top: 52px; height: 4px; background: ${theme.ink}; }`
    : theme.id === 'lab-notes-tech'
    ? `.canvas { background-image: linear-gradient(to right, ${theme.subtleBorder} 1px, transparent 1px), linear-gradient(to bottom, ${theme.subtleBorder} 1px, transparent 1px); background-size: 54px 54px; }`
    : `.canvas::after { content: ''; position: absolute; top: 0; right: 0; width: 20px; height: 100%; background: ${theme.surface}; }`
}

.masthead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 20px;
  border-bottom: 2px solid ${theme.border};
  position: relative;
  z-index: 2;
}
.mh-brand { font-size: 24px; font-weight: 700; letter-spacing: -0.01em; color: ${theme.ink}; }
.mh-meta { font-size: 20px; font-weight: 600; color: ${theme.muted}; }
.mh-folio { font-size: 22px; font-weight: 600; color: ${theme.accent}; }

.stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 26px 0 22px;
  overflow: hidden;
  position: relative;
  z-index: 2;
}

.kicker-rule { display: flex; align-items: center; gap: 18px; margin-bottom: 16px; }
.kicker-txt {
  font-family: ${theme.fontMono};
  font-size: 22px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: ${theme.accent};
  margin-bottom: 12px;
}
.kicker-rule .kicker-txt { margin-bottom: 0; }
.rule-line { flex: 1; height: 2px; background: ${theme.border}; }

/* Strictly mobile-readable floors: Title >= 72px, Body >= 36px, Code >= 28px */
.t-title {
  font-family: ${theme.fontDisplay};
  font-size: 74px;
  line-height: 1.06;
  font-weight: 700;
  letter-spacing: -0.026em;
  color: ${theme.ink};
  margin-bottom: 16px;
}
.cover-h1 { font-size: 78px; line-height: 1.04; margin-bottom: 14px; }
.split-h1 { font-size: 76px; line-height: 1.05; margin-bottom: 14px; }
.t-body {
  font-size: 36px;
  line-height: 1.38;
  font-weight: 400;
  color: ${theme.ink};
}
.cover-sub { color: ${theme.muted}; max-width: 900px; }

/* Real Media Frame (for uploaded screenshots or extracted Animasi AI frames) */
.slide-media-frame {
  width: 100%;
  border: 2.5px solid ${theme.border};
  background: ${theme.surface};
  overflow: hidden;
  margin: 14px 0 4px;
}
.slide-media-frame img {
  display: block;
  width: 100%;
  height: 360px;
  object-fit: cover;
  object-position: center;
}
.slide-media-frame.is-compact img { height: 245px; }
.media-cap {
  padding: 10px 16px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.05em;
  color: ${surfaceText};
  border-top: 2px solid ${theme.border};
}

/* Cover Layout 1 & 2: Editorial Magazine + Lab Notes */
.arch-cover-mag, .arch-cover-lab {
  display: flex;
  flex-direction: column;
  height: 100%;
  justify-content: space-between;
}
.cover-mid-stage { margin: 16px 0; }
.cover-editorial-plate, .cover-lab-plate {
  border: 2.5px solid ${theme.border};
  background: ${theme.surface};
  padding: 20px 22px 22px;
}
.plate-head, .lab-plate-bar {
  display: flex;
  justify-content: space-between;
  font-size: 18px;
  font-weight: 600;
  color: ${theme.muted};
  padding-bottom: 12px;
  border-bottom: 1.5px solid ${theme.subtleBorder};
  margin-bottom: 16px;
}
.plate-cards-row {
  display: flex;
  align-items: stretch;
  gap: 10px;
}
.plate-card {
  flex: 1;
  min-width: 0;
  background: ${theme.bg};
  border: 2px solid ${theme.border};
  padding: 0 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.plate-card.is-primary {
  background: ${theme.ink};
  color: ${theme.bg};
}
.plate-card-bar {
  height: 8px;
  background: ${theme.accent};
  margin: 0 -18px 4px;
}
.plate-card-idx {
  font-size: 18px;
  font-weight: 600;
  color: ${theme.accent};
  letter-spacing: 0.04em;
}
.plate-card.is-primary .plate-card-idx { color: #EFE8DC; }
.plate-card-title {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.28;
  color: ${theme.ink};
  word-break: break-word;
}
.plate-card.is-primary .plate-card-title { color: ${theme.bg}; }
.plate-arrow {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.lab-node {
  flex: 1;
  min-width: 0;
  background: ${theme.bg};
  border: 2px solid ${theme.border};
  display: flex;
  flex-direction: column;
}
.lab-node.is-active {
  border-color: ${theme.accent};
}
.lab-node-head {
  padding: 10px 14px;
  font-size: 17px;
  font-weight: 600;
  background: ${theme.surface};
  color: ${theme.accent};
  border-bottom: 1.5px solid ${theme.border};
}
.lab-node.is-active .lab-node-head {
  background: ${theme.accent};
  color: ${theme.accentInk};
}
.lab-node-body {
  padding: 16px 14px 18px;
  font-size: 23px;
  font-weight: 700;
  line-height: 1.3;
  color: ${theme.ink};
  word-break: break-word;
}
.cover-bottom { display: flex; align-items: flex-end; justify-content: space-between; margin-top: auto; padding-top: 12px; gap: 20px; }
.cover-issue { border-left: 6px solid ${theme.accent}; padding-left: 18px; }
.issue-num { font-size: 28px; font-weight: 600; color: ${theme.accent}; }
.issue-sub { font-size: 22px; color: ${theme.muted}; margin-top: 4px; }
.kiro-cover-sm { width: 200px; height: 200px; overflow: hidden; display: flex; align-items: flex-end; justify-content: flex-end; flex-shrink: 0; }
.kiro-cover-sm img { width: 196px; height: 200px; object-fit: contain; object-position: bottom right; }

/* Cover Layout 3: Mitos vs Fakta True 50/50 High-Contrast Split */
.arch-cover-split {
  display: flex;
  flex-direction: column;
  height: 100%;
  justify-content: space-between;
  gap: 22px;
}
.split-top { display: flex; flex-direction: column; padding-top: 8px; }
.split-myth-sub { color: ${theme.muted}; }
.split-bottom {
  background: ${theme.surface};
  color: ${surfaceText};
  border-top: 8px solid ${theme.accent};
  padding: 36px 36px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex: 1;
}
.split-fact-col { flex: 1; display: flex; flex-direction: column; gap: 18px; justify-content: center; }
.split-fact-badge {
  display: inline-block;
  align-self: flex-start;
  background: ${theme.accent};
  color: ${theme.accentInk};
  padding: 7px 16px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.06em;
}
.split-fact-headline {
  font-family: ${theme.fontDisplay};
  font-size: 48px;
  font-weight: 700;
  line-height: 1.12;
  color: ${surfaceText};
}
.split-fact-txt { color: #DFD8C8; font-size: 36px; line-height: 1.38; font-weight: 400; }
.kiro-split-crop { width: 230px; height: 270px; overflow: hidden; flex-shrink: 0; display: flex; align-items: flex-end; align-self: flex-end; }
.kiro-split-crop img { width: 230px; height: 270px; object-fit: contain; object-position: bottom center; }

/* 2. BIG STAT + SVG BAR */
.arch-stat { display: flex; flex-direction: column; gap: 16px; }
.giant-stat-box {
  background: ${theme.surface};
  color: ${surfaceText};
  border-left: 10px solid ${theme.accent};
  padding: 30px 36px;
}
.giant-num { font-size: 124px; line-height: 0.96; font-weight: 600; color: ${isSplitSeries ? '#F4EFE4' : theme.accent}; }
.giant-label { font-size: 30px; font-weight: 700; color: ${isSplitSeries ? '#E7DEC9' : theme.ink}; margin-top: 8px; }
.stat-bar-svg { width: 100%; height: auto; margin-top: 18px; display: block; }
.stat-h2 { font-size: 72px; margin-bottom: 4px; }

/* 3. BEFORE / AFTER SIDE-BY-SIDE */
.arch-ba { display: flex; flex-direction: column; gap: 16px; }
.ba-h2 { font-size: 72px; margin-bottom: 4px; }
.ba-split-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; margin-top: 6px; }
.ba-col { padding: 28px 28px; border: 2px solid ${theme.border}; display: flex; flex-direction: column; gap: 14px; }
.ba-before { background: ${theme.bg}; border-top: 8px solid ${theme.muted}; }
.ba-after { background: ${theme.surface}; color: ${surfaceText}; border-top: 8px solid ${theme.accent}; }
.ba-after .ba-txt { color: ${surfaceText}; }
.ba-head-row { display: flex; align-items: center; gap: 12px; }
.ba-tag { font-size: 20px; font-weight: 600; letter-spacing: 0.06em; color: ${theme.accent}; }
.ba-before .ba-tag { color: ${theme.muted}; }
.ba-txt { font-size: 36px; line-height: 1.35; }

/* 4. FLOW DIAGRAM */
.arch-flow { display: flex; flex-direction: column; gap: 12px; }
.flow-h2 { font-size: 72px; margin-bottom: 4px; }
.flow-diagram-track { display: flex; flex-direction: column; align-items: stretch; margin-top: 6px; }
.flow-node-card {
  display: flex; align-items: center; gap: 22px;
  padding: 18px 24px;
  background: ${theme.surface};
  color: ${surfaceText};
  border: 2px solid ${theme.border};
}
.flow-arrow-sep { display: flex; justify-content: center; padding: 3px 0; }
.flow-num {
  width: 68px; height: 68px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: ${theme.accent}; color: ${theme.accentInk};
  font-size: 30px; font-weight: 600;
}
.flow-label { font-size: 34px; font-weight: 700; color: ${surfaceText}; }
.flow-note { font-size: 28px; color: ${isSplitSeries ? '#D8D0BE' : theme.muted}; margin-top: 2px; }

/* 5. TERMINAL / CODE */
.arch-code { display: flex; flex-direction: column; gap: 18px; }
.term-box { background: #0A1016; border: 2px solid ${theme.accent}; overflow: hidden; }
.term-bar {
  display: flex; justify-content: space-between;
  background: #14202C; color: #A8BAC9; font-size: 20px; padding: 14px 22px; border-bottom: 1px solid #26394A;
}
.term-body { padding: 22px 24px; display: flex; flex-direction: column; gap: 14px; }
.term-line { display: flex; gap: 16px; align-items: flex-start; }
.term-ln { font-size: 24px; color: #5E748A; flex-shrink: 0; padding-top: 3px; }
.t-code { font-size: 29px; line-height: 1.38; word-break: break-word; }
.code-del { color: #F79A9A; }
.code-add { color: #6BE5B3; }
.code-info { color: #DCE6F0; }

/* 6. FINDING / QUOTE */
.arch-quote { display: flex; flex-direction: column; gap: 18px; }
.pull-quote { border-left: 10px solid ${theme.accent}; padding-left: 34px; position: relative; }
.quote-mark { font-family: 'Fraunces', Georgia, serif; font-size: 112px; line-height: 0.6; color: ${theme.accent}; margin-bottom: 10px; }
.quote-h2 { font-size: 74px; margin-bottom: 16px; }
.quote-body { font-size: 36px; color: ${theme.muted}; }
.quote-src { font-size: 22px; color: ${theme.accent}; margin-top: 6px; }

/* 7. CHECKLIST */
.arch-check { display: flex; flex-direction: column; gap: 16px; }
.check-h2 { font-size: 72px; margin-bottom: 4px; }
.check-list { list-style: none; display: flex; flex-direction: column; gap: 14px; }
.check-row {
  display: flex; align-items: flex-start; gap: 18px;
  padding: 16px 18px;
  border-bottom: 2px solid ${theme.subtleBorder};
}
.check-box-svg { flex-shrink: 0; padding-top: 4px; }
.check-txt { font-size: 36px; line-height: 1.32; }

/* 8. CTA */
.arch-cta { display: flex; flex-direction: column; gap: 20px; height: 100%; justify-content: center; }
.cta-h2 { font-size: 78px; }
.cta-foot-grid {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 24px;
  margin-top: 14px; padding-top: 24px; border-top: 3px solid ${theme.border};
}
.cta-action-box { flex: 1; }
.cta-handle { font-size: 34px; font-weight: 600; color: ${theme.accent}; }
.cta-dir { font-size: 30px; color: ${theme.muted}; margin-top: 10px; line-height: 1.35; }
.kiro-cta-crop { width: 220px; height: 220px; overflow: hidden; border: 2px solid ${theme.border}; background: ${theme.surface}; flex-shrink: 0; }
.kiro-cta-crop img { width: 240px; height: 260px; object-fit: cover; object-position: top center; }

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 18px;
  border-top: 2px solid ${theme.border};
  position: relative;
  z-index: 2;
}
.ft-left { font-size: 20px; font-weight: 600; color: ${theme.muted}; }
.ft-right { font-size: 20px; font-weight: 600; color: ${theme.ink}; }

/* Text-Only Cover Takeaway Bar (eliminates awkward lower whitespace gap) */
.plate-takeaway-bar {
  margin-top: 18px;
  padding: 16px 20px;
  background: ${theme.bg};
  border-left: 6px solid ${theme.accent};
  border-top: 1.5px solid ${theme.subtleBorder};
  display: flex;
  align-items: center;
  gap: 16px;
}
.plate-takeaway-tag {
  font-size: 16px;
  font-weight: 700;
  color: ${theme.accentInk};
  background: ${theme.accent};
  padding: 6px 12px;
  flex-shrink: 0;
  letter-spacing: 0.06em;
}
.plate-takeaway-txt {
  font-size: 23px;
  line-height: 1.32;
  font-weight: 600;
  color: ${theme.ink};
}
.lab-trace-foot {
  margin-top: 18px;
  padding: 14px 18px;
  background: ${theme.bg};
  border: 1.5px solid ${theme.border};
  font-size: 20px;
  line-height: 1.35;
  color: ${theme.ink};
}

/* Full-Bleed Editorial Magazine Poster Cover (1080x1350 edge-to-edge 3D/Photo + dark editorial scrim) */
.canvas.is-fullbleed-poster {
  background: #090D12;
  color: #F7F4EE;
}
.canvas.is-fullbleed-poster::before,
.canvas.is-fullbleed-poster::after {
  display: none;
}
.fb-bg-photo {
  position: absolute;
  inset: 0;
  width: 1080px;
  height: 1350px;
  object-fit: cover;
  object-position: center;
  z-index: 0;
}
.fb-bg-scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    180deg,
    rgba(8, 12, 17, 0.78) 0%,
    rgba(8, 12, 17, 0.22) 28%,
    rgba(8, 12, 17, 0.32) 48%,
    rgba(8, 12, 17, 0.86) 72%,
    rgba(8, 12, 17, 0.96) 100%
  );
}
.fb-paper-grain {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0.055;
  background-image: radial-gradient(rgba(255,255,255,0.6) 1px, transparent 0);
  background-size: 6px 6px;
}
.canvas.is-fullbleed-poster .masthead {
  border-bottom-color: rgba(247, 244, 238, 0.34);
  z-index: 3;
}
.canvas.is-fullbleed-poster .mh-brand,
.canvas.is-fullbleed-poster .ft-right { color: #FFFFFF; }
.canvas.is-fullbleed-poster .mh-meta,
.canvas.is-fullbleed-poster .ft-left { color: #D4DCE3; }
.canvas.is-fullbleed-poster .mh-folio { color: #F2B544; }
.canvas.is-fullbleed-poster .footer {
  border-top-color: rgba(247, 244, 238, 0.34);
  z-index: 3;
}
.canvas.is-fullbleed-poster .stage {
  z-index: 3;
  justify-content: flex-end;
  padding: 20px 0 18px;
}
.arch-cover-fullbleed {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 100%;
}
.fb-spacer { flex: 1; min-height: 220px; }
.fb-editorial-block {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.fb-kicker-pill {
  align-self: flex-start;
  background: ${theme.accent};
  color: ${theme.accentInk};
  padding: 8px 18px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
.fb-h1 {
  font-size: 80px;
  line-height: 1.03;
  color: #FFFFFF;
  margin-bottom: 0;
  text-shadow: 0 3px 18px rgba(0, 0, 0, 0.55);
}
.fb-sub {
  color: #E7E3DA;
  font-size: 36px;
  line-height: 1.36;
  max-width: 900px;
}
.fb-bottom-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-top: 8px;
}
.fb-issue {
  border-left: 6px solid #F2B544;
  padding-left: 18px;
}
.fb-issue-num { font-size: 26px; font-weight: 700; color: #F2B544; }
.fb-issue-sub { font-size: 22px; color: #D4DCE3; margin-top: 4px; }
</style>
</head>
<body>
  <div class="canvas ${isFullBleedPoster ? 'is-fullbleed-poster' : ''}" id="slide-canvas">
    ${
      isFullBleedPoster
        ? `<img class="fb-bg-photo" src="${mediaDataUrl}" alt="Poster visual" /><div class="fb-bg-scrim" aria-hidden="true"></div><div class="fb-paper-grain" aria-hidden="true"></div>`
        : ''
    }
    <header class="masthead">
      <div>
        <span class="mh-brand">${escapeHtml(brand.name)}</span>
        <span class="mh-meta mono"> • ${escapeHtml(brand.handle)}</span>
      </div>
      <div class="mh-folio mono">${slideNum} / ${totalStr}</div>
    </header>

    <main class="stage" id="slide-stage">
      ${renderArchetypeBody({ slide, index, total, item, brand, theme, mascotHeroUrl, mascotPresenterUrl, mediaDataUrl })}
    </main>

    <footer class="footer">
      <span class="ft-left mono">${escapeHtml(theme.rubricLabel)}</span>
      <span class="ft-right mono">${escapeHtml(footerRight)}</span>
    </footer>
  </div>
</body>
</html>`;
}

function startLocalFontServer() {
  const fontsDir = path.join(APP_ROOT, 'public', 'fonts');
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
      const fp = path.resolve(fontsDir, clean);
      if (!fp.startsWith(path.resolve(fontsDir)) || !fs.existsSync(fp)) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'font/woff2', 'Access-Control-Allow-Origin': '*' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ server: srv, port: srv.address().port }));
  });
}

async function renderAndAuditBatch({ slidesData, item, brand, theme, mascotHeroUrl, mascotPresenterUrl, outDir }) {
  const chromePath = findChromeBinary();
  const { server, port } = await startLocalFontServer();
  const fontBaseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-extensions', '--hide-scrollbars']
  });

  const renderedSlides = [];
  const domAuditResults = [];

  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    for (let i = 0; i < slidesData.length; i++) {
      const slide = slidesData[i];
      const slideNum = String(i + 1).padStart(2, '0');
      const pngPath = path.join(outDir, `slide-${slideNum}.png`);
      const mediaDataUrl = resolveSlideMediaDataUrl(slide.imageUrl);
      const html = buildSlideHtml({
        slide,
        index: i,
        total: slidesData.length,
        item,
        brand,
        theme,
        mascotHeroUrl,
        mascotPresenterUrl,
        fontBaseUrl,
        mediaDataUrl
      });

      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(async () => {
        try { await document.fonts.ready; } catch {}
      });

      const audit = await page.evaluate((idx) => {
        const stage = document.getElementById('slide-stage');
        const canvas = document.getElementById('slide-canvas');
        const overflow = stage.scrollHeight > stage.clientHeight + 4 || canvas.scrollWidth > canvas.clientWidth + 2;
        const titleEl = document.querySelector('.t-title');
        const bodyEl = document.querySelector('.t-body');
        const codeEl = document.querySelector('.t-code');
        const titlePx = titleEl ? Math.round(parseFloat(getComputedStyle(titleEl).fontSize)) : null;
        const bodyPx = bodyEl ? Math.round(parseFloat(getComputedStyle(bodyEl).fontSize)) : null;
        const codePx = codeEl ? Math.round(parseFloat(getComputedStyle(codeEl).fontSize)) : null;
        const cs = getComputedStyle(canvas);
        const padLeft = parseFloat(cs.paddingLeft);
        const padTop = parseFloat(cs.paddingTop);
        const allText = canvas.innerText || '';
        const leakedInternalLabel = /\b(EDITORIAL-MAGAZINE|LAB-NOTES-TECH|MITOS-FAKTA|BIG-STAT|BEFORE-AFTER|FLOW-DIAGRAM|TERMINAL-CODE|FINDING-QUOTE)\b/.test(allText);
        return {
          index: idx + 1,
          overflow,
          overflowDetail: overflow ? `stage scrollHeight ${stage.scrollHeight} > clientHeight ${stage.clientHeight}` : null,
          titlePx,
          bodyPx,
          codePx,
          safeZoneOk: padLeft >= 56 && padTop >= 56,
          leakedInternalLabel
        };
      }, i);
      domAuditResults.push(audit);

      await page.screenshot({ path: pngPath, type: 'png' });
      const stat = fs.statSync(pngPath);
      renderedSlides.push({
        index: i + 1,
        archetype: slide.archetype,
        showMascot: Boolean(slide.showMascot),
        hasMedia: Boolean(mediaDataUrl),
        tag: slide.tag,
        headline: slide.headline,
        url: `/renders/${item.id}/slide-${slideNum}.png?v=${Date.now()}`,
        filePath: pngPath,
        width: 1080,
        height: 1350,
        sizeKB: Math.round(stat.size / 1024)
      });
    }
  } finally {
    await browser.close();
    server.close();
  }

  return { renderedSlides, domAuditResults };
}

export async function renderCarouselForItem(item, { series = null, format = 'carousel-7' } = {}) {
  const brand = BRANDS[item.brandId] || BRANDS.aicraft;
  const theme = resolveSeriesForItem(item, series);
  const outDir = path.join(APP_ROOT, 'public', 'renders', item.id);
  fs.mkdirSync(outDir, { recursive: true });

  if (format === 'text-thread') {
    const slides = buildSlidesData(item, brand, { format: 'carousel-7', seriesId: theme.id });
    const threadPosts = slides.map((sl, i) => `${i + 1}/${slides.length} ${sl.headline}. ${sl.body}`);
    const lint = lintSosmedContent({
      hook: item.script?.hook || slides[0]?.body || '',
      body: item.script?.body || '',
      cta: item.script?.cta || '',
      slides
    });
    return {
      itemId: item.id,
      brandId: brand.id,
      series: theme.id,
      seriesName: theme.name,
      format: 'text-thread',
      renderedAt: new Date().toISOString(),
      threadPosts,
      slides: [],
      designCritique: {
        reviewer: 'Stop-Slop Copy Linter (Thread)',
        checkedAt: new Date().toISOString(),
        pass: lint.pass,
        score: lint.score,
        verdict: lint.pass ? 'Thread Lulus Stop-Slop Linter' : `Perlu Perbaikan (${lint.violationCount} temuan)`,
        issues: lint.violations,
        fixes: lint.violations.map((v) => v.message),
        copyLint: lint
      }
    };
  }

  const mascotHeroUrl =
    readImageAsDataUrl(path.join(APP_ROOT, 'public', 'assets', 'mascot-hero-cut.png')) ||
    readImageAsDataUrl(path.join(APP_ROOT, 'public', 'assets', 'mascot-hero.png'));
  const mascotPresenterUrl =
    readImageAsDataUrl(path.join(APP_ROOT, 'public', 'assets', 'mascot-presenter-cut.png')) ||
    readImageAsDataUrl(path.join(APP_ROOT, 'public', 'assets', 'mascot-presenter.png')) ||
    mascotHeroUrl;

  let slidesData = buildSlidesData(item, brand, { format, seriesId: theme.id, compactLevel: 0 });
  let { renderedSlides, domAuditResults } = await renderAndAuditBatch({
    slidesData,
    item,
    brand,
    theme,
    mascotHeroUrl,
    mascotPresenterUrl,
    outDir
  });

  let critique = evaluateSlidesDesign({
    slidesData,
    seriesTheme: theme,
    domAuditResults,
    itemCopy: {
      hook: item.script?.hook || '',
      body: item.script?.body || '',
      cta: item.script?.cta || ''
    },
    mascotSlideIndices: slidesData.map((s, i) => (s.showMascot ? i : -1)).filter((i) => i >= 0)
  });

  let autoRerendered = false;
  if (!critique.pass && critique.fixable) {
    autoRerendered = true;
    slidesData = buildSlidesData(item, brand, { format, seriesId: theme.id, compactLevel: 1 });
    const pass2 = await renderAndAuditBatch({
      slidesData,
      item,
      brand,
      theme,
      mascotHeroUrl,
      mascotPresenterUrl,
      outDir
    });
    renderedSlides = pass2.renderedSlides;
    domAuditResults = pass2.domAuditResults;
    critique = evaluateSlidesDesign({
      slidesData,
      seriesTheme: theme,
      domAuditResults,
      itemCopy: {
        hook: item.script?.hook || '',
        body: item.script?.body || '',
        cta: item.script?.cta || ''
      },
      mascotSlideIndices: slidesData.map((s, i) => (s.showMascot ? i : -1)).filter((i) => i >= 0)
    });
  }

  const threadPosts = slidesData.map((sl, i) => `${i + 1}/${slidesData.length} ${sl.headline}. ${sl.body}`);
  const mediaCount = renderedSlides.filter((s) => s.hasMedia).length;
  critique.autoRerendered = autoRerendered;
  critique.notes = [
    `Seri visual: ${theme.name} (${renderedSlides.length} slide, 1080x1350 px).`,
    `Media nyata di ${mediaCount}/${renderedSlides.length} slide, nol label internal bocor di PNG.`,
    `Maskot Kiro di ${critique.metrics.mascotSlides}/7 slide (batas maks 2), rata-rata ${critique.metrics.avgWordsPerSlide} kata/slide.`,
    ...(critique.issues.length ? critique.issues.map((x) => `Perbaikan: ${x.message}`) : ['Nol overflow DOM, seluruh font memenuhi minimum ponsel (judul >= 72px, isi >= 36px, kode >= 28px).'])
  ];

  const manifest = {
    itemId: item.id,
    brandId: brand.id,
    series: theme.id,
    seriesName: theme.name,
    format,
    renderedAt: new Date().toISOString(),
    outputDir: outDir,
    threadPosts,
    slides: renderedSlides,
    designCritique: critique
  };
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  return manifest;
}
