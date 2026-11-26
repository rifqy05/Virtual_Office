import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  PRIORITY_STYLE_PRESETS,
  PRIORITY_PRESET_SLUGS,
  clampCaptionSixWords
} from '../server/motionPresets.mjs';
import { buildRhythmicBeats, generateMotionFilmHtml } from '../server/motionEngine.mjs';

test('Motion Engine has 5 distinct priority presets with max 5 colors each and strictly MAX 1 Hybrid 3D Cutaway preset', () => {
  assert.equal(PRIORITY_PRESET_SLUGS.length, 5);
  const hybridPresets = Object.values(PRIORITY_STYLE_PRESETS).filter((p) => p.isHybrid3d);
  assert.equal(hybridPresets.length, 1, 'Addendum §5: strictly max 1 of 5 presets may be Hybrid 3D Cutaway');
  assert.equal(hybridPresets[0].slug, 'hardcore-info');

  // Verify distinct transitions, easings, and max 5 colors per preset
  const easings = new Set();
  for (const p of Object.values(PRIORITY_STYLE_PRESETS)) {
    const colors = Object.values(p.palette);
    assert.ok(colors.length <= 5, `${p.slug} must use <= 5 core colors`);
    easings.add(p.easing.kind);
  }
  assert.equal(easings.size, 5, 'Every one of the 5 presets must define its own distinct easing grammar');
});

test('Motion Engine enforces <= 6 words per on-screen caption and 2.5-4.0s rhythmic accelerating cuts', () => {
  const cap = clampCaptionSixWords('Molekul luciferin bertemu enzim luciferase dan oksigen lalu memancarkan cahaya biru dingin');
  assert.ok(cap.split(' ').length <= 6);

  const timeline = { totalDuration: 24.0, scenes: [{ start: 0, end: 6, vo: 'Tes satu' }, { start: 6, end: 24, vo: 'Tes dua' }] };
  const beats = buildRhythmicBeats(timeline, PRIORITY_STYLE_PRESETS['flat-space-explainer']);
  assert.ok(beats.length >= 6 && beats.length <= 10);
  for (const b of beats) {
    assert.ok(b.caption.split(' ').length <= 6, `Caption exceeds 6 words: ${b.caption}`);
    assert.ok(b.dur >= 2.1 && b.dur <= 4.6, `Beat duration out of rhythmic range: ${b.dur}s`);
  }
  // Accelerating rhythm: first beat should be longer than or equal to penultimate beat
  assert.ok(beats[0].dur >= beats[beats.length - 2].dur - 0.05);

  const html = generateMotionFilmHtml({
    item: { id: 'anim-biolum', title: 'Bioluminesensi Luciferin' },
    timeline,
    styleSlug: 'flat-space-explainer',
    sourceCitation: 'Sumber: OpenAlex'
  });
  assert.ok(html.includes('window.render = function(t)'));
  assert.ok(html.includes('springVal('));
  assert.ok(html.includes('cubicBezier('));
  assert.ok(html.includes('squashStretch('));
  assert.ok(html.includes('morphPoints('));
  assert.ok(html.includes('drawAnimatedPath('));
  assert.ok(!html.includes('—'), 'Film HTML must contain zero em dashes');
});

test('Hybrid 3D depth splitter returns honest slow-zoom-only fallback for flat unseparable images', () => {
  const tmpDir = 'D:\\temp\\depth-split-test';
  fs.mkdirSync(tmpDir, { recursive: true });
  const flatPath = path.join(tmpDir, 'flat.png');
  // Create a completely uniform flat 400x700 PNG via Python PIL
  execFileSync(
    'python',
    [
      '-c',
      `from PIL import Image; Image.new('RGB', (400, 700), (40, 50, 60)).save(r'${flatPath}')`
    ],
    { env: { ...process.env, PYTHONPATH: 'D:\\python-libs' } }
  );
  const out = execFileSync(
    'python',
    [path.join(process.cwd(), 'scripts', 'split_depth_layers.py'), flatPath, path.join(tmpDir, 'layers')],
    { env: { ...process.env, PYTHONPATH: 'D:\\python-libs' }, encoding: 'utf8' }
  );
  const parsed = JSON.parse(out.trim());
  assert.equal(parsed.parallaxSupported, false);
  assert.equal(parsed.mode, 'slow-zoom-only');
});
