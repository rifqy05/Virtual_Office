#!/usr/bin/env node
/**
 * Windows-native CLI renderer for any Lemo-Opuscar film folder (`index.html` exposing window.DUR, window.READY, window.render(t), window.EV).
 * Usage:
 *   node D:\ai-studio-hq-app\scripts\render-opuscar.mjs --film "D:\ai-studio-hq\divisi-animasi-ai\films\my-film" --size 1080x1920 --fps 24 --out "D:\ai-studio-hq-app\public\videos\my-film.mp4"
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { APP_ROOT, TEMP_ROOT } from '../server/catalog.mjs';
import { captureOpuscarFilm, twoPassLoudnormMux } from '../server/opuscarEngine.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};

const filmDir = path.resolve(opt('--film', ''));
if (!filmDir || !fs.existsSync(path.join(filmDir, 'index.html'))) {
  console.error('Usage: node render-opuscar.mjs --film <dir-with-index.html> [--size 1080x1920] [--fps 24] [--out out.mp4] [--grain 0] [--family iso]');
  process.exit(2);
}

const [wStr, hStr] = opt('--size', '1080x1920').split('x');
const width = Number(wStr) || 1080;
const height = Number(hStr) || 1920;
const fps = Number(opt('--fps', '24')) || 24;
const grain = Number(opt('--grain', '0')) || 0;
const family = opt('--family', 'iso');
const outMp4 = path.resolve(opt('--out', path.join(filmDir, `${path.basename(filmDir)}.mp4`)));

const outWork = path.join(filmDir, 'out');
fs.mkdirSync(outWork, { recursive: true });
const rawVideo = path.join(outWork, 'video.mp4');
const eventsPath = path.join(outWork, 'events.json');
const posterPath = path.join(filmDir, 'poster.jpg');

console.log(`[opuscar] Rendering ${filmDir} (${width}x${height} @ ${fps}fps)...`);
const cap = await captureOpuscarFilm({ filmDir, width, height, fps, outVideoPath: rawVideo, posterPath, eventsPath });
console.log(`[opuscar] Captured ${cap.totalFrames} frames (${cap.dur}s), ${cap.events.length} foley events.`);

const timelinePath = path.join(outWork, 'vo-timeline.json');
const mixWav = path.join(outWork, 'mix.wav');
if (fs.existsSync(timelinePath)) {
  await new Promise((resolve, reject) => {
    execFile(
      'python',
      [path.join(APP_ROOT, 'scripts', 'opuscar_mix.py'), 'mix', timelinePath, eventsPath, mixWav, family],
      { env: { ...process.env, TEMP: TEMP_ROOT, TMP: TEMP_ROOT, PYTHONPATH: 'D:\\python-libs' } },
      (err, stdout, stderr) => (err ? reject(new Error(stderr || err.message)) : resolve(stdout))
    );
  });
  const m = await twoPassLoudnormMux({ videoPath: rawVideo, audioPath: mixWav, outMp4, fps, grain });
  console.log(`[opuscar] Mastered -> ${outMp4} (I: ${m.integratedLUFS} LUFS, LRA: ${m.lraLU} LU, Peak: ${m.truePeakDB} dBFS)`);
} else {
  fs.copyFileSync(rawVideo, outMp4);
  console.log(`[opuscar] Video only (no vo-timeline.json) -> ${outMp4}`);
}
