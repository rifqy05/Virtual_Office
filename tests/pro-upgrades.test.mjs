import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tightenSlideCopy, lintSosmedContent } from '../server/copyLinter.mjs';
import { repurposeAnimasiToSosmed } from '../server/sosmedStudio.mjs';
import { buildSlideHtml, SERIES_THEMES } from '../server/carouselRenderer.mjs';
import { generateMotionFilmHtml } from '../server/motionEngine.mjs';
import { capturePassiveHttpEvidence } from '../server/bugBountyToolkit.mjs';
import { hasConcreteEvidence, buildPlatformReportMarkdown } from '../server/socNotebook.mjs';
import { listCuratedSkills } from '../server/skillRegistry.mjs';

test('tightenSlideCopy strips dangling prepositions and preserves question mark on headlines', () => {
  const h1 = tightenSlideCopy('Pasang Flag HttpOnly dan HSTS di server produksi sekarang', 6, { isHeadline: true });
  assert.ok(!/\b(?:di|dan|yang|untuk|&)\.?$/i.test(h1), `Should not end on dangling word: "${h1}"`);
  assert.ok(!h1.endsWith('.'), `Headline should not end with period: "${h1}"`);

  const h2 = tightenSlideCopy('Kenapa Hewan Laut Dalam Bisa Menyala Terang Tanpa Panas?', 7, { isHeadline: true });
  assert.ok(h2.endsWith('?'), `Question headline should keep ?: "${h2}"`);

  const h3 = tightenSlideCopy('03. SEBELUM & SESUDAH', 3, { isHeadline: true });
  assert.ok(!h3.endsWith('&') && !h3.endsWith('&.'), `Should not end on &: "${h3}"`);
});

test('lintSosmedContent flags RAW_ENGLISH_LEAK and TRUNCATED_HEADLINE', () => {
  const res = lintSosmedContent({
    hook: 'Di kedalaman 4.000 meter efisiensi cahaya dingin mencapai 98%.',
    slides: [
      {
        headline: 'Pasang Flag HttpOnly dan HSTS di.',
        body: 'Bioluminescence is the production of light by an organism as the result of a chemiluminescence.'
      }
    ]
  });
  assert.equal(res.pass, false);
  const codes = res.violations.map((v) => v.code);
  assert.ok(codes.includes('TRUNCATED_HEADLINE'), `Expected TRUNCATED_HEADLINE in ${codes}`);
  assert.ok(codes.includes('RAW_ENGLISH_LEAK'), `Expected RAW_ENGLISH_LEAK in ${codes}`);
});

test('repurposeAnimasiToSosmed filters raw English summary & prefers Indonesian VO + 3D keyframes', () => {
  const animItem = {
    id: 'anim-brief-deep-sea-bioluminescence-chemistry',
    title: 'Kenapa Hewan Laut Dalam Bisa Menyala Terang Tanpa Panas?',
    brandId: 'aicraft',
    topicArea: 'Science & Technology',
    summary: 'Bioluminescence is the production of light by an organism as the result of a chemiluminescence.',
    animationPack: {
      scenes: [
        { vo: 'Di kedalaman empat ribu meter tanpa matahari, ikan laut dalam menyalakan lampu dingin dengan efisiensi 98%.' },
        { vo: 'Organ mikroskopis fotopor memicu reaksi molekul luciferin bersama enzim luciferase dan oksigen.' },
        { vo: 'Reaksi kimia dingin ini memancarkan foton biru 470 nanometer tanpa membuang panas.' }
      ]
    }
  };
  const draft = repurposeAnimasiToSosmed(animItem);
  assert.ok(!/is the production of/i.test(draft.summary), 'Raw English Wikipedia sentence must NOT leak into summary');
  assert.ok(!/is the production of/i.test(draft.script.hook), 'Raw English must NOT leak into hook');
  const slide2 = draft.script.slides[1];
  assert.ok(!/science & technology/i.test(String(slide2.statLabel || '')), 'Raw English topicArea must be localized');
  assert.ok(draft.script.slides[0].imageUrl?.includes('/assets/cinema/'), `Should pick 3D diorama keyframe first: ${draft.script.slides[0].imageUrl}`);
});

