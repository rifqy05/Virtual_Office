import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, execFileSync } from 'node:child_process';
import ffmpegStaticPath from 'ffmpeg-static';
import { APP_ROOT } from './catalog.mjs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TEMP_ROOT = 'D:\\temp';

// ---------------------------------------------------------------------------
// 1. Pure Node.js ZIP Archive Builder (Zero external dependencies, CRC32 + Deflate)
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(entries) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameStr = String(entry.name || 'file.txt').replace(/\\/g, '/').replace(/^\/+/, '');
    const nameBuf = Buffer.from(nameStr, 'utf8');
    const rawBuf = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(String(entry.data ?? ''), 'utf8');
    const crc = crc32(rawBuf);

    // Avoid re-compressing already-compressed binary media (.mp4, .png, .jpg, .pdf)
    const ext = path.extname(nameStr).toLowerCase();
    const storeOnly = ['.mp4', '.png', '.jpg', '.jpeg', '.webp', '.pdf', '.mp3'].includes(ext) || rawBuf.length < 64;
    const method = storeOnly ? 0 : 8;
    const compBuf = storeOnly ? rawBuf : zlib.deflateRawSync(rawBuf, { level: 6 });

    const localHdr = Buffer.alloc(30);
    localHdr.writeUInt32LE(0x04034b50, 0);
    localHdr.writeUInt16LE(20, 4);
    localHdr.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHdr.writeUInt16LE(method, 8);
    localHdr.writeUInt16LE(dosTime, 10);
    localHdr.writeUInt16LE(dosDate, 12);
    localHdr.writeUInt32LE(crc, 14);
    localHdr.writeUInt32LE(compBuf.length, 18);
    localHdr.writeUInt32LE(rawBuf.length, 22);
    localHdr.writeUInt16LE(nameBuf.length, 26);
    localHdr.writeUInt16LE(0, 28);

    localChunks.push(localHdr, nameBuf, compBuf);

    const centralHdr = Buffer.alloc(46);
    centralHdr.writeUInt32LE(0x02014b50, 0);
    centralHdr.writeUInt16LE(20, 4);
    centralHdr.writeUInt16LE(20, 6);
    centralHdr.writeUInt16LE(0x0800, 8);
    centralHdr.writeUInt16LE(method, 10);
    centralHdr.writeUInt16LE(dosTime, 12);
    centralHdr.writeUInt16LE(dosDate, 14);
    centralHdr.writeUInt32LE(crc, 16);
    centralHdr.writeUInt32LE(compBuf.length, 20);
    centralHdr.writeUInt32LE(rawBuf.length, 24);
    centralHdr.writeUInt16LE(nameBuf.length, 28);
    centralHdr.writeUInt16LE(0, 30);
    centralHdr.writeUInt16LE(0, 32);
    centralHdr.writeUInt16LE(0, 34);
    centralHdr.writeUInt16LE(0, 36);
    centralHdr.writeUInt32LE(0, 38);
    centralHdr.writeUInt32LE(offset, 42);

    centralChunks.push(centralHdr, nameBuf);
    offset += localHdr.length + nameBuf.length + compBuf.length;
  }

  const centralSize = centralChunks.reduce((acc, b) => acc + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, ...centralChunks, eocd]);
}

// ---------------------------------------------------------------------------
// 2. Headless Chrome CDP -> Razor-Sharp Branded PDF Renderer (Drive D: temp!)
// ---------------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function renderHtmlToPdfBuffer(htmlContent) {
  fs.mkdirSync(TEMP_ROOT, { recursive: true });
  const runId = `pdf-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
  const port = 9300 + Math.floor(Math.random() * 400);
  const profDir = path.join(TEMP_ROOT, `chrome-${runId}`);
  const htmlFile = path.join(TEMP_ROOT, `${runId}.html`);
  fs.mkdirSync(profDir, { recursive: true });
  fs.writeFileSync(htmlFile, htmlContent, 'utf8');

  const proc = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profDir}`,
      '--disable-gpu',
      '--no-sandbox',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  try {
    let wsUrl = null;
    for (let i = 0; i < 45; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        const list = await res.json();
        const page = list.find((t) => t.type === 'page');
        if (page?.webSocketDebuggerUrl) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      } catch {}
      await sleep(180);
    }
    if (!wsUrl) throw new Error('Chrome headless CDP timeout saat merender PDF.');

    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    let idCounter = 1;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    };
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = idCounter++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');
    const fileUrl = `file:///${htmlFile.replace(/\\/g, '/')}`;
    await send('Page.navigate', { url: fileUrl });
    await sleep(950);

    const { data } = await send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      paperWidth: 8.27,
      paperHeight: 11.69,
      marginTop: 0.35,
      marginBottom: 0.35,
      marginLeft: 0.35,
      marginRight: 0.35
    });

    ws.close();
    return Buffer.from(data, 'base64');
  } finally {
    try { proc.kill(); } catch {}
    await sleep(250);
    try { fs.rmSync(profDir, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(htmlFile, { force: true }); } catch {}
  }
}

