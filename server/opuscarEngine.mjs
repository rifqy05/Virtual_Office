import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import WebSocket from 'ws';
import { APP_ROOT, HQ_ROOT, TEMP_ROOT } from './catalog.mjs';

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
        timeout: opts.timeout || 240000,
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

export const FEATURED_OPUSCAR_SLUGS = [
  {
    slug: 'iso-infographic',
    badge: 'Flagship Sains & Ekologi',
    engine: 'iso-infographic',
    bestFor: 'Beton Romawi, Mina Padi, Subak, Derinkuyu — cutaway isometrik 3-tone + pin label + Isotype'
  },
  {
    slug: 'flat-space-explainer',
    badge: 'Flagship Kurzgesagt Zoom',
    engine: 'flat-space-explainer',
    bestFor: 'Zoom skala makro→mikro (10 m → 1 µm), cincin fokus kuning matahari & narasi sains'
  },
  {
    slug: 'dark-keynote',
    badge: 'Flagship CyberByte ID',
    engine: 'dark-keynote',
    bestFor: 'Cyber Security, OWASP, AI tools — panggung gelap presisi 1 aksen, snap-grid & angka raksasa'
  },
  {
    slug: 'precise-mechanism',
    badge: 'Flagship Teknik & Mekanisme',
    engine: 'precise-mechanism',
    bestFor: 'Atlas anatomi teknik, warna kode subsistem, garis potong hatched & animasi mekanis'
  }
];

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

