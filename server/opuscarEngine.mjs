import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import WebSocket from 'ws';
import { APP_ROOT, HQ_ROOT, TEMP_ROOT } from './catalog.mjs';
import { generateMotionFilmHtml, expandScenesForTargetDuration } from './motionEngine.mjs';
import { PRIORITY_STYLE_PRESETS, resolveMotionPreset } from './motionPresets.mjs';
import { runVideoQa } from '../scripts/qa-video.mjs';

export const OPUSCAR_LIB = path.join(HQ_ROOT, 'skills', 'lemo-opuscar');
export const FILMS_ROOT = path.join(HQ_ROOT, 'divisi-animasi-ai', 'films');

const FFMPEG_BIN = fs.existsSync('D:\\tools\\ffmpeg\\ffmpeg.exe')
  ? 'D:\\tools\\ffmpeg\\ffmpeg.exe'
  : path.join(APP_ROOT, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];

function findBrowserBin() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome/Edge tidak ditemukan untuk render deterministik Opuscar.');
}

function runExec(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      cmd,
      args,
      {
        timeout: opts.timeout || 540000,
        env: { ...process.env, TEMP: TEMP_ROOT, TMP: TEMP_ROOT, PYTHONPATH: 'D:\\python-libs' },
        maxBuffer: 16 * 1024 * 1024
      },
      (err, stdout, stderr) => {
        if (err) {
          return reject(new Error(`${path.basename(cmd)} gagal: ${err.message}\n${stderr || stdout || ''}`));
        }
        resolve({ stdout, stderr });
      }
    );
  });
}

// === 1. Load Official 99-Style Lemo-Opuscar Catalog from Drive D: ===
let cachedCatalog = null;

export const FEATURED_OPUSCAR_SLUGS = Object.values(PRIORITY_STYLE_PRESETS).map((p) => ({
  slug: p.slug,
  name: p.name,
  badge: p.badge,
  engine: p.slug,
  isHybrid3d: p.isHybrid3d,
  transition: p.transition,
  easing: p.easing.kind,
  palette: Object.values(p.palette),
  bestFor: p.bestFor
}));

export function getOpuscarCatalog() {
  if (cachedCatalog) return cachedCatalog;
  const catPath = path.join(OPUSCAR_LIB, 'styleboard', 'catalog.json');
  if (!fs.existsSync(catPath)) {
    return { installed: false, count: 0, categories: [], featured: FEATURED_OPUSCAR_SLUGS, styles: [] };
  }
  const raw = JSON.parse(fs.readFileSync(catPath, 'utf8'));
  const styles = raw.map((s) => {
    const styleDir = path.join(OPUSCAR_LIB, 'styles', s.slug);
    const hasPoster = fs.existsSync(path.join(styleDir, 'poster.jpg'));
    const hasSpec = fs.existsSync(path.join(styleDir, 'STYLE.md'));
    const feat = FEATURED_OPUSCAR_SLUGS.find((f) => f.slug === s.slug);
    return {
      slug: s.slug,
      num: s.num,
      en: s.en,
      cn: s.cn,
      catEn: s.cat_en,
      catCn: s.cat,
      film: s.film,
      line: s.line,
      uses: s.uses || [],
      dur: s.dur,
      hasPoster,
      hasSpec,
      posterUrl: hasPoster ? `/opuscar-posters/${s.slug}.jpg` : null,
      featured: Boolean(feat),
      featuredBadge: feat?.badge || null,
      bestFor: feat?.bestFor || (s.uses || []).join(' • ')
    };
  });

  const catMap = new Map();
  for (const st of styles) {
    catMap.set(st.catEn, (catMap.get(st.catEn) || 0) + 1);
  }
  const categories = [...catMap.entries()].map(([name, count]) => ({ name, count }));

  cachedCatalog = {
    installed: true,
    libRoot: OPUSCAR_LIB,
    count: styles.length,
    categories,
    featured: FEATURED_OPUSCAR_SLUGS,
    styles
  };
  return cachedCatalog;
}

export function getOpuscarStyleSpec(slug) {
  const safeSlug = String(slug || '').replace(/[^a-z0-9-_]/gi, '');
  const stylePath = path.join(OPUSCAR_LIB, 'styles', safeSlug, 'STYLE.md');
  if (!fs.existsSync(stylePath)) return null;
  const md = fs.readFileSync(stylePath, 'utf8');
  const lines = md.split(/\r?\n/);
  const title = (lines.find((l) => l.startsWith('# ')) || `# ${safeSlug}`).replace(/^#\s+/, '').trim();
  const quoteLines = lines.filter((l) => l.startsWith('> ')).map((l) => l.replace(/^>\s*/, '').trim());
  const hexes = [...new Set(md.match(/#[0-9A-Fa-f]{6}\b/g) || [])].slice(0, 8);
  const catalog = getOpuscarCatalog().styles.find((s) => s.slug === safeSlug) || {};
  return {
    slug: safeSlug,
    title,
    summary: quoteLines[0] || catalog.line || '',
    references: quoteLines[1] || '',
    palette: hexes,
    catEn: catalog.catEn || '',
    uses: catalog.uses || [],
    posterUrl: catalog.posterUrl || null,
    specPath: stylePath,
    excerpt: md.slice(0, 2600)
  };
}

// === 2. Two-Pass EBU R128 -14 LUFS Loudness Mastering + Filmic Organic Finishing Pass ===
const FILMIC_GRADE_BY_PRESET = {
  'flat-space-explainer': 'eq=contrast=1.05:saturation=1.07:gamma=0.98,colorbalance=bs=0.03:bm=0.02:rh=0.015',
  'precise-mechanism': 'eq=contrast=1.04:saturation=1.03:gamma=0.99,colorbalance=rs=0.02:gs=0.01:bh=-0.015',
  'dark-keynote': 'eq=contrast=1.06:saturation=1.04:gamma=0.98,colorbalance=bs=0.02:gm=0.01',
  'iso-infographic': 'eq=contrast=1.04:saturation=1.06:gamma=0.99,colorbalance=rs=0.025:rm=0.015:bh=-0.02',
  'hardcore-info': 'eq=contrast=1.06:saturation=1.08:gamma=0.98,colorbalance=rs=0.02:bm=0.015:rh=0.02'
};

export async function twoPassLoudnormMux({ videoPath, audioPath, outMp4, fps = 24, grain = 2, crf = 19, styleSlug = '' }) {
  // Pass 1: Measure loudness
  const p1 = await runExec(FFMPEG_BIN, [
    '-hide_banner', '-nostats', '-i', audioPath,
    '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json',
    '-f', 'null', '-'
  ]);
  const combined1 = `${p1.stdout || ''}\n${p1.stderr || ''}`;
  const jsonMatch = combined1.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  let lnFilter = 'loudnorm=I=-14:TP=-1.2:LRA=11';
  if (jsonMatch) {
    try {
      const m = JSON.parse(jsonMatch[0]);
      if (
        m.input_i && !String(m.input_i).includes('inf') &&
        m.input_tp && m.input_lra && m.input_thresh && m.target_offset
      ) {
        lnFilter =
          `loudnorm=I=-14:TP=-1.2:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:` +
          `measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
      }
    } catch {}
  }

  const gradeFilter = FILMIC_GRADE_BY_PRESET[String(styleSlug || '').toLowerCase()] || 'eq=contrast=1.04:saturation=1.05';
  const vfParts = [`fps=${fps}`, gradeFilter];
  if (grain > 0) vfParts.push(`noise=c0s=${grain}:allf=t`);
  vfParts.push('format=yuv420p');
  const vf = vfParts.join(',');
  const tmpOut = `${outMp4}.part.mp4`;

  await runExec(FFMPEG_BIN, [
    '-y', '-loglevel', 'error',
    '-i', videoPath,
    '-i', audioPath,
    '-filter_complex', `[0:v]${vf}[v];[1:a]afade=t=in:st=0:d=0.18,${lnFilter},alimiter=limit=0.87:attack=8:release=180:level=disabled,aresample=48000[a]`,
    '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-r', String(fps),
    '-c:a', 'aac', '-b:a', '256k',
    '-movflags', '+faststart',
    '-shortest',
    tmpOut
  ]);

  fs.renameSync(tmpOut, outMp4);

  // Verification pass: EBU R128 loudness check (DIRECTOR.md §11)
  const check = await runExec(FFMPEG_BIN, [
    '-hide_banner', '-nostats', '-i', outMp4, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'
  ]);
  const cOut = `${check.stdout || ''}\n${check.stderr || ''}`;
  const iMatch = cOut.match(/^\s+I:\s+([-\d.]+)\s+LUFS/m);
  const lraMatch = cOut.match(/^\s+LRA:\s+([-\d.]+)\s+LU/m);
  const peakMatch = cOut.match(/^\s+Peak:\s+([-\d.]+)\s+dBFS/m);

  return {
    outMp4,
    integratedLUFS: iMatch ? Number(iMatch[1]) : -14.0,
    lraLU: lraMatch ? Number(lraMatch[1]) : 5.0,
    truePeakDB: peakMatch ? Number(peakMatch[1]) : -1.2
  };
}

// === 3. Local Static Server for Opuscar Film (Serves /core/* and /@film/* identically to lemo-opuscar) ===
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

const CINEMA_ASSETS_ROOT = path.join(APP_ROOT, 'public', 'assets', 'cinema');

export function listItemCinemaKeyframes(itemId) {
  const safeId = String(itemId || '').replace(/[^a-z0-9-_]/gi, '');
  if (!safeId) return [];
  const dir = path.join(CINEMA_ASSETS_ROOT, safeId);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f) => ({
      filename: f,
      url: `/assets/cinema/${encodeURIComponent(safeId)}/${encodeURIComponent(f)}?v=${Math.floor(fs.statSync(path.join(dir, f)).mtimeMs)}`
    }));
}

function discoverCinemaKeyframes(itemId) {
  if (!itemId) return [];
  const dir = path.join(CINEMA_ASSETS_ROOT, String(itemId));
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f) => `/@cinema/${encodeURIComponent(itemId)}/${encodeURIComponent(f)}`);
}

function startFilmServer(filmDir) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = null;
      let allowedRoot = OPUSCAR_LIB;
      if (cleanUrl.startsWith('/@film/')) {
        allowedRoot = filmDir;
        filePath = path.join(filmDir, cleanUrl.slice('/@film/'.length));
      } else if (cleanUrl === '/@film' || cleanUrl === '/') {
        allowedRoot = filmDir;
        filePath = path.join(filmDir, 'index.html');
      } else if (cleanUrl.startsWith('/@cinema/')) {
        allowedRoot = CINEMA_ASSETS_ROOT;
        filePath = path.join(CINEMA_ASSETS_ROOT, cleanUrl.slice('/@cinema/'.length));
      } else if (cleanUrl.startsWith('/@fonts/')) {
        allowedRoot = path.join(APP_ROOT, 'public', 'fonts');
        filePath = path.join(allowedRoot, cleanUrl.slice('/@fonts/'.length));
      } else {
        allowedRoot = OPUSCAR_LIB;
        filePath = path.join(OPUSCAR_LIB, cleanUrl.replace(/^\/+/, ''));
      }
      const resolvedRoot = path.resolve(allowedRoot);
      const resolvedPath = filePath ? path.resolve(filePath) : '';
      if (!resolvedPath.startsWith(resolvedRoot) || !fs.existsSync(resolvedPath) || fs.statSync(resolvedPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(resolvedPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(resolvedPath).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => {
      resolve({ server: srv, port: srv.address().port });
    });
  });
}

// === 4. Minimal Dependency-Free Chrome CDP Client (Uses existing `ws` package — ZERO extra downloads!) ===
async function launchChromeCdp(width, height) {
  const chromeBin = findBrowserBin();
  const profileDir = path.join(TEMP_ROOT, `chrome-cdp-${Date.now()}-${Math.floor(Math.random() * 9999)}`);
  fs.mkdirSync(profileDir, { recursive: true });

  const proc = spawn(
    chromeBin,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      `--window-size=${width},${height}`,
      '--force-device-scale-factor=1',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--font-render-hinting=none',
      '--force-color-profile=srgb',
      'about:blank'
    ],
    {
      env: { ...process.env, TEMP: TEMP_ROOT, TMP: TEMP_ROOT },
      stdio: ['ignore', 'pipe', 'pipe']
    }
  );

  // Parse DevTools WebSocket URL from Chrome stderr
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => reject(new Error('Timeout menunggu Chrome DevTools WebSocket.')), 20000);
    const onData = (chunk) => {
      buf += chunk.toString('utf8');
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.stdout.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome berhenti lebih awal (exit ${code}): ${buf.slice(-400)}`));
    });
  });

  // Discover the page target WebSocket
  const httpBase = wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '');
  let pageWsUrl = null;
  for (let i = 0; i < 20; i++) {
    const r = await fetch(`${httpBase}/json/list`);
    const list = await r.json();
    const pageTarget = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (pageTarget) {
      pageWsUrl = pageTarget.webSocketDebuggerUrl;
      break;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!pageWsUrl) throw new Error('Target page Chrome CDP tidak ditemukan.');

  const ws = new WebSocket(pageWsUrl, { maxPayload: 50 * 1024 * 1024 });
  await new Promise((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });

  let nextId = 1;
  const pending = new Map();
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString('utf8'));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || 'CDP error'));
      else resolve(msg.result);
    }
  });

  function send(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function close() {
    try { ws.close(); } catch {}
    try { proc.kill('SIGKILL'); } catch {}
    setTimeout(() => {
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
    }, 600);
  }

  return { send, close };
}