test('buildSlideHtml renders Full-Bleed Editorial Poster with typographic arrow when cover has media', () => {
  const html = buildSlideHtml({
    slide: {
      archetype: 'cover',
      tag: 'AI CRAFT STUDIO',
      headline: 'Kenapa Hewan Laut Dalam Menyala?',
      body: 'Efisiensi cahaya dingin mencapai 98% pada kedalaman 4.000 meter.',
      showMascot: true
    },
    index: 0,
    total: 7,
    item: { id: 'test-fb', title: 'Bioluminescence' },
    brand: { id: 'aicraft', name: 'AI Craft Studio', handle: '@aicraft.studio' },
    theme: SERIES_THEMES['editorial-magazine'],
    mascotHeroUrl: null,
    mascotPresenterUrl: null,
    fontBaseUrl: 'http://127.0.0.1:4173/fonts',
    mediaDataUrl: 'data:image/png;base64,iVBORw0KGgo='
  });
  assert.ok(html.includes('is-fullbleed-poster'), 'Cover with media must activate full-bleed poster class');
  assert.ok(html.includes('fb-bg-photo'), 'Cover with media must render edge-to-edge background photo');
  assert.ok(html.includes('Geser 01/07 →'), 'Footer should use clean typographic arrow');
  assert.ok(!html.includes('Geser 01/07 ->'), 'Footer must NOT use ASCII -> arrow');
});

test('generateMotionFilmHtml includes upright LH2, 5 bioluminescence stages, Multi-Plate 3D & subtitleChunks', () => {
  const html = generateMotionFilmHtml({
    item: { id: 'anim-brief-deep-sea-bioluminescence-chemistry', title: 'Bioluminesensi Laut Dalam' },
    timeline: {
      totalDuration: 58,
      scenes: [{ start: 0, end: 58, vo: 'Tes narasi Indonesia.' }],
      words: [],
      subtitleChunks: [{ start: 0.4, end: 2.1, text: 'Di kedalaman empat ribu meter.' }]
    },
    styleSlug: 'flat-space-explainer',
    sourceCitation: 'Sumber: OpenAlex'
  });
  assert.ok(html.includes('ORGAN FOTOPOR MIKROSKOPIS'), 'Stage 2 photophore cutaway should exist');
  assert.ok(html.includes('INSPIRASI LAMPU BIO TANPA LISTRIK'), 'Stage 6 bio-lamp finale should exist');
  assert.ok(html.includes('ZERO upside-down rotation'), 'LH2 label must stay upright outside hexagon rotation');
  assert.ok(html.includes('CFG.subtitleChunks'), 'Motion engine must render sentence-aware subtitleChunks');
  assert.ok(html.includes('PLATE_IMGS'), 'Hybrid 3D must support Multi-Plate 3D Cinema');
});

