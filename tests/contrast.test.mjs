import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN_DIVISIONS, SEMANTIC_STATUS_COLORS, contrastRatio } from '../server/designTokens.mjs';

test('Every division uses at most 5 core colors and meets WCAG 2.1 AA (>= 4.5:1) on all text/background pairs', () => {
  for (const [id, div] of Object.entries(DESIGN_DIVISIONS)) {
    const coreCount = Object.keys(div.colors).length;
    assert.ok(coreCount <= 5, `${id} exceeds max 5 core colors (${coreCount})`);

    const pairs = [
      ['ink on bg', div.colors.ink, div.colors.bg, 4.5],
      ['ink on surface', div.colors.ink, div.colors.surface, 4.5],
      ['muted on bg', div.colors.muted, div.colors.bg, 4.5],
      ['muted on surface', div.colors.muted, div.colors.surface, 4.5],
      ['accent on bg', div.colors.accent, div.colors.bg, 4.5],
      ['accent on surface', div.colors.accent, div.colors.surface, 4.5],
      ['accentInk on accent button', div.accentInk, div.colors.accent, 4.5]
    ];

    for (const [label, fg, bg, minRatio] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(
        ratio >= minRatio,
        `[${id}] ${label} (${fg} on ${bg}) contrast ${ratio}:1 < WCAG AA ${minRatio}:1`
      );
    }
  }
});

test('Semantic status indicators (RAM warn/danger, SOC status, Ledger gain/loss) meet WCAG 2.1 AA', () => {
  for (const mode of ['light', 'dark']) {
    const pal = SEMANTIC_STATUS_COLORS[mode];
    for (const key of ['ok', 'warn', 'danger', 'info']) {
      const ratio = contrastRatio(pal[key], pal.surface);
      assert.ok(
        ratio >= 4.5,
        `[status:${mode}] ${key} (${pal[key]} on ${pal.surface}) contrast ${ratio}:1 < 4.5:1`
      );
    }
  }
});

test('Self-hosted fonts exist in public/fonts and index.html does not load Google Fonts CDN', () => {
  const fontsDir = path.join('D:\\ai-studio-hq-app', 'public', 'fonts');
  assert.ok(fs.existsSync(fontsDir), 'public/fonts directory must exist');
  const woff2 = fs.readdirSync(fontsDir).filter((f) => f.endsWith('.woff2'));
  assert.ok(woff2.length >= 6, `Expected >=6 self-hosted .woff2 files in public/fonts, found ${woff2.length}`);

  const html = fs.readFileSync(path.join('D:\\ai-studio-hq-app', 'public', 'index.html'), 'utf8');
  assert.equal(html.includes('fonts.googleapis.com'), false, 'index.html must NOT load external Google Fonts CDN');
  assert.equal(html.includes('/tokens.css'), true, 'index.html must load /tokens.css');
});