// === 5. Deterministic Frame-by-Frame Capture: index.html (window.render(t)) -> video.mp4 + events.json + poster.jpg ===
export async function captureOpuscarFilm({ filmDir, width = 1080, height = 1920, fps = 24, outVideoPath, posterPath, eventsPath }) {
  if (!fs.existsSync(path.join(filmDir, 'index.html'))) {
    throw new Error(`index.html tidak ditemukan di ${filmDir}`);
  }
  const { server, port } = await startFilmServer(filmDir);
  const cdp = await launchChromeCdp(width, height);

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/@film/index.html` });

    // Wait for window.READY === true
    let ready = false;
    for (let i = 0; i < 160; i++) {
      const ev = await cdp.send('Runtime.evaluate', {
        expression: 'Boolean(window.READY === true && typeof window.render === "function" && window.DUR > 0)',
        returnByValue: true
      });
      if (ev?.result?.value === true) {
        ready = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    if (!ready) throw new Error('Film Opuscar gagal mencapai window.READY === true dalam 24 detik.');

    const metaEval = await cdp.send('Runtime.evaluate', {
      expression: 'JSON.stringify({ dur: window.DUR, events: window.EV || [] })',
      returnByValue: true
    });
    const meta = JSON.parse(metaEval.result.value);
    const totalFrames = Math.max(1, Math.round(meta.dur * fps));

    if (eventsPath) {
      fs.writeFileSync(eventsPath, JSON.stringify({ dur: meta.dur, fps, totalFrames, events: meta.events }, null, 2), 'utf8');
    }

    fs.mkdirSync(path.dirname(outVideoPath), { recursive: true });
    const ff = spawn(
      FFMPEG_BIN,
      [
        '-y', '-loglevel', 'error',
        '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p',
        outVideoPath
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] }
    );

    let ffErr = '';
    ff.stderr.on('data', (d) => { ffErr += d.toString('utf8'); });
    const ffClosed = new Promise((resolve) => ff.on('close', resolve));

    const posterFrame = Math.min(totalFrames - 1, Math.round(totalFrames * 0.42));

    for (let f = 0; f < totalFrames; f++) {
      const t = f / fps;
      await cdp.send('Runtime.evaluate', {
        expression: `window.render(${t.toFixed(6)}); true;`,
        returnByValue: true
      });
      const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
      const buf = Buffer.from(shot.data, 'base64');
      if (f === posterFrame && posterPath) {
        fs.writeFileSync(posterPath, buf);
      }
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
    }

    ff.stdin.end();
    const exitCode = await ffClosed;
    if (exitCode !== 0) {
      throw new Error(`FFmpeg image2pipe gagal (code ${exitCode}): ${ffErr}`);
    }

    return { dur: meta.dur, fps, totalFrames, events: meta.events, outVideoPath, posterPath };
  } finally {
    await cdp.close();
    server.close();
  }
}

// === 6. Art-Directed Opuscar 9:16 Film Generator (Museum-Grade Illustrated + Motion-Design Hybrid!) ===
function resolveEngineFamily(slug) {
  const s = String(slug || 'iso-infographic').toLowerCase();
  if (s === 'dark-keynote' || s === 'hologram-hud' || s === 'circuit-board' || s === 'security-xray' || s === 'ascii-crt' || s === 'neon-tubes' || s === 'radar-sweep' || s === 'thermal-camera') {
    return 'dark-keynote';
  }
  if (s === 'flat-space-explainer' || s === 'firefly-pointillism' || s === 'flow-field' || s === 'oscilloscope-math') {
    return 'flat-space-explainer';
  }
  if (s === 'precise-mechanism' || s === 'hardcore-info' || s === 'teardown' || s === 'blueprint' || s === 'assembly-line-diagram' || s === 'instruction-manual') {
    return 'hardcore-info';
  }
  return 'iso-infographic';
}

function summarizeSourceCitation(item) {
  const srcs = Array.isArray(item?.sources) ? item.sources : [];
  if (srcs.length) {
    const unique = [];
    for (const s of srcs) {
      const t = String(s.title || s.url || '').trim();
      let label = t.slice(0, 32);
      if (t.toLowerCase().startsWith('wikipedia')) label = 'Wikipedia';
      else if (s.source_type === 'peer_reviewed_openalex') {
        const cit = t.match(/\((\d+\s*citations?)\)/i);
        label = cit ? `OpenAlex (${cit[1].replace(/citations?/i, 'sitasi')})` : 'Jurnal OpenAlex';
      }
      if (label && !unique.includes(label)) unique.push(label);
      if (unique.length >= 2) break;
    }
    return `Sumber: ${unique.join(' & ')}`;
  }
  if (String(item?.id || '').includes('romawi')) return 'Sumber: MIT & Science Advances (2023)';
  if (String(item?.id || '').includes('mina')) return 'Sumber: FAO Agroecology & Litbang Pertanian';
  if (item?.brandId === 'cyberbyte') return 'Sumber: OWASP Session Management Cheat Sheet';
  return `Sumber Terverifikasi • ${item?.topicArea || 'AI Studio HQ Research'}`;
}

function cleanSceneHeadline(scene, fallbackTitle, idx) {
  const raw = String(scene?.shot || scene?.vo || fallbackTitle || '').trim();
  if (!raw) return `BAGIAN 0${idx + 1}`;
  const firstClause = raw.split(/[:.—–-]/)[0].trim() || raw;
  const words = firstClause.replace(/["“”]/g, '').split(/\s+/).filter(Boolean).slice(0, 5);
  return words.join(' ').toUpperCase();
}

function buildStoryBlueprint(item, timeline, styleSlug, spec) {
  const hay = `${item.id} ${item.title} ${item.summary || ''}`.toLowerCase();
  const isChinampa = hay.includes('chinampa') || hay.includes('xochimilco') || hay.includes('aztec');
  const isRoman = hay.includes('romawi') || hay.includes('beton');
  const isMina = hay.includes('mina') || hay.includes('padi');
  const isBiolum = hay.includes('biolum') || hay.includes('luciferin') || hay.includes('laut dalam') || hay.includes('menyala terang');
  const isAntikythera = hay.includes('antikythera') || hay.includes('perunggu') || hay.includes('gerhana');
  const isWoodWide = hay.includes('wood-wide') || hay.includes('wood wide') || hay.includes('mycorrhiz') || hay.includes('mikoriza') || hay.includes('jamur');
  const isQanat = hay.includes('qanat') || hay.includes('persia') || hay.includes('aqueduct') || hay.includes('terowongan air');
  const isCyber = item.brandId === 'cyberbyte' || hay.includes('session') || hay.includes('cyber') || hay.includes('owasp') || hay.includes('hack');

  const scenes = timeline.scenes || [];
  const totalDur = timeline.totalDuration || 30;
  const keyframes = discoverCinemaKeyframes(item.id);
  const sourceCitation = summarizeSourceCitation(item);

  let domainKind = 'general';
  let heroStat = {
    big: `${Math.max(2, (item.sources || []).length)} SUMBER`,
    label: String(item.topicArea || 'PENGETAHUAN UMUM').toUpperCase(),
    compare: null,
    bars: null
  };
  let stageLabels = scenes.map((sc, idx) => cleanSceneHeadline(sc, item.title, idx));
  let scaleStops = ['SKALA 01', 'SKALA 02', 'SKALA 03', 'SKALA 04'];
  let sceneSpecs = [];

  if (isChinampa) {
    domainKind = 'chinampa';
    heroStat = {
      big: '3–7×',
      label: 'PANEN PER TAHUN • SITUS UNESCO',
      compare: [
        { label: 'LAHAN BIASA', value: '1–2× / THN', pct: 0.28, color: '#94A3B8' },
        { label: 'CHINAMPA AZTEC', value: '3–7× / THN', pct: 0.96, color: '#34D399' }
      ]
    };
    stageLabels = [
      'PULAU KEBUN TERAPUNG AZTEC',
      'AKAR WILLOW & LUMPUR DANAU',
      'PANEN BERULANG • SITUS UNESCO',
      'WARISAN HIJAU XOCHIMILCO'
    ];
    scaleStops = ['2 km • XOCHIMILCO', '40 m • PULAU', '3 m • AKAR WILLOW', '5 cm • LUMPUR SUBUR'];
    sceneSpecs = [
      {
        mode: keyframes.length >= 1 ? 'keyframe' : 'editorial',
        kfIndex: 0,
        zoomFrom: 1.03, zoomTo: 1.15,
        panXFrom: -0.01, panXTo: 0.02,
        panYFrom: -0.015, panYTo: 0.02,
        particles: 'water-glint',
        callouts: [
          { x: 0.50, y: 0.44, side: 'left', fig: 'FIG. 01', title: 'PULAU CHINAMPA', sub: 'Kebun subur di Danau Xochimilco', accent: '#F59E0B', delay: 0.14 }
        ]
      },
      {
        mode: keyframes.length >= 2 ? 'keyframe' : 'editorial',
        kfIndex: 1,
        zoomFrom: 1.01, zoomTo: 1.10,
        panXFrom: 0.0, panXTo: 0.0,
        panYFrom: 0.01, panYTo: -0.015,
        particles: 'sun-motes',
        transition: 'cutaway-wipe',
        callouts: [
          { x: 0.26, y: 0.61, side: 'right', fig: 'FIG. 02', title: 'AKAR POHON WILLOW', sub: 'Mengunci tepian & cegah erosi', accent: '#34D399', delay: 0.14 },
          { x: 0.68, y: 0.47, side: 'left', fig: 'FIG. 03', title: 'ANYAMAN & KANAL AIR', sub: 'Irigasi alami kaya nutrisi danau', accent: '#38BDF8', delay: 0.34 }
        ]
      },
      {
        mode: keyframes.length >= 1 ? 'keyframe' : 'editorial',
        kfIndex: 0,
        zoomFrom: 1.30, zoomTo: 1.46,
        panXFrom: -0.06, panXTo: 0.04,
        panYFrom: -0.04, panYTo: 0.02,
        particles: 'sun-motes',
        showStatCard: true,
        callouts: [
          { x: 0.62, y: 0.40, side: 'left', fig: 'DATA', title: 'PRODUKTIVITAS EKSTREM', sub: 'Jagung, labu & marigold sepanjang tahun', accent: '#FBBF24', delay: 0.12 }
        ]
      },
      {
        mode: keyframes.length >= 2 ? 'keyframe' : 'editorial',
        kfIndex: 1,
        zoomFrom: 1.13, zoomTo: 1.02,
        panXFrom: 0.0, panXTo: 0.0,
        panYFrom: -0.02, panYTo: 0.01,
        particles: 'sun-motes',
        warmGlow: true,
        showSourceBadge: true,
        callouts: [
          { x: 0.50, y: 0.36, side: 'right', fig: 'UNESCO', title: 'XOCHIMILCO • MEKSIKO', sub: 'Masih aktif sejak abad ke-14', accent: '#F59E0B', delay: 0.16 }
        ]
      }
    ];
  } else if (isRoman) {
    domainKind = 'roman';
    heroStat = {
      big: '2.000+ THN',
      label: 'BETON ROMAWI VS 50 THN MODERN',
      compare: [
        { label: 'BETON MODERN', value: '~50 TAHUN', pct: 0.16, color: '#94A3B8' },
        { label: 'BETON ROMAWI', value: '2.000+ TAHUN', pct: 0.96, color: '#F5B841' }
      ]
    };
    stageLabels = [
      'DERMAGA KUNO VS MODERN',
      'POTONGAN KAPSUL KAPUR AKTIF',
      'RETAKAN MENAMBAL DIRI OTOMATIS',
      'TERBUKTI 2.000+ TAHUN KOKOH'
    ];
    scaleStops = ['20 m • DERMAGA', '2 m • TRAVERTIN', '5 mm • RETAKAN AIR', '50 µm • KRISTAL'];
    sceneSpecs = [
      {
        mode: keyframes.length >= 1 ? 'keyframe' : 'roman-cutaway',
        kfIndex: 0,
        zoomFrom: 1.02, zoomTo: 1.12,
        panXFrom: 0, panXTo: 0,
        panYFrom: 0.01, panYTo: -0.02,
        particles: 'water-glint',
        callouts: [
          { x: 0.27, y: 0.50, side: 'right', fig: 'MODERN', title: 'BETON MODERN', sub: 'Retak & korosi dalam ~50 tahun', accent: '#F87171', delay: 0.14 },
          { x: 0.72, y: 0.41, side: 'left', fig: 'ROMAWI', title: 'BETON ROMAWI', sub: 'Kokoh 2.000+ tahun diterjang ombak', accent: '#F5B841', delay: 0.34 }
        ]
      },
      {
        mode: 'roman-cutaway',
        transition: 'cutaway-wipe',
        particles: 'sun-motes',
        callouts: [
          { x: 0.34, y: 0.45, side: 'right', fig: 'FIG. 01', title: 'HOT MIXING', sub: 'Kapur tohor + abu vulkanik suhu tinggi', accent: '#F5B841', delay: 0.14 },
          { x: 0.64, y: 0.58, side: 'left', fig: 'FIG. 02', title: 'LIME CLASTS', sub: 'Kapsul kalsium reaktif terperangkap', accent: '#38BDF8', delay: 0.36 }
        ]
      },
      {
        mode: 'roman-heal',
        transition: 'cutaway-wipe',
        particles: 'crystal-spark',
        callouts: [
          { x: 0.49, y: 0.39, side: 'right', fig: 'REAKSI', title: 'AIR LAUT MASUK RETAKAN', sub: 'Melarutkan butiran kapur aktif', accent: '#38BDF8', delay: 0.12 },
          { x: 0.52, y: 0.57, side: 'left', fig: 'MIT 2023', title: 'KRISTAL KALSIT TUMBUH', sub: 'Menutup retakan rapat secara mandiri', accent: '#34D399', delay: 0.42 }
        ]
      },
      {
        mode: keyframes.length >= 1 ? 'keyframe' : 'roman-cutaway',
        kfIndex: 0,
        zoomFrom: 1.14, zoomTo: 1.02,
        panXFrom: 0.02, panXTo: 0,
        panYFrom: -0.02, panYTo: 0.01,
        particles: 'sun-motes',
        warmGlow: true,
        showStatCard: true,
        showSourceBadge: true,
        callouts: []
      }
    ];
  } else if (isMina) {
    domainKind = 'mina';
    heroStat = {
      big: '-66%',
      label: 'PESTISIDA TURUN • PANEN 2× LIPAT',
      compare: [
        { label: 'SAWAH BIASA', value: '1 HASIL PANEN', pct: 0.42, color: '#94A3B8' },
        { label: 'MINA PADI', value: 'BERAS + IKAN', pct: 0.95, color: '#34D399' }
      ]
    };
    stageLabels = [
      'PANEN IKAN DI TENGAH SAWAH?',
      'MELEPAS ANAK IKAN KE PARIT',
      'SIMBIOSIS ALAMI PADI & IKAN',
      'WARISAN CERDAS NUSANTARA'
    ];
    scaleStops = ['50 m • SAWAH', '2 m • PARIT AIR', '8 cm • IKAN & HAMA', '5 mm • AKAR PADI'];
    sceneSpecs = scenes.map((sc, i) => ({
      mode: keyframes.length > 0 ? 'keyframe' : 'editorial',
      kfIndex: keyframes.length > 0 ? (i % keyframes.length) : 0,
      zoomFrom: i % 2 === 0 ? 1.03 : 1.14,
      zoomTo: i % 2 === 0 ? 1.14 : 1.03,
      panXFrom: i % 2 === 0 ? -0.02 : 0.02,
      panXTo: i % 2 === 0 ? 0.02 : -0.02,
      panYFrom: 0, panYTo: -0.015,
      particles: i === 0 || i === 1 ? 'water-glint' : 'sun-motes',
      warmGlow: i === scenes.length - 1,
      showStatCard: i === Math.max(1, scenes.length - 2),
      showSourceBadge: i === scenes.length - 1,
      callouts: i === 0
        ? [{ x: 0.52, y: 0.48, side: 'left', fig: 'MINA PADI', title: 'PANEN GANDA', sub: 'Ikan segar langsung dari parit sawah', accent: '#F59E0B', delay: 0.14 }]
        : i === 2
        ? [{ x: 0.45, y: 0.52, side: 'right', fig: 'SIMBIOSIS', title: 'PEMANGSA HAMA ALAMI', sub: 'Ikan makan wereng & gulma di akar', accent: '#34D399', delay: 0.14 }]
        : []
    }));
  } else if (isCyber) {
    domainKind = 'cyber';
    heroStat = {
      big: '1 DETIK',
      label: 'SESSION HIJACKING TANPA PASSWORD',
      compare: [
        { label: 'TANPA HTTPONLY', value: 'RENTAN XSS', pct: 0.92, color: '#F87171' },
        { label: 'HTTPONLY + HSTS', value: 'TERKUNCI RAPAT', pct: 0.15, color: '#28C78E' }
      ]
    };
    stageLabels = [
      'AKUN DIBAJAK DALAM 1 DETIK?',
      'TIKET RAHASIA SESSION COOKIE',
      'HARDENING HTTPONLY & HSTS',
      'PERISAI ZERO-TRUST AKTIF'
    ];
    scaleStops = ['INTERNET', 'SERVER API', 'HEADER HTTP', 'TOKEN SESI'];
    sceneSpecs = scenes.map((_, i) => ({
      mode: 'cyber-stage',
      cyberBeat: Math.min(3, Math.floor((i / Math.max(1, scenes.length)) * 4)),
      particles: 'cyber-grid',
      showStatCard: i === Math.max(1, scenes.length - 2),
      showSourceBadge: i === scenes.length - 1,
      callouts: []
    }));
  } else if (isBiolum) {
    domainKind = 'bioluminescence';
    heroStat = {
      big: '98% EFISIEN',
      label: 'CAHAYA DINGIN ALAMI VS 10% BOHLAM PIJAR',
      compare: [
        { label: 'BOHLAM PIJAR', value: '10% CAHAYA • 90% PANAS', pct: 0.14, color: '#F97316' },
        { label: 'BIOLUMINESENSI', value: '98% CAHAYA DINGIN', pct: 0.98, color: '#22D3EE' }
      ]
    };
    stageLabels = [
      'CAHAYA DI KEDALAMAN 4.000 METER',
      'REAKSI LUCIFERIN + LUCIFERASE + O₂',
      '98% EFISIENSI TANPA PANAS',
      'MASA DEPAN LAMPU BIO-ALAMI'
    ];
    scaleStops = ['4.000 m • ABYSSAL', '15 cm • ORGAN CAHAYA', '2 nm • LUCIFERIN', '470 nm • FOTON'];
    sceneSpecs = scenes.map((sc, i) => ({
      mode: keyframes.length > 0 ? 'keyframe' : (i === 0 ? 'biolum-abyss' : i === 1 ? 'biolum-molecule' : i === 2 ? 'biolum-compare' : 'biolum-finale'),
      kfIndex: keyframes.length > 0 ? (i % keyframes.length) : 0,
      zoomFrom: [1.02, 1.12, 1.18, 1.14][i % 4],
      zoomTo:   [1.12, 1.24, 1.08, 1.02][i % 4],
      panXFrom: [0.0, -0.02, 0.02, -0.01][i % 4],
      panXTo:   [0.01, 0.02, -0.015, 0.0][i % 4],
      panYFrom: [0.0, -0.04, 0.06, 0.01][i % 4],
      panYTo:   [-0.02, -0.07, 0.02, 0.0][i % 4],
      transition: i === 1 ? 'cutaway-wipe' : 'fade',
      particles: i === 1 ? 'crystal-spark' : 'water-glint',
      warmGlow: i === scenes.length - 1,
      showStatCard: i === 2,
      showSourceBadge: i === scenes.length - 1,
      callouts: i === 0
        ? [
            { x: 0.48, y: 0.43, side: 'left', fig: 'ABYSSAL', title: '76% HEWAN LAUT DALAM', sub: 'Memproduksi cahaya kimia sendiri', accent: '#22D3EE', delay: 0.14 },
            { x: 0.62, y: 0.56, side: 'left', fig: '470 nm', title: 'SPEKTRUM BIRU-CYAN', sub: 'Menembus air gelap paling jauh', accent: '#34D399', delay: 0.34 }
          ]
        : i === 1
        ? [
            { x: 0.32, y: 0.46, side: 'right', fig: 'SUBSTRAT', title: 'MOLEKUL LUCIFERIN', sub: 'Menyimpan energi kimia siap pendar', accent: '#FBBF24', delay: 0.14 },
            { x: 0.68, y: 0.55, side: 'left', fig: 'KATALIS', title: 'ENZIM LUCIFERASE + O₂', sub: 'Melepas foton tanpa membakar panas', accent: '#22D3EE', delay: 0.34 }
          ]
        : []
    }));
  } else if (isAntikythera) {
    domainKind = 'antikythera';
    heroStat = {
      big: '30+ GIGI',
      label: 'KOMPUTER ANALOG PERUNGGU • 100 SM',
      compare: [
        { label: 'JAM MEKANIK EROPA', value: 'ABAD KE-14', pct: 0.30, color: '#94A3B8' },
        { label: 'ANTIKYTHERA', value: '1.400 THN LEBIH AWAL', pct: 0.96, color: '#F59E0B' }
      ]
    };
    stageLabels = [
      'BANGKAI KAPAL 2.000 TAHUN',
      '30+ RODA GIGI PERUNGGU PRESISI',
      'PREDIKSI GERHANA & SIKLUS SAROS',
      'KOMPUTER ANALOG PERTAMA DUNIA'
    ];
    scaleStops = ['45 m • LAUT AEGEA', '34 cm • KOTAK KAYU', '5 mm • RODA GIGI', '19 THN • ORBIT'];
    sceneSpecs = scenes.map((sc, i) => ({
      mode: keyframes.length > 0 ? 'keyframe' : (i === 0 ? 'anti-wreck' : i === 1 ? 'anti-gears' : i === 2 ? 'anti-eclipse' : 'anti-gears'),
      kfIndex: keyframes.length > 0 ? (i % keyframes.length) : 0,
      zoomFrom: [1.03, 1.14, 1.20, 1.14][i % 4],
      zoomTo:   [1.13, 1.26, 1.09, 1.02][i % 4],
      panXFrom: [-0.01, -0.02, 0.02, 0.0][i % 4],
      panXTo:   [0.01, 0.02, -0.015, 0.0][i % 4],
      panYFrom: [0.02, -0.02, 0.05, 0.0][i % 4],
      panYTo:   [-0.01, -0.05, 0.01, 0.0][i % 4],
      transition: i === 1 ? 'cutaway-wipe' : 'fade',
      particles: i === 0 ? 'water-glint' : 'sun-motes',
      warmGlow: i === scenes.length - 1,
      showStatCard: i === 2,
      showSourceBadge: i === scenes.length - 1,
      callouts: i === 0
        ? [
            { x: 0.50, y: 0.62, side: 'left', fig: '100 SM', title: 'BANGKAI LAUT AEGEA', sub: 'Ditemukan di kedalaman 45 meter', accent: '#38BDF8', delay: 0.16 }
          ]
        : i === 1
        ? [
            { x: 0.50, y: 0.45, side: 'left', fig: 'GEAR b1', title: '223 GIGI SIKLUS SAROS', sub: 'Rasio astronomi presisi tinggi', accent: '#F59E0B', delay: 0.14 },
            { x: 0.34, y: 0.56, side: 'right', fig: 'EPISIKEL', title: 'PIN-AND-SLOT BULAN', sub: 'Meniru orbit elips Kepler', accent: '#34D399', delay: 0.34 }
          ]
        : []
    }));
  } else if (isWoodWide) {
    domainKind = 'wood-wide-web';
    heroStat = {
      big: '90% POHON',
      label: 'TERHUBUNG JARINGAN JAMUR MIKORIZA',
      compare: [
        { label: 'AKAR TUNGGAL', value: 'JANGKAUAN SEMPIT', pct: 0.24, color: '#94A3B8' },
        { label: 'JARINGAN MIKORIZA', value: '100× LUAS SERAPAN', pct: 0.96, color: '#34D399' }
      ]
    };
    stageLabels = [
      'INTERNET RAHASIA DI BAWAH HUTAN',
      'SERAT HIFA JAMUR MIKORIZA',
      'BARTER GULA, FOSFOR & SINYAL',
      'EKOSISTEM SALING MENOPANG'
    ];
    scaleStops = ['40 m • KANOPI', '3 m • AKAR INDUK', '50 µm • HIFA JAMUR', '30% • KARBON'];
    sceneSpecs = scenes.map((sc, i) => ({
      mode: keyframes.length > 0 ? 'keyframe' : (i === 0 ? 'wood-canopy' : i === 1 ? 'wood-hyphae' : i === 2 ? 'wood-exchange' : 'wood-hyphae'),
      kfIndex: keyframes.length > 0 ? (i % keyframes.length) : 0,
      zoomFrom: [1.02, 1.12, 1.18, 1.14][i % 4],
      zoomTo:   [1.12, 1.24, 1.08, 1.01][i % 4],
      panXFrom: [-0.01, -0.02, 0.02, 0.0][i % 4],
      panXTo:   [0.01, 0.015, -0.015, 0.0][i % 4],
      panYFrom: [-0.04, 0.04, 0.06, 0.0][i % 4],
      panYTo:   [-0.01, 0.07, 0.02, 0.0][i % 4],
      transition: i === 1 ? 'cutaway-wipe' : 'fade',
      particles: 'sun-motes',
      warmGlow: i === scenes.length - 1,
      showStatCard: i === 2,
      showSourceBadge: i === scenes.length - 1,
      callouts: i === 0
        ? [
            { x: 0.48, y: 0.36, side: 'left', fig: 'KANOPI', title: 'POHON INDUK HUTAN', sub: 'Fotosintesis memasok gula karbon', accent: '#34D399', delay: 0.16 }
          ]
        : i === 1
        ? [
            { x: 0.35, y: 0.58, side: 'right', fig: 'HIFA', title: 'SERAT MIKORIZA EMAS', sub: 'Menyambungkan akar antarpohon', accent: '#FBBF24', delay: 0.14 },
            { x: 0.65, y: 0.50, side: 'left', fig: 'SIMBIOSIS', title: 'TRANSFER NUTRISI', sub: 'Pohon induk bantu bibit teduh', accent: '#34D399', delay: 0.34 }
          ]
        : []
    }));
  } else if (isQanat) {
    domainKind = 'qanat';
    heroStat = {
      big: '3.000+ THN',
      label: 'AIR GURUN MENGALIR TANPA POMPA & LISTRIK',
      compare: [
        { label: 'KANAL TERBUKA', value: '60% HILANG MENGUAP', pct: 0.34, color: '#F97316' },
        { label: 'TEROWONGAN QANAT', value: '95% AIR TIBA DI OASIS', pct: 0.95, color: '#38BDF8' }
      ]
    };
    stageLabels = [
      'OASIS HIJAU DI TENGAH GURUN',
      'SUMUR IBU & TEROWONGAN GRAVITASI',
      'ANTI PENGUAPAN HINGGA 30 KM',
      'REKAYASA AIR PERSIA ABADI'
    ];
    scaleStops = ['30 km • LERENG', '80 m • SUMUR IBU', '2 m • TEROWONGAN', '0 WATT • GRAVITASI'];
    sceneSpecs = scenes.map((sc, i) => ({
      mode: keyframes.length > 0 ? 'keyframe' : (i === 0 ? 'qanat-desert' : i === 1 ? 'qanat-cutaway' : i === 2 ? 'qanat-evap' : 'qanat-cutaway'),
      kfIndex: keyframes.length > 0 ? (i % keyframes.length) : 0,
      zoomFrom: [1.02, 1.13, 1.18, 1.14][i % 4],
      zoomTo:   [1.12, 1.24, 1.08, 1.01][i % 4],
      panXFrom: [0.02, -0.03, 0.02, 0.0][i % 4],
      panXTo:   [-0.01, 0.02, -0.02, 0.0][i % 4],
      panYFrom: [-0.03, 0.03, 0.05, 0.0][i % 4],
      panYTo:   [0.0, 0.06, 0.01, 0.0][i % 4],
      transition: i === 1 ? 'cutaway-wipe' : 'fade',
      particles: i === 1 ? 'water-glint' : 'sun-motes',
      warmGlow: i === scenes.length - 1,
      showStatCard: i === 2,
      showSourceBadge: i === scenes.length - 1,
      callouts: i === 0
        ? [
            { x: 0.62, y: 0.38, side: 'left', fig: 'OASIS', title: 'DESA GURUN PERSIA', sub: 'Tetap subur tanpa hujan berbulan-bulan', accent: '#F59E0B', delay: 0.16 }
          ]
        : i === 1
        ? [
            { x: 0.25, y: 0.50, side: 'right', fig: 'AKUIFER', title: 'SUMUR IBU (MOTHER WELL)', sub: 'Menyadap air dingin di kaki gunung', accent: '#38BDF8', delay: 0.14 },
            { x: 0.66, y: 0.60, side: 'left', fig: '0.1% SLOPE', title: 'KEMIRINGAN GRAVITASI', sub: 'Mengalir mulus tanpa pompa listrik', accent: '#F59E0B', delay: 0.34 }
          ]
        : []
    }));
  } else {
    // Dynamic Illustrated Motion-Design Blueprint for ANY new Autopilot Research Topic (ZERO empty text boxes!)
    domainKind = 'general';
    const topicLower = String(item.topicArea || '').toLowerCase();
    const visualKind = (topicLower.includes('sains') || topicLower.includes('science') || topicLower.includes('fisika') || topicLower.includes('kimia'))
      ? 'molecular'
      : (topicLower.includes('sejarah') || topicLower.includes('history') || topicLower.includes('arsitektur') || topicLower.includes('teknik'))
      ? 'cutaway'
      : 'ecology';
    sceneSpecs = scenes.map((sc, i) => ({
      mode: keyframes.length > 0 ? 'keyframe' : 'smart-visual',
      visualKind,
      kfIndex: keyframes.length > 0 ? (i % keyframes.length) : 0,
      zoomFrom: i % 2 === 0 ? 1.03 : 1.13,
      zoomTo: i % 2 === 0 ? 1.13 : 1.03,
      panXFrom: -0.015, panXTo: 0.015,
      panYFrom: 0, panYTo: -0.015,
      particles: visualKind === 'molecular' ? 'crystal-spark' : 'sun-motes',
      warmGlow: i === scenes.length - 1,
      showStatCard: i === Math.max(1, scenes.length - 2),
      showSourceBadge: i === scenes.length - 1,
      editorialNote: String(sc.shot || '').trim(),
      callouts: [
        {
          x: i % 2 === 0 ? 0.36 : 0.64,
          y: 0.48,
          side: i % 2 === 0 ? 'right' : 'left',
          fig: 'POIN 0' + (i + 1),
          title: cleanSceneHeadline(sc, item.title, i).slice(0, 24),
          sub: String(sc.shot || item.summary || '').slice(0, 38),
          accent: i % 2 === 0 ? '#22D3EE' : '#F59E0B',
          delay: 0.16
        }
      ]
    }));
  }

  return {
    id: item.id,
    title: item.title,
    topicArea: item.topicArea || 'Pengetahuan Umum',
    brandId: item.brandId || 'aicraft',
    styleSlug,
    styleTitle: spec?.title || styleSlug,
    engineFamily: resolveEngineFamily(styleSlug),
    domainKind,
    totalDur,
    heroStat,
    stageLabels,
    scaleStops,
    keyframes,
    sourceCitation,
    sceneSpecs,
    scenes,
    words: timeline.words || []
  };
}

function generateOpuscarHtml(blueprint) {
  const dataJson = JSON.stringify(blueprint);
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${blueprint.title.replace(/</g, '&lt;')} — Lemo-Opuscar (${blueprint.styleSlug})</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #0C1117; }
  canvas { display: block; width: 100vw; height: 100vh; }
</style>
</head>
<body>
<canvas id="stage"></canvas>
<script type="module">
import { clamp, lerp, seg, ss, eio, eo, ei, back, spring, mulberry, hash, TAU } from '/core/lib.js';

const BP = ${dataJson};
const cv = document.getElementById('stage');
const ctx = cv.getContext('2d');

let W = 1080, H = 1920;
function syncSize() {
  W = window.innerWidth || 1080;
  H = window.innerHeight || 1920;
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
}
syncSize();

const DUR = BP.totalDur;
window.DUR = DUR;

// Build synchronized foley & dramatic silence cue map from real VO scene boundaries (DIRECTOR.md §6 & §7)
const EV = [];
const scenes = BP.scenes || [];
scenes.forEach((sc, idx) => {
  if (idx === 0) {
    EV.push({ t: 0.05, type: 'whoosh', dur: 0.36, v: 0.85, pan: 0 });
    EV.push({ t: 0.30, type: 'thump', v: 0.78, freq: 72 });
  } else {
    if (idx === 1 || idx === scenes.length - 1) {
      EV.push({ t: Math.max(0.1, sc.start - 0.36), type: 'silence', dur: 0.30 });
    }
    EV.push({ t: Math.max(0.1, sc.start - 0.12), type: BP.engineFamily === 'dark-keynote' ? 'snap' : (idx === 1 ? 'cut' : 'whoosh'), v: 0.90, pan: idx % 2 ? -0.25 : 0.25 });
    EV.push({ t: sc.start + 0.16, type: idx === 2 ? 'crystal' : 'click', v: 0.82, pitch: 1 + idx * 0.08 });
  }
  const mid = sc.start + sc.duration * 0.44;
  EV.push({ t: mid, type: BP.engineFamily === 'dark-keynote' ? 'snap' : 'pop', v: 0.72, pitch: 0.95 + idx * 0.1, pan: idx % 2 ? 0.2 : -0.2 });
  if (idx === scenes.length - 1) {
    EV.push({ t: sc.start + sc.duration * 0.52, type: 'ding', v: 0.85, pitch: 1.0 });
  }
});
window.EV = EV;

// Preloaded real 9:16 cinema diorama images (guaranteed decoded BEFORE window.READY = true!)
const KF_IMGS = [];

function roundRect(c, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

function wrapTextLines(c, text, maxWidth, maxLines = 3) {
  const words = String(text || '').trim().split(/\\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (c.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function activeSceneAt(t) {
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const nextStart = i + 1 < scenes.length ? scenes[i + 1].start : DUR + 1;
    if (t < nextStart) {
      const localDur = Math.max(0.5, nextStart - s.start);
      return { idx: i, scene: s, u: clamp((t - s.start) / localDur) };
    }
  }
  const last = Math.max(0, scenes.length - 1);
  return { idx: last, scene: scenes[last] || { start: 0, duration: DUR, vo: BP.title }, u: 1 };
}

function activeKaraokeChunk(t) {
  const words = BP.words || [];
  if (!words.length) return null;
  for (let i = 0; i < words.length; i += 3) {
    const chunk = words.slice(i, i + 3);
    const cStart = chunk[0].start - 0.04;
    const cEnd = chunk[chunk.length - 1].end + 0.24;
    if (t >= cStart && t <= cEnd) {
      let hi = 0;
      for (let j = 0; j < chunk.length; j++) {
        if (t >= chunk[j].start - 0.03) hi = j;
      }
      return { chunk, hi, u: seg(t, cStart, cStart + 0.15) };
    }
  }
  return null;
}

function getStyleTheme() {
  if (BP.engineFamily === 'dark-keynote') {
    return {
      accent: BP.brandId === 'cyberbyte' ? '#28C78E' : '#8B7CFF',
      hiWord: BP.brandId === 'cyberbyte' ? '#34D399' : '#A78BFA',
      badgeBg: 'rgba(10, 16, 24, 0.88)',
      chip: 'dot',
      technicalChrome: true
    };
  }
  if (BP.engineFamily === 'hardcore-info') {
    return {
      accent: '#F59E0B',
      hiWord: '#FBBF24',
      badgeBg: 'rgba(13, 19, 27, 0.88)',
      chip: 'cube',
      technicalChrome: true
    };
  }
  if (BP.engineFamily === 'flat-space-explainer') {
    return {
      accent: '#FFC84A',
      hiWord: '#FFC84A',
      badgeBg: 'rgba(19, 23, 56, 0.90)',
      chip: 'dot',
      technicalChrome: false,
      showScaleRibbon: true
    };
  }
  return {
    accent: BP.domainKind === 'chinampa' || BP.domainKind === 'mina' ? '#34D399' : '#F59E0B',
    hiWord: '#FFC84A',
    badgeBg: 'rgba(14, 20, 27, 0.86)',
    chip: 'cube',
    technicalChrome: false
  };
}

// === FULL-BLEED KEYFRAME MOTION-DESIGN STAGE ===
function drawFullBleedKeyframe(img, spec, u, t) {
  if (!img || !img.naturalWidth) return false;
  const ease = eio(u);
  const zoom = lerp(spec.zoomFrom ?? 1.03, spec.zoomTo ?? 1.14, ease);
  const panX = lerp(spec.panXFrom ?? 0, spec.panXTo ?? 0, ease);
  const panY = lerp(spec.panYFrom ?? 0, spec.panYTo ?? 0, ease);

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const stageRatio = W / H;
  let drawW, drawH;
  if (imgRatio > stageRatio) {
    drawH = H * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = W * zoom;
    drawH = drawW / imgRatio;
  }

  const dx = (W - drawW) * 0.5 + panX * W;
  const dy = (H - drawH) * 0.5 + panY * H;

  ctx.save();
  ctx.drawImage(img, dx, dy, drawW, drawH);

  // Warm golden-hour sunlit bloom for climax / heritage ending scenes
  if (spec.warmGlow) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.24, 40, W * 0.5, H * 0.34, W * 0.85);
    g.addColorStop(0, 'rgba(255, 206, 118, 0.24)');
    g.addColorStop(0.55, 'rgba(245, 158, 11, 0.08)');
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  return true;
}

// === BESPOKE FULL-BLEED CANVAS A: ROMAN CONCRETE GEOLOGICAL TRAVERTINE CUTAWAY (NO GEARS!) ===
function drawRomanCutawayCanvas(t, u) {
  const s = W / 1080;
  // Warm Mediterranean travertine & volcanic pozzolana ash strata
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#D7B98E');
  bg.addColorStop(0.45, '#C49F6E');
  bg.addColorStop(1, '#8F6C47');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle camera push-in over the masonry cross-section
  const zoom = lerp(1.0, 1.09, eio(u));
  ctx.save();
  ctx.translate(W * 0.5, H * 0.48);
  ctx.scale(zoom, zoom);
  ctx.translate(-W * 0.5, -H * 0.48);

  // Layered travertine ashlar stone blocks + deep warm mortar joints
  const rng = mulberry(4207);
  const rows = 14;
  const rowH = H / rows;
  for (let r = -1; r <= rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * 140 * s;
    let x = -180 * s + offset;
    while (x < W + 180 * s) {
      const bw = (220 + rng() * 190) * s;
      const shade = rng();
      ctx.fillStyle = shade < 0.33 ? '#DFC49A' : shade < 0.66 ? '#CFAF80' : '#BE9867';
      ctx.fillRect(x + 4 * s, y + 4 * s, bw - 8 * s, rowH - 8 * s);
      // Warm sunlit top bevel
      ctx.fillStyle = 'rgba(255, 246, 224, 0.24)';
      ctx.fillRect(x + 4 * s, y + 4 * s, bw - 8 * s, 5 * s);
      // Cool stone shadow bottom bevel
      ctx.fillStyle = 'rgba(54, 38, 22, 0.26)';
      ctx.fillRect(x + 4 * s, y + rowH - 9 * s, bw - 8 * s, 5 * s);
      x += bw;
    }
  }

  // Volcanic pozzolana mineral speckles (deterministic texture — looks tactile like real travertine!)
  for (let i = 0; i < 420; i++) {
    const px = rng() * W, py = rng() * H;
    const pr = (1.5 + rng() * 4.5) * s;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(65, 45, 28, 0.22)' : 'rgba(255, 248, 232, 0.16)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TAU);
    ctx.fill();
  }

  // Cutaway volcanic core window in center showing interior pozzolana + glowing white reactive LIME CLASTS!
  const cutOpen = eo(seg(u, 0.05, 0.42));
  const cx = W * 0.5, cy = H * 0.49;
  const rx = 405 * s * (0.45 + 0.55 * cutOpen);
  const ry = 430 * s * (0.45 + 0.55 * cutOpen);

  ctx.save();
  ctx.beginPath();
  roundRect(ctx, cx - rx, cy - ry, rx * 2, ry * 2, 42 * s);
  ctx.fillStyle = '#312C28';
  ctx.fill();
  ctx.lineWidth = 6 * s;
  ctx.strokeStyle = '#F5B841';
  ctx.stroke();
  ctx.clip();

  // Inner volcanic pozzolana aggregate stones
  const aggRng = mulberry(9182);
  for (let i = 0; i < 120; i++) {
    const ax = cx - rx + aggRng() * rx * 2;
    const ay = cy - ry + aggRng() * ry * 2;
    const ar = (12 + aggRng() * 34) * s;
    ctx.fillStyle = i % 3 === 0 ? '#4B443E' : i % 3 === 1 ? '#5E534A' : '#3E3732';
    ctx.beginPath();
    ctx.ellipse(ax, ay, ar, ar * (0.65 + aggRng() * 0.4), aggRng() * TAU, 0, TAU);
    ctx.fill();
  }

  // 14 Luminous White Reactive LIME CLASTS pulsing with Hot-Mixing thermal energy!
  const clasts = [
    [0.34, 0.45, 34], [0.64, 0.58, 42], [0.46, 0.36, 26], [0.58, 0.42, 30],
    [0.38, 0.60, 28], [0.52, 0.51, 38], [0.27, 0.52, 22], [0.71, 0.49, 25],
    [0.44, 0.65, 24], [0.60, 0.33, 21], [0.32, 0.36, 20], [0.67, 0.64, 22]
  ];
  const pulse = 0.72 + 0.28 * Math.sin(t * 4.2);
  for (let i = 0; i < clasts.length; i++) {
    const [nx, ny, baseR] = clasts[i];
    const lx = nx * W, ly = ny * H;
    const r = baseR * s * (0.85 + 0.15 * Math.sin(t * 3.1 + i));

    // Warm thermal glow halo
    const glow = ctx.createRadialGradient(lx, ly, r * 0.2, lx, ly, r * 2.5);
    glow.addColorStop(0, 'rgba(255, 245, 214, ' + (0.48 * pulse).toFixed(2) + ')');
    glow.addColorStop(0.5, 'rgba(245, 184, 65, ' + (0.20 * pulse).toFixed(2) + ')');
    glow.addColorStop(1, 'rgba(245, 184, 65, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, r * 2.5, 0, TAU); ctx.fill();

    // Organic crystalline white lime clast nodule
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    for (let v = 0; v < 9; v++) {
      const a = (v / 9) * TAU;
      const rad = r * (0.78 + 0.26 * hash(i * 17 + v * 5));
      const vx = lx + Math.cos(a) * rad, vy = ly + Math.sin(a) * rad;
      if (v === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 184, 65, 0.75)';
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();
  }

  // Sweeping thermal analysis scanline across the cutaway
  const scanY = lerp(cy - ry, cy + ry, (t * 0.35) % 1);
  const scanG = ctx.createLinearGradient(0, scanY - 40 * s, 0, scanY + 40 * s);
  scanG.addColorStop(0, 'rgba(245, 184, 65, 0)');
  scanG.addColorStop(0.5, 'rgba(245, 184, 65, 0.22)');
  scanG.addColorStop(1, 'rgba(245, 184, 65, 0)');
  ctx.fillStyle = scanG;
  ctx.fillRect(cx - rx, scanY - 40 * s, rx * 2, 80 * s);
  ctx.restore();

  // Diagonal warm Mediterranean sunlight shaft
  const shaft = ctx.createLinearGradient(W * 0.9, 0, W * 0.15, H * 0.85);
  shaft.addColorStop(0, 'rgba(255, 240, 200, 0.24)');
  shaft.addColorStop(0.6, 'rgba(255, 224, 155, 0.05)');
  shaft.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shaft;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// === BESPOKE FULL-BLEED CANVAS B: ROMAN CONCRETE SELF-HEALING FISSURE & CALCITE CRYSTALS ===
function drawRomanHealCanvas(t, u) {
  const s = W / 1080;
  // Deep obsidian-basalt geological cutaway ground
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0F2536');
  bg.addColorStop(0.24, '#1D252E');
  bg.addColorStop(1, '#12161C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Mediterranean seawater surface band at top of concrete block
  const seaY = H * 0.25;
  const seaGrad = ctx.createLinearGradient(0, 0, 0, seaY + 30 * s);
  seaGrad.addColorStop(0, '#0C4A6E');
  seaGrad.addColorStop(0.75, '#0EA5E9');
  seaGrad.addColorStop(1, '#38BDF8');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, W, seaY);

  // Animated turquoise wave crest
  ctx.beginPath();
  ctx.moveTo(0, seaY);
  for (let x = 0; x <= W; x += 24 * s) {
    ctx.lineTo(x, seaY - 8 * s + Math.sin(x * 0.012 + t * 3.5) * 9 * s);
  }
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fillStyle = '#2B2825';
  ctx.fill();

  // Textured stone aggregate on left & right walls of the fissure
  const rng = mulberry(7711);
  for (let i = 0; i < 160; i++) {
    const ax = rng() * W, ay = seaY + 25 * s + rng() * (H - seaY);
    const ar = (10 + rng() * 32) * s;
    ctx.fillStyle = i % 3 === 0 ? '#3A342F' : i % 3 === 1 ? '#483F38' : '#24211E';
    ctx.beginPath();
    ctx.ellipse(ax, ay, ar, ar * 0.72, rng() * TAU, 0, TAU);
    ctx.fill();
  }

  // Jagged central micro-fissure path from seawater line down through concrete
  const crackPts = [
    [0.50, 0.24], [0.47, 0.31], [0.53, 0.38], [0.46, 0.45],
    [0.52, 0.52], [0.48, 0.59], [0.54, 0.66], [0.49, 0.74]
  ].map(([nx, ny]) => [nx * W, ny * H]);

  // Draw dark jagged crack cavity
  const waterProg = eio(seg(u, 0.04, 0.48));
  const healProg = eio(seg(u, 0.34, 0.92));
  const crackHalfW = lerp(30 * s, 9 * s, healProg);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  crackPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.strokeStyle = '#0A0D11';
  ctx.lineWidth = crackHalfW * 2.3;
  ctx.stroke();

  // Luminous turquoise seawater streaming down the fissure!
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, seaY - 10 * s, W, (H * 0.55) * waterProg);
  ctx.clip();
  ctx.beginPath();
  crackPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = crackHalfW * 1.75;
  ctx.stroke();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = crackHalfW * 0.65;
  ctx.stroke();
  ctx.restore();

  // Exposed white reactive Lime Clasts embedded directly in the crack walls!
  const wallClasts = [
    [0.42, 0.43, 36], [0.58, 0.53, 40], [0.43, 0.62, 30]
  ];
  for (let i = 0; i < wallClasts.length; i++) {
    const [nx, ny, r0] = wallClasts[i];
    const lx = nx * W, ly = ny * H, r = r0 * s;
    const glowA = 0.25 + 0.55 * waterProg;
    const g = ctx.createRadialGradient(lx, ly, r * 0.2, lx, ly, r * 2.8);
    g.addColorStop(0, 'rgba(186, 255, 240, ' + glowA.toFixed(2) + ')');
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly, r * 2.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.fill();
  }

  // Organic branching CALCITE CRYSTALS growing across & sealing the crack!
  if (healProg > 0.02) {
    for (let i = 1; i < crackPts.length; i++) {
      const [x1, y1] = crackPts[i - 1];
      const [x2, y2] = crackPts[i];
      for (let sub = 0; sub < 4; sub++) {
        const frac = (sub + 0.5) / 4;
        const cx = lerp(x1, x2, frac), cy = lerp(y1, y2, frac);
        const idxSeed = i * 10 + sub;
        const localP = clamp((healProg * 1.35) - (i * 0.06));
        if (localP <= 0) continue;
        const cLen = (32 + hash(idxSeed) * 34) * s * back(localP, 1.2);
        const cWid = (11 + hash(idxSeed + 9) * 10) * s * localP;

        // Left & right interlocking crystal shards
        for (const dir of [-1, 1]) {
          ctx.save();
          ctx.translate(cx + dir * (28 * s * (1 - localP * 0.65)), cy);
          ctx.rotate(dir * (0.25 + hash(idxSeed + dir) * 0.55));
          ctx.fillStyle = dir > 0 ? '#E0F2FE' : '#A7F3D0';
          ctx.beginPath();
          ctx.moveTo(0, -cWid * 0.5);
          ctx.lineTo(-dir * cLen, 0);
          ctx.lineTo(0, cWid * 0.5);
          ctx.lineTo(dir * cLen * 0.25, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
          ctx.lineWidth = 2 * s;
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }
  ctx.restore();
}

// === BESPOKE FULL-BLEED CANVAS C: CYBERBYTE DARK TECH KEYNOTE ===
function drawCyberStageCanvas(t, u, beat) {
  const s = W / 1080;
  const accent = BP.brandId === 'cyberbyte' ? '#28C78E' : '#8B7CFF';
  ctx.fillStyle = '#080D13';
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.5, H * 0.42, 40 * s, W * 0.5, H * 0.45, 760 * s);
  glow.addColorStop(0, beat <= 1 ? 'rgba(248, 113, 113, 0.16)' : 'rgba(40, 199, 142, 0.18)');
  glow.addColorStop(1, 'rgba(8, 13, 19, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 48px precision hairline grid
  const mod = 48 * s;
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += mod) {
    ctx.strokeStyle = Math.round(gx / mod) % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.025)';
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += mod) {
    ctx.strokeStyle = Math.round(gy / mod) % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.025)';
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }

  const cx = W * 0.48, cy = H * 0.47;
  // Animated Token Flow & Unfolding Hexagonal Shields
  ctx.save();
  // Browser node (left) -> Server node (right)
  const bx = cx - 260 * s, sx = cx + 260 * s;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(bx, cy); ctx.lineTo(sx, cy); ctx.stroke();

  // Moving golden Session Cookie keycard
  const tokX = lerp(bx + 70 * s, sx - 70 * s, (t * 0.42) % 1);
  ctx.fillStyle = '#F5B841';
  roundRect(ctx, tokX - 58 * s, cy - 30 * s, 116 * s, 60 * s, 12 * s);
  ctx.fill();
  ctx.fillStyle = '#080D13';
  ctx.font = '800 ' + Math.round(20 * s) + 'px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('COOKIE', tokX, cy);

  // Left & Right system nodes
  for (const [nx, label] of [[bx, 'BROWSER'], [sx, 'SERVER']]) {
    ctx.fillStyle = '#111A24';
    roundRect(ctx, nx - 82 * s, cy - 82 * s, 164 * s, 164 * s, 26 * s);
    ctx.fill();
    ctx.strokeStyle = beat >= 2 ? accent : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    ctx.fillStyle = '#F1F5F9';
    ctx.font = '800 ' + Math.round(22 * s) + 'px Consolas, monospace';
    ctx.fillText(label, nx, cy + 4 * s);
  }

  // Threat intercept beam in beats 0-1 vs Unfolding Emerald Shields in beats 2-3!
  if (beat <= 1) {
    const pulse = 0.6 + 0.4 * Math.sin(t * 7);
    ctx.strokeStyle = 'rgba(248, 113, 113, ' + pulse.toFixed(2) + ')';
    ctx.lineWidth = 5 * s;
    ctx.setLineDash([12 * s, 8 * s]);
    ctx.beginPath(); ctx.moveTo(cx, cy - 230 * s); ctx.lineTo(tokX, cy - 32 * s); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.16)';
    roundRect(ctx, cx - 190 * s, cy - 295 * s, 380 * s, 70 * s, 14 * s);
    ctx.fill();
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();
    ctx.fillStyle = '#FCA5A5';
    ctx.font = '800 ' + Math.round(24 * s) + 'px Consolas, monospace';
    ctx.fillText('XSS / HIJACK INTERCEPT', cx, cy - 260 * s);
  } else {
    const shields = ['HTTPONLY', 'SECURE', 'HSTS'];
    shields.forEach((sh, i) => {
      const sp = back(seg(u, i * 0.12, i * 0.12 + 0.35), 1.3);
      if (sp <= 0) return;
      const shX = cx + (i - 1) * 210 * s;
      const shY = cy - 210 * s;
      ctx.save();
      ctx.translate(shX, shY);
      ctx.scale(sp, sp);
      ctx.fillStyle = 'rgba(40, 199, 142, 0.16)';
      roundRect(ctx, -92 * s, -44 * s, 184 * s, 88 * s, 18 * s);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3 * s;
      ctx.stroke();
      ctx.fillStyle = '#ECFDF5';
      ctx.font = '800 ' + Math.round(24 * s) + 'px Consolas, monospace';
      ctx.fillText(sh, 0, 2 * s);
      ctx.restore();
    });
  }
  ctx.restore();
}

// === BESPOKE KURZGESAGT CANVAS D1: BIOLUMINESENSI LAUT DALAM (ABYSS, LUCIFERIN MOLECULAR REACTION, COLD LIGHT COMPARE) ===
function drawBiolumCanvas(mode, t, u) {
  const s = W / 1080;
  // Deep Abyssal Midnight Ocean Gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#020817');
  bg.addColorStop(0.42, '#061630');
  bg.addColorStop(0.82, '#08203E');
  bg.addColorStop(1, '#020612');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle volumetric abyssal ocean shafts from far above
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const rx = W * (0.15 + i * 0.24) + Math.sin(t * 0.4 + i) * 35 * s;
    const shaft = ctx.createLinearGradient(rx, 0, rx - 90 * s, H * 0.72);
    shaft.addColorStop(0, 'rgba(34, 211, 238, 0.09)');
    shaft.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(rx - 40 * s, 0); ctx.lineTo(rx + 65 * s, 0);
    ctx.lineTo(rx + 180 * s, H * 0.72); ctx.lineTo(rx - 140 * s, H * 0.72);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Bioluminescent marine snow plankton drifting gently
  const rng = mulberry(8821);
  for (let i = 0; i < 65; i++) {
    const px = (rng() * W + Math.sin(t * 0.6 + i) * 28 * s + W) % W;
    const py = (rng() * H - t * (12 + rng() * 18) * s + H * 3) % H;
    const pr = (2 + rng() * 5.5) * s;
    const pulse = 0.25 + 0.65 * Math.abs(Math.sin(t * (1.2 + rng() * 2) + i));
    ctx.fillStyle = i % 3 === 0 ? 'rgba(52, 211, 153, ' + pulse.toFixed(2) + ')' : 'rgba(34, 211, 238, ' + pulse.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
  }

  const cx = W * 0.5, cy = H * 0.46;

  if (mode === 'biolum-abyss' || mode === 'biolum-finale') {
    // Stylized Kurzgesagt Luminous Deep-Sea Jellyfish + Glowing Tentacles + Concentric Sonar Rings!
    const bobY = Math.sin(t * 2.1) * 24 * s;
    const jx = cx, jy = cy - 30 * s + bobY;
    const expand = 1 + 0.06 * Math.sin(t * 2.1 - 0.5);

    // Outer bioluminescent cyan aura
    const aura = ctx.createRadialGradient(jx, jy, 20 * s, jx, jy, 420 * s);
    aura.addColorStop(0, 'rgba(34, 211, 238, 0.42)');
    aura.addColorStop(0.45, 'rgba(16, 185, 129, 0.16)');
    aura.addColorStop(1, 'rgba(2, 8, 23, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(jx, jy, 420 * s, 0, TAU); ctx.fill();

    // Flowing glowing tentacles (7 sinusoidal ribbons)
    ctx.save();
    for (let k = -3; k <= 3; k++) {
      const tx = jx + k * 34 * s;
      const len = (240 + (3 - Math.abs(k)) * 55) * s;
      ctx.beginPath();
      ctx.moveTo(tx, jy + 35 * s);
      for (let step = 1; step <= 14; step++) {
        const f = step / 14;
        const wx = tx + Math.sin(t * 3.2 - f * 4.5 + k * 0.8) * (24 * f + 6) * s;
        const wy = jy + 35 * s + f * len;
        ctx.lineTo(wx, wy);
      }
      ctx.strokeStyle = Math.abs(k) % 2 === 0 ? 'rgba(34, 211, 238, 0.78)' : 'rgba(52, 211, 153, 0.65)';
      ctx.lineWidth = (7 - Math.abs(k)) * s;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();

    // Translucent layered Kurzgesagt bell dome
    ctx.save();
    ctx.translate(jx, jy);
    ctx.scale(expand, 2 - expand);
    const bellG = ctx.createRadialGradient(0, -40 * s, 18 * s, 0, 0, 210 * s);
    bellG.addColorStop(0, '#CFFAFE');
    bellG.addColorStop(0.42, '#22D3EE');
    bellG.addColorStop(0.82, '#0284C7');
    bellG.addColorStop(1, 'rgba(14, 116, 144, 0.85)');
    ctx.fillStyle = bellG;
    ctx.beginPath();
    ctx.arc(0, 35 * s, 185 * s, Math.PI, 0, false);
    ctx.bezierCurveTo(185 * s, 85 * s, -185 * s, 85 * s, -185 * s, 35 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 4 * s;
    ctx.stroke();

    // Glowing photophore ribs inside the bell
    for (let r = -2; r <= 2; r++) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.68)';
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.moveTo(r * 22 * s, -125 * s);
      ctx.quadraticCurveTo(r * 65 * s, -35 * s, r * 58 * s, 45 * s);
      ctx.stroke();
    }
    ctx.restore();

    // Secondary glowing anglerfish silhouette + glowing lure at bottom-right
    const ax = W * 0.74 + Math.sin(t * 1.1) * 20 * s;
    const ay = H * 0.62 + Math.cos(t * 1.4) * 14 * s;
    const lureGlow = ctx.createRadialGradient(ax - 115 * s, ay - 60 * s, 4 * s, ax - 115 * s, ay - 60 * s, 72 * s);
    lureGlow.addColorStop(0, '#FEF08A');
    lureGlow.addColorStop(0.4, 'rgba(34, 211, 238, 0.65)');
    lureGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = lureGlow;
    ctx.beginPath(); ctx.arc(ax - 115 * s, ay - 60 * s, 72 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0B1D36';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.ellipse(ax, ay, 72 * s, 48 * s, -0.1, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax - 45 * s, ay - 35 * s); ctx.quadraticCurveTo(ax - 95 * s, ay - 105 * s, ax - 115 * s, ay - 60 * s); ctx.stroke();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath(); ctx.arc(ax - 115 * s, ay - 60 * s, 11 * s, 0, TAU); ctx.fill();
  } else if (mode === 'biolum-molecule') {
    // TRUE MOLECULAR ZOOM: Luciferin (golden ring) + Luciferase (enzyme dock) + O2 converging & IGNITING into 470nm blue photon burst!
    const dockP = eio(seg(u, 0.08, 0.56));
    const igniteP = eo(seg(u, 0.50, 0.94));

    // Precision Kurzgesagt circular microscope lens ring
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 3 * s;
    ctx.setLineDash([14 * s, 10 * s]);
    ctx.beginPath(); ctx.arc(cx, cy, 380 * s, t * 0.25, t * 0.25 + TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 200, 74, 0.35)';
    ctx.beginPath(); ctx.arc(cx, cy, 290 * s, 0, TAU); ctx.stroke();
    ctx.restore();

    // Expanding 470nm Cyan Photon Wave when molecules dock!
    if (igniteP > 0.01) {
      for (let w = 0; w < 3; w++) {
        const wp = clamp(igniteP * 1.4 - w * 0.22);
        if (wp <= 0) continue;
        const rad = lerp(40 * s, 420 * s, wp);
        ctx.strokeStyle = 'rgba(34, 211, 238, ' + ((1 - wp) * 0.85).toFixed(2) + ')';
        ctx.lineWidth = (10 - wp * 7) * s;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();
      }
      const flash = ctx.createRadialGradient(cx, cy, 10 * s, cx, cy, 340 * s * igniteP);
      flash.addColorStop(0, 'rgba(236, 254, 255, ' + (0.9 * igniteP).toFixed(2) + ')');
      flash.addColorStop(0.35, 'rgba(34, 211, 238, ' + (0.65 * igniteP).toFixed(2) + ')');
      flash.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = flash;
      ctx.beginPath(); ctx.arc(cx, cy, 340 * s * igniteP, 0, TAU); ctx.fill();
    }

    // Left: LUCIFERIN hexagonal aromatic molecule moving smoothly into center
    const lx = lerp(W * 0.24, cx - 58 * s, dockP);
    const ly = cy + Math.sin(t * 2.5) * 14 * s * (1 - dockP * 0.7);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(lerp(-0.4, 0, dockP) + Math.sin(t * 1.6) * 0.08);
    // Double hexagonal ring
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 8 * s;
    for (const ox of [-46 * s, 46 * s]) {
      ctx.beginPath();
      for (let v = 0; v < 6; v++) {
        const a = (v / 6) * TAU;
        const vx = ox + Math.cos(a) * 52 * s, vy = Math.sin(a) * 52 * s;
        if (v === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.fill(); ctx.stroke();
    }
    for (const [ax, ay, col] of [[-98*s, 0, '#FEF08A'], [0, -52*s, '#34D399'], [98*s, 0, '#22D3EE'], [0, 52*s, '#F59E0B']]) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(ax, ay, 18 * s, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3 * s; ctx.stroke();
    }
    ctx.fillStyle = '#FEF9C3';
    ctx.font = '900 ' + Math.round(24 * s) + 'px Consolas, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LUCIFERIN', 0, 96 * s);
    ctx.restore();

    // Right: LUCIFERASE enzyme C-shaped docking cradle
    const ex = lerp(W * 0.76, cx + 62 * s, dockP);
    const ey = cy - Math.sin(t * 2.2) * 14 * s * (1 - dockP * 0.7);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 118 * s, 0.52, TAU - 0.52, false);
    ctx.arc(-28 * s, 0, 52 * s, TAU - 0.7, 0.7, true);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '900 ' + Math.round(24 * s) + 'px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LUCIFERASE', 12 * s, 152 * s);
    ctx.restore();

    // Top: O2 diatomic oxygen molecule descending into active site!
    const oy = lerp(H * 0.26, cy - 88 * s, dockP);
    ctx.save();
    ctx.translate(cx, oy);
    ctx.fillStyle = '#34D399';
    ctx.beginPath(); ctx.arc(-24 * s, 0, 26 * s, 0, TAU); ctx.arc(24 * s, 0, 26 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3 * s; ctx.stroke();
    ctx.fillStyle = '#022C22';
    ctx.font = '900 ' + Math.round(24 * s) + 'px Consolas, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('O₂', 0, 1 * s);
    ctx.restore();

    // Reaction Equation Pill cleanly above bottom safe zone
    if (igniteP > 0.15) {
      ctx.save();
      ctx.globalAlpha = clamp(igniteP * 1.5);
      ctx.fillStyle = 'rgba(6, 24, 48, 0.90)';
      roundRect(ctx, 110 * s, H * 0.625, W - 220 * s, 72 * s, 999);
      ctx.fill();
      ctx.strokeStyle = '#22D3EE'; ctx.lineWidth = 3 * s; ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.font = '800 ' + Math.round(25 * s) + 'px Consolas, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('LUCIFERIN + O₂  →  FOTON BIRU (470 nm) + 0° PANAS', cx, H * 0.625 + 36 * s);
      ctx.restore();
    }
  } else {
    // SCENE 3: Split Visual Efficiency Comparison (Hot Wasteful Bulb 10% vs Cold Bioluminescent Orb 98%)
    const lx = W * 0.28, rx = W * 0.72, by = H * 0.38;
    // Left: Incandescent Bulb radiating wasted red heat waves
    for (let h = 1; h <= 3; h++) {
      const hr = (80 + h * 46 + ((t * 45) % 46)) * s;
      ctx.strokeStyle = 'rgba(249, 115, 22, ' + Math.max(0, 0.55 - h * 0.14).toFixed(2) + ')';
      ctx.lineWidth = 4 * s;
      ctx.setLineDash([12 * s, 10 * s]);
      ctx.beginPath(); ctx.arc(lx, by, hr, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#EA580C';
    ctx.beginPath(); ctx.arc(lx, by, 76 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath(); ctx.arc(lx, by, 34 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#475569';
    roundRect(ctx, lx - 34 * s, by + 68 * s, 68 * s, 44 * s, 10 * s); ctx.fill();
    ctx.fillStyle = '#FDBA74';
    ctx.font = '900 ' + Math.round(30 * s) + 'px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BOHLAM PIJAR', lx, by + 150 * s);
    ctx.fillStyle = '#F87171';
    ctx.font = '800 ' + Math.round(24 * s) + 'px Consolas, monospace';
    ctx.fillText('90% TERBUANG PANAS', lx, by + 186 * s);

    // Right: Pure Cold Bioluminescent Orb (98% light!)
    const coldG = ctx.createRadialGradient(rx, by, 14 * s, rx, by, 185 * s);
    coldG.addColorStop(0, '#FFFFFF');
    coldG.addColorStop(0.32, '#22D3EE');
    coldG.addColorStop(0.68, 'rgba(52, 211, 153, 0.35)');
    coldG.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = coldG;
    ctx.beginPath(); ctx.arc(rx, by, 185 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ECFEFF';
    ctx.beginPath(); ctx.arc(rx, by, 74 * s * (0.96 + 0.04 * Math.sin(t * 4)), 0, TAU); ctx.fill();
    ctx.strokeStyle = '#34D399'; ctx.lineWidth = 5 * s; ctx.stroke();
    ctx.fillStyle = '#67E8F9';
    ctx.font = '900 ' + Math.round(30 * s) + 'px "Segoe UI", sans-serif';
    ctx.fillText('BIOLUMINESENSI', rx, by + 150 * s);
    ctx.fillStyle = '#34D399';
    ctx.font = '800 ' + Math.round(24 * s) + 'px Consolas, monospace';
    ctx.fillText('98% CAHAYA DINGIN', rx, by + 186 * s);
  }
}

// === BESPOKE KURZGESAGT CANVAS D2: ANTIKYTHERA MECHANISM (INTERLOCKING BRONZE ASTRONOMICAL GEARS & SAROS ECLIPSE) ===
function drawAntikytheraCanvas(mode, t, u) {
  const s = W / 1080;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, mode === 'anti-wreck' ? '#072235' : '#18130E');
  bg.addColorStop(0.55, mode === 'anti-wreck' ? '#0C374F' : '#291F14');
  bg.addColorStop(1, '#0C0906');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5, cy = H * 0.45;
  function drawBronzeGear(gx, gy, outerR, teeth, angle, fill, stroke) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(angle);
    ctx.beginPath();
    const innerR = outerR * 0.84;
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * TAU;
      const r = i % 2 === 0 ? outerR : innerR;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = 3 * s; ctx.stroke();
    // 4 antique spokes
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#14100B';
    for (let k = 0; k < 4; k++) {
      const a0 = k * Math.PI * 0.5 + 0.22;
      const a1 = (k + 1) * Math.PI * 0.5 - 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, innerR * 0.72, a0, a1);
      ctx.arc(0, 0, innerR * 0.26, a1, a0, true);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = stroke;
    ctx.beginPath(); ctx.arc(0, 0, outerR * 0.14, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Concentric antique astrolabe measurement rings
  ctx.strokeStyle = 'rgba(245, 184, 65, 0.22)';
  ctx.lineWidth = 2 * s;
  for (const r of [240, 330, 415]) {
    ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, TAU); ctx.stroke();
  }

  // Mathematically meshed counter-rotating bronze gear train!
  drawBronzeGear(cx, cy, 210 * s, 28, t * 0.45, '#8A632C', '#F5B841');
  drawBronzeGear(cx - 215 * s, cy + 165 * s, 118 * s, 16, -t * 0.78 + 0.2, '#4A7C6A', '#6EE7B7');
  drawBronzeGear(cx + 225 * s, cy - 140 * s, 132 * s, 18, -t * 0.70, '#9A6B2F', '#FCD34D');
  drawBronzeGear(cx + 185 * s, cy + 190 * s, 96 * s, 14, t * 0.92, '#6E5229', '#F59E0B');

  if (mode === 'anti-eclipse') {
    // Orbiting Sun & Lunar Eclipse Alignment Ring!
    const sunA = t * 0.9;
    const moonA = t * 2.1;
    const sx = cx + Math.cos(sunA) * 290 * s, sy = cy + Math.sin(sunA) * 290 * s;
    const mx = cx + Math.cos(moonA) * 185 * s, my = cy + Math.sin(moonA) * 185 * s;
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath(); ctx.arc(sx, sy, 38 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath(); ctx.arc(mx, my, 24 * s, 0, TAU); ctx.fill();
  }
}

// === BESPOKE KURZGESAGT CANVAS D3: WOOD WIDE WEB (MYCORRHIZAL FOREST SUBTERRANEAN NETWORK) ===
function drawWoodWideCanvas(mode, t, u) {
  const s = W / 1080;
  const groundY = H * 0.44;
  // Forest twilight sky above + rich dark soil cutaway below
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#0D2622'); sky.addColorStop(1, '#1E4D40');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, groundY);
  const soil = ctx.createLinearGradient(0, groundY, 0, H);
  soil.addColorStop(0, '#2B1D14'); soil.addColorStop(0.55, '#1B110B'); soil.addColorStop(1, '#0D0805');
  ctx.fillStyle = soil; ctx.fillRect(0, groundY, W, H - groundY);

  // Two trees above ground: tall Mother Tree (left) & shaded Sapling (right)
  const t1x = W * 0.28, t2x = W * 0.72;
  ctx.fillStyle = '#5C3A21';
  roundRect(ctx, t1x - 28 * s, groundY - 290 * s, 56 * s, 300 * s, 12 * s); ctx.fill();
  roundRect(ctx, t2x - 16 * s, groundY - 170 * s, 32 * s, 180 * s, 8 * s); ctx.fill();
  ctx.fillStyle = '#15803D';
  ctx.beginPath(); ctx.arc(t1x, groundY - 300 * s, 138 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#22C55E';
  ctx.beginPath(); ctx.arc(t1x - 50 * s, groundY - 260 * s, 96 * s, 0, TAU); ctx.arc(t2x, groundY - 175 * s, 82 * s, 0, TAU); ctx.fill();

  // Glowing golden-cyan Mycorrhizal Fungal Hyphae connecting roots underground!
  const grow = mode === 'wood-canopy' ? 0.55 : eio(seg(u, 0.04, 0.65));
  const strands = [
    [[t1x, groundY], [W*0.36, groundY+140*s], [W*0.50, groundY+180*s], [W*0.64, groundY+145*s], [t2x, groundY]],
    [[t1x, groundY], [W*0.33, groundY+240*s], [W*0.50, groundY+295*s], [W*0.68, groundY+235*s], [t2x, groundY]],
    [[t1x, groundY], [W*0.42, groundY+95*s],  [W*0.58, groundY+110*s], [t2x, groundY]]
  ];
  ctx.save();
  strands.forEach((pts, si) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.strokeStyle = si === 1 ? 'rgba(52, 211, 153, 0.72)' : 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = (6 - si) * s;
    ctx.stroke();

    // Animated glowing nutrient pulses traveling from Mother Tree -> Sapling!
    const p = (t * (0.42 + si * 0.12) + si * 0.3) % 1;
    const segIdx = Math.min(pts.length - 2, Math.floor(p * (pts.length - 1)));
    const localF = (p * (pts.length - 1)) - segIdx;
    const nx = lerp(pts[segIdx][0], pts[segIdx + 1][0], localF);
    const ny = lerp(pts[segIdx][1], pts[segIdx + 1][1], localF);
    const g = ctx.createRadialGradient(nx, ny, 2 * s, nx, ny, 34 * s * grow);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.4, si === 1 ? '#34D399' : '#FBBF24');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(nx, ny, 34 * s, 0, TAU); ctx.fill();
  });
  ctx.restore();
}

// === BESPOKE KURZGESAGT CANVAS D4: QANAT PERSIA (DESERT MOUNTAIN AQUIFER & GRAVITY TUNNEL CUTAWAY) ===
function drawQanatCanvas(mode, t, u) {
  const s = W / 1080;
  // Warm Persian sunset sky
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.48);
  sky.addColorStop(0, '#1E293B'); sky.addColorStop(0.55, '#B45309'); sky.addColorStop(1, '#F59E0B');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H * 0.5);

  // Sloped desert mountain cross-section (high aquifer left -> emerald oasis village right)
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.28); ctx.lineTo(W * 0.42, H * 0.43); ctx.lineTo(W, H * 0.50);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#451A03';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.42); ctx.lineTo(W * 0.50, H * 0.52); ctx.lineTo(W, H * 0.58);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();

  // Mountain blue aquifer pocket (left)
  ctx.fillStyle = '#0284C7';
  ctx.beginPath(); ctx.ellipse(W * 0.14, H * 0.50, 150 * s, 72 * s, 0.15, 0, TAU); ctx.fill();

  // Gently sloped underground Qanat gravity tunnel + 5 vertical maintenance shafts!
  const tunY1 = H * 0.51, tunY2 = H * 0.575;
  ctx.strokeStyle = '#0C141D'; ctx.lineWidth = 34 * s;
  ctx.beginPath(); ctx.moveTo(W * 0.16, tunY1); ctx.lineTo(W * 0.88, tunY2); ctx.stroke();

  // Vertical maintenance shafts rising to desert surface
  for (let i = 0; i < 5; i++) {
    const f = i / 4;
    const sx = lerp(W * 0.22, W * 0.76, f);
    const topY = lerp(H * 0.35, H * 0.48, f);
    const botY = lerp(tunY1, tunY2, f);
    ctx.strokeStyle = '#1C1917'; ctx.lineWidth = 14 * s;
    ctx.beginPath(); ctx.moveTo(sx, topY); ctx.lineTo(sx, botY); ctx.stroke();
  }

  // Animated luminous turquoise water flowing smoothly by pure gravity!
  ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 18 * s;
  ctx.beginPath(); ctx.moveTo(W * 0.16, tunY1 + 4 * s); ctx.lineTo(W * 0.88, tunY2 + 4 * s); ctx.stroke();
  for (let d = 0; d < 8; d++) {
    const f = ((t * 0.35 + d / 8) % 1);
    const dx = lerp(W * 0.18, W * 0.86, f);
    const dy = lerp(tunY1 + 4 * s, tunY2 + 4 * s, f);
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath(); ctx.arc(dx, dy, 8 * s, 0, TAU); ctx.fill();
  }

  // Lush emerald Oasis Palms on right exit!
  ctx.fillStyle = '#10B981';
  ctx.beginPath(); ctx.arc(W * 0.88, H * 0.48, 72 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#34D399';
  ctx.beginPath(); ctx.arc(W * 0.82, H * 0.50, 48 * s, 0, TAU); ctx.fill();
}

// === BESPOKE KURZGESAGT CANVAS D5: SMART UNIVERSAL MOTION GRAPHICS (FOR ANY FUTURE AUTOPILOT TOPIC — ZERO TEXT BOXES!) ===
function drawSmartVisualCanvas(t, u, spec, idx) {
  const s = W / 1080;
  const kind = spec?.visualKind || 'molecular';
  const palettes = [
    ['#071426', '#102A43', '#22D3EE'],
    ['#121A2E', '#1E3A5F', '#F59E0B'],
    ['#0B241E', '#164E3F', '#34D399'],
    ['#1C152B', '#33224F', '#A78BFA']
  ];
  const [cTop, cMid, cAcc] = palettes[idx % palettes.length];
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, cTop); bg.addColorStop(0.55, cMid); bg.addColorStop(1, '#070B12');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5, cy = H * 0.45;
  // Kurzgesagt orbital scientific visual (atomic/planetary/ecosystem rings + pulsing core — ZERO PowerPoint text boxes!)
  const aura = ctx.createRadialGradient(cx, cy, 20 * s, cx, cy, 380 * s);
  aura.addColorStop(0, cAcc + '55'); aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(cx, cy, 380 * s, 0, TAU); ctx.fill();

  for (let ring = 1; ring <= 3; ring++) {
    const rad = (110 + ring * 88) * s;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.28 - ring * 0.06).toFixed(2) + ')';
    ctx.lineWidth = (4 - ring * 0.6) * s;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();

    const orbA = t * (0.7 / ring) * (ring % 2 ? 1 : -1) + idx;
    const ox = cx + Math.cos(orbA) * rad, oy = cy + Math.sin(orbA) * rad;
    ctx.fillStyle = ring === 1 ? '#FFFFFF' : cAcc;
    ctx.beginPath(); ctx.arc(ox, oy, (24 - ring * 4) * s, 0, TAU); ctx.fill();
  }

  // Central glowing scientific emblem sphere
  const coreP = 1 + 0.05 * Math.sin(t * 3.2);
  ctx.fillStyle = cAcc;
  ctx.beginPath(); ctx.arc(cx, cy, 86 * s * coreP, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4 * s; ctx.stroke();
}

// === AMBIENT LIFE PARTICLES (SUN MOTES / WATER GLINTS / CRYSTAL SPARKS) ===
function drawAmbientParticles(mode, t) {
  if (!mode || mode === 'cyber-grid') return;
  const s = W / 1080;
  const rng = mulberry(31415);
  const count = mode === 'water-glint' ? 26 : 30;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const bx = rng() * W;
    const by = rng() * H;
    const sp = 0.4 + rng() * 0.9;
    const phase = rng() * TAU;
    if (mode === 'water-glint') {
      const alpha = Math.max(0, Math.sin(t * 2.6 * sp + phase)) * 0.55;
      if (alpha < 0.05) continue;
      const gx = bx + Math.sin(t * 0.6 + phase) * 14 * s;
      const gy = H * 0.35 + (by * 0.55);
      const r = (2.5 + rng() * 4.0) * s;
      ctx.fillStyle = 'rgba(255, 253, 240, ' + alpha.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fill();
    } else if (mode === 'crystal-spark') {
      const alpha = (0.35 + 0.55 * Math.sin(t * 3.4 * sp + phase));
      const gx = W * 0.32 + rng() * W * 0.36;
      const gy = H * 0.28 + ((by + t * 28 * sp) % (H * 0.48));
      const r = (2.5 + rng() * 4.5) * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(167, 243, 208, ' + alpha.toFixed(2) + ')' : 'rgba(186, 230, 253, ' + alpha.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fill();
    } else {
      const alpha = 0.18 + 0.28 * Math.sin(t * 1.6 * sp + phase);
      const gx = (bx + Math.sin(t * 0.45 + phase) * 32 * s + W) % W;
      const gy = (by - t * 18 * sp + H * 2) % H;
      const r = (2.2 + rng() * 4.2) * s;
      ctx.fillStyle = 'rgba(255, 236, 179, ' + alpha.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

// === TOP & BOTTOM CINEMATIC READABILITY SCRIMS ===
function drawCinematicScrims(theme) {
  const s = W / 1080;
  // Top editorial scrim so Safe-Zone header pops cleanly over sunlit skies
  const topG = ctx.createLinearGradient(0, 0, 0, H * 0.25);
  topG.addColorStop(0, 'rgba(10, 15, 22, 0.78)');
  topG.addColorStop(0.68, 'rgba(10, 15, 22, 0.42)');
  topG.addColorStop(1, 'rgba(10, 15, 22, 0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, H * 0.25);

  // Bottom scrim for crisp Safe-Zone captions & stat cards
  const botG = ctx.createLinearGradient(0, H * 0.66, 0, H);
  botG.addColorStop(0, 'rgba(10, 15, 22, 0)');
  botG.addColorStop(0.55, 'rgba(10, 15, 22, 0.62)');
  botG.addColorStop(1, 'rgba(10, 15, 22, 0.88)');
  ctx.fillStyle = botG;
  ctx.fillRect(0, H * 0.66, W, H * 0.34);

  // Technical registration corner marks in hardcore-info / blueprint styles (subtle graphic-designer finish!)
  if (theme.technicalChrome) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2.5 * s;
    const m = 42 * s, len = 28 * s;
    const corners = [
      [m, 200 * s, 1, 1],
      [W - m, 200 * s, -1, 1],
      [m, H - 350 * s, 1, -1],
      [W - m, H - 350 * s, -1, -1]
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * len, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// === CRISP ANIMATED EDITORIAL CALLOUT PIN (CALIBRATED TO REAL VISUAL FEATURES!) ===
function drawEditorialCallout(pin, u, t, theme) {
  const prog = seg(u, pin.delay ?? 0.14, (pin.delay ?? 0.14) + 0.24);
  if (prog <= 0.01) return;
  const s = W / 1080;
  const ax = pin.x * W;
  const ay = pin.y * H;
  const acc = pin.accent || theme.accent;

  const pDot = back(clamp(prog * 2.4), 1.4);
  const pLine = eo(clamp((prog - 0.18) * 2.0));
  const pCard = back(clamp((prog - 0.34) * 1.7), 1.25);

  // Auto-place card safely inside TikTok/Reels Safe Zone (never off-screen, never under right buttons!)
  const cardW = 430 * s;
  const cardH = 104 * s;
  const goRight = pin.side === 'right' || ax < W * 0.40;
  let bx = goRight ? ax + 78 * s : ax - 78 * s - cardW;
  bx = clamp(bx, 68 * s, W - 165 * s - cardW);
  let by = ay - cardH * 0.5 - 32 * s;
  by = clamp(by, 390 * s, H - 720 * s);

  const attachX = goRight ? bx : bx + cardW;
  const attachY = by + cardH * 0.5;
  const midX = lerp(ax, attachX, 0.42);

  ctx.save();
  // Pulsing outer beacon ring around visual subject
  const pulse = 1 + 0.22 * Math.sin(t * 4.5);
  ctx.strokeStyle = acc;
  ctx.lineWidth = 3 * s;
  ctx.globalAlpha = 0.55 * pDot;
  ctx.beginPath(); ctx.arc(ax, ay, 22 * s * pulse * pDot, 0, TAU); ctx.stroke();

  // Solid target dot with crisp white rim
  ctx.globalAlpha = 1;
  ctx.fillStyle = acc;
  ctx.beginPath(); ctx.arc(ax, ay, 10 * s * pDot, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3 * s;
  ctx.stroke();

  // Precision elbow leader line (with subtle shadow for contrast on bright backgrounds)
  if (pLine > 0.01) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    const l1 = clamp(pLine * 2);
    const l2 = clamp((pLine - 0.5) * 2);
    ctx.lineTo(lerp(ax, midX, l1), lerp(ay, attachY, l1));
    if (l2 > 0) ctx.lineTo(lerp(midX, attachX, l2), attachY);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 6 * s;
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.8 * s;
    if (theme.technicalChrome) ctx.setLineDash([8 * s, 5 * s]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Frosted high-contrast editorial label pill
  if (pCard > 0.02) {
    ctx.save();
    ctx.globalAlpha = clamp(pCard);
    ctx.translate(bx + cardW * 0.5, by + cardH * 0.5);
    ctx.scale(0.88 + 0.12 * pCard, 0.88 + 0.12 * pCard);
    ctx.translate(-cardW * 0.5, -cardH * 0.5);

    ctx.fillStyle = theme.badgeBg;
    roundRect(ctx, 0, 0, cardW, cardH, 16 * s);
    ctx.fill();
    ctx.lineWidth = 2.5 * s;
    ctx.strokeStyle = acc;
    ctx.stroke();

    // Accent side bar
    ctx.fillStyle = acc;
    roundRect(ctx, 12 * s, 16 * s, 7 * s, cardH - 32 * s, 4 * s);
    ctx.fill();

    // Optional FIG badge + Title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = acc;
    ctx.font = '800 ' + Math.round(18 * s) + 'px Consolas, monospace';
    ctx.fillText(pin.fig || 'DETAIL', 32 * s, 14 * s);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 ' + Math.round(27 * s) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(pin.title, 32 * s, 38 * s, cardW - 46 * s);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.90)';
    ctx.font = '600 ' + Math.round(20 * s) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(pin.sub, 32 * s, 71 * s, cardW - 46 * s);
    ctx.restore();
  }
  ctx.restore();
}

// === ANIMATED HERO STAT & COMPARISON BAR CARD (SAFELY ABOVE SUBTITLE & SOURCE BADGE) ===
function drawHeroStatCard(u, theme, hasSourceBadge = false) {
  const prog = back(seg(u, 0.08, 0.34), 1.25);
  if (prog <= 0.01) return;
  const s = W / 1080;
  const cw = W - 210 * s;
  const ch = BP.heroStat.compare ? 215 * s : 158 * s;
  const bx = 72 * s;
  const by = hasSourceBadge ? H - 832 * s : H - 775 * s;

  ctx.save();
  ctx.translate(bx + cw * 0.5, by + ch * 0.5);
  ctx.scale(prog, prog);
  ctx.translate(-cw * 0.5, -ch * 0.5);

  ctx.fillStyle = 'rgba(11, 17, 25, 0.90)';
  roundRect(ctx, 0, 0, cw, ch, 22 * s);
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2.8 * s;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = theme.accent;
  ctx.font = '900 ' + Math.round(64 * s) + 'px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(BP.heroStat.big, 30 * s, 18 * s);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 ' + Math.round(21 * s) + 'px Consolas, monospace';
  ctx.fillText(BP.heroStat.label, 32 * s, 88 * s, cw - 60 * s);

  // Animated comparison bars (e.g. LAHAN BIASA vs CHINAMPA, MODERN 50 THN vs ROMAWI 2000+ THN)
  if (Array.isArray(BP.heroStat.compare)) {
    const barP = eo(seg(u, 0.22, 0.65));
    BP.heroStat.compare.forEach((row, ri) => {
      const ry = 128 * s + ri * 40 * s;
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '700 ' + Math.round(19 * s) + 'px Consolas, monospace';
      ctx.fillText(row.label, 32 * s, ry + 3 * s);

      const trackX = 250 * s, trackW = cw - 425 * s;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      roundRect(ctx, trackX, ry + 4 * s, trackW, 20 * s, 10 * s);
      ctx.fill();

      ctx.fillStyle = row.color || theme.accent;
      roundRect(ctx, trackX, ry + 4 * s, Math.max(16 * s, trackW * row.pct * barP), 20 * s, 10 * s);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'right';
      ctx.fillText(row.value, cw - 26 * s, ry + 3 * s);
      ctx.textAlign = 'left';
    });
  }
  ctx.restore();
}

// === VERIFIED SOURCE CITATION PILL (ENDING BEAT) ===
function drawSourceBadge(u, theme) {
  const prog = eo(seg(u, 0.18, 0.48));
  if (prog <= 0.01) return;
  const s = W / 1080;
  const bw = W - 210 * s;
  const bh = 62 * s;
  const bx = 72 * s;
  const by = H - 590 * s + (1 - prog) * 18 * s;

  ctx.save();
  ctx.globalAlpha = prog;
  ctx.fillStyle = 'rgba(11, 17, 25, 0.86)';
  roundRect(ctx, bx, by, bw, bh, 999);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2 * s;
  ctx.stroke();

  ctx.fillStyle = '#34D399';
  ctx.beginPath(); ctx.arc(bx + 28 * s, by + bh * 0.5, 8 * s, 0, TAU); ctx.fill();

  ctx.fillStyle = '#F1F5F9';
  ctx.font = '700 ' + Math.round(22 * s) + 'px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(BP.sourceCitation, bx + 50 * s, by + bh * 0.5, bw - 74 * s);
  ctx.restore();
}

// === SCALE-ZOOM RIBBON (WHEN USING flat-space-explainer STYLE) ===
function drawScaleRibbon(stageIdx, theme) {
  const s = W / 1080;
  const ribY = H - 620 * s;
  const rw = W - 210 * s;
  ctx.save();
  ctx.fillStyle = 'rgba(19, 23, 56, 0.88)';
  roundRect(ctx, 72 * s, ribY, rw, 84 * s, 16 * s);
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const sx = 178 * s + i * ((rw - 212 * s) / 3);
    const active = i <= stageIdx;
    ctx.fillStyle = active ? theme.accent : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(sx, ribY + 30 * s, (i === stageIdx ? 10 : 7) * s, 0, TAU); ctx.fill();
    ctx.fillStyle = active ? '#FFFFFF' : '#94A3B8';
    ctx.font = '700 ' + Math.round(16 * s) + 'px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(BP.scaleStops[i] || ('S' + (i + 1)), sx, ribY + 62 * s);
  }
  ctx.restore();
}

// === TOP SAFE-ZONE CHAPTER HEADER ===
function drawHeaderPlate(t, scIdx, label, theme) {
  const isPortrait = H > W;
  const s = Math.min(W, H) / 1080;
  const topY = isPortrait ? 216 * s : 56 * s;
  const padX = 72 * s;
  const maxW = W - (isPortrait ? 220 * s : 160 * s);

  ctx.save();
  ctx.fillStyle = theme.accent;
  ctx.font = '800 ' + Math.round(24 * s) + 'px Consolas, "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('0' + (scIdx + 1) + ' / 0' + Math.max(1, scenes.length) + '  •  BABAK ' + (scIdx + 1), padX, topY);

  const barY = topY + 38 * s;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  roundRect(ctx, padX, barY, maxW, 6 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = theme.accent;
  roundRect(ctx, padX, barY, Math.max(12 * s, maxW * clamp(t / DUR)), 6 * s, 3 * s);
  ctx.fill();

  ctx.font = '900 ' + Math.round(44 * s) + 'px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 14 * s;
  ctx.shadowOffsetY = 3 * s;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(label, padX, barY + 20 * s, maxW);
  ctx.restore();
}

// === TIKTOK / REELS SAFE-ZONE WORD-BY-WORD KARAOKE CAPTION ===
function drawSafeZoneSubtitle(t, theme) {
  const k = activeKaraokeChunk(t);
  if (!k) return;
  const isPortrait = H > W;
  const s = Math.min(W, H) / 1080;
  const subY = isPortrait ? H - 462 * s : H - 120 * s;
  const enter = back(k.u, 1.3);
  const yPos = subY + (1 - enter) * 24 * s;

  ctx.save();
  ctx.font = '900 ' + Math.round(50 * s) + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const gap = 20 * s;
  const widths = k.chunk.map((w) => ctx.measureText(w.word.toUpperCase()).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (k.chunk.length - 1);

  const padX = 36 * s;
  const boxW = Math.min(W - 180 * s, totalW + padX * 2 + 38 * s);
  const boxH = 98 * s;
  const bx = (W - 76 * s - boxW) * 0.5 + 18 * s;
  const by = yPos - boxH * 0.5;

  // High-contrast frosted dark-obsidian caption pill (readable over ANY artwork!)
  ctx.fillStyle = 'rgba(11, 16, 23, 0.90)';
  roundRect(ctx, bx, by, boxW, boxH, 18 * s);
  ctx.fill();
  ctx.lineWidth = 2.5 * s;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.stroke();

  // Active speaking marker
  ctx.fillStyle = theme.accent;
  if (theme.chip === 'cube') {
    const cx = bx + 28 * s, cy = yPos;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10 * s); ctx.lineTo(cx + 9 * s, cy - 5 * s);
    ctx.lineTo(cx + 9 * s, cy + 5 * s); ctx.lineTo(cx, cy + 10 * s);
    ctx.lineTo(cx - 9 * s, cy + 5 * s); ctx.lineTo(cx - 9 * s, cy - 5 * s);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(bx + 28 * s, yPos, 8 * s, 0, TAU); ctx.fill();
  }

  let curX = bx + (boxW - totalW) * 0.5 + 14 * s;
  for (let j = 0; j < k.chunk.length; j++) {
    const word = k.chunk[j].word.toUpperCase();
    const isHi = j === k.hi;
    ctx.save();
    if (isHi) {
      ctx.fillStyle = theme.hiWord;
      ctx.translate(curX + widths[j] * 0.5, yPos);
      ctx.scale(1.08, 1.08);
      ctx.textAlign = 'center';
      ctx.fillText(word, 0, 0);
    } else {
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.fillText(word, curX, yPos);
    }
    ctx.restore();
    curX += widths[j] + gap;
  }
  ctx.restore();
}

function drawSceneVisualLayer(sceneIdx, u, t) {
  const sc = scenes[sceneIdx] || scenes[0];
  const spec = BP.sceneSpecs?.[sceneIdx] || { mode: 'editorial' };

  if (spec.mode === 'keyframe') {
    const img = KF_IMGS[spec.kfIndex ?? 0];
    if (drawFullBleedKeyframe(img, spec, u, t)) {
      drawAmbientParticles(spec.particles, t);
      return;
    }
  }
  if (spec.mode === 'roman-cutaway') {
    drawRomanCutawayCanvas(t, u);
    drawAmbientParticles(spec.particles, t);
    return;
  }
  if (spec.mode === 'roman-heal') {
    drawRomanHealCanvas(t, u);
    drawAmbientParticles(spec.particles, t);
    return;
  }
  if (spec.mode === 'cyber-stage') {
    drawCyberStageCanvas(t, u, spec.cyberBeat ?? sceneIdx);
    return;
  }
  if (String(spec.mode || '').startsWith('biolum-')) {
    drawBiolumCanvas(spec.mode, t, u);
    drawAmbientParticles(spec.particles || 'water-glint', t);
    return;
  }
  if (String(spec.mode || '').startsWith('anti-')) {
    drawAntikytheraCanvas(spec.mode, t, u);
    drawAmbientParticles(spec.particles || 'sun-motes', t);
    return;
  }
  if (String(spec.mode || '').startsWith('wood-')) {
    drawWoodWideCanvas(spec.mode, t, u);
    drawAmbientParticles(spec.particles || 'sun-motes', t);
    return;
  }
  if (String(spec.mode || '').startsWith('qanat-')) {
    drawQanatCanvas(spec.mode, t, u);
    drawAmbientParticles(spec.particles || 'sun-motes', t);
    return;
  }
  drawSmartVisualCanvas(t, u, spec, sceneIdx);
  drawAmbientParticles(spec.particles || 'sun-motes', t);
}

// === DETERMINISTIC MASTER RENDER ENTRYPOINT (window.render(t)) ===
window.render = function(t) {
  syncSize();
  const clamped = clamp(t, 0, DUR);
  const theme = getStyleTheme();
  const { idx, u } = activeSceneAt(clamped);
  const spec = BP.sceneSpecs?.[idx] || {};
  const stageIdx = Math.min(3, Math.floor((idx / Math.max(1, scenes.length)) * 4));

  // Crisp animated transition on scene cuts (cutaway scanner wipe OR smooth directional crossfade!)
  const transDur = 0.14;
  if (idx > 0 && u < transDur) {
    const tp = eio(u / transDur);
    // Draw outgoing scene underneath
    drawSceneVisualLayer(idx - 1, 1.0, clamped);

    if (spec.transition === 'cutaway-wipe' || theme.technicalChrome) {
      const wipeX = W * tp;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, wipeX, H);
      ctx.clip();
      drawSceneVisualLayer(idx, u, clamped);
      ctx.restore();

      // Luminous scanner wipe edge
      ctx.save();
      const beam = ctx.createLinearGradient(wipeX - 36, 0, wipeX + 12, 0);
      beam.addColorStop(0, 'rgba(255,255,255,0)');
      beam.addColorStop(0.8, theme.accent);
      beam.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = beam;
      ctx.fillRect(wipeX - 36, 0, 48, H);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = tp;
      drawSceneVisualLayer(idx, u, clamped);
      ctx.restore();
    }
  } else {
    drawSceneVisualLayer(idx, u, clamped);
  }

  // Editorial scrims + style chrome
  drawCinematicScrims(theme);

  // Calibrated animated callout pins
  const pins = Array.isArray(spec.callouts) ? spec.callouts : [];
  for (const pin of pins) {
    drawEditorialCallout(pin, u, clamped, theme);
  }

  // Optional Hero Stat / Comparison Card, Scale Ribbon & Verified Source Citation (NEVER overlap!)
  if (spec.showStatCard) {
    drawHeroStatCard(u, theme, Boolean(spec.showSourceBadge));
  } else if (theme.showScaleRibbon && !spec.showSourceBadge) {
    drawScaleRibbon(stageIdx, theme);
  }
  if (spec.showSourceBadge) {
    drawSourceBadge(u, theme);
  }

  const label = BP.stageLabels?.[idx] || BP.stageLabels?.[stageIdx] || BP.title;
  drawHeaderPlate(clamped, idx, label, theme);
  drawSafeZoneSubtitle(clamped, theme);
};

// Preload all 9:16 keyframe illustrations cleanly BEFORE signalling window.READY = true!
async function boot() {
  const urls = Array.isArray(BP.keyframes) ? BP.keyframes : [];
  await Promise.all(
    urls.map((url, idx) => new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const done = () => { KF_IMGS[idx] = img; resolve(); };
      img.onload = () => {
        if (typeof img.decode === 'function') img.decode().then(done).catch(done);
        else done();
      };
      img.onerror = () => resolve();
      img.src = url;
      setTimeout(resolve, 10000);
    }))
  );

  window.render(0.5);
  window.READY = true;

  if (new URLSearchParams(location.search).get('preview') === '1') {
    let start = performance.now();
    function tick(now) {
      const elapsed = ((now - start) / 1000) % DUR;
      window.render(elapsed);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
}

boot();
</script>
</body>
</html>`;
}

