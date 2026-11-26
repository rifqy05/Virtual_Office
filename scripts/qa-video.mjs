/**
 * Automated Video QA CLI (`npm run qa:video -- <path.mp4> [--contact-sheet <out.jpg>] [--expected-dur <sec>]`)
 * Also exports `runVideoQa(...)` for direct integration inside `server/opuscarEngine.mjs`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_ROOT = path.resolve(__dirname, '..');
const PY_SCRIPT = path.join(__dirname, 'motion_energy_qa.py');

export function runVideoQa(videoPath, opts = {}) {
  return new Promise((resolve, reject) => {
    const args = [PY_SCRIPT, path.resolve(videoPath)];
    if (opts.expectedDur != null) args.push('--expected-dur', String(opts.expectedDur));
    if (opts.contactSheet) args.push('--contact-sheet', path.resolve(opts.contactSheet));
    if (opts.srtPath) args.push('--srt', path.resolve(opts.srtPath));
    if (opts.skip9x16) args.push('--skip-9x16');
    if (opts.skipAudio) args.push('--skip-audio');

    execFile(
      'python',
      args,
      {
        timeout: opts.timeout || 180000,
        maxBuffer: 16 * 1024 * 1024,
        env: {
          ...process.env,
          TEMP: 'D:\\temp',
          TMP: 'D:\\temp',
          PYTHONPATH: 'D:\\python-libs'
        }
      },
      (err, stdout, stderr) => {
        const out = String(stdout || '').trim();
        if (out.startsWith('{')) {
          try {
            return resolve(JSON.parse(out));
          } catch {}
        }
        if (err) {
          return reject(new Error(`qa-video gagal: ${err.message}\n${stderr || out}`));
        }
        reject(new Error(`qa-video output tidak valid: ${out || stderr}`));
      }
    );
  });
}

// CLI execution when invoked via `npm run qa:video`
const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const rawArgs = process.argv.slice(2);
  let targetPaths = [];
  let expectedDur = null;
  let contactSheet = null;
  let srtPath = null;
  let skip9x16 = false;
  let skipAudio = false;

  for (let i = 0; i < rawArgs.length; i++) {
    const a = rawArgs[i];
    if (a === '--expected-dur') expectedDur = Number(rawArgs[++i]);
    else if (a === '--contact-sheet') contactSheet = rawArgs[++i];
    else if (a === '--srt') srtPath = rawArgs[++i];
    else if (a === '--skip-9x16') skip9x16 = true;
    else if (a === '--skip-audio') skipAudio = true;
    else if (!a.startsWith('--')) targetPaths.push(a);
  }

  // If no explicit file passed, verify the 5 priority rendered videos listed in data/phase3-manifest.json (if present) or public/videos/*.mp4
  if (!targetPaths.length) {
    const manifestPath = path.join(APP_ROOT, 'data', 'phase3-videos.json');
    if (fs.existsSync(manifestPath)) {
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      targetPaths = (m.videos || []).map((v) => v.filePath).filter((p) => fs.existsSync(p));
    }
  }

  if (!targetPaths.length) {
    console.error('Pemakaian: npm run qa:video -- <path.mp4> [--contact-sheet out.jpg] [--expected-dur 20]');
    process.exit(1);
  }

  let allPass = true;
  const results = [];
  for (const vp of targetPaths) {
    const sheetPath =
      contactSheet ||
      (targetPaths.length > 1
        ? vp.replace(/\.mp4$/i, '-contact-sheet.jpg')
        : null);
    const autoSrt = srtPath || (fs.existsSync(vp.replace(/-1080x1920\.mp4$/i, '.srt')) ? vp.replace(/-1080x1920\.mp4$/i, '.srt') : null);
    const res = await runVideoQa(vp, {
      expectedDur,
      contactSheet: sheetPath,
      srtPath: autoSrt,
      skip9x16,
      skipAudio
    });
    results.push(res);
    const tag = res.pass ? 'PASS' : 'FAIL';
    const pct = Math.round((res.motion?.movingWindowRatio || 0) * 1000) / 10;
    console.log(
      `[${tag}] ${path.basename(vp)} | ${res.metadata?.width}x${res.metadata?.height} @ ${res.metadata?.fps}fps (${res.metadata?.durationSec}s) | Motion: ${res.motion?.motionEnergyScore}/100 (${pct}% windows, ${res.motion?.avgCoherentCells}/16 cells) | LUFS: ${res.metadata?.loudness?.integratedLUFS} | TP: ${res.metadata?.loudness?.truePeakDB} dBFS`
    );
    if (!res.pass) {
      allPass = false;
      for (const r of res.reasons || []) console.log(`   - ${r}`);
    }
  }
  process.exit(allPass ? 0 : 2);
}
