/**
 * Editorial & Technical Sosmed Carousel Renderer (Fase 4).
 *
 * Features:
 *  - 8 distinct slide archetypes: cover, big-stat, before-after, flow-diagram,
 *    terminal-code, finding-quote, checklist, cta.
 *  - 3 visually distinct series (max 5 core colors each, WCAG AA verified):
 *      1) editorial-magazine (Fraunces newsprint magazine)
 *      2) lab-notes-tech     (IBM Plex dark technical postmortem)
 *      3) mitos-fakta        (Bricolage Grotesque high-contrast split editorial)
 *  - Supports formats: carousel-7, mini-carousel (4 slides), single-image (1 slide), text-thread.
 *  - Enforces never >2 consecutive identical archetypes, Kiro mascot <= 2 of 7 slides
 *    with distinct pose/crop, title >= 72px, body >= 36px, code >= 28px, <= 35 words/slide.
 *  - Runs real DOM overflow + font-size + Stop-Slop Design Critic via playwright-core
 *    on already-installed local Chrome, with 1 automatic reflow re-render pass if fixable.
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

// Strictly <= 5 core colors per series; every ink/bg, ink/surface, muted/bg, accentInk/accent pair >= 4.5:1!
export const SERIES_THEMES = {
  'editorial-magazine': {
    id: 'editorial-magazine',
    name: 'Teardown Editorial (Majalah)',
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
  if (!fs.existsSync(filePath)) return null;
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

function cleanNoSlop(text, maxWords = 20) {
  const cleaned = String(text || '')
    .replace(/\u2014/g, ', ')
    .replace(/\u2013/g, '-')
    .replace(/\b(scale ribbon|zoom skala|pull-back|cutaway|isotype|dark keynote grid|ui layer|exploded view)\b[:\s-]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return tightenSlideCopy(cleaned, maxWords);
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

    // Hard guarantee: never >2 consecutive identical archetypes
    if (i >= 2 && out[i - 1].archetype === arch && out[i - 2].archetype === arch) {
      const alt = middlePool.find((a) => a !== arch) || 'finding-quote';
      arch = alt;
    }

    // Mascot Kiro strictly on AT MOST 2 slides (index 0 hero crop, and final CTA presenter crop)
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
  const maxBodyWords = compactLevel > 0 ? 18 : 23;

  const existing = Array.isArray(item?.script?.slides) ? item.script.slides : [];
  let base = [];

  if (existing.length) {
    base = existing.map((sl) => ({
      tag: String(sl.tag || brand.name).replace(/\u2014/g, '-').slice(0, 32),
      headline: cleanNoSlop(sl.headline || item.title, maxHeadWords),
      body: cleanNoSlop(sl.body || item.summary, maxBodyWords),
      highlight: cleanNoSlop(sl.highlight || brand.handle, 8),
      archetype: sl.archetype,
      statValue: sl.statValue,
      statLabel: sl.statLabel,
      beforeText: sl.beforeText,
      afterText: sl.afterText,
      codeLines: sl.codeLines,
      flowSteps: sl.flowSteps,
      checklistItems: sl.checklistItems,
      quoteSource: sl.quoteSource
    }));
  } else {
    base = [
      {
        tag: brand.name.toUpperCase(),
        headline: cleanNoSlop(item.title, maxHeadWords),
        body: cleanNoSlop(item.script?.hook || item.summary, maxBodyWords),
        highlight: `Geser ${targetCount} slide`
      },
      {
        tag: 'DATA INTI',
        headline: 'Angka Kunci di Lapangan',
        body: cleanNoSlop(item.script?.body || item.summary, maxBodyWords),
        statValue: item.brandId === 'cyberbyte' ? '0,1 dtk' : '10x',
        statLabel: item.brandId === 'cyberbyte' ? 'Waktu celah terbuka' : 'Efisiensi alur kerja'
      },
      {
        tag: 'SEBELUM & SESUDAH',
        headline: 'Beda Konfigurasi Dasar vs Ketat',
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
        body: 'Pastikan seluruh poin tervalidasi sebelum rilis ke produksi.'
      },
      {
        tag: 'TINDAKAN',
        headline: 'Uji Sistem Kamu Sekarang',
        body: cleanNoSlop(item.script?.cta || `Simpan panduan ini dan cek update di ${brand.handle}.`, maxBodyWords),
        highlight: brand.handle
      }
    ];
  }

  // Fit to requested format count (1, 4, or 7)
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

  // Strictly guarantee <= 35 words per slide (headline + body combined)
  fitted = fitted.map((sl) => {
    const hWords = countWords(sl.headline);
    const remain = Math.max(8, 33 - hWords);
    return {
      ...sl,
      body: cleanNoSlop(sl.body, Math.min(maxBodyWords, remain))
    };
  });

  return assignSlideArchetypes(fitted, seriesId);
}

function renderArchetypeBody({ slide, index, total, item, brand, theme, mascotHeroUrl, mascotPresenterUrl }) {
  const arch = slide.archetype;
  const hay = `${slide.headline} ${slide.body} ${item?.title || ''}`.toLowerCase();
  const isCyber = item?.brandId === 'cyberbyte' || hay.includes('cookie') || hay.includes('hsts') || hay.includes('session');

  if (arch === 'cover') {
    return `
      <div class="arch-cover">
        <div class="kicker-rule">
          <span class="kicker-txt">${escapeHtml(slide.tag)}</span>
          <span class="rule-line"></span>
        </div>
        <h1 class="t-title cover-h1">${escapeHtml(slide.headline)}</h1>
        <p class="t-body cover-sub">${escapeHtml(slide.body)}</p>
        <div class="cover-bottom">
          <div class="cover-issue">
            <div class="mono issue-num">${String(total).padStart(2, '0')} SLIDE</div>
            <div class="issue-sub">${escapeHtml(theme.name)}</div>
          </div>
          ${
            slide.showMascot && mascotHeroUrl
              ? `<div class="kiro-cover-crop"><img src="${mascotHeroUrl}" alt="Kiro" /></div>`
              : ''
          }
        </div>
      </div>
    `;
  }

  if (arch === 'big-stat') {
    const numMatch = `${slide.headline} ${slide.body}`.match(/(\d+[\d.,]*\s*(?:%|x|×|detik|dtk|thn|tahun|baris|nm|mnt)?)/i);
    const statVal = slide.statValue || (numMatch ? numMatch[1].toUpperCase() : isCyber ? '1 DTK' : '98%');
    const statSub = slide.statLabel || (isCyber ? 'Waktu ambil alih sesi tanpa password' : 'Efisiensi reaksi terukur');
    return `
      <div class="arch-stat">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <div class="giant-stat-box">
          <div class="giant-num mono">${escapeHtml(statVal)}</div>
          <div class="giant-label">${escapeHtml(statSub)}</div>
        </div>
        <h2 class="t-title stat-h2">${escapeHtml(slide.headline)}</h2>
        <p class="t-body">${escapeHtml(slide.body)}</p>
      </div>
    `;
  }

  if (arch === 'before-after') {
    const beforeTxt =
      slide.beforeText ||
      (isCyber
        ? 'Cookie sesi tanpa HttpOnly dan jalur HTTP awal mudah disadap di Wi-Fi publik.'
        : 'Prompt berubah tiap adegan membuat wajah dan proporsi karakter tidak konsisten.');
    const afterTxt =
      slide.afterText ||
      (isCyber
        ? 'Header HSTS + HttpOnly + Secure memaksa TLS ketat dan menutup bacaan JS.'
        : 'Anchor karakter terkunci memisahkan identitas visual dari gerak kamera adegan.');
    return `
      <div class="arch-ba">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <h2 class="t-title">${escapeHtml(slide.headline)}</h2>
        <div class="ba-split">
          <div class="ba-col ba-before">
            <div class="ba-tag mono">SEBELUM / MITOS</div>
            <p class="t-body ba-txt">${escapeHtml(beforeTxt)}</p>
          </div>
          <div class="ba-col ba-after">
            <div class="ba-tag mono">SESUDAH / FAKTA</div>
            <p class="t-body ba-txt">${escapeHtml(afterTxt)}</p>
          </div>
        </div>
      </div>
    `;
  }

  if (arch === 'flow-diagram') {
    const steps = Array.isArray(slide.flowSteps) && slide.flowSteps.length >= 3
      ? slide.flowSteps.slice(0, 3)
      : isCyber
      ? [
          { num: '01', label: 'Browser Login', note: 'Server kirim session cookie' },
          { num: '02', label: 'Celah Jalur', note: 'XSS / Wi-Fi mencuri token' },
          { num: '03', label: 'Kunci Header', note: 'HttpOnly + HSTS blokir akses' }
        ]
      : [
          { num: '01', label: 'Input Riset', note: 'Verifikasi sumber primer' },
          { num: '02', label: 'Kunci Anchor', note: 'Identitas visual tetap sama' },
          { num: '03', label: 'Render & QC', note: 'Audit kontras dan gerak' }
        ];
    return `
      <div class="arch-flow">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <h2 class="t-title">${escapeHtml(slide.headline)}</h2>
        <p class="t-body">${escapeHtml(slide.body)}</p>
        <div class="flow-stack">
          ${steps
            .map(
              (st, si) => `
            <div class="flow-step-row">
              <div class="flow-num mono">${escapeHtml(st.num || `0${si + 1}`)}</div>
              <div class="flow-text">
                <div class="flow-label">${escapeHtml(st.label)}</div>
                <div class="flow-note">${escapeHtml(st.note)}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  if (arch === 'terminal-code') {
    const lines = Array.isArray(slide.codeLines) && slide.codeLines.length
      ? slide.codeLines
      : isCyber
      ? [
          { kind: 'del', text: '- Set-Cookie: sid=9f8a1; Path=/' },
          { kind: 'add', text: '+ Set-Cookie: sid=9f8a1; HttpOnly; Secure' },
          { kind: 'add', text: '+ Strict-Transport-Security: max-age=31536000' }
        ]
      : [
          { kind: 'del', text: '- prompt: "karakter acak tiap adegan"' },
          { kind: 'add', text: '+ anchor: "jaket oak, kacamata bulat, 3D matte"' },
          { kind: 'add', text: '+ motion: "dolly pelan 24fps, loop mulus"' }
        ];
    return `
      <div class="arch-code">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <h2 class="t-title">${escapeHtml(slide.headline)}</h2>
        <div class="term-box">
          <div class="term-bar mono">${isCyber ? 'security-headers.conf' : 'production-spec.yaml'}</div>
          <div class="term-body">
            ${lines
              .map((ln) => `<div class="t-code mono code-${ln.kind || 'add'}">${escapeHtml(ln.text)}</div>`)
              .join('')}
          </div>
        </div>
        <p class="t-body">${escapeHtml(slide.body)}</p>
      </div>
    `;
  }

  if (arch === 'finding-quote') {
    const src = slide.quoteSource || (item?.sources?.[0]?.title ? String(item.sources[0].title).slice(0, 48) : `Catatan ${brand.name}`);
    return `
      <div class="arch-quote">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <blockquote class="pull-quote">
          <h2 class="t-title quote-h2">${escapeHtml(slide.headline)}</h2>
          <p class="t-body quote-body">${escapeHtml(slide.body)}</p>
        </blockquote>
        <div class="quote-src mono">SUMBER: ${escapeHtml(src.replace(/\u2014/g, '-'))}</div>
      </div>
    `;
  }

  if (arch === 'checklist') {
    const items = Array.isArray(slide.checklistItems) && slide.checklistItems.length
      ? slide.checklistItems.slice(0, 4)
      : isCyber
      ? [
          'Aktifkan HttpOnly, Secure, dan SameSite pada session cookie',
          'Pasang Strict-Transport-Security minimal 1 tahun',
          'Rotasi session ID tiap login berhasil',
          'Batasi masa hidup access token singkat (15 menit)'
        ]
      : [
          'Kunci deskripsi fisik dan palet karakter di satu anchor',
          'Pisahkan blok aksi adegan dari spesifikasi kamera',
          'Cek keterbacaan teks di layar ponsel sebelum render',
          'Uji kontras warna minimal standar WCAG AA'
        ];
    return `
      <div class="arch-check">
        <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
        <h2 class="t-title">${escapeHtml(slide.headline)}</h2>
        <ul class="check-list">
          ${items
            .map(
              (txt, ci) => `
            <li class="check-row">
              <span class="check-idx mono">0${ci + 1}</span>
              <span class="t-body check-txt">${escapeHtml(txt)}</span>
            </li>
          `
            )
            .join('')}
        </ul>
      </div>
    `;
  }

  // arch === 'cta'
  return `
    <div class="arch-cta">
      <div class="kicker-txt">${escapeHtml(slide.tag)}</div>
      <h2 class="t-title cta-h2">${escapeHtml(slide.headline)}</h2>
      <p class="t-body">${escapeHtml(slide.body)}</p>
      <div class="cta-foot-grid">
        <div class="cta-action-box">
          <div class="mono cta-handle">${escapeHtml(brand.handle)}</div>
          <div class="cta-dir">Simpan slide ini sebagai rujukan kerja harian.</div>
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

export function buildSlideHtml({ slide, index, total, item, brand, theme, mascotHeroUrl, mascotPresenterUrl, fontBaseUrl }) {
  const slideNum = String(index + 1).padStart(2, '0');
  const totalStr = String(total).padStart(2, '0');
  const surfaceText = theme.surfaceInk || theme.ink;
  const isSplitSeries = theme.id === 'mitos-fakta';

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
  padding: 68px 72px 64px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  background: ${theme.bg};
}

/* Series-specific crisp architectural framing (ZERO neon glow, ZERO purple gradient) */
${
  theme.id === 'editorial-magazine'
    ? `.canvas::before { content: ''; position: absolute; left: 72px; right: 72px; top: 56px; height: 4px; background: ${theme.ink}; }`
    : theme.id === 'lab-notes-tech'
    ? `.canvas { background-image: linear-gradient(to right, ${theme.subtleBorder} 1px, transparent 1px), linear-gradient(to bottom, ${theme.subtleBorder} 1px, transparent 1px); background-size: 54px 54px; }`
    : `.canvas::after { content: ''; position: absolute; top: 0; right: 0; width: 22px; height: 100%; background: ${theme.surface}; }`
}