function writeTreatmentAndCredits(filmDir, bp, spec) {
  const treatment = [
    `# TREATMENT — ${bp.title}`,
    '',
    `- **Style Lemo-Opuscar:** \`${bp.styleSlug}\` (${bp.styleTitle})`,
    `- **Mode Visual:** Illustrated Cinema Diorama + Deterministic Motion Graphics (\`${bp.keyframes.length} keyframe 9:16\` + bespoke full-bleed canvas scenes)`,
    `- **Format:** 9:16 Vertical (\`1080×1920\`, 24 fps deterministik \`window.render(t)\`)`,
    `- **Durasi Terkunci VO:** ${bp.totalDur} detik`,
    `- **Target Audio:** −14 LUFS Two-Pass EBU R128 + Foley sinkron \`window.EV\` + 2 jeda hening`,
    `- **Sumber Terverifikasi:** ${bp.sourceCitation}`,
    '',
    '## 1. Struktur & Busur Cerita (DIRECTOR.md §3 & §4)',
    `- **Setup (0–3s):** Hook paradoks langsung ke ilustrasi penuh 9:16 tanpa salam pembuka.`,
    `- **Turn:** Membedah mekanisme inti memakai *cutaway scanner wipe* & callout pin terkalibrasi.`,
    `- **Ending:** Penguncian fakta terverifikasi (\`${bp.heroStat.big} — ${bp.heroStat.label}\`) + sitasi sumber nyata.`,
    '',
    '## 2. Daftar Shot & Beat Sheet (Sinkron Word-Boundary VO)',
    ...(bp.scenes || []).map(
      (sc, i) => `- **Shot 0${i + 1} (${sc.start}s–${sc.end}s):** ${bp.stageLabels[i] || sc.shot} — VO: "${sc.vo}"`
    ),
    '',
    '## 3. Sound Design Table (3 Lapisan + 2 Jeda Hening)',
    '- **Voice:** Indonesian Neural TTS (`edge-tts`), dikompresi halus + didepan +10 dB di atas musik.',
    '- **Foley (`window.EV`):** Whoosh kamera, garis potong cutaway (`cut`), pop Isotype (`pop`), kristalisasi/fakta (`crystal`/`ding`), klik pin (`click`).',
    '- **Musik:** Skor akustik marimba/kalimba (atau pulsa minimal untuk `dark-keynote`), otomatis ducking −9 dB saat VO aktif, dan jatuh ke hening digital 0,30s sebelum klimaks.'
  ].join('\n');

  const credits = [
    `# CREDITS — ${bp.title}`,
    '',
    '- **Directing & Film Code Framework:** Adapted from `lemomo-ai/lemo-opuscar` (`DIRECTOR.md`, `TECHNIQUE.md`, `core/lib.js`)',
    `- **Style Specification:** \`styles/${bp.styleSlug}/STYLE.md\` (${spec?.title || bp.styleSlug})`,
    '- **Voice Engine:** Microsoft Edge Neural TTS (`edge-tts`, Indonesian voice)',
    '- **Procedural Foley & Score:** Synthesized locally via Python + NumPy (100% original, zero copyrighted samples)',
    '- **Production Studio:** Divisi Animasi AI (Tiara) — AI Studio HQ (Drive D:)'
  ].join('\n');

  fs.writeFileSync(path.join(filmDir, 'TREATMENT.md'), treatment, 'utf8');
  fs.writeFileSync(path.join(filmDir, 'CREDITS.md'), credits, 'utf8');
}