// ---------------------------------------------------------------------------
// 3. Extract Crisp 9:16 Cover Thumbnail PNG from MP4 via FFmpeg
// ---------------------------------------------------------------------------
function extractVideoCoverPng(mp4Path) {
  if (!mp4Path || !fs.existsSync(mp4Path)) return null;
  fs.mkdirSync(TEMP_ROOT, { recursive: true });
  const outPng = path.join(TEMP_ROOT, `cover-${Date.now()}-${Math.floor(Math.random() * 999)}.png`);
  try {
    execFileSync(
      ffmpegStaticPath || 'ffmpeg',
      ['-y', '-ss', '2.4', '-i', mp4Path, '-vframes', '1', '-q:v', '2', outPng],
      { stdio: 'ignore', timeout: 15000 }
    );
    if (fs.existsSync(outPng)) {
      const buf = fs.readFileSync(outPng);
      fs.rmSync(outPng, { force: true });
      return buf;
    }
  } catch {}
  try { fs.rmSync(outPng, { force: true }); } catch {}
  return null;
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------------------------------------------------------------------------
// 4. Digital Product / Proposal Branded PDF HTML (Ayu & Arif — Divisi Cuan!)
// ---------------------------------------------------------------------------
function buildDigitalProductPdfHtml(item) {
  const b = item.businessSpec || {};
  const sc = b.salesCopy || {};
  const isFreelance = Boolean(b.outreachSteps?.length || b.pricingTiers?.length);
  const accent = isFreelance ? '#0F766E' : '#C4552D';

  const deliverables = (sc.deliverables || [
    'Template & kerangka produksi siap pakai untuk kreator & UMKM',
    'Checklist implementasi step-by-step bebas pusing',
    'Panduan optimasi workflow AI Studio HQ'
  ]).map((d, i) => `<li><strong>#${i + 1}</strong> — ${escapeHtml(d)}</li>`).join('');

  const painPoints = (sc.painPoints || [item.summary || 'Menghemat waktu riset dan eksekusi harian secara sistematis.'])
    .map((p) => `<li>${escapeHtml(p)}</li>`).join('');

  const tiersHtml = (b.pricingTiers || []).length
    ? `
      <div class="section">
        <h2>Opsi Paket &amp; Investasi</h2>
        <div class="tier-grid">
          ${b.pricingTiers.map((t) => `
            <div class="tier-card">
              <div class="tier-name">${escapeHtml(t.name)}</div>
              <div class="tier-price">${escapeHtml(t.price)}</div>
              <div class="tier-scope">${escapeHtml(t.scope)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `
    : '';

  const outreachHtml = (b.outreachSteps || []).length
    ? `
      <div class="section">
        <h2>Alur Pengerjaan &amp; Komunikasi Klien</h2>
        <ol class="steps-list">
          ${b.outreachSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
        </ol>
      </div>
    `
    : `
      <div class="section">
        <h2>5 Kerangka Prompt &amp; Playbook Eksekusi Cepat</h2>
        <div class="prompt-box">
          <div class="prompt-title">01. Visual Style Anchor (Karakter Konsisten 10 Episode)</div>
          <code>Isometric stylized 3D diorama, warm studio key light, soft clay micro-texture, consistent mascot proportions, clean negative space top 18% and bottom 24% for 9:16 TikTok/Reels safe zone.</code>
        </div>
        <div class="prompt-box">
          <div class="prompt-title">02. Hook 0–3 Detik (Curiosity Gap Formula)</div>
          <code>Mulai langsung dari fenomena aneh / angka spesifik tanpa basa-basi "Halo guys". Contoh: "Satu baris header ini menghentikan 90% serangan downgrade Wi-Fi publik."</code>
        </div>
        <div class="prompt-box">
          <div class="prompt-title">03. Struktur 4-Act Storyboard (30–45 Detik)</div>
          <code>Act 1 Hook Visual (0-4s) -> Act 2 Mekanisme / Penyebab (4-16s) -> Act 3 Bukti &amp; Data Kontras (16-28s) -> Act 4 Takeaway + Soft CTA (28-36s).</code>
        </div>
        <div class="prompt-box">
          <div class="prompt-title">04. Checklist QC Audio &amp; Subtitle Karaoke</div>
          <code>Integrated loudness target -14 LUFS, True Peak <= -1.0 dBFS, BGM sidechain ducking -14 dB saat narator bicara, subtitle 3-4 kata per baris di atas safe zone.</code>
        </div>
        <div class="prompt-box">
          <div class="prompt-title">05. Checklist Funnel Produk Digital Lynk.id / Gumroad</div>
          <code>Pin komentar video -> Arahkan ke halaman produk dengan 1 masalah spesifik -> Sertakan preview 2 halaman asli -> Tawarkan harga impulse-buy (Rp39k–Rp79k).</code>
        </div>
      </div>
    `;

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', system-ui, sans-serif; color: #1C1916; margin: 0; background: #FFFDF9; line-height: 1.55; font-size: 11.5pt; }
  .hero { background: linear-gradient(135deg, #161A20 0%, #242A34 100%); color: #F8FAFC; padding: 26px 28px; border-radius: 16px; border-bottom: 5px solid ${accent}; }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,0.12); color: #FDE68A; font-size: 9pt; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
  .hero h1 { margin: 10px 0 6px; font-size: 20pt; line-height: 1.22; }
  .hero p { margin: 0; color: #CBD5E1; font-size: 10.5pt; }
  .meta-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 16px; }
  .meta-box { background: #F7F3EB; border: 1px solid #E3DACB; border-radius: 10px; padding: 10px 12px; }
  .meta-k { font-size: 8.5pt; text-transform: uppercase; color: #78716C; font-weight: 700; }
  .meta-v { font-size: 11pt; font-weight: 800; color: #1C1916; margin-top: 2px; }
  .section { margin-top: 18px; }
  h2 { font-size: 13pt; color: ${accent}; border-bottom: 1.5px solid #E7DFD1; padding-bottom: 4px; margin: 0 0 10px; }
  ul, ol { margin: 0; padding-left: 20px; }
  li { margin-bottom: 6px; }
  .tier-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .tier-card { background: #F8F5EE; border: 1px solid #DFD6C5; border-radius: 10px; padding: 12px; }
  .tier-name { font-size: 9pt; font-weight: 700; text-transform: uppercase; color: #57534E; }
  .tier-price { font-size: 13pt; font-weight: 800; color: ${accent}; margin: 4px 0; }
  .tier-scope { font-size: 9.5pt; color: #44403C; }
  .prompt-box { background: #141920; color: #E2E8F0; border-radius: 10px; padding: 10px 13px; margin-bottom: 8px; border-left: 4px solid ${accent}; }
  .prompt-title { font-weight: 700; color: #FDE68A; font-size: 10pt; margin-bottom: 3px; }
  code { font-family: Consolas, monospace; font-size: 9.2pt; color: #BAE6FD; white-space: pre-wrap; }
  .cta-foot { margin-top: 20px; padding: 14px 16px; border-radius: 12px; background: #FFF4EC; border: 1px solid #F3C4AE; font-size: 10pt; }
  .footer { margin-top: 16px; font-size: 8.5pt; color: #78716C; display: flex; justify-content: space-between; border-top: 1px solid #E7DFD1; padding-top: 8px; }
</style>
</head>
<body>
  <div class="hero">
    <span class="badge">AI Studio HQ • ${escapeHtml(b.channel || 'Lynk.id & Gumroad')}</span>
    <h1>${escapeHtml(sc.headline || item.title)}</h1>
    <p>${escapeHtml(item.summary || item.script?.body || '')}</p>
  </div>

  <div class="meta-strip">
    <div class="meta-box"><div class="meta-k">Channel Distribusi</div><div class="meta-v">${escapeHtml(b.channel || 'Lynk.id & Gumroad')}</div></div>
    <div class="meta-box"><div class="meta-k">Harga Rekomendasi</div><div class="meta-v">${escapeHtml(b.pricing || 'Rp59.000 / $9')}</div></div>
    <div class="meta-box"><div class="meta-k">Lead Time / Margin</div><div class="meta-v">${escapeHtml(b.targetMargin || 'Margin ~95%')}</div></div>
  </div>

  <div class="section">
    <h2>Masalah yang Diselesaikan</h2>
    <ul>${painPoints}</ul>
  </div>

  <div class="section">
    <h2>Isi Paket Deliverable</h2>
    <ul>${deliverables}</ul>
  </div>

  ${tiersHtml}
  ${outreachHtml}

  <div class="cta-foot">
    <strong>Next Action / CTA:</strong> ${escapeHtml(item.script?.cta || 'Siap pakai — lisensi personal & proyek komersial oleh AI Studio HQ.')}
  </div>

  <div class="footer">
    <span>AI Studio HQ • Disiapkan oleh ${isFreelance ? 'Arif (Client Hunter)' : 'Ayu (Digital Monetizer)'}</span>
    <span>Dicetak otomatis ${new Date().toLocaleDateString('id-ID')}</span>
  </div>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// 5. Build 1-Click Ready-to-Upload / Ready-to-Sell ZIP Pack for Any Item
// ---------------------------------------------------------------------------
export function buildCaptionBundleText(item) {
  const hook = item.script?.hook || item.title || '';
  const body = item.script?.body || item.summary || '';
  const cta = item.script?.cta || 'Simpan & follow biar tidak ketinggalan seri berikutnya!';
  const ig = item.captions?.igTiktok || `${hook}\n\n${body}\n\n${cta}\n\n#AIStudioHQ #Edukasi #Teknologi #Shorts #Reels`;
  const xThread = item.captions?.xThread || `1/ ${hook}\n\n2/ ${body}\n\n3/ ${cta}`;
  return { ig, xThread };
}

function urlToPublicPath(u) {
  if (!u) return null;
  const clean = String(u).split('?')[0].split('#')[0].replace(/^\/+/, '');
  return clean ? path.join(APP_ROOT, 'public', clean) : null;
}

export async function buildReadyPackForItem(item) {
  const safeId = String(item.id || 'item').replace(/[^a-z0-9-_]/gi, '-').slice(0, 64);
  const entries = [];
  const { ig, xThread } = buildCaptionBundleText(item);

  // A. Video Pack (Animasi AI: MP4 + Cover 9:16 PNG + SRT + Captions + Checklist)
  if (item.category === 'animasi' || item.opuscarFilm || item.renderedVideo) {
    const film = item.opuscarFilm || item.renderedVideo;
    let mp4Path = null;
    if (film?.filePath && fs.existsSync(film.filePath)) {
      mp4Path = film.filePath;
    } else if (film?.videoUrl) {
      const candidate = urlToPublicPath(film.videoUrl);
      if (candidate && fs.existsSync(candidate)) mp4Path = candidate;
    }
    if (mp4Path) {
      entries.push({
        name: `${safeId}-1080x1920.mp4`,
        data: fs.readFileSync(mp4Path)
      });
      const coverBuf = extractVideoCoverPng(mp4Path);
      if (coverBuf) {
        entries.push({
          name: `cover-thumbnail-9x16.png`,
          data: coverBuf
        });
      }
    }
    if (film?.srtUrl) {
      const srtCandidate = urlToPublicPath(film.srtUrl);
      if (srtCandidate && fs.existsSync(srtCandidate)) {
        entries.push({ name: `subtitles-id.srt`, data: fs.readFileSync(srtCandidate) });
      }
    }
    entries.push({
      name: `caption-tiktok-reels-shorts.txt`,
      data: `=== JUDUL ===\n${item.title}\n\n=== CAPTION TIKTOK / IG REELS / YT SHORTS ===\n${ig}\n\n=== THREAD X ===\n${xThread}\n`
    });
    entries.push({
      name: `checklist-upload.txt`,
      data: [
        `Paket Siap Upload — AI Studio HQ`,
        `Item: ${item.title}`,
        `Format: 9:16 Vertikal (1080x1920) • Mastering -14 LUFS`,
        ``,
        `Checklist Sebelum Post:`,
        `[x] Upload file .mp4 sebagai Video Reels / TikTok / Shorts`,
        `[x] Pasang cover-thumbnail-9x16.png sebagai sampul feed`,
        `[x] Tempel caption dari caption-tiktok-reels-shorts.txt`,
        `[x] Cek Safe Zone: teks utama aman dari tombol Like/Caption bawah`
      ].join('\n')
    });

    // Also include 7-slide companion carousel if already rendered!
    if (item.carousel?.slides?.length) {
      for (const sl of item.carousel.slides) {
        const p = sl.filePath && fs.existsSync(sl.filePath) ? sl.filePath : urlToPublicPath(sl.url);
        if (p && fs.existsSync(p)) {
          entries.push({ name: `carousel/slide-0${sl.index}.png`, data: fs.readFileSync(p) });
        }
      }
    }

    return {
      filename: `${safeId}-upload-pack.zip`,
      buffer: buildZipBuffer(entries),
      fileCount: entries.length
    };
  }

  // B. Sosmed Carousel + Multi-Platform Pack (.ZIP ready to transfer to phone)
  if (item.category === 'sosmed') {
    const slides = item.carousel?.slides || [];
    for (const sl of slides) {
      const p = sl.filePath && fs.existsSync(sl.filePath) ? sl.filePath : urlToPublicPath(sl.url);
      if (p && fs.existsSync(p)) {
        entries.push({ name: `slides/slide-0${sl.index}.png`, data: fs.readFileSync(p) });
      }
    }
    entries.push({
      name: `01-caption-ig-tiktok.txt`,
      data: ig
    });
    entries.push({
      name: `02-thread-x-threads.txt`,
      data: xThread
    });
    if (item.captions?.linkedin) {
      entries.push({
        name: `03-post-linkedin.txt`,
        data: item.captions.linkedin
      });
    }
    if (Array.isArray(item.hookOptions) && item.hookOptions.length) {
      entries.push({
        name: `04-variasi-hook-abc.txt`,
        data: item.hookOptions
          .map((h, i) => `[${h.label || `Opsi ${i + 1}`}]\nCover: ${h.coverHeadline}\nHook: ${h.hookText}\n`)
          .join('\n---\n')
      });
    }
    if (item.utmUrl) {
      entries.push({
        name: `05-link-utm-cuan.txt`,
        data: `UTM Link Atribusi Tab Cuan:\n${item.utmUrl}\n`
      });
    }
    if (item.script?.slides?.length) {
      entries.push({
        name: `06-naskah-slide.txt`,
        data: item.script.slides.map((s, idx) => `Slide 0${idx + 1} [${s.tag || 'SLIDE'}]\n${s.headline}\n${s.body}\n`).join('\n---\n')
      });
    }
    return {
      filename: `${safeId}-sosmed-pack.zip`,
      buffer: buildZipBuffer(entries),
      fileCount: entries.length
    };
  }

  // C. Digital Product / Freelance Bundle Pack (Ayu & Arif -> REAL PDF + Cover + Sales Copy!)
  const pdfBuf = await renderHtmlToPdfBuffer(buildDigitalProductPdfHtml(item));
  const bundleOutDir = path.join('D:\\ai-studio-hq', 'divisi-produk-digital', 'bundles', safeId);
  fs.mkdirSync(bundleOutDir, { recursive: true });
  const pdfDiskPath = path.join(bundleOutDir, `${safeId}-panduan-pro.pdf`);
  fs.writeFileSync(pdfDiskPath, pdfBuf);

  entries.push({ name: `${safeId}-panduan-pro.pdf`, data: pdfBuf });

  const mascotCover = path.join(APP_ROOT, 'public', 'assets', 'mascot-hero.png');
  if (fs.existsSync(mascotCover)) {
    entries.push({ name: `cover-produk-kiro.png`, data: fs.readFileSync(mascotCover) });
  }

  const b = item.businessSpec || {};
  const sc = b.salesCopy || {};
  const salesCopyTxt = [
    `# ${sc.headline || item.title}`,
    ``,
    `Channel: ${b.channel || 'Lynk.id & Gumroad'}`,
    `Harga: ${b.pricing || 'Rp59.000 / $9'}`,
    ``,
    `=== MASALAH TARGET PEMBELI ===`,
    ...(sc.painPoints || [item.summary || '']).map((x) => `- ${x}`),
    ``,
    `=== DELIVERABLE ===`,
    ...(sc.deliverables || []).map((x) => `- ${x}`),
    ``,
    `=== CTA ===`,
    item.script?.cta || 'Checkout instan sekarang!'
  ].join('\n');
  fs.writeFileSync(path.join(bundleOutDir, 'copywriting-lynk-id.txt'), salesCopyTxt, 'utf8');
  entries.push({ name: `copywriting-lynk-id.txt`, data: salesCopyTxt });

  if (b.outreachSteps?.length) {
    entries.push({ name: `skrip-outreach-3-step.txt`, data: b.outreachSteps.join('\n\n---\n\n') });
  }

  return {
    filename: `${safeId}-bundle-lynk-id.zip`,
    buffer: buildZipBuffer(entries),
    fileCount: entries.length,
    savedDir: bundleOutDir,
    pdfPath: pdfDiskPath
  };
}
