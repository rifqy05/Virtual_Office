/**
 * Sequential RAM-Safe Showcase Renderer for Fase 3:
 * Renders 1 brand-new 1080x1920 24fps film from EACH of the 5 priority Motion Engine presets,
 * verifies every single one with the Anti-Cheat Coherent Motion Energy QA gate,
 * saves 1fps contact sheets, updates hq-state.json, and writes data/phase3-videos.json.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { APP_ROOT } from '../server/catalog.mjs';
import { store } from '../server/store.mjs';
import { renderOpuscarFilmForItem } from '../server/opuscarEngine.mjs';

const TARGETS = [
  { itemId: 'anim-brief-deep-sea-bioluminescence-chemistry', styleSlug: 'flat-space-explainer' },
  { itemId: 'anim-brief-antikythera-mechanism-ancient-computer', styleSlug: 'precise-mechanism' },
  { itemId: 'anim-brief-http-strict-transport-security-hsts', styleSlug: 'dark-keynote' },
  { itemId: 'anim-brief-qanat-persian-underground-aqueduct', styleSlug: 'iso-infographic' },
  { itemId: 'anim-brief-chinampa-aztec-floating-gardens', styleSlug: 'hardcore-info' }
];

async function waitForRam(minMB = 1024) {
  for (let i = 0; i < 6; i++) {
    const freeMB = Math.round(os.freemem() / (1024 * 1024));
    if (freeMB >= minMB) return freeMB;
    console.log(`[RAM Guard] Free RAM ${freeMB} MB < ${minMB} MB, menunggu 5 detik...`);
    await new Promise((r) => setTimeout(r, 5000));
  }
  const finalMB = Math.round(os.freemem() / (1024 * 1024));
  if (finalMB < 900) throw new Error(`RAM bebas masih kritis (${finalMB} MB) — batalkan render demi kestabilan sistem.`);
  return finalMB;
}

const manifestPath = path.join(APP_ROOT, 'data', 'phase3-videos.json');
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const onlySet = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean)) : null;

const existingByStyle = new Map();
if (onlySet && fs.existsSync(manifestPath)) {
  try {
    const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const v of prev.videos || []) existingByStyle.set(v.styleSlug, v);
  } catch {}
}

const results = [];

for (const tgt of TARGETS) {
  if (onlySet && !onlySet.has(tgt.styleSlug) && existingByStyle.has(tgt.styleSlug)) {
    results.push(existingByStyle.get(tgt.styleSlug));
    console.log(`[KEEP] ${tgt.styleSlug} (already passing QA)`);
    continue;
  }
  const item = store.getItem(tgt.itemId);
  if (!item) {
    console.error(`[SKIP] Item tidak ditemukan: ${tgt.itemId}`);
    continue;
  }
  const freeMB = await waitForRam(1024);
  console.log(`\n=== Rendering [${tgt.styleSlug}] ${item.id} (Free RAM: ${freeMB} MB) ===`);
  const t0 = Date.now();
  const rendered = await renderOpuscarFilmForItem(item, {
    styleSlug: tgt.styleSlug,
    voice: 'id-ID-ArdiNeural',
    fps: 24
  });
  const sec = ((Date.now() - t0) / 1000).toFixed(1);

  const history = Array.isArray(item.renderHistory) ? item.renderHistory.slice(0, 7) : [];
  history.unshift({
    styleSlug: rendered.styleSlug,
    durationSec: rendered.durationSec,
    sizeMB: rendered.sizeMB,
    qaPass: Boolean(rendered.qa?.pass),
    motionScore: rendered.qa?.motionEnergyScore ?? 0,
    videoUrl: rendered.videoUrl,
    contactSheetUrl: rendered.contactSheetUrl,
    renderedAt: rendered.renderedAt
  });
  const patch = { opuscarFilm: rendered, renderHistory: history };
  if (rendered.qa && !rendered.qa.pass) {
    patch.status = 'perlu-render-ulang';
  } else if (item.status === 'perlu-render-ulang') {
    patch.status = 'butuh-lu';
  }
  store.updateItem(item.id, patch);

  const pct = Math.round((rendered.qa?.movingWindowRatio || 0) * 1000) / 10;
  console.log(
    `[DONE ${sec}s] ${tgt.styleSlug} | QA=${rendered.qa?.pass ? 'PASS' : 'FAIL'} | Motion=${rendered.qa?.motionEnergyScore}/100 (${pct}% windows, ${rendered.qa?.avgCoherentCells}/16 cells) | LUFS=${rendered.loudness.integratedLUFS} | TP=${rendered.loudness.truePeakDB} | Parallax=${rendered.parallaxMode}`
  );
  if (!rendered.qa?.pass) {
    console.log('  Reasons:', rendered.qa?.reasons);
  }
  results.push({
    itemId: item.id,
    title: item.title,
    styleSlug: tgt.styleSlug,
    filePath: rendered.filePath,
    contactSheetUrl: rendered.contactSheetUrl,
    parallaxMode: rendered.parallaxMode,
    durationSec: rendered.durationSec,
    sizeMB: rendered.sizeMB,
    loudness: rendered.loudness,
    qa: rendered.qa
  });
}

fs.writeFileSync(
  manifestPath,
  JSON.stringify({ updatedAt: new Date().toISOString(), videos: results }, null, 2),
  'utf8'
);
console.log(`\nSaved Fase 3 manifest to ${manifestPath}`);
const allPass = results.length === TARGETS.length && results.every((r) => r.qa?.pass);
console.log(`ALL 5 PRIORITY STYLES QA PASS: ${allPass}`);
process.exit(allPass ? 0 : 2);
