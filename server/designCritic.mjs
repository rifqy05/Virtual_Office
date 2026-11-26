/**
 * Automated Sosmed Design Critic (Fase 4).
 * Audits rendered 1080x1350 carousel slides for:
 *  - Real DOM text overflow & clipping (via playwright-core / Chrome)
 *  - Mobile readability minimum font sizes (title >= 72px, body >= 36px, code >= 28px)
 *  - WCAG 2.1 AA contrast (>= 4.5:1) on series palette text/bg pairs
 *  - Archetype variety (never >2 consecutive slides with the same archetype)
 *  - Mascot Kiro cap (<= 2 slides out of 7)
 *  - Stop-Slop Copy Linter compliance (<= 35 words/slide, zero AI slop)
 *  - Whitespace & Safe Zone margin discipline
 */

import { contrastRatio } from './designTokens.mjs';
import { lintSosmedContent, countWords } from './copyLinter.mjs';

export function checkArchetypeDiversity(archetypes = []) {
  const issues = [];
  let streak = 1;
  for (let i = 1; i < archetypes.length; i++) {
    if (archetypes[i] === archetypes[i - 1]) {
      streak++;
      if (streak > 2) {
        issues.push({
          code: 'LAYOUT_REPETITION',
          slideIndex: i + 1,
          message: `Lebih dari 2 slide berurutan memakai arketipe "${archetypes[i]}" (Slide ${i - 1}–${i + 1}).`
        });
      }
    } else {
      streak = 1;
    }
  }
  return issues;
}