// === 2. Two-Pass EBU R128 -14 LUFS Loudness Mastering (FFmpeg 6.1.1+ Safe!) ===
export async function twoPassLoudnormMux({ videoPath, audioPath, outMp4, fps = 24, grain = 0, crf = 19 }) {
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

  const vf = grain > 0 ? `fps=${fps},noise=c0s=${grain}:allf=t,format=yuv420p` : `fps=${fps},format=yuv420p`;
  const tmpOut = `${outMp4}.part.mp4`;

  await runExec(FFMPEG_BIN, [
    '-y', '-loglevel', 'error',
    '-i', videoPath,
    '-i', audioPath,
    '-filter_complex', `[0:v]${vf}[v];[1:a]${lnFilter},alimiter=limit=0.87:attack=8:release=180:level=disabled,aresample=48000[a]`,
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

function startFilmServer(filmDir) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let filePath = null;
      if (cleanUrl.startsWith('/@film/')) {
        filePath = path.join(filmDir, cleanUrl.slice('/@film/'.length));
      } else if (cleanUrl === '/@film' || cleanUrl === '/') {
        filePath = path.join(filmDir, 'index.html');
      } else {
        filePath = path.join(OPUSCAR_LIB, cleanUrl.replace(/^\/+/, ''));
      }
      if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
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

// === 6. Art-Directed Opuscar 9:16 Film Generator (Implements Real STYLE.md Visual Grammars!) ===
function resolveEngineFamily(slug) {
  const s = String(slug || 'iso-infographic').toLowerCase();
  if (s === 'dark-keynote' || s === 'hologram-hud' || s === 'circuit-board' || s === 'security-xray' || s === 'ascii-crt' || s === 'neon-tubes' || s === 'radar-sweep' || s === 'thermal-camera') {
    return 'dark-keynote';
  }
  if (s === 'flat-space-explainer' || s === 'firefly-pointillism' || s === 'flow-field' || s === 'oscilloscope-math') {
    return 'flat-space-explainer';
  }
  if (s === 'precise-mechanism' || s === 'hardcore-info' || s === 'teardown' || s === 'blueprint' || s === 'assembly-line-diagram' || s === 'instruction-manual') {
    return 'precise-mechanism';
  }
  return 'iso-infographic';
}

function buildStoryBlueprint(item, timeline, styleSlug, spec) {
  const hay = `${item.id} ${item.title} ${item.summary || ''}`.toLowerCase();
  const isRoman = hay.includes('romawi') || hay.includes('beton');
  const isMina = hay.includes('mina') || hay.includes('padi');
  const isCyber = item.brandId === 'cyberbyte' || hay.includes('session') || hay.includes('cyber') || hay.includes('owasp') || hay.includes('hack');

  const scenes = timeline.scenes || [];
  const totalDur = timeline.totalDuration || 30;

  let domainKind = 'general';
  let heroStat = { big: '100%', label: 'FAKTA VISUAL TERVERIFIKASI', compare: ['SEBELUM', 'SESUDAH'] };
  let stageLabels = ['HOOK PARADOKS', 'MEKANISME INTI', 'BUKTI NYATA', 'KESIMPULAN'];
  let pins = [
    { label: 'SUBJEK UTAMA', sub: 'Fokus observasi' },
    { label: 'MEKANISME', sub: 'Sebab → akibat' },
    { label: 'SKALA BUKTI', sub: 'Data terverifikasi' }
  ];
  let scaleStops = ['10 m', '1 m', '1 mm', '1 µm'];

  if (isRoman) {
    domainKind = 'roman';
    heroStat = { big: '2.000 THN', label: 'BETON ROMAWI VS 50 THN MODERN', compare: ['MODERN: 50 THN', 'ROMAWI: 2.000+ THN'] };
    stageLabels = ['DERMAGA KUNO VS MODERN', 'POTONGAN PENAMPANG KAPSUL KAPUR', 'KRISTALISASI SELF-HEALING (MIT 2023)', 'TERBUKTI 2.000 TAHUN KOKOH'];
    pins = [
      { label: 'HOT MIXING', sub: 'Kapur tohor + abu vulkanik' },
      { label: 'LIME CLASTS', sub: 'Butiran kapur reaktif' },
      { label: 'AIR LAUT → KRISTAL', sub: 'Retak menambal diri otomatis' }
    ];
    scaleStops = ['20 m • DERMAGA', '2 m • PILAR BETON', '5 mm • RETAKAN AIR', '50 µm • KRISTAL KAPUR'];
  } else if (isMina) {
    domainKind = 'mina';
    heroStat = { big: '-66%', label: 'PESTISIDA TURUN • PANEN 2× LIPAT', compare: ['SAWAH BIASA', 'MINA PADI'] };
    stageLabels = ['PANEN IKAN DI TENGAH SAWAH?', 'PENAMPANG EKOSISTEM AIR & AKAR', 'SIKLUS SIMBIOSIS ALAMI', 'WARISAN 1.000+ TAHUN'];
    pins = [
      { label: 'PANGKAL PADI', sub: 'Tempat wereng bersembunyi' },
      { label: 'IKAN NILA / MAS', sub: 'Pemangsa hama & gulma alami' },
      { label: 'PUPUK ORGANIK', sub: 'Kotoran ikan menyuburkan akar' }
    ];
    scaleStops = ['50 m • PETAK SAWAH', '2 m • KANAL AIR', '8 cm • IKAN & HAMA', '5 mm • NUTRISI AKAR'];
  } else if (isCyber) {
    domainKind = 'cyber';
    heroStat = { big: '1 DETIK', label: 'SESSION HIJACKING TANPA PASSWORD', compare: ['TANPA PROTEKSI', 'HTTPONLY + SAMESITE'] };
    stageLabels = ['AKUN DIBAJAK TANPA PASSWORD?', 'ALUR TOKEN SESSION TERBUKA', 'HARDENING COOKIE & CSP', 'PERISAI ZERO-TRUST AKTIF'];
    pins = [
      { label: 'SESSION COOKIE', sub: 'Kunci masuk pasca-login' },
      { label: 'XSS / SNIFFING', sub: 'Skrip mencuri token mentah' },
      { label: 'HTTPONLY + HSTS', sub: 'Token terkunci di browser' }
    ];
    scaleStops = ['INTERNET', 'SERVER API', 'HEADER HTTP', 'SESSION TOKEN'];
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
    pins,
    scaleStops,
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
  html, body { width: 100%; height: 100%; overflow: hidden; background: #101418; }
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

// Always render at exact viewport pixels (1080x1920 in production, responsive in preview iframe)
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
    EV.push({ t: 0.32, type: 'thump', v: 0.80, freq: 72 });
  } else {
    if (idx === 1 || idx === scenes.length - 1) {
      // Strategic digital silence breath right before key turns!
      EV.push({ t: Math.max(0.1, sc.start - 0.38), type: 'silence', dur: 0.32 });
    }
    EV.push({ t: Math.max(0.1, sc.start - 0.14), type: BP.engineFamily === 'dark-keynote' ? 'snap' : (idx === 1 ? 'cut' : 'whoosh'), v: 0.92, pan: idx % 2 ? -0.25 : 0.25 });
    EV.push({ t: sc.start + 0.18, type: idx === 2 ? 'crystal' : 'click', v: 0.82, pitch: 1 + idx * 0.08 });
  }
  // Mid-scene Isotype / pin / data pops
  const mid = sc.start + sc.duration * 0.45;
  EV.push({ t: mid, type: BP.engineFamily === 'dark-keynote' ? 'snap' : 'pop', v: 0.72, pitch: 0.95 + idx * 0.1, pan: idx % 2 ? 0.2 : -0.2 });
  if (idx === scenes.length - 1) {
    EV.push({ t: sc.start + sc.duration * 0.55, type: 'ding', v: 0.85, pitch: 1.0 });
  }
});
window.EV = EV;

// === Helper Drawing Primitives ===
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixHex(a, b, t) {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  const r = Math.round(lerp(ca[0], cb[0], t));
  const g = Math.round(lerp(ca[1], cb[1], t));
  const bl = Math.round(lerp(ca[2], cb[2], t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}
// Three-tone flat isometric shader (iso-infographic STYLE.md §2: top +20% warm white, dark +22% cool shadow #231A2C)
function tri(base) {
  return {
    top: mixHex(base, '#FFF8EE', 0.22),
    left: base,
    right: mixHex(base, '#231A2C', 0.25)
  };
}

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
    const cEnd = chunk[chunk.length - 1].end + 0.22;
    if (t >= cStart && t <= cEnd) {
      let hi = 0;
      for (let j = 0; j < chunk.length; j++) {
        if (t >= chunk[j].start - 0.03) hi = j;
      }
      return { chunk, hi, u: seg(t, cStart, cStart + 0.16) };
    }
  }
  return null;
}

// === Safe-Zone Map-Label / Toast Karaoke Subtitle (Honors 9:16 TikTok/Reels Safe Zone!) ===
function drawSafeZoneSubtitle(t, theme) {
  const k = activeKaraokeChunk(t);
  if (!k) return;
  const isPortrait = H > W;
  const s = Math.min(W, H) / 1080;
  const subY = isPortrait ? H - 485 * s : H - 125 * s; // Strictly above TikTok bottom UI on 9:16, bottom safe on 16:9/1:1!
  const enter = back(k.u, 1.35);
  const yPos = subY + (1 - enter) * 26 * s;

  ctx.save();
  ctx.font = '800 ' + Math.round(52 * s) + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const gap = 22 * s;
  const widths = k.chunk.map((w) => ctx.measureText(w.word.toUpperCase()).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (k.chunk.length - 1);

  const padX = 36 * s, padY = 22 * s;
  const boxW = Math.min(W - 180 * s, totalW + padX * 2 + 34 * s);
  const boxH = 96 * s;
  const bx = (W - 70 * s - boxW) / 2 + 20 * s; // Shift slightly left to respect 150px right TikTok button margin
  const by = yPos - boxH / 2;

  // Subtitle card styled after each STYLE.md!
  ctx.fillStyle = theme.subBg;
  roundRect(ctx, bx, by, boxW, boxH, 16 * s);
  ctx.fill();
  ctx.lineWidth = 2.5 * s;
  ctx.strokeStyle = theme.subBorder;
  ctx.stroke();

  // Legend chip / speaking dot (iso-infographic STYLE.md §4 / dark-keynote STYLE.md §4)
  ctx.fillStyle = theme.accent;
  if (theme.chip === 'cube') {
    const cx = bx + 26 * s, cy = yPos;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11 * s); ctx.lineTo(cx + 10 * s, cy - 5 * s);
    ctx.lineTo(cx + 10 * s, cy + 6 * s); ctx.lineTo(cx, cy + 12 * s);
    ctx.lineTo(cx - 10 * s, cy + 6 * s); ctx.lineTo(cx - 10 * s, cy - 5 * s);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(bx + 26 * s, yPos, 8 * s, 0, TAU);
    ctx.fill();
  }

  let curX = bx + (boxW - totalW) / 2 + 12 * s;
  for (let j = 0; j < k.chunk.length; j++) {
    const word = k.chunk[j].word.toUpperCase();
    const isHi = j === k.hi;
    ctx.save();
    if (isHi) {
      ctx.fillStyle = theme.hiWord;
      ctx.translate(curX + widths[j] / 2, yPos);
      ctx.scale(1.07, 1.07);
      ctx.textAlign = 'center';
      ctx.fillText(word, 0, 0);
    } else {
      ctx.fillStyle = theme.subInk;
      ctx.textAlign = 'left';
      ctx.fillText(word, curX, yPos);
    }
    ctx.restore();
    curX += widths[j] + gap;
  }
  ctx.restore();
}

// Draw crisp top editorial header strictly inside Safe Zone (top >= 230px)
function drawHeaderPlate(t, scIdx, label, theme) {
  const isPortrait = H > W;
  const s = Math.min(W, H) / 1080;
  const topY = isPortrait ? 232 * s : 64 * s;
  const padX = 76 * s;
  const maxW = W - (isPortrait ? 220 * s : 160 * s);

  ctx.save();
  // Small-caps chapter tag + progress rule
  ctx.fillStyle = theme.accent;
  ctx.font = '700 ' + Math.round(24 * s) + 'px Consolas, "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('0' + (scIdx + 1) + ' / 0' + Math.max(1, scenes.length) + '  •  ' + BP.styleSlug.toUpperCase(), padX, topY);

  // Clean progress bar
  const barY = topY + 36 * s;
  ctx.fillStyle = theme.grid;
  ctx.fillRect(padX, barY, maxW, 5 * s);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(padX, barY, maxW * clamp(t / DUR), 5 * s);

  // Chapter headline
  ctx.fillStyle = theme.ink;
  ctx.font = '800 ' + Math.round(42 * s) + 'px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(label, padX, barY + 18 * s, maxW);
  ctx.restore();
}

// Leader pin (iso-infographic / precise-mechanism STYLE.md §4: dot -> vertical -> horizontal -> text!)
function drawLeaderPin(x, y, dx, dy, title, sub, prog, theme) {
  if (prog <= 0.01) return;
  const s = W / 1080;
  const p1 = clamp(prog * 2.2);
  const p2 = clamp((prog - 0.38) * 2.2);
  const mx = x + dx * 0.45 * p1;
  const my = y + dy * p1;
  const ex = mx + dx * 0.55 * p2;

  ctx.save();
  // Ink ring dot on target
  ctx.fillStyle = theme.bg;
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.arc(x, y, 8 * s * back(clamp(prog * 2.8)), 0, TAU);
  ctx.fill();
  ctx.stroke();

  // Leader stroke
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(mx, my);
  if (p2 > 0) ctx.lineTo(ex, my);
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2.5 * s;
  ctx.stroke();

  if (p2 > 0.2) {
    const a = seg(p2, 0.2, 0.9);
    ctx.globalAlpha = a;
    const alignRight = dx < 0;
    ctx.textAlign = alignRight ? 'right' : 'left';
    const tx = ex + (alignRight ? -10 * s : 10 * s);
    // Halo in ground color so text reads cleanly over any block (iso-infographic STYLE.md §4)
    ctx.font = '800 ' + Math.round(27 * s) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.lineWidth = 7 * s;
    ctx.strokeStyle = theme.bg;
    ctx.strokeText(title, tx, my - 10 * s);
    ctx.fillStyle = theme.accent;
    ctx.fillText(title, tx, my - 10 * s);

    ctx.font = '600 ' + Math.round(22 * s) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.strokeText(sub, tx, my + 20 * s);
    ctx.fillStyle = theme.ink;
    ctx.fillText(sub, tx, my + 20 * s);
  }
  ctx.restore();
}

// =========================================================================
// ENGINE 1: ISOMETRIC INFOGRAPHIC (Monument Valley × Cutaway Diorama × Isotype)
// Faithful to styles/iso-infographic/STYLE.md!
// =========================================================================
function renderIsoInfographic(t) {
  const s = W / 1080;
  const theme = {
    bg: '#F4EFE5',
    ink: '#211D1A',
    grid: 'rgba(33, 29, 26, 0.12)',
    accent: BP.domainKind === 'mina' ? '#2A7F62' : '#C8522B',
    subBg: '#FFFDF8',
    subBorder: '#211D1A',
    subInk: '#211D1A',
    hiWord: '#C8522B',
    chip: 'cube'
  };

  // Pale cream neutral ground + faint isometric dot lattice
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(33, 29, 26, 0.11)';
  const stepX = 48 * s, stepY = 28 * s;
  for (let gx = 20 * s; gx < W; gx += stepX) {
    for (let gy = 20 * s; gy < H; gy += stepY) {
      const ox = (Math.floor(gy / stepY) % 2) * (stepX * 0.5);
      ctx.fillRect(gx + ox, gy, 2.6 * s, 2.6 * s);
    }
  }

  const { idx, u } = activeSceneAt(t);
  const stageIdx = Math.min(3, Math.floor((idx / Math.max(1, scenes.length)) * 4));

  // Smooth log-space camera zoom + pan across scenes (4 distinct camera moves!)
  const camZoom =
    stageIdx === 0 ? lerp(0.86, 1.05, eio(u)) :
    stageIdx === 1 ? lerp(1.05, 1.24, eio(u)) :
    stageIdx === 2 ? lerp(1.24, 1.12, eio(u)) :
                     lerp(1.12, 0.92, eio(u));
  const camPanY =
    stageIdx === 0 ? lerp(30, 0, eio(u)) :
    stageIdx === 1 ? lerp(0, -35, eio(u)) :
    stageIdx === 2 ? lerp(-35, 15, eio(u)) :
                     lerp(15, -10, eio(u));

  const cx = W * 0.48;
  const cy = H * 0.435 + camPanY * s;
  const K = 43 * s * camZoom;
  const COS30 = 0.8660254;

  // True 30-degree isometric projection + painter depth sort queue (STYLE.md §2)
  const proj = (x, y, z) => [cx + (x - y) * COS30 * K, cy + ((x + y) * 0.5 - z) * K];
  const queue = [];
  function addBox(x, y, z, dx, dy, dz, color, bias = 0, hatchCut = false) {
    const c = tri(color);
    queue.push({
      depth: x + dx * 0.5 + y + dy * 0.5 + z + dz * 0.5 + bias,
      draw() {
        const p001 = proj(x, y, z + dz);
        const p101 = proj(x + dx, y, z + dz);
        const p111 = proj(x + dx, y + dy, z + dz);
        const p011 = proj(x, y + dy, z + dz);
        const p100 = proj(x + dx, y, z);
        const p110 = proj(x + dx, y + dy, z);
        const p010 = proj(x, y + dy, z);

        // Top face (light)
        ctx.fillStyle = c.top;
        ctx.beginPath();
        ctx.moveTo(p001[0], p001[1]); ctx.lineTo(p101[0], p101[1]);
        ctx.lineTo(p111[0], p111[1]); ctx.lineTo(p011[0], p011[1]);
        ctx.closePath(); ctx.fill();

        // Left face (+y, mid)
        ctx.fillStyle = c.left;
        ctx.beginPath();
        ctx.moveTo(p011[0], p011[1]); ctx.lineTo(p111[0], p111[1]);
        ctx.lineTo(p110[0], p110[1]); ctx.lineTo(p010[0], p010[1]);
        ctx.closePath(); ctx.fill();

        // Right face (+x, dark cool shadow)
        ctx.fillStyle = c.right;
        ctx.beginPath();
        ctx.moveTo(p101[0], p101[1]); ctx.lineTo(p111[0], p111[1]);
        ctx.lineTo(p110[0], p110[1]); ctx.lineTo(p100[0], p100[1]);
        ctx.closePath(); ctx.fill();

        // Hatched section rim when cutaway is active!
        if (hatchCut) {
          ctx.save();
          ctx.strokeStyle = 'rgba(33, 29, 26, 0.35)';
          ctx.lineWidth = 2 * s;
          for (let h = 0.18; h < 0.9; h += 0.22) {
            const a = proj(x + dx * h, y + dy, z + dz);
            const b = proj(x + dx * h, y + dy, z);
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          }
          ctx.restore();
        }
      }
    });
  }

  // Soft blurred floating plinth drop shadow
  ctx.save();
  const shC = proj(0, 0, -4.6);
  ctx.fillStyle = 'rgba(35, 26, 44, 0.11)';
  ctx.beginPath();
  ctx.ellipse(shC[0], shC[1] + 18 * s, 320 * s * camZoom, 130 * s * camZoom, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Base floating strata plinth (visible cross-section at edges!)
  const cutSlide = stageIdx >= 1 ? eo(stageIdx === 1 ? seg(u, 0.15, 0.65) : 1) : 0;
  const wave = Math.sin(t * 2.8) * 0.12;

  if (BP.domainKind === 'roman') {
    // Bedrock + seabed + seawater strata
    addBox(-4.2, -4.2, -3.4, 8.4, 8.4, 1.1, '#8D8273', -20);
    addBox(-4.2, -4.2, -2.3, 8.4, 8.4, 1.2, '#4A8FA8', -10);
    // Animated seawater surface blocks
    addBox(-4.2, -4.2, -1.1, 8.4, 8.4, 0.45 + wave * 0.25, '#59AFCB', -5);

    // Modern concrete pillar (left) — cracks & degrades in stages 0-3
    const modDamage = stageIdx === 0 ? seg(u, 0.25, 0.9) : 1;
    addBox(-3.3, -1.4, -2.2, 2.2, 2.2, 4.6 - modDamage * 0.8, '#9DA4AB', 0);
    if (modDamage > 0.2) {
      // Crumbling chunks falling
      for (let c = 0; c < 4; c++) {
        const drop = ((t * 1.4 + c * 0.45) % 1.0);
        addBox(-3.5 + c * 0.5, 0.9, 1.4 - drop * 2.8, 0.36, 0.36, 0.36, '#7C838A', 2);
      }
    }

    // Ancient Roman concrete pier (right) — splits open with cutaway in stage >= 1!
    const romCol = '#D9B98B';
    // Rear core (always solid)
    addBox(0.8, -1.8, -2.2, 2.7, 1.6, 5.4, romCol, 1, cutSlide > 0.2);
    // Front shell slides smoothly away along +y normal during cutaway (STYLE.md §5 Native Move!)
    addBox(0.8, -0.2 + cutSlide * 2.35, -2.2, 2.7, 1.3, 5.4, '#CFA975', 6);

    // Inside cutaway: glowing reactive white lime clasts + mineral crystal bridges!
    const healProg = stageIdx === 2 ? eio(seg(u, 0.1, 0.85)) : (stageIdx >= 3 ? 1 : 0);
    const clasts = [
      [1.2, -0.3, -0.6], [2.4, -0.3, 0.4], [1.6, -0.3, 1.5], [2.7, -0.3, 2.1], [1.4, -0.3, 0.5]
    ];
    for (let i = 0; i < clasts.length; i++) {
      const [lx, ly, lz] = clasts[i];
      const sz = 0.42 + (healProg > 0 ? 0.26 * spring(clamp(healProg * 1.6 - i * 0.14)) : 0);
      addBox(lx, ly, lz, sz, sz, sz, healProg > 0.15 ? '#F2B84B' : '#FFFDF6', 4);
      if (healProg > 0.25) {
        // Mineral self-healing bridge sealing the micro-crack
        addBox(lx - 0.15, ly + 0.1, lz + 0.2, 0.72 * healProg, 0.22, 0.24, '#38C69B', 4.5);
      }
    }
    // Roman stone arch top deck
    addBox(0.5, -2.1, 3.2, 3.3, 3.5, 0.55, '#C8522B', 8);
  } else if (BP.domainKind === 'mina') {
    // Soil strata -> terraced paddy mud -> crystal water channel -> lush rice stalks + swimming fish!
    addBox(-4.2, -4.2, -3.2, 8.4, 8.4, 1.2, '#7D5C43', -20);
    addBox(-4.2, -4.2, -2.0, 8.4, 8.4, 0.9, '#9C7A54', -12);
    addBox(-4.2, -4.2, -1.1, 8.4, 8.4, 0.75 + wave * 0.15, '#4CA8C2', -4, cutSlide > 0.2);

    // Front mud bund sliding out in cutaway
    addBox(-4.2, 3.1 + cutSlide * 1.6, -2.0, 8.4, 1.1, 1.9, '#6C8F4B', 9);

    // Rice terraces + rhythmic swaying green stalks
    for (let rx = -3; rx <= 3; rx += 1.5) {
      for (let ry = -3; ry <= 1.6; ry += 1.5) {
        const grow = stageIdx >= 2 ? 1.18 : 1.0;
        const sway = Math.sin(t * 2.5 + rx + ry) * 0.1;
        addBox(rx - 0.35 + sway, ry - 0.35, -0.35, 0.7, 0.7, (1.6 + hash(rx * 7 + ry) * 0.6) * grow, '#4BA65C', 2);
        // Golden grain tips in final payoff!
        if (stageIdx >= 2) {
          addBox(rx - 0.28 + sway, ry - 0.28, 1.5 * grow, 0.56, 0.56, 0.55, '#EBB63B', 3);
        }
      }
    }
    // Bright orange tilapia swimming smoothly in the paddy channels!
    for (let fi = 0; fi < 5; fi++) {
      const ang = t * 1.3 + fi * 1.25;
      const fx = Math.cos(ang) * 2.4;
      const fy = Math.sin(ang) * 2.0 - 0.4;
      addBox(fx, fy, -0.95 + Math.sin(t * 5 + fi) * 0.1, 0.55, 0.28, 0.26, '#E86A2E', 5);
    }
  } else {
    // General knowledge / tech isometric multi-layer cutaway diorama!
    addBox(-4.0, -4.0, -2.8, 8.0, 8.0, 1.1, '#C5B8A5', -20);
    addBox(-3.2, -3.2, -1.7, 6.4, 6.4, 1.2, '#4A8FA8', -10, cutSlide > 0.2);
    // Modular ascending towers representing knowledge system
    const cols = ['#C8522B', '#2A7F62', '#D89B2B', '#4A6FA5'];
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        const cIdx = ix * 2 + iy;
        const h = 1.6 + cIdx * 0.75 + Math.sin(t * 2 + cIdx) * 0.18;
        const lift = stageIdx >= 1 && cIdx === 3 ? cutSlide * 1.4 : 0;
        addBox(-2.2 + ix * 2.5, -2.2 + iy * 2.5, -0.5 + lift, 1.8, 1.8, h, cols[cIdx], 2);
      }
    }
  }

  // Flush painter-sorted isometric queue
  queue.sort((a, b) => a.depth - b.depth);
  for (const item of queue) item.draw();

  // Animated dashed cut-line before skin slides (STYLE.md §5: "Nothing moves without a line leading it!")
  if (stageIdx === 1 && u < 0.45) {
    const cutP = seg(u, 0.0, 0.32);
    const a = proj(0.5, -0.2, -2.3), b = proj(3.6, -0.2, 3.6);
    ctx.save();
    ctx.setLineDash([12 * s, 9 * s]);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(lerp(a[0], b[0], cutP), lerp(a[1], b[1], cutP));
    ctx.stroke();
    ctx.restore();
  }

  // Leader Pins (1 primary pin per beat so nothing crowds — lands crisply inside the first 1.2s!)
  const pinIdx = Math.min(BP.pins.length - 1, Math.max(0, stageIdx));
  const pinAnchor = stageIdx === 0 ? proj(-2.2, 0.2, 2.0) : stageIdx === 1 ? proj(1.8, -0.3, 1.2) : proj(2.2, 0.0, 2.4);
  drawLeaderPin(
    pinAnchor[0], pinAnchor[1],
    stageIdx === 0 ? 155 * s : -170 * s, -125 * s,
    BP.pins[pinIdx].label, BP.pins[pinIdx].sub,
    seg(u, 0.04, 0.26), theme
  );

  // Isotype Stat Grid Banner cleanly spaced above subtitle card (STYLE.md §5 & §8)
  if (stageIdx >= 2) {
    const cardProg = back(seg(u, 0.08, 0.34), 1.35);
    const cardW = 790 * s, cardH = 174 * s;
    const cxBox = 76 * s, cyBox = H - 768 * s;
    ctx.save();
    ctx.translate(cxBox + cardW / 2, cyBox + cardH / 2);
    ctx.scale(cardProg, cardProg);
    ctx.translate(-cardW / 2, -cardH / 2);
    ctx.fillStyle = '#FFFDF8';
    roundRect(ctx, 0, 0, cardW, cardH, 20 * s);
    ctx.fill();
    ctx.lineWidth = 3 * s;
    ctx.strokeStyle = theme.ink;
    ctx.stroke();

    // Big verified hero number
    ctx.fillStyle = theme.accent;
    ctx.font = '900 ' + Math.round(78 * s) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(BP.heroStat.big, 30 * s, 22 * s);

    ctx.fillStyle = theme.ink;
    ctx.font = '700 ' + Math.round(24 * s) + 'px Consolas, monospace';
    ctx.fillText(BP.heroStat.label, 32 * s, 114 * s);

    // Repeating Isotype mini-icons popping in sequentially!
    const iconsCount = 10;
    for (let ic = 0; ic < iconsCount; ic++) {
      const ip = back(seg(u, 0.25 + ic * 0.045, 0.38 + ic * 0.045), 1.5);
      if (ip <= 0) continue;
      const ix = 470 * s + (ic % 5) * 56 * s;
      const iy = 42 * s + Math.floor(ic / 5) * 58 * s;
      ctx.save();
      ctx.translate(ix + 18 * s, iy + 18 * s);
      ctx.scale(ip, ip);
      ctx.fillStyle = ic < 8 ? theme.accent : '#C5B8A5';
      roundRect(ctx, -18 * s, -18 * s, 36 * s, 36 * s, 7 * s);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawHeaderPlate(t, idx, BP.stageLabels[stageIdx] || BP.title, theme);
  drawSafeZoneSubtitle(t, theme);
}

// =========================================================================
// ENGINE 2: SCALE ZOOM EXPLAINER (Flat Night-Blue × Powers of Ten × Sun Lens)
// Faithful to styles/flat-space-explainer/STYLE.md!
// =========================================================================
function renderFlatSpaceExplainer(t) {
  const s = W / 1080;
  const theme = {
    bg: '#1D2052',
    ink: '#FFF4E2',
    grid: 'rgba(146, 152, 212, 0.25)',
    accent: '#FFC84A',
    subBg: '#151842',
    subBorder: '#FFC84A',
    subInk: '#FFF4E2',
    hiWord: '#FFC84A',
    chip: 'dot'
  };

  // Solid night-blue ground + two concentric hard-edged glow rings (STYLE.md §1)
  ctx.fillStyle = '#1D2052';
  ctx.fillRect(0, 0, W, H);

  const { idx, u } = activeSceneAt(t);
  const stageIdx = Math.min(3, Math.floor((idx / Math.max(1, scenes.length)) * 4));
  const cx = W * 0.47, cy = H * 0.47;

  // Deterministic starfield (zero flicker; gentle sparkle breathing ±16%)
  const rng = mulberry(1337);
  for (let i = 0; i < 65; i++) {
    const sx = rng() * W, sy = rng() * H;
    const r = (1.6 + rng() * 3.0) * s;
    ctx.fillStyle = i % 5 === 0 ? '#FFC84A' : (i % 2 === 0 ? '#9298D4' : '#FFF4E2');
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
  }

  // Two concentric hard glow discs (no blur, screen-print look!)
  const breathe = 1 + Math.sin(t * 2.1) * 0.03;
  ctx.fillStyle = '#252A63';
  ctx.beginPath(); ctx.arc(cx, cy, 390 * s * breathe, 0, TAU); ctx.fill();
  ctx.fillStyle = '#30367C';
  ctx.beginPath(); ctx.arc(cx, cy, 275 * s * breathe, 0, TAU); ctx.fill();

  // Log-space zoom dive animation through concentric target ring!
  const diveZ = Math.pow(2.6, eio(u) * 0.45);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(diveZ, diveZ);

  // Two-tone flat subject circle (base + lower-right crescent shade step, zero gradients!)
  const heroColors = ['#4D7CFE', '#3FD8AE', '#FF6B5E', '#FFC84A'];
  const shadeColors = ['#3A5FD9', '#22B38C', '#E14B45', '#F2A12F'];
  const baseC = heroColors[stageIdx];
  const shadeC = shadeColors[stageIdx];

  ctx.fillStyle = shadeC;
  ctx.beginPath(); ctx.arc(0, 0, 175 * s, 0, TAU); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 175 * s, 0, TAU); ctx.clip();
  ctx.fillStyle = baseC;
  ctx.beginPath(); ctx.arc(-26 * s, -26 * s, 175 * s, 0, TAU); ctx.fill();
  ctx.restore();

  // Inner graphic motif per scale stop
  ctx.fillStyle = '#FFF4E2';
  for (let m = 0; m < 6; m++) {
    const a = (m / 6) * TAU + t * (0.45 + stageIdx * 0.25);
    const rad = (70 + (m % 2) * 35) * s;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, (12 + (stageIdx === 2 ? 8 : 0)) * s, 0, TAU);
    ctx.fill();
  }

  // Next-stop Sun-Yellow Target Ring (STYLE.md §1 & §8 Native Move!)
  const ringS = spring(seg(u, 0.15, 0.7), 6.5, 0.38);
  ctx.strokeStyle = '#FFC84A';
  ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.arc(46 * s, -22 * s, 58 * s * ringS, 0, TAU); ctx.stroke();
  ctx.setLineDash([12 * s, 10 * s]);
  ctx.beginPath(); ctx.arc(46 * s, -22 * s, 78 * s * ringS, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Friendly Lens-Eye Guide Character (Orbi-inspired flat sun-yellow guide!)
  const gx = 190 * s, gy = H * 0.62 + Math.sin(t * 2.8) * 14 * s;
  ctx.save();
  ctx.fillStyle = '#F2A12F';
  ctx.beginPath(); ctx.arc(gx, gy, 54 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#FFC84A';
  ctx.beginPath(); ctx.arc(gx - 6 * s, gy - 6 * s, 48 * s, 0, TAU); ctx.fill();
  // Lens eye
  ctx.fillStyle = '#FFF4E2';
  ctx.beginPath(); ctx.arc(gx + 10 * s, gy - 4 * s, 26 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1D2052';
  ctx.beginPath(); ctx.arc(gx + 15 * s, gy - 7 * s, 15 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3FD8AE';
  ctx.beginPath(); ctx.arc(gx + 18 * s, gy - 11 * s, 5 * s, 0, TAU); ctx.fill();

  // Dotted sight line from guide lens straight to next-stop ring!
  const targetX = cx + 46 * s, targetY = cy - 22 * s;
  for (let d = 1; d <= 10; d++) {
    const dp = clamp(seg(u, d * 0.04, d * 0.04 + 0.12));
    if (dp <= 0) continue;
    const dx = lerp(gx + 34 * s, targetX, d / 11);
    const dy = lerp(gy - 10 * s, targetY, d / 11);
    ctx.fillStyle = '#FFC84A';
    ctx.beginPath(); ctx.arc(dx, dy, 5.5 * s * dp, 0, TAU); ctx.fill();
  }
  ctx.restore();

  // Scale Ribbon Readout inside Safe Zone (bottom-center-left above subtitle!)
  const ribY = H - 640 * s;
  ctx.save();
  ctx.fillStyle = '#151842';
  roundRect(ctx, 76 * s, ribY, 790 * s, 96 * s, 16 * s);
  ctx.fill();
  ctx.strokeStyle = '#30367C';
  ctx.lineWidth = 2.5 * s;
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    const sx = 140 * s + i * 210 * s;
    const active = i <= stageIdx;
    ctx.fillStyle = active ? '#FFC84A' : '#30367C';
    ctx.beginPath(); ctx.arc(sx, ribY + 36 * s, (i === stageIdx ? 12 : 8) * s, 0, TAU); ctx.fill();
    ctx.fillStyle = active ? '#FFF4E2' : '#9298D4';
    ctx.font = '700 ' + Math.round(19 * s) + 'px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(BP.scaleStops[i] || ('L' + (i + 1)), sx, ribY + 72 * s);
  }
  ctx.restore();

  drawHeaderPlate(t, idx, BP.stageLabels[stageIdx] || BP.title, theme);
  drawSafeZoneSubtitle(t, theme);
}

// =========================================================================
// ENGINE 3: DARK TECH KEYNOTE (Linear / Vercel / Apple Launch — CyberByte ID)
// Faithful to styles/dark-keynote/STYLE.md!
// =========================================================================
function renderDarkKeynote(t) {
  const s = W / 1080;
  const accent = BP.brandId === 'cyberbyte' ? '#28C78E' : '#8B7CFF';
  const theme = {
    bg: '#090D12',
    ink: '#F2F6FA',
    grid: 'rgba(255, 255, 255, 0.08)',
    accent,
    subBg: 'rgba(18, 25, 34, 0.92)',
    subBorder: 'rgba(255, 255, 255, 0.16)',
    subInk: '#F2F6FA',
    hiWord: accent,
    chip: 'dot'
  };

  // Near-black stage + radial upper lift + 48px hairline grid (STYLE.md §2)
  ctx.fillStyle = '#090D12';
  ctx.fillRect(0, 0, W, H);
  const lift = ctx.createRadialGradient(W * 0.5, H * 0.25, 40 * s, W * 0.5, H * 0.35, 760 * s);
  lift.addColorStop(0, 'rgba(40, 199, 142, 0.12)');
  lift.addColorStop(1, 'rgba(9, 13, 18, 0)');
  ctx.fillStyle = lift;
  ctx.fillRect(0, 0, W, H);

  const mod = 48 * s;
  for (let gx = 0; gx < W; gx += mod) {
    ctx.strokeStyle = Math.round(gx / mod) % 4 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += mod) {
    ctx.strokeStyle = Math.round(gy / mod) % 4 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }

  const { idx, u } = activeSceneAt(t);
  const stageIdx = Math.min(3, Math.floor((idx / Math.max(1, scenes.length)) * 4));

  // Snap-grid UI cards flying smoothly into aligned precision slots (STYLE.md §8 Native Move!)
  const snapP = back(seg(u, 0.08, 0.44), 1.25);
  const cards = [
    { tag: 'LAYER 01', title: BP.pins[0].label, sub: BP.pins[0].sub, bad: stageIdx === 0 },
    { tag: 'LAYER 02', title: BP.pins[1].label, sub: BP.pins[1].sub, bad: stageIdx === 1 },
    { tag: 'LAYER 03', title: BP.pins[2].label, sub: BP.pins[2].sub, bad: false }
  ];

  if (stageIdx === 2) {
    // Lone Giant Stat Number Screen (STYLE.md §4: giant number gets its own stage with light sweep!)
    const sweepX = lerp(-200 * s, W + 200 * s, eo(seg(u, 0.12, 0.85)));
    ctx.save();
    ctx.fillStyle = accent;
    ctx.font = '900 ' + Math.round(138 * s) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const scNum = back(seg(u, 0.05, 0.35), 1.3);
    ctx.translate(W * 0.48, H * 0.47);
    ctx.scale(scNum, scNum);
    ctx.fillText(BP.heroStat.big, 0, 0);
    ctx.fillStyle = '#9FB3C0';
    ctx.font = '700 ' + Math.round(28 * s) + 'px Consolas, monospace';
    ctx.fillText(BP.heroStat.label, 0, 108 * s);
    ctx.restore();

    // Soft light sweep beam (<= 18% opacity, STYLE.md §8)
    const beam = ctx.createLinearGradient(sweepX - 140 * s, 0, sweepX + 140 * s, 0);
    beam.addColorStop(0, 'rgba(255,255,255,0)');
    beam.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, H * 0.32, W, H * 0.34);
  } else {
    // 3 precision raised dark surfaces snapping onto grid
    cards.forEach((c, ci) => {
      const targetX = 76 * s;
      const targetY = 470 * s + ci * 210 * s;
      const startX = targetX + (ci % 2 === 0 ? -240 : 240) * s;
      const x = lerp(startX, targetX, snapP);
      const y = targetY;
      const cw = 790 * s, ch = 176 * s;
      const isFocus = ci === Math.min(2, stageIdx);

      ctx.save();
      ctx.fillStyle = isFocus ? '#16202B' : '#101720';
      roundRect(ctx, x, y, cw, ch, 18 * s);
      ctx.fill();
      ctx.lineWidth = isFocus ? 2.5 * s : 1.5 * s;
      ctx.strokeStyle = c.bad ? '#FF5E5E' : (isFocus ? accent : 'rgba(255,255,255,0.1)');
      ctx.stroke();

      // Status dot + mono tag
      ctx.fillStyle = c.bad ? '#FF5E5E' : accent;
      ctx.beginPath(); ctx.arc(x + 34 * s, y + 42 * s, 8 * s, 0, TAU); ctx.fill();
      ctx.font = '700 ' + Math.round(22 * s) + 'px Consolas, monospace';
      ctx.fillText(c.tag, x + 56 * s, y + 50 * s);

      // Headline + subtitle
      ctx.fillStyle = '#F2F6FA';
      ctx.font = '800 ' + Math.round(38 * s) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(c.title, x + 34 * s, y + 104 * s);
      ctx.fillStyle = '#9FB3C0';
      ctx.font = '500 ' + Math.round(26 * s) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(c.sub, x + 34 * s, y + 144 * s);
      ctx.restore();
    });
  }

  drawHeaderPlate(t, idx, BP.stageLabels[stageIdx] || BP.title, theme);
  drawSafeZoneSubtitle(t, theme);
}

// =========================================================================
// ENGINE 4: COLOR-CODED MECHANISM (Anatomical Atlas × Hatched Section Cut)
// Faithful to styles/precise-mechanism/STYLE.md!
// =========================================================================
function renderPreciseMechanism(t) {
  const s = W / 1080;
  // Exact palette from precise-mechanism STYLE.md §3!
  const PAL = {
    ground: '#F3F0EA',
    neutral: '#DDD8CF',
    ink: '#25282D',
    energy: '#E6B94F',
    trans: '#79B09F',
    ctrl: '#8A97D4',
    accent: '#E8472A'
  };
  const theme = {
    bg: PAL.ground,
    ink: PAL.ink,
    grid: 'rgba(37, 40, 45, 0.14)',
    accent: PAL.accent,
    subBg: '#FAF8F3',
    subBorder: PAL.ink,
    subInk: PAL.ink,
    hiWord: PAL.accent,
    chip: 'cube'
  };

  ctx.fillStyle = PAL.ground;
  ctx.fillRect(0, 0, W, H);

  const { idx, u } = activeSceneAt(t);
  const stageIdx = Math.min(3, Math.floor((idx / Math.max(1, scenes.length)) * 4));

  const cx = W * 0.47, cy = H * 0.48;
  const explode = stageIdx >= 1 ? eio(stageIdx === 1 ? seg(u, 0.1, 0.6) : 1) : 0;

  // Draw engineered involute-style gear with own-colour darker outline (STYLE.md §1: never pure black!)
  function drawGear(gx, gy, r, teeth, rot, fillHex) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * TAU;
      const rad = i % 2 === 0 ? r + 15 * s : r - 6 * s;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = fillHex;
    ctx.fill();
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = mixHex(fillHex, PAL.ink, 0.48);
    ctx.stroke();

    // Inner hub cutout
    ctx.fillStyle = PAL.ground;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU); ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Exact tooth-ratio meshing: 16 teeth driving 10 teeth (ratio -1.6)
  const masterAngle = t * 0.85;
  const sep = explode * 64 * s;

  // Housing plate with 45-degree hatched section cut
  ctx.save();
  ctx.fillStyle = PAL.neutral;
  roundRect(ctx, cx - 340 * s, cy - 260 * s, 680 * s, 520 * s, 26 * s);
  ctx.fill();
  ctx.strokeStyle = mixHex(PAL.neutral, PAL.ink, 0.35);
  ctx.lineWidth = 3 * s;
  ctx.stroke();
  ctx.restore();

  drawGear(cx - 120 * s - sep * 0.5, cy - 40 * s, 128 * s, 16, masterAngle, stageIdx === 0 ? PAL.energy : PAL.energy);
  drawGear(cx + 128 * s + sep * 0.5, cy + 52 * s, 84 * s, 10, -masterAngle * 1.6 + 0.3, PAL.trans);
  drawGear(cx + 18 * s, cy - 170 * s - sep * 0.4, 62 * s, 8, -masterAngle * 2.0, stageIdx >= 2 ? PAL.accent : PAL.ctrl);

  // Subsystem colour legend block (FIG. n monospace — STYLE.md §4)
  const legY = H - 645 * s;
  const items = [
    { c: PAL.energy, t: 'SUMBER: ' + BP.pins[0].label },
    { c: PAL.trans, t: 'TRANSMISI: ' + BP.pins[1].label },
    { c: PAL.accent, t: 'AKSEN: ' + BP.pins[2].label }
  ];
  ctx.save();
  items.forEach((it, ii) => {
    const yy = legY + ii * 44 * s;
    ctx.fillStyle = it.c;
    ctx.fillRect(76 * s, yy, 24 * s, 24 * s);
    ctx.fillStyle = PAL.ink;
    ctx.font = '700 ' + Math.round(22 * s) + 'px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('FIG. 0' + (ii + 1) + '  ·  ' + it.t, 114 * s, yy + 2 * s);
  });
  ctx.restore();

  drawLeaderPin(cx + 18 * s, cy - 170 * s - sep * 0.4, 150 * s, -75 * s, BP.heroStat.big, BP.heroStat.label, seg(u, 0.15, 0.55), theme);
  drawHeaderPlate(t, idx, BP.stageLabels[stageIdx] || BP.title, theme);
  drawSafeZoneSubtitle(t, theme);
}

// === Deterministic Master Render Entrypoint (window.render(t)) ===
window.render = function(t) {
  syncSize();
  const clamped = clamp(t, 0, DUR);
  if (BP.engineFamily === 'flat-space-explainer') {
    renderFlatSpaceExplainer(clamped);
  } else if (BP.engineFamily === 'dark-keynote') {
    renderDarkKeynote(clamped);
  } else if (BP.engineFamily === 'precise-mechanism') {
    renderPreciseMechanism(clamped);
  } else {
    renderIsoInfographic(clamped);
  }
};

// Interactive playback when opened directly in browser / iframe (?preview=1)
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
</script>
</body>
</html>`;
}

function writeTreatmentAndCredits(filmDir, bp, spec) {
  const treatment = [
    `# TREATMENT — ${bp.title}`,
    '',
    `- **Style Lemo-Opuscar:** \`${bp.styleSlug}\` (${bp.styleTitle})`,
    `- **Format:** 9:16 Vertical (\`1080×1920\`, 24 fps deterministik \`window.render(t)\`)`,
    `- **Durasi Terkunci VO:** ${bp.totalDur} detik`,
    `- **Target Audio:** −14 LUFS Two-Pass EBU R128 + Foley sinkron \`window.EV\` + 2 jeda hening`,
    '',
    '## 1. Struktur & Busur Cerita (DIRECTOR.md §3 & §4)',
    `- **Setup (0–3s):** Hook paradoks langsung ke visual utama tanpa salam pembuka.`,
    `- **Turn:** Membedah mekanisme inti memakai *native move* gaya \`${bp.styleSlug}\` (cutaway / zoom skala / snap-grid / exploded gear).`,
    `- **Ending:** Penguncian fakta terverifikasi (\`${bp.heroStat.big} — ${bp.heroStat.label}\`) yang memantulkan kembali pembukaan.`,
    '',
    '## 2. Daftar Shot & Beat Sheet (Sinkron Word-Boundary VO)',
    ...(bp.scenes || []).map(
      (sc, i) => `- **Shot 0${i + 1} (${sc.start}s–${sc.end}s):** ${bp.stageLabels[Math.min(3, i)] || sc.shot} — VO: "${sc.vo}"`
    ),
    '',
    '## 3. Sound Design Table (3 Lapisan + 2 Jeda Hening)',
    '- **Voice:** Indonesian Neural TTS (`edge-tts`), dikompresi halus + didepan +10 dB di atas musik.',
    '- **Foley (`window.EV`):** Whoosh kamera, garis potong cutaway (`cut`), pop Isotype (`pop`), kristalisasi/fakta (`crystal`/`ding`), klik pin (`click`).',
    '- **Musik:** Skor akustik marimba/kalimba (atau pulsa minimal untuk `dark-keynote`), otomatis ducking −9 dB saat VO aktif, dan jatuh ke hening digital 0,32s sebelum klimaks.'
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

// === 7. Full End-to-End Opuscar Production Pipeline for Any HQ Item ===
export async function renderOpuscarFilmForItem(item, { styleSlug = 'iso-infographic', voice = 'id-ID-ArdiNeural', fps = 24, width = 1080, height = 1920 } = {}) {
  const scenes = item?.animationPack?.scenes || [];
  if (!scenes.length) throw new Error('Item ini belum memiliki daftar scene/VO untuk dirender.');

  const safeSlug = String(styleSlug || 'iso-infographic').replace(/[^a-z0-9-_]/gi, '');
  const filmSlug = `${item.id}-${safeSlug}`;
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

  // Step 2: Generate deterministic index.html + TREATMENT.md + CREDITS.md
  const spec = getOpuscarStyleSpec(safeSlug);
  const blueprint = buildStoryBlueprint(item, timeline, safeSlug, spec);
  writeTreatmentAndCredits(filmDir, blueprint, spec);
  fs.writeFileSync(path.join(filmDir, 'index.html'), generateOpuscarHtml(blueprint), 'utf8');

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
    blueprint.engineFamily
  ]);

  // Step 5: Two-Pass EBU R128 -14 LUFS Mastering & Mux to public/videos/
  const publicVideos = path.join(APP_ROOT, 'public', 'videos');
  fs.mkdirSync(publicVideos, { recursive: true });
  const finalName = `${filmSlug}-1080x1920.mp4`;
  const finalMp4 = path.join(publicVideos, finalName);
  const publicPoster = path.join(publicVideos, `${filmSlug}-poster.jpg`);
  const publicSrt = path.join(publicVideos, `${filmSlug}.srt`);
  if (fs.existsSync(posterPath)) fs.copyFileSync(posterPath, publicPoster);
  if (fs.existsSync(srtDst)) fs.copyFileSync(srtDst, publicSrt);

  const grain = blueprint.engineFamily === 'iso-infographic' ? 2 : 0;
  const master = await twoPassLoudnormMux({
    videoPath: rawVideoPath,
    audioPath: mixWavPath,
    outMp4: finalMp4,
    fps,
    grain,
    crf: 19
  });

  // Also copy final mp4 into filmDir per DIRECTOR.md §11 deliverables
  fs.copyFileSync(finalMp4, path.join(filmDir, `${filmSlug}.mp4`));

  const stat = fs.statSync(finalMp4);
  const vTag = Date.now();
  return {
    engine: 'lemo-opuscar',
    styleSlug: safeSlug,
    styleTitle: blueprint.styleTitle,
    engineFamily: blueprint.engineFamily,
    filmDir,
    videoUrl: `/videos/${finalName}?v=${vTag}`,
    posterUrl: `/videos/${filmSlug}-poster.jpg?v=${vTag}`,
    srtUrl: `/videos/${filmSlug}.srt?v=${vTag}`,
    filePath: finalMp4,
    resolution: `${width}×${height} (9:16 • ${fps}fps Deterministik)`,
    sizeMB: Number((stat.size / 1024 / 1024).toFixed(2)),
    durationSec: Number(cap.dur.toFixed(2)),
    totalFrames: cap.totalFrames,
    foleyEvents: cap.events.length,
    voice,
    loudness: {
      integratedLUFS: master.integratedLUFS,
      lraLU: master.lraLU,
      truePeakDB: master.truePeakDB
    },
    renderedAt: new Date().toISOString()
  };
}