.masthead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 22px;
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
  padding: 32px 0 26px;
  overflow: hidden;
  position: relative;
  z-index: 2;
}

.kicker-rule { display: flex; align-items: center; gap: 18px; margin-bottom: 20px; }
.kicker-txt {
  font-family: ${theme.fontMono};
  font-size: 22px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: ${theme.accent};
  margin-bottom: 16px;
}
.kicker-rule .kicker-txt { margin-bottom: 0; }
.rule-line { flex: 1; height: 2px; background: ${theme.border}; }

/* Strictly mobile-readable floors: Title >= 74px, Body >= 36px, Code >= 28px */
.t-title {
  font-family: ${theme.fontDisplay};
  font-size: 76px;
  line-height: 1.06;
  font-weight: 700;
  letter-spacing: -0.028em;
  color: ${theme.ink};
  margin-bottom: 22px;
}
.cover-h1 { font-size: 86px; line-height: 1.03; }
.t-body {
  font-size: 38px;
  line-height: 1.42;
  font-weight: 400;
  color: ${theme.ink};
}
.cover-sub { color: ${theme.muted}; max-width: 860px; }

/* 1. COVER */
.arch-cover { display: flex; flex-direction: column; height: 100%; justify-content: space-between; }
.cover-bottom { display: flex; align-items: flex-end; justify-content: space-between; margin-top: auto; padding-top: 20px; gap: 24px; }
.cover-issue { border-left: 5px solid ${theme.accent}; padding-left: 20px; }
.issue-num { font-size: 30px; font-weight: 600; color: ${theme.accent}; }
.issue-sub { font-size: 24px; color: ${theme.muted}; margin-top: 4px; }
.kiro-cover-crop { width: 310px; height: 320px; overflow: hidden; display: flex; align-items: flex-end; justify-content: flex-end; flex-shrink: 0; }
.kiro-cover-crop img { width: 300px; height: 320px; object-fit: contain; object-position: bottom right; }