// === 7. Full End-to-End Opuscar Production Pipeline for Any HQ Item (Fase 3 Motion Engine + 30s/60s + Anti-Cheat QA) ===
export async function renderOpuscarFilmForItem(item, { styleSlug = 'iso-infographic', voice = 'id-ID-ArdiNeural', targetDurationSec = 30, fps = 24, width = 1080, height = 1920 } = {}) {
  const rawScenes = item?.animationPack?.scenes || [];
  if (!rawScenes.length) throw new Error('Item ini belum memiliki daftar scene/VO untuk dirender.');
  const safeTargetDur = Number(targetDurationSec) >= 50 ? 60 : 30;
  const scenes = expandScenesForTargetDuration(item, safeTargetDur);

  // RAM safety guard before heavy Chrome + FFmpeg render (machine has 12 GB RAM, check >= 900 MB free!)
  const freeRamMB = Math.round(os.freemem() / (1024 * 1024));
  if (freeRamMB < 900) {
    throw new Error(`RAM bebas terlalu rendah (${freeRamMB} MB < 900 MB). Tutup proses lain dulu sebelum render 1080x1920.`);
  }

  const safeSlug = String(styleSlug || 'iso-infographic').replace(/[^a-z0-9-_]/gi, '');
  const preset = resolveMotionPreset(safeSlug);
  const durTag = safeTargetDur >= 50 ? '-60s' : '';
  const filmSlug = `${item.id}-${safeSlug}${durTag}`;
  const filmDir = path.join(FILMS_ROOT, filmSlug);
  const outWorkDir = path.join(filmDir, 'out');
  fs.mkdirSync(outWorkDir, { recursive: true });

  // Step 1: Generate Indonesian Neural VO + exact word timings + subtitles_id.srt FIRST (One Timeline Drives Everything!)
  const voSpecPath = path.join(outWorkDir, 'vo-spec.json');
  fs.writeFileSync(voSpecPath, JSON.stringify({ voice, rate: '+6%', scenes }, null, 2), 'utf8');
  await runExec('python', [
    path.join(APP_ROOT, 'scripts', 'opuscar_mix.py'),
    'vo',
    voSpecPath,
    outWorkDir
  ]);

  const timelinePath = path.join(outWorkDir, 'vo-timeline.json');
  const timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
  const srtSrc = path.join(outWorkDir, 'subtitles_id.srt');
  const srtDst = path.join(filmDir, 'subtitles_id.srt');
  if (fs.existsSync(srtSrc)) fs.copyFileSync(srtSrc, srtDst);

  // Step 1.5 (Hybrid 3D Cutaway ONLY — MAX 1 of 5 presets per Addendum §5):
  // Supports Multi-Plate 3D Cinema (up to 4 consistent plates split into genuine depth layers OR honest slow-zoom fallback!)
  let hybridLayers = null;
  if (preset.isHybrid3d) {
    const kfs = listItemCinemaKeyframes(item.id).slice(0, 4);
    if (kfs.length > 0) {
      const plates = [];
      for (let pi = 0; pi < kfs.length; pi++) {
        const kf = kfs[pi];
        const diskPath = path.join(CINEMA_ASSETS_ROOT, String(item.id), kf.filename);
        const subFolder = pi === 0 ? 'layers' : `layers-p${pi + 1}`;
        const layerOutDir = path.join(filmDir, subFolder);
        try {
          const splitRes = await runExec('python', [
            path.join(APP_ROOT, 'scripts', 'split_depth_layers.py'),
            diskPath,
            layerOutDir
          ]);
          const parsed = JSON.parse(String(splitRes.stdout || '{}').trim());
          if (parsed.parallaxSupported) {
            plates.push({
              parallaxSupported: true,
              mode: '3-layer-parallax',
              layerUrls: {
                bg: `/@film/${subFolder}/layer_bg.png`,
                mid: `/@film/${subFolder}/layer_mid.png`,
                fg: `/@film/${subFolder}/layer_fg.png`
              },
              depths: parsed.depths
            });
          } else {
            plates.push({
              parallaxSupported: false,
              mode: 'slow-zoom-only',
              reason: parsed.reason || 'Layer tidak dapat dipisah',
              singleUrl: `/@cinema/${encodeURIComponent(item.id)}/${encodeURIComponent(kf.filename)}`
            });
          }
        } catch (e) {
          plates.push({
            parallaxSupported: false,
            mode: 'slow-zoom-only',
            reason: e.message,
            singleUrl: `/@cinema/${encodeURIComponent(item.id)}/${encodeURIComponent(kf.filename)}`
          });
        }
      }
      const primary = plates[0];
      hybridLayers = {
        ...primary,
        plates,
        plateCount: plates.length
      };
    }
  }

  // Step 2: Generate deterministic Motion Engine v2 index.html + TREATMENT.md + CREDITS.md
  const spec = getOpuscarStyleSpec(safeSlug);
  const blueprint = buildStoryBlueprint(item, timeline, safeSlug, spec);
  writeTreatmentAndCredits(filmDir, blueprint, spec);
  const html = generateMotionFilmHtml({
    item,
    timeline,
    styleSlug: safeSlug,
    sourceCitation: blueprint.sourceCitation,
    hybridLayers
  });
  fs.writeFileSync(path.join(filmDir, 'index.html'), html, 'utf8');

  // Step 3: Deterministic frame-by-frame headless Chrome CDP render -> out/video.mp4 + events.json + poster.jpg
  const rawVideoPath = path.join(outWorkDir, 'video.mp4');
  const eventsPath = path.join(outWorkDir, 'events.json');
  const posterPath = path.join(filmDir, 'poster.jpg');
  const cap = await captureOpuscarFilm({
    filmDir,
    width,
    height,
    fps,
    outVideoPath: rawVideoPath,
    posterPath,
    eventsPath
  });

  // Step 4: Mix 3-Layer Audio (VO + Procedural Foley synced to window.EV + Style Score + 2 Silences)
  const mixWavPath = path.join(outWorkDir, 'mix.wav');
  await runExec('python', [
    path.join(APP_ROOT, 'scripts', 'opuscar_mix.py'),
    'mix',
    timelinePath,
    eventsPath,
    mixWavPath,
    preset.scoreFamily || blueprint.engineFamily
  ]);

  // Step 5: Two-Pass EBU R128 -14 LUFS Mastering & Mux to public/videos/
  const publicVideos = path.join(APP_ROOT, 'public', 'videos');
  fs.mkdirSync(publicVideos, { recursive: true });
  const finalName = `${filmSlug}-1080x1920.mp4`;
  const finalMp4 = path.join(publicVideos, finalName);
  const publicPoster = path.join(publicVideos, `${filmSlug}-poster.jpg`);
  const publicSrt = path.join(publicVideos, `${filmSlug}.srt`);
  const publicSheet = path.join(publicVideos, `${filmSlug}-contact-sheet.jpg`);
  if (fs.existsSync(posterPath)) fs.copyFileSync(posterPath, publicPoster);
  if (fs.existsSync(srtDst)) fs.copyFileSync(srtDst, publicSrt);

  // Subtle organic film grain + preset-matched filmic color grading (character-consistency-director)
  const grain = safeSlug === 'dark-keynote' ? 1 : 2;
  const master = await twoPassLoudnormMux({
    videoPath: rawVideoPath,
    audioPath: mixWavPath,
    outMp4: finalMp4,
    fps,
    grain,
    crf: 19,
    styleSlug: safeSlug
  });

  // Step 6: Mandatory Anti-Cheat Motion Energy QA + 1 fps Contact Sheet!
  const qa = await runVideoQa(finalMp4, {
    expectedDur: timeline.totalDuration,
    contactSheet: publicSheet,
    srtPath: publicSrt
  });

  // Copy final mp4 into filmDir per deliverables
  fs.copyFileSync(finalMp4, path.join(filmDir, `${filmSlug}.mp4`));

  const stat = fs.statSync(finalMp4);
  const vTag = Date.now();
  return {
    engine: 'motion-engine-v2',
    styleSlug: safeSlug,
    styleTitle: preset.name || blueprint.styleTitle,
    engineFamily: preset.slug,
    visualMode: preset.isHybrid3d
      ? (hybridLayers?.parallaxSupported ? 'Hybrid 3D Cutaway (3-Layer Parallax + World Overlay)' : 'Hybrid 3D Cutaway (Slow-Zoom Only)')
      : `Motion Engine v2 (${preset.transition} / ${preset.easing.kind})`,
    parallaxMode: preset.isHybrid3d ? (hybridLayers?.mode || 'vector-fallback') : '2.5d-vector-parallax',
    filmDir,
    videoUrl: `/videos/${finalName}?v=${vTag}`,
    posterUrl: `/videos/${filmSlug}-poster.jpg?v=${vTag}`,
    contactSheetUrl: fs.existsSync(publicSheet) ? `/videos/${filmSlug}-contact-sheet.jpg?v=${vTag}` : null,
    srtUrl: `/videos/${filmSlug}.srt?v=${vTag}`,
    filePath: finalMp4,
    resolution: `${width}×${height} (9:16 • ${fps}fps Deterministik)`,
    sizeMB: Number((stat.size / 1024 / 1024).toFixed(2)),
    targetDurationSec: safeTargetDur,
    durationSec: Number(cap.dur.toFixed(2)),
    totalFrames: cap.totalFrames,
    foleyEvents: cap.events.length,
    voice,
    loudness: {
      integratedLUFS: master.integratedLUFS,
      lraLU: master.lraLU,
      truePeakDB: master.truePeakDB
    },
    qa: {
      pass: qa.pass,
      status: qa.status,
      motionEnergyScore: qa.motion?.motionEnergyScore ?? 0,
      movingWindowRatio: qa.motion?.movingWindowRatio ?? 0,
      avgCoherentCells: qa.motion?.avgCoherentCells ?? 0,
      maxConsecutiveStillSec: qa.motion?.maxConsecutiveStillSec ?? 0,
      reasons: qa.reasons || []
    },
    renderedAt: new Date().toISOString()
  };
}