test('capturePassiveHttpEvidence enforces Scope Guard, Anti-SSRF & Verification Gate cleanly', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'soc-ev-'));
  const wsFile = path.join(tmpDir, 'ws.json');
  const logFile = path.join(tmpDir, 'audit.jsonl');

  // 1. SSRF loopback MUST be blocked
  await assert.rejects(
    () => capturePassiveHttpEvidence('http://127.0.0.1/admin', { workspaceFile: wsFile, auditLogFile: logFile }),
    /anti-SSRF/i
  );

  // 2. Out-of-scope domain MUST be blocked
  await assert.rejects(
    () => capturePassiveHttpEvidence('https://random-unlisted.org/', { workspaceFile: wsFile, auditLogFile: logFile }),
    /Scope Guard/i
  );

  // 3. Authorized In-Scope target produces clean read-only evidence bundle (mocked transport, zero live network!)
  const out = await capturePassiveHttpEvidence('https://example.com/', {
    workspaceFile: wsFile,
    auditLogFile: logFile,
    skipDnsTxt: true,
    lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
    transportFn: async () => ({
      statusCode: 200,
      headers: {
        'strict-transport-security': 'max-age=31536000',
        'x-content-type-options': 'nosniff',
        'set-cookie': ['sid=secret123; HttpOnly; Secure; SameSite=Lax']
      },
      bodySnippet: '<html>ok</html>',
      bytesRead: 15
    })
  });
  assert.equal(out.evidence.httpStatus, 200);
  assert.ok(out.evidence.curlReadOnlyCmd.startsWith('curl -sSI'));
  assert.ok(out.evidence.evidenceMarkdown.includes('[VERIFIED HTTP EVIDENCE'));
  assert.ok(out.evidence.evidenceMarkdown.includes('sid=<disamarkan>'), 'Cookie values must be redacted in evidence');

  // 4. Verification Gate helper distinguishes theoretical draft vs verified finding
  assert.equal(hasConcreteEvidence({ evidenceNotes: '', reproductionSteps: '' }), false);
  assert.equal(hasConcreteEvidence({ evidenceNotes: out.evidence.evidenceMarkdown }), true);
  const theoreticalMd = buildPlatformReportMarkdown({ title: 'Dugaan IDOR', impact: 'Teoretis', evidenceNotes: '' }, null, 'YesWeHack');
  assert.ok(theoreticalMd.includes('VERIFICATION GATE'), 'Unverified draft report must include Verification Gate warning');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Skill registry discovers all newly added pro skills across Animasi, Sosmed & Cyber SOC', () => {
  const reg = listCuratedSkills();
  const slugs = reg.groups.flatMap((g) => g.skills.map((s) => s.slug));
  assert.ok(slugs.includes('character-consistency-director'), 'Missing character-consistency-director skill');
  assert.ok(slugs.includes('humanizer-sosmed-id'), 'Missing humanizer-sosmed-id skill');
  assert.ok(slugs.includes('bug-bounty-evidence-gate'), 'Missing bug-bounty-evidence-gate skill');
  assert.ok(slugs.includes('red-owasp-evidence-review'), 'Missing red-owasp-evidence-review skill');
  assert.ok(slugs.includes('blue-backend-security-hardening'), 'Missing blue-backend-security-hardening skill');
  assert.ok(slugs.includes('blue-triage-validation-gate'), 'Missing blue-triage-validation-gate skill');
  assert.ok(slugs.includes('blue-evidence-hygiene-pii-redaction'), 'Missing blue-evidence-hygiene-pii-redaction skill');
  assert.ok(slugs.includes('red-vrt-report-calibration'), 'Missing red-vrt-report-calibration skill');
  assert.ok(slugs.includes('last30days-research'), 'Missing last30days-research skill for Raka');
  assert.ok(slugs.includes('superpowers-systematic-debugging'), 'Missing superpowers-systematic-debugging skill');
  assert.ok(slugs.includes('superpowers-tdd-verification'), 'Missing superpowers-tdd-verification skill');
  assert.ok(slugs.includes('superpowers-plan-and-yagni'), 'Missing superpowers-plan-and-yagni skill');
  assert.ok(slugs.includes('hallmark-anti-slop-ui'), 'Missing hallmark-anti-slop-ui skill');
  assert.ok(slugs.includes('blue-ai-agent-mcp-security'), 'Missing blue-ai-agent-mcp-security skill');
});

test('last30days_radar.py offline self-test filters >30d stale items, deduplicates, and ranks engagement', () => {
  const out = execFileSync('python', ['scripts/last30days_radar.py', '--self-test'], {
    cwd: 'D:\\ai-studio-hq-app',
    encoding: 'utf8'
  });
  const parsed = JSON.parse(out.trim());
  assert.equal(parsed.ok, true);
  assert.equal(parsed.rankedCount, 2);
  assert.ok(parsed.topScore > 20, `Expected engagement score > 20, got ${parsed.topScore}`);
});