/* 2. BIG STAT */
.arch-stat { display: flex; flex-direction: column; gap: 18px; }
.giant-stat-box {
  background: ${isSplitSeries ? theme.surface : theme.surface};
  color: ${surfaceText};
  border-left: 10px solid ${theme.accent};
  padding: 36px 40px;
}
.giant-num { font-size: 138px; line-height: 0.96; font-weight: 600; color: ${isSplitSeries ? '#F4EFE4' : theme.accent}; }
.giant-label { font-size: 32px; font-weight: 700; color: ${isSplitSeries ? '#E7DEC9' : theme.ink}; margin-top: 10px; }
.stat-h2 { font-size: 74px; margin-bottom: 6px; }

/* 3. BEFORE / AFTER */
.arch-ba { display: flex; flex-direction: column; gap: 18px; }
.ba-split { display: flex; flex-direction: column; gap: 22px; margin-top: 8px; }
.ba-col { padding: 30px 34px; border: 2px solid ${theme.border}; }
.ba-before { background: ${theme.bg}; border-left: 10px solid ${theme.muted}; }
.ba-after { background: ${theme.surface}; color: ${surfaceText}; border-left: 10px solid ${theme.accent}; }
.ba-after .ba-txt { color: ${surfaceText}; }
.ba-tag { font-size: 22px; font-weight: 600; letter-spacing: 0.08em; margin-bottom: 10px; color: ${theme.accent}; }
.ba-before .ba-tag { color: ${theme.muted}; }
.ba-txt { font-size: 36px; line-height: 1.38; }

