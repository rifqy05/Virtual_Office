import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { lintSosmedContent, lintHookSpecificity, tightenSlideCopy } from '../server/copyLinter.mjs';
import { checkArchetypeDiversity, evaluateSlidesDesign } from '../server/designCritic.mjs';
import { SERIES_THEMES, assignSlideArchetypes, SLIDE_ARCHETYPES, buildSlideHtml } from '../server/carouselRenderer.mjs';
import { composeSosmedItem, generateHookOptions, buildMultiPlatformCopy } from '../server/sosmedStudio.mjs';
import { BRANDS } from '../server/catalog.mjs';

test('Stop-Slop Copy Linter catches em dash, bukan-X-tapi-Y, fluff openings, quote closings, weak hooks, and >35 word slides', () => {
  const bad = lintSosmedContent({
    hook: 'Di era digital saat ini, pernahkah kamu bertanya soal keamanan?',
    body: 'Keamanan web bukan soal alat mahal, melainkan kebiasaan kecil setiap hari. Pertama cek server. Kedua cek user. Ketiga cek log.',
    cta: 'Ingatlah bahwa masa depan adalah milik mereka yang bersiap — mulai sekarang!',
    slides: [
      {
        headline: 'Judul yang sangat panjang sekali untuk satu slide',
        body: 'Kata satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas dua belas tiga belas empat belas lima belas enam belas tujuh belas delapan belas sembilan belas dua puluh dua puluh satu dua puluh dua dua puluh tiga dua puluh empat dua puluh lima dua puluh enam dua puluh tujuh dua puluh delapan.'
      }
    ]
  });

  assert.equal(bad.pass, false);
  const codes = new Set(bad.violations.map((v) => v.code));
  assert.ok(codes.has('EM_DASH'), 'Must catch em dash');
  assert.ok(codes.has('NOT_X_BUT_Y'), 'Must catch bukan X, melainkan Y');
  assert.ok(codes.has('FLUFF_OPENING'), 'Must catch fluffy opening');
  assert.ok(codes.has('SYMMETRICAL_THREE_SLOP'), 'Must catch Pertama/Kedua/Ketiga boilerplate');
  assert.ok(codes.has('QUOTE_CLOSING'), 'Must catch quote-like motivational closing');
  assert.ok(codes.has('WEAK_HOOK'), 'Must catch generic rhetorical hook lacking concrete details');
  assert.ok(codes.has('TOO_MANY_WORDS'), 'Must catch >35 words per slide');
});

test('Stop-Slop Copy Linter passes crisp concrete Indonesian copy', () => {
  const good = lintSosmedContent({
    hook: '1 baris header HSTS memblokir serangan SSL downgrade di Wi-Fi publik dalam 0,1 detik.',
    body: 'Browser langsung memaksa koneksi HTTPS sejak request pertama sehingga session cookie tidak pernah lewat jalur polos.',
    cta: 'Tambahkan header Strict-Transport-Security di Nginx lalu uji ulang domain kamu.',
    slides: [
      { headline: '1 Baris Header Tutup Celah Wi-Fi', body: 'HTTPS biasa tetap rentan downgrade jika request awal masih HTTP.' },
      { headline: 'Aktifkan Flag HttpOnly dan Secure', body: 'Script XSS gagal membaca document.cookie saat kedua flag ini terpasang.' }
    ]
  });

  assert.equal(good.pass, true, `Expected clean copy to pass, got: ${JSON.stringify(good.violations)}`);
  assert.equal(good.score, 100);
  assert.ok(lintHookSpecificity('Password 20 karakter + 2FA tetap bocor dalam 1 detik jika session cookie dicuri.').length === 0);
  assert.ok(tightenSlideCopy('Satu dua tiga — empat lima enam tujuh delapan sembilan sepuluh', 6).split(' ').length <= 6);
});