export function evaluateSlidesDesign({
  slidesData = [],
  seriesTheme,
  domAuditResults = [],
  itemCopy = {},
  mascotSlideIndices = []
}) {
  const issues = [];
  const fixes = [];

  // 1. WCAG AA Contrast Check on Series Palette
  const pairs = [
    ['ink/bg', seriesTheme.ink, seriesTheme.bg],
    ['surfaceInk/surface', seriesTheme.surfaceInk || seriesTheme.ink, seriesTheme.surface],
    ['muted/bg', seriesTheme.muted, seriesTheme.bg],
    ['accentInk/accent', seriesTheme.accentInk, seriesTheme.accent]
  ];
  const contrastReport = {};
  for (const [name, fg, bg] of pairs) {
    const ratio = Number(contrastRatio(fg, bg).toFixed(2));
    contrastReport[name] = ratio;
    if (ratio < 4.5) {
      issues.push({
        code: 'CONTRAST_FAIL',
        message: `Kontras palet seri "${seriesTheme.id}" (${name}) hanya ${ratio}:1 (minimal WCAG AA 4.5:1).`
      });
      fixes.push('Naikkan kontras warna teks/aksen seri minimal 4.5:1.');
    }
  }

  // 2. Archetype variety check (never >2 consecutive identical archetypes)
  const archIssues = checkArchetypeDiversity(slidesData.map((s) => s.archetype || 'content'));
  issues.push(...archIssues);
  if (archIssues.length) fixes.push('Variasikan arketipe slide agar tidak lebih dari 2 berurutan sama.');

  // 3. Mascot Kiro cap (<= 2 of 7 slides)
  if (mascotSlideIndices.length > 2) {
    issues.push({
      code: 'MASCOT_OVERUSE',
      message: `Maskot Kiro muncul di ${mascotSlideIndices.length} slide (maksimal 2 dari 7 slide dengan crop berbeda).`
    });
    fixes.push('Batasi maskot Kiro maksimal di 2 slide (misalnya Cover dan CTA).');
  }

  // 4. Stop-Slop Copy Linter & word count
  const copyLint = lintSosmedContent({
    hook: itemCopy.hook || '',
    body: itemCopy.body || '',
    cta: itemCopy.cta || '',
    slides: slidesData,
    maxWordsPerSlide: 35
  });
  for (const v of copyLint.violations) {
    issues.push({ code: v.code, message: v.message });
    if (v.code === 'TOO_MANY_WORDS') fixes.push(`Padatkan ${v.location} menjadi <= 35 kata.`);
  }

  // 5. Real DOM Audit (overflow, font sizes, whitespace & safe-zone margins)
  let overflowCount = 0;
  let fontViolations = 0;
  for (const dom of domAuditResults || []) {
    if (dom.overflow) {
      overflowCount++;
      issues.push({
        code: 'TEXT_OVERFLOW',
        slideIndex: dom.index,
        message: `Slide 0${dom.index} mengalami overflow teks/kontainer (${dom.overflowDetail || 'tinggi melebihi batas'}).`
      });
      fixes.push(`Padatkan teks atau kurangi padding pada Slide 0${dom.index} lalu render ulang.`);
    }
    if (dom.titlePx != null && dom.titlePx < 72) {
      fontViolations++;
      issues.push({
        code: 'FONT_TITLE_SMALL',
        slideIndex: dom.index,
        message: `Ukuran judul Slide 0${dom.index} hanya ${dom.titlePx}px (minimal 72px untuk keterbacaan ponsel).`
      });
    }
    if (dom.bodyPx != null && dom.bodyPx < 36) {
      fontViolations++;
      issues.push({
        code: 'FONT_BODY_SMALL',
        slideIndex: dom.index,
        message: `Ukuran isi Slide 0${dom.index} hanya ${dom.bodyPx}px (minimal 36px).`
      });
    }
    if (dom.codePx != null && dom.codePx < 28) {
      fontViolations++;
      issues.push({
        code: 'FONT_CODE_SMALL',
        slideIndex: dom.index,
        message: `Ukuran kode Slide 0${dom.index} hanya ${dom.codePx}px (minimal 28px).`
      });
    }
    if (dom.safeZoneOk === false) {
      issues.push({
        code: 'SAFE_ZONE_BREACH',
        slideIndex: dom.index,
        message: `Slide 0${dom.index} terlalu dekat tepi kanvas (< 56px margin aman).`
      });
    }
    if (dom.leakedInternalLabel) {
      issues.push({
        code: 'INTERNAL_LABEL_LEAK',
        slideIndex: dom.index,
        message: `Slide 0${dom.index} mencetak label teknis internal sistem di PNG publik.`
      });
    }
  }

  const wordCounts = slidesData.map((s) => countWords(`${s.headline || ''} ${s.body || ''}`));
  const avgWords = wordCounts.length ? Math.round(wordCounts.reduce((a, b) => a + b, 0) / wordCounts.length) : 0;
  const maxWords = wordCounts.length ? Math.max(...wordCounts) : 0;

  const deduction =
    overflowCount * 14 +
    fontViolations * 10 +
    archIssues.length * 10 +
    copyLint.violations.length * 6 +
    (mascotSlideIndices.length > 2 ? 12 : 0);
  const score = Math.max(0, Math.min(100, 100 - deduction));
  const fixable = issues.some((i) => ['TEXT_OVERFLOW', 'TOO_MANY_WORDS'].includes(i.code));

  return {
    reviewer: 'Kritikus Desain Otomatis + Stop-Slop Linter',
    checkedAt: new Date().toISOString(),
    pass: issues.length === 0,
    fixable,
    score,
    verdict:
      issues.length === 0
        ? 'Lulus Audit Desain & Anti-Slop (1080x1350 Siap Tayang)'
        : `Perlu Perbaikan (${issues.length} temuan)`,
    metrics: {
      resolution: '1080 x 1350 px (4:5)',
      series: seriesTheme.id,
      slideCount: slidesData.length,
      avgWordsPerSlide: avgWords,
      maxWordsPerSlide: maxWords,
      mascotSlides: mascotSlideIndices.length,
      overflowSlides: overflowCount,
      contrastReport
    },
    issues,
    fixes: [...new Set(fixes)],
    copyLint
  };
}