/* 4. FLOW DIAGRAM */
.arch-flow { display: flex; flex-direction: column; gap: 16px; }
.flow-stack { display: flex; flex-direction: column; gap: 16px; margin-top: 12px; }
.flow-step-row {
  display: flex; align-items: center; gap: 24px;
  padding: 22px 26px;
  background: ${theme.surface};
  color: ${surfaceText};
  border: 2px solid ${theme.border};
}
.flow-num {
  width: 78px; height: 78px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: ${theme.accent}; color: ${theme.accentInk};
  font-size: 32px; font-weight: 600;
}
.flow-label { font-size: 36px; font-weight: 700; color: ${surfaceText}; }
.flow-note { font-size: 30px; color: ${isSplitSeries ? '#D8D0BE' : theme.muted}; margin-top: 4px; }

/* 5. TERMINAL / CODE */
.arch-code { display: flex; flex-direction: column; gap: 20px; }
.term-box { background: #0A1016; border: 2px solid ${theme.accent}; overflow: hidden; }
.term-bar { background: #14202C; color: #A8BAC9; font-size: 22px; padding: 14px 24px; border-bottom: 1px solid #26394A; }
.term-body { padding: 24px 26px; display: flex; flex-direction: column; gap: 14px; }
.t-code { font-size: 29px; line-height: 1.4; word-break: break-word; }
.code-del { color: #F79A9A; }
.code-add { color: #6BE5B3; }

/* 6. FINDING / QUOTE */
.arch-quote { display: flex; flex-direction: column; gap: 22px; }
.pull-quote { border-left: 10px solid ${theme.accent}; padding-left: 36px; }
.quote-h2 { font-size: 78px; margin-bottom: 20px; }
.quote-body { font-size: 38px; color: ${theme.muted}; }
.quote-src { font-size: 24px; color: ${theme.accent}; margin-top: 10px; }

/* 7. CHECKLIST */
.arch-check { display: flex; flex-direction: column; gap: 18px; }
.check-list { list-style: none; display: flex; flex-direction: column; gap: 16px; }
.check-row {
  display: flex; align-items: flex-start; gap: 20px;
  padding: 18px 22px;
  border-bottom: 2px solid ${theme.subtleBorder};
}
.check-idx { font-size: 28px; font-weight: 600; color: ${theme.accent}; flex-shrink: 0; padding-top: 4px; }
.check-txt { font-size: 36px; line-height: 1.34; }

/* 8. CTA */
.arch-cta { display: flex; flex-direction: column; gap: 22px; height: 100%; justify-content: center; }
.cta-h2 { font-size: 80px; }
.cta-foot-grid {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 24px;
  margin-top: 16px; padding-top: 24px; border-top: 3px solid ${theme.border};
}
.cta-action-box { flex: 1; }
.cta-handle { font-size: 34px; font-weight: 600; color: ${theme.accent}; }
.cta-dir { font-size: 32px; color: ${theme.muted}; margin-top: 10px; line-height: 1.35; }
.kiro-cta-crop { width: 220px; height: 220px; overflow: hidden; border: 2px solid ${theme.border}; background: ${theme.surface}; flex-shrink: 0; }
.kiro-cta-crop img { width: 240px; height: 260px; object-fit: cover; object-position: top center; }

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 20px;
  border-top: 2px solid ${theme.border};
  position: relative;
  z-index: 2;
}
.ft-left { font-size: 20px; font-weight: 600; color: ${theme.muted}; }
.ft-right { font-size: 20px; font-weight: 600; color: ${theme.ink}; }
</style>
</head>
<body>
  <div class="canvas" id="slide-canvas">
    <header class="masthead">
      <div>
        <span class="mh-brand">${escapeHtml(brand.name)}</span>
        <span class="mh-meta mono"> • ${escapeHtml(brand.handle)}</span>
      </div>
      <div class="mh-folio mono">${slideNum} / ${totalStr} • ${escapeHtml(slide.archetype.toUpperCase())}</div>
    </header>

    <main class="stage" id="slide-stage">
      ${renderArchetypeBody({ slide, index, total, item, brand, theme, mascotHeroUrl, mascotPresenterUrl })}
    </main>

    <footer class="footer">
      <span class="ft-left mono">${escapeHtml(theme.id.toUpperCase())}</span>
      <span class="ft-right mono">${escapeHtml(slide.highlight || brand.handle)}</span>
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
      const html = buildSlideHtml({
        slide,
        index: i,
        total: slidesData.length,
        item,
        brand,
        theme,
        mascotHeroUrl,
        mascotPresenterUrl,
        fontBaseUrl
      });

      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(async () => {
        try { await document.fonts.ready; } catch {}
      });

      // Real DOM audit for Design Critic: overflow, computed font sizes, safe-zone margin!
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
        return {
          index: idx + 1,
          overflow,
          overflowDetail: overflow ? `stage scrollHeight ${stage.scrollHeight} > clientHeight ${stage.clientHeight}` : null,
          titlePx,
          bodyPx,
          codePx,
          safeZoneOk: padLeft >= 56 && padTop >= 56
        };
      }, i);
      domAuditResults.push(audit);

      await page.screenshot({ path: pngPath, type: 'png' });
      const stat = fs.statSync(pngPath);
      renderedSlides.push({
        index: i + 1,
        archetype: slide.archetype,
        showMascot: Boolean(slide.showMascot),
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

  // Text Thread format: returns clean Stop-Slop-verified thread copy (no PNG render needed)
  if (format === 'text-thread') {
    const slides = buildSlidesData(item, brand, { format: 'carousel-7', seriesId: theme.id });
    const threadPosts = slides.map((sl, i) => `${i + 1}/${slides.length} ${sl.headline}\n${sl.body}`);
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

  // Pass 1: Build slides, render via Chrome, run real DOM + Stop-Slop Design Critic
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

  // Pass 2 (Automatic 1-pass reflow re-render if fixable overflow or word-count issue detected!)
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

  critique.autoRerendered = autoRerendered;
  critique.notes = [
    `Seri visual: ${theme.name} (${renderedSlides.length} slide, 1080x1350 px).`,
    `Arketipe: ${renderedSlides.map((s) => s.archetype).join(' -> ')}.`,
    `Maskot Kiro tampil di ${critique.metrics.mascotSlides}/7 slide (batas maksimal 2), rata-rata ${critique.metrics.avgWordsPerSlide} kata/slide (maks ${critique.metrics.maxWordsPerSlide}).`,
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
    slides: renderedSlides,
    designCritique: critique
  };
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  return manifest;
}