test('Carousel renderer exposes 8 distinct archetypes, 3 WCAG-AA visual series, never >2 consecutive duplicates, and caps Kiro <= 2 slides', () => {
  assert.equal(SLIDE_ARCHETYPES.length, 8);
  assert.equal(Object.keys(SERIES_THEMES).length, 3);

  const sampleSlides = Array.from({ length: 7 }, (_, i) => ({
    tag: `SLIDE 0${i + 1}`,
    headline: `Langkah Konkret 0${i + 1}`,
    body: 'Penjelasan ringkas dan padat untuk satu ide per slide.',
    archetype: i === 2 ? 'terminal-code' : undefined
  }));
  const assigned = assignSlideArchetypes(sampleSlides, 'lab-notes-tech');
  assert.equal(assigned[0].archetype, 'cover');
  assert.equal(assigned[6].archetype, 'cta');
  assert.equal(checkArchetypeDiversity(assigned.map((s) => s.archetype)).length, 0);

  const mascotCount = assigned.filter((s) => s.showMascot).length;
  assert.ok(mascotCount <= 2, `Mascot Kiro must appear on <= 2 slides, got ${mascotCount}`);

  // All 3 visual series must pass Design Critic WCAG AA contrast check
  for (const theme of Object.values(SERIES_THEMES)) {
    const evalRes = evaluateSlidesDesign({
      slidesData: assigned,
      seriesTheme: theme,
      domAuditResults: assigned.map((_, i) => ({ index: i + 1, overflow: false, titlePx: 78, bodyPx: 38, codePx: 30, safeZoneOk: true })),
      mascotSlideIndices: assigned.map((s, i) => (s.showMascot ? i : -1)).filter((i) => i >= 0)
    });
    assert.equal(evalRes.pass, true, `Series ${theme.id} failed Design Critic: ${JSON.stringify(evalRes.issues)}`);
  }
});

test('Sosmed Studio v2 generates 3 clean Hook A/B/C angles, multi-platform copy, UTM link, distinct cover structures, and leaks zero internal labels', () => {
  const composed = composeSosmedItem({
    title: 'Kenapa 90% Website UMKM Gagal di Header HSTS',
    notes: 'Banyak situs sudah pasang SSL gratis tapi belum mengaktifkan Strict-Transport-Security.\nPenyerang di Wi-Fi publik masih bisa melakukan SSL strip pada request pertama.\nSatu baris konfigurasi Nginx menutup celah downgrade tersebut.',
    brandId: 'cyberbyte',
    series: 'lab-notes-tech',
    format: 'carousel-7',
    statValue: '90%',
    statLabel: 'Situs uji tanpa HSTS aktif'
  });

  assert.equal(composed.status, 'butuh-lu');
  assert.equal(composed.hookOptions.length, 3);
  assert.ok(composed.captions.igTiktok.includes('utm_source=instagram'));
  assert.ok(composed.captions.linkedin.length > 60);
  assert.ok(composed.carousel.threadPosts.length >= 5);
  assert.ok(!composed.title.includes('\u2014'));

  const lint = lintSosmedContent({
    hook: composed.script.hook,
    body: composed.script.body,
    cta: composed.script.cta,
    slides: composed.script.slides
  });
  assert.equal(lint.pass, true, `Composed item must pass Stop-Slop linter: ${JSON.stringify(lint.violations)}`);

  // Verify 3 cover layouts are structurally distinct and zero internal system labels leak into HTML
  const coverClasses = [];
  for (const seriesId of ['editorial-magazine', 'lab-notes-tech', 'mitos-fakta']) {
    const theme = SERIES_THEMES[seriesId];
    const html = buildSlideHtml({
      slide: { ...composed.script.slides[0], archetype: 'cover', showMascot: true },
      index: 0,
      total: 7,
      item: composed,
      brand: BRANDS.cyberbyte,
      theme,
      mascotHeroUrl: null,
      mascotPresenterUrl: null,
      fontBaseUrl: 'http://127.0.0.1:0',
      mediaDataUrl: null
    });
    assert.ok(!html.includes('EDITORIAL-MAGAZINE'), 'Must not leak EDITORIAL-MAGAZINE');
    assert.ok(!html.includes('LAB-NOTES-TECH'), 'Must not leak LAB-NOTES-TECH');
    assert.ok(!html.includes('MITOS-FAKTA'), 'Must not leak MITOS-FAKTA');
    assert.ok(!html.includes('• COVER'), 'Must not leak internal COVER label');
    const cls = html.match(/class="arch-cover-[a-z]+"/)?.[0];
    assert.ok(cls, `Expected distinct cover class for ${seriesId}`);
    coverClasses.push(cls);
  }
  assert.equal(new Set(coverClasses).size, 3, `Expected 3 structurally distinct cover classes, got: ${coverClasses}`);

  // Design critic must catch leaked internal label
  const leakEval = evaluateSlidesDesign({
    slidesData: [{ archetype: 'cover', headline: 'Judul', body: 'Isi ringkas 1 detik.' }],
    seriesTheme: SERIES_THEMES['editorial-magazine'],
    domAuditResults: [{ index: 1, overflow: false, titlePx: 78, bodyPx: 38, safeZoneOk: true, leakedInternalLabel: true }],
    mascotSlideIndices: [0]
  });
  assert.equal(leakEval.pass, false);
  assert.ok(leakEval.issues.some((i) => i.code === 'INTERNAL_LABEL_LEAK'));
});
