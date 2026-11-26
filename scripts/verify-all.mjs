/**
 * Single Master Verification Command (`npm run verify`) — Fase 7.
 * Runs sequentially (RAM-safe):
 *   1. JS/ESM Syntax Check across server/, public/js/, scripts/
 *   2. Full Unit Test Suite (`node --test tests/*.test.mjs`)
 *   3. Live Playwright E2E + Accessibility + Cross-Division Integration (`scripts/e2e-verify.mjs`)
 *   4. Anti-Cheat Coherent Motion Energy Video QA across all 5 priority styles (`npm run qa:video`)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');

function runStep(title, cmd, args) {
  console.log(`\n==================================================`);
  console.log(`[VERIFY] ${title}`);
  console.log(`==================================================`);
  const res = spawnSync(cmd, args, {
    cwd: APP_ROOT,
    stdio: 'inherit',
    env: { ...process.env, TEMP: 'D:\\temp', TMP: 'D:\\temp', PYTHONPATH: 'D:\\python-libs' }
  });
  if (res.status !== 0) {
    console.error(`\n[FAIL] Step failed: ${title} (exit ${res.status})`);
    process.exit(res.status || 1);
  }
  console.log(`[OK] ${title}`);
}

// 1. Collect all JS/MJS files for syntax verification
const jsFiles = [];
for (const dir of ['server', 'public/js', 'scripts']) {
  const fullDir = path.join(APP_ROOT, dir);
  if (!fs.existsSync(fullDir)) continue;
  for (const f of fs.readdirSync(fullDir)) {
    if (f.endsWith('.mjs') || f.endsWith('.js')) jsFiles.push(path.join(dir, f));
  }
}

runStep(`1/4 Syntax Check (${jsFiles.length} JS/ESM files)`, process.execPath, ['--check', ...jsFiles]);
runStep('2/4 Unit Test Suite (node --test tests/*.test.mjs)', process.execPath, [
  '--test',
  ...fs.readdirSync(path.join(APP_ROOT, 'tests')).filter((f) => f.endsWith('.test.mjs')).map((f) => path.join('tests', f))
]);
runStep('3/4 Playwright E2E + Accessibility + Cross-Division Flow', process.execPath, ['scripts/e2e-verify.mjs']);
runStep('4/4 Anti-Cheat Motion Energy Video QA (5 Priority Styles)', process.execPath, ['scripts/qa-video.mjs']);

console.log('\n==================================================');
console.log('ALL VERIFICATION GATES GREEN (npm run verify PASS)');
console.log('==================================================');
