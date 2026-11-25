import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import net from 'node:net';
import { APP_ROOT } from './catalog.mjs';
import { scanPublicSecurityHeaders } from './headerScanner.mjs';
import { renderHtmlToPdfBuffer } from './exportPackager.mjs';

const WORKSPACE_FILE = path.join(APP_ROOT, 'data', 'bugbounty-workspace.json');

// Strict anti-SSRF IP check (mirrors headerScanner.mjs)
function isPrivateOrBlockedIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const p = ip.split('.').map(Number);
    if (p[0] === 10 || p[0] === 127 || p[0] === 0 || p[0] >= 224) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    return low === '::1' || low === '::' || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe80') || low.includes('::ffff:127.') || low.includes('::ffff:10.') || low.includes('::ffff:192.168.');
  }
  return true;
}

const DEFAULT_OWASP_CHECKLIST = [
  { id: 'A01', title: 'A01 — Broken Access Control (IDOR / Role Matrix Review)', status: 'todo', note: 'Verifikasi batas otorisasi antar peran pada akun uji milik sendiri (authorized test accounts).' },
  { id: 'A02', title: 'A02 — Cryptographic Failures (HTTPS/HSTS/TLS & Cookie Flags)', status: 'todo', note: 'Pastikan HSTS aktif, cookie sesi memakai Secure + HttpOnly + SameSite.' },
  { id: 'A03', title: 'A03 — Input Validation & Output Encoding (CSP & Sanitization)', status: 'todo', note: 'Audit CSP (tanpa unsafe-inline/unsafe-eval) serta validasi skema input server-side.' },
  { id: 'A05', title: 'A05 — Security Misconfiguration (CORS, Headers, Stack Leak)', status: 'todo', note: 'Cek header keamanan, CORS allow-origin, dan nonaktifkan versi server / stack trace.' },
  { id: 'A07', title: 'A07 — Auth & Session Management (TTL, Rotation, MFA)', status: 'todo', note: 'Pastikan session ID berotasi saat login & logout membatalkan token di server.' },
  { id: 'DNS', title: 'Email & Domain Hygiene (SPF, DMARC, security.txt RFC 9116)', status: 'todo', note: 'Pastikan SPF & DMARC terpasang untuk mencegah spoofing email organisasi.' }
];

function createDefaultWorkspace() {
  return {
    programs: [
      {
        id: 'ywh-starter',
        platform: 'YesWeHack',
        name: 'YesWeHack — Program Web Berizin (Template)',
        inScope: ['*.example.com', 'example.com'],
        outOfScope: ['status.example.com', 'blog.example.com'],
        bountyRange: '€150 – €5.000',
        safeHarbor: 'Standard YesWeHack VDP / Safe Harbor — hanya aset In-Scope, dilarang DoS/social engineering.',
        notes: 'Ganti daftar In-Scope & Out-of-Scope sesuai brief resmi program YesWeHack yang kamu ikuti.',
        createdAt: new Date().toISOString()
      },
      {
        id: 'umkm-audit',
        platform: 'Audit UMKM (CyberByte ID)',
        name: 'Audit White-Hat Pasif UMKM Berizin',
        inScope: ['*.iana.org', 'example.org', 'example.com'],
        outOfScope: ['localhost', '*.local'],
        bountyRange: 'Paket Hardening Rp500k – Rp2,5jt',
        safeHarbor: 'Strictly passive HTTP header + DNS SPF/DMARC + TLS posture check tanpa intrusi.',
        notes: 'Dipakai Fajar & Arif untuk menyiapkan laporan audit PDF 1-klik bagi prospek UMKM.',
        createdAt: new Date().toISOString()
      }
    ],
    checklist: DEFAULT_OWASP_CHECKLIST,
    reports: [],
    updatedAt: new Date().toISOString()
  };
}

export function loadBugBountyWorkspace() {
  try {
    if (fs.existsSync(WORKSPACE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(WORKSPACE_FILE, 'utf8'));
      if (Array.isArray(parsed.programs)) {
        if (!Array.isArray(parsed.checklist) || !parsed.checklist.length) parsed.checklist = DEFAULT_OWASP_CHECKLIST;
        if (!Array.isArray(parsed.reports)) parsed.reports = [];
        return parsed;
      }
    }
  } catch {}
  const fresh = createDefaultWorkspace();
  saveBugBountyWorkspace(fresh);
  return fresh;
}

export function saveBugBountyWorkspace(ws) {
  fs.mkdirSync(path.dirname(WORKSPACE_FILE), { recursive: true });
  ws.updatedAt = new Date().toISOString();
  const tmp = `${WORKSPACE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(ws, null, 2), 'utf8');
  fs.renameSync(tmp, WORKSPACE_FILE);
  return ws;
}

export function upsertProgram(payload) {
  const ws = loadBugBountyWorkspace();
  const name = String(payload?.name || '').trim();
  if (!name) throw new Error('Nama program wajib diisi.');
  const parseList = (v) =>
    Array.isArray(v)
      ? v.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
      : String(v || '')
          .split(/[\n,]+/)
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean);

  const id = String(payload?.id || `prog-${Date.now()}`).replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
  const entry = {
    id,
    platform: String(payload?.platform || 'YesWeHack').trim(),
    name,
    inScope: parseList(payload?.inScope),
    outOfScope: parseList(payload?.outOfScope),
    bountyRange: String(payload?.bountyRange || 'VDP / Bounty').trim(),
    safeHarbor: String(payload?.safeHarbor || 'Patuhi aturan scope & safe harbor program.').trim(),
    notes: String(payload?.notes || '').trim(),
    createdAt: new Date().toISOString()
  };
  const idx = ws.programs.findIndex((p) => p.id === id);
  if (idx >= 0) ws.programs[idx] = { ...ws.programs[idx], ...entry };
  else ws.programs.unshift(entry);
  saveBugBountyWorkspace(ws);
  return { program: entry, workspace: ws };
}

export function toggleChecklistItem(itemId, status) {
  const ws = loadBugBountyWorkspace();
  const found = ws.checklist.find((c) => c.id === itemId);
  if (!found) throw new Error('Checklist item tidak ditemukan.');
  found.status = ['todo', 'pass', 'finding'].includes(status) ? status : found.status === 'pass' ? 'todo' : 'pass';
  saveBugBountyWorkspace(ws);
  return ws;
}

// ---------------------------------------------------------------------------
// 1. Strict Wildcard Scope Matcher (Out-of-Scope ALWAYS overrides In-Scope!)
// ---------------------------------------------------------------------------
function matchDomainRule(hostname, rule) {
  const h = String(hostname || '').trim().toLowerCase();
  const r = String(rule || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!h || !r) return false;
  if (r.startsWith('*.')) {
    const base = r.slice(2);
    return h === base || h.endsWith(`.${base}`);
  }
  return h === r;
}

export function checkScopeCompliance(hostname, program) {
  if (!program) {
    return { allowed: true, status: 'OPEN_PASSIVE', matchedRule: 'Mode pasif bebas (tanpa kunci scope program)' };
  }
  for (const outRule of program.outOfScope || []) {
    if (matchDomainRule(hostname, outRule)) {
      return {
        allowed: false,
        status: 'OUT_OF_SCOPE',
        matchedRule: outRule,
        reason: `DIBLOKIR Scope Guard: "${hostname}" cocok dengan aturan OUT-OF-SCOPE (${outRule}) di program ${program.name}!`
      };
    }
  }
  for (const inRule of program.inScope || []) {
    if (matchDomainRule(hostname, inRule)) {
      return {
        allowed: true,
        status: 'IN_SCOPE',
        matchedRule: inRule,
        reason: `Terverifikasi IN-SCOPE (${inRule}) pada program ${program.name}.`
      };
    }
  }
  return {
    allowed: false,
    status: 'UNLISTED',
    matchedRule: null,
    reason: `"${hostname}" belum terdaftar di daftar In-Scope program "${program.name}". Tambahkan ke scope jika memang berizin, atau matikan kunci Scope Guard.`
  };
}

// ---------------------------------------------------------------------------
// 2. Official FIRST.org CVSS v3.1 Base Score Calculator
// ---------------------------------------------------------------------------
function roundup1(x) {
  const intInput = Math.round(x * 100000);
  if (intInput % 10000 === 0) return intInput / 100000.0;
  return (Math.floor(intInput / 10000) + 1) / 10.0;
}

export function calculateCvss31(m = {}) {
  const AV_W = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 };
  const AC_W = { L: 0.77, H: 0.44 };
  const PR_U = { N: 0.85, L: 0.62, H: 0.27 };
  const PR_C = { N: 0.85, L: 0.68, H: 0.5 };
  const UI_W = { N: 0.85, R: 0.62 };
  const CIA_W = { N: 0.0, L: 0.22, H: 0.56 };

  const AV = AV_W[m.AV] !== undefined ? m.AV : 'N';
  const AC = AC_W[m.AC] !== undefined ? m.AC : 'L';
  const PR = PR_U[m.PR] !== undefined ? m.PR : 'N';
  const UI = UI_W[m.UI] !== undefined ? m.UI : 'R';
  const S = m.S === 'C' ? 'C' : 'U';
  const C = CIA_W[m.C] !== undefined ? m.C : 'L';
  const I = CIA_W[m.I] !== undefined ? m.I : 'L';
  const A = CIA_W[m.A] !== undefined ? m.A : 'N';

  const iss = 1 - (1 - CIA_W[C]) * (1 - CIA_W[I]) * (1 - CIA_W[A]);
  const impact = S === 'U' ? 6.42 * iss : 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15);
  const prVal = S === 'U' ? PR_U[PR] : PR_C[PR];
  const exploitability = 8.22 * AV_W[AV] * AC_W[AC] * prVal * UI_W[UI];

  let baseScore = 0;
  if (impact > 0) {
    baseScore = S === 'U' ? roundup1(Math.min(impact + exploitability, 10)) : roundup1(Math.min(1.08 * (impact + exploitability), 10));
  }

  let severity = 'None';
  if (baseScore >= 9.0) severity = 'Critical';
  else if (baseScore >= 7.0) severity = 'High';
  else if (baseScore >= 4.0) severity = 'Medium';
  else if (baseScore > 0) severity = 'Low';

  const vector = `CVSS:3.1/AV:${AV}/AC:${AC}/PR:${PR}/UI:${UI}/S:${S}/C:${C}/I:${I}/A:${A}`;
  return { score: Number(baseScore.toFixed(1)), severity, vector, metrics: { AV, AC, PR, UI, S, C, I, A } };
}

// ---------------------------------------------------------------------------
// 3. Deep Passive Posture Analyzer (CSP, Cookies, CORS, DNS SPF/DMARC, security.txt)
//    Strictly passive single-GET + public DNS metadata. ZERO fuzzing/exploitation!
// ---------------------------------------------------------------------------
function analyzeCspHeader(cspRaw) {
  if (!cspRaw) {
    return {
      present: false,
      grade: 'MISSING',
      issues: [{ level: 'high', msg: 'Header Content-Security-Policy (CSP) belum terpasang.' }],
      directives: {}
    };
  }
  const directives = {};
  for (const part of cspRaw.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    directives[tokens[0].toLowerCase()] = tokens.slice(1);
  }
  const issues = [];
  const scriptSrc = directives['script-src'] || directives['default-src'] || [];
  if (scriptSrc.includes("'unsafe-inline'")) {
    issues.push({ level: 'medium', msg: "Direktif script/default mengandung 'unsafe-inline' yang melemahkan proteksi XSS." });
  }
  if (scriptSrc.includes("'unsafe-eval'")) {
    issues.push({ level: 'medium', msg: "Direktif script/default mengandung 'unsafe-eval'." });
  }
  if (scriptSrc.includes('*') || scriptSrc.includes('https:') || scriptSrc.includes('http:')) {
    issues.push({ level: 'medium', msg: 'Sumber skrip terlalu longgar (wildcard * / skema umum).' });
  }
  if (!directives['object-src']) {
    issues.push({ level: 'low', msg: "Tambahkan object-src 'none' untuk menutup plugin legacy." });
  }
  if (!directives['frame-ancestors']) {
    issues.push({ level: 'low', msg: "Direktif frame-ancestors belum ditentukan (rekomendasi modern anti-clickjacking)." });
  }
  if (!directives['base-uri']) {
    issues.push({ level: 'low', msg: "Tambahkan base-uri 'self' untuk mencegah injeksi tag <base>." });
  }
  const grade = issues.some((i) => i.level === 'medium') ? 'WEAK' : issues.length ? 'GOOD' : 'STRONG';
  return { present: true, grade, issues, directives };
}

function analyzeCookies(setCookieList) {
  const results = [];
  for (const raw of setCookieList || []) {
    const parts = raw.split(';').map((p) => p.trim()).filter(Boolean);
    if (!parts.length) continue;
    const eqIdx = parts[0].indexOf('=');
    const name = eqIdx >= 0 ? parts[0].slice(0, eqIdx).trim() : parts[0];
    const attrs = parts.slice(1).map((a) => a.toLowerCase());
    const hasHttpOnly = attrs.includes('httponly');
    const hasSecure = attrs.includes('secure');
    const sameSiteAttr = attrs.find((a) => a.startsWith('samesite=')) || null;
    const issues = [];
    if (!hasHttpOnly) issues.push('Tanpa HttpOnly (bisa terbaca JavaScript jika ada XSS)');
    if (!hasSecure) issues.push('Tanpa Secure (berisiko terkirim lewat HTTP tak terenkripsi)');
    if (!sameSiteAttr) issues.push('Tanpa atribut SameSite (risiko CSRF)');
    if (sameSiteAttr === 'samesite=none' && !hasSecure) issues.push('SameSite=None wajib disertai Secure');
    results.push({ name, hasHttpOnly, hasSecure, sameSite: sameSiteAttr ? sameSiteAttr.split('=')[1] : 'none/unset', issues });
  }
  return results;
}

function analyzeCors(headers) {
  const acao = headers.get('access-control-allow-origin') || null;
  const acac = headers.get('access-control-allow-credentials') || null;
  const issues = [];
  if (acao === '*' && acac === 'true') {
    issues.push({ level: 'high', msg: 'Kombinasi berbahaya: Access-Control-Allow-Origin: * bersama Allow-Credentials: true.' });
  } else if (acao === '*') {
    issues.push({ level: 'info', msg: 'Access-Control-Allow-Origin: * (aman untuk API publik non-autentikasi, pastikan tidak memuat data privat).' });
  } else if (acao === 'null') {
    issues.push({ level: 'medium', msg: 'Access-Control-Allow-Origin: null dapat berisiko jika dipakai bersama kredensial.' });
  }
  return { acao, acac, issues };
}

async function passiveDnsEmailHygiene(hostname) {
  // Check apex domain (strip www.) for SPF & DMARC TXT records — 100% passive public DNS!
  const apex = hostname.replace(/^www\./i, '');
  let spf = null;
  let dmarc = null;
  try {
    const txts = await dns.resolveTxt(apex);
    const flat = txts.map((r) => r.join(''));
    spf = flat.find((t) => /^v=spf1\b/i.test(t)) || null;
  } catch {}
  try {
    const dm = await dns.resolveTxt(`_dmarc.${apex}`);
    const flat = dm.map((r) => r.join(''));
    dmarc = flat.find((t) => /^v=DMARC1\b/i.test(t)) || null;
  } catch {}
  return {
    apex,
    spfPresent: Boolean(spf),
    spfRecord: spf ? spf.slice(0, 140) : null,
    dmarcPresent: Boolean(dmarc),
    dmarcRecord: dmarc ? dmarc.slice(0, 140) : null,
    dmarcPolicy: dmarc ? (dmarc.match(/p=([a-z]+)/i)?.[1]?.toLowerCase() || 'unknown') : 'missing'
  };
}

async function fetchPassivePublicFile(origin, relPath) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${origin}${relPath}`, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'AI-Studio-HQ-Passive-SOC-Inspector/1.0 (Responsible Disclosure)' }
    });
    if (!res.ok) return { found: false, status: res.status, preview: null };
    const text = (await res.text()).slice(0, 800);
    // Reject HTML 404 soft pages
    if (/<html/i.test(text) && !relPath.endsWith('.html')) return { found: false, status: res.status, preview: null };
    return { found: true, status: res.status, preview: text.trim() };
  } catch {
    return { found: false, status: 0, preview: null };
  } finally {
    clearTimeout(t);
  }
}

export async function runPassiveBugBountyInspect(rawUrl, { programId = null, enforceScope = false } = {}) {
  const cleaned = String(rawUrl || '').trim();
  if (!cleaned) throw new Error('Masukkan domain atau URL target berizin.');
  const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  let parsed;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new Error('Format URL tidak valid. Contoh: https://example.com');
  }
  const hostname = parsed.hostname.toLowerCase();

  // Check scope guard BEFORE touching DNS or network!
  const ws = loadBugBountyWorkspace();
  const program = programId ? ws.programs.find((p) => p.id === programId) || null : null;
  const scopeCheck = checkScopeCompliance(hostname, program);
  if (enforceScope && program && !scopeCheck.allowed) {
    throw new Error(scopeCheck.reason);
  }

  // Run base passive header scan (includes strict anti-SSRF IP blocking!)
  const baseReport = await scanPublicSecurityHeaders(withProto);

  // Additional passive single-request inspection for CSP, Set-Cookie, CORS, security.txt, and DNS SPF/DMARC
  const addresses = await dns.lookup(hostname, { all: true }).catch(() => []);
  if (!addresses.length || addresses.some((a) => isPrivateOrBlockedIp(a.address))) {
    throw new Error('Diblokir oleh proteksi anti-SSRF.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  let respHeaders = new Headers();
  let rawCookies = [];
  try {
    const res = await fetch(baseReport.finalUrl || parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'AI-Studio-HQ-Passive-SOC-Inspector/1.0 (Authorized White-Hat)' }
    });
    respHeaders = res.headers;
    rawCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  } catch {} finally {
    clearTimeout(timeout);
  }

  const origin = new URL(baseReport.finalUrl || parsed.toString()).origin;
  const [dnsHygiene, securityTxt, robotsTxt] = await Promise.all([
    passiveDnsEmailHygiene(hostname),
    fetchPassivePublicFile(origin, '/.well-known/security.txt'),
    fetchPassivePublicFile(origin, '/robots.txt')
  ]);

  const cspAudit = analyzeCspHeader(respHeaders.get('content-security-policy'));
  const cookieAudit = analyzeCookies(rawCookies);
  const corsAudit = analyzeCors(respHeaders);
  const coop = respHeaders.get('cross-origin-opener-policy') || null;
  const corp = respHeaders.get('cross-origin-resource-policy') || null;

  // Compute recommended Cloudflare Transform Rule / Nginx Fix
  const cloudflareSnippet = [
    `# Cloudflare Response Header Transform Rule (${hostname})`,
    ...baseReport.checks.filter((c) => !c.present).map((c) => `Set static "${c.key}" = "${c.fix.split(': ').slice(1).join(': ')}"`),
    ...(cspAudit.issues.length && cspAudit.present ? ['# Perketat CSP: hapus unsafe-inline/unsafe-eval dan tambahkan frame-ancestors'] : [])
  ].join('\n');

  // Honest YesWeHack Triage Guidance (prevents false-positive / N/A spam on real bug bounty platforms!)
  const triageAdvice = [];
  if (baseReport.missingCount > 0) {
    triageAdvice.push('Catatan Triage YesWeHack: Header keamanan yang hilang saja (tanpa dampak nyata seperti clickjacking pada aksi sensitif atau XSS) umumnya dinilai Informative/Out-of-Scope di program publik — gunakan sebagai sinyal area fokus atau tawarkan sebagai jasa hardening UMKM.');
  }
  if (cookieAudit.some((c) => c.issues.length)) {
    triageAdvice.push('Cookie tanpa HttpOnly/SameSite ditemukan: pastikan hanya dilaporkan bila terikat pada sesi terautentikasi yang berdampak nyata sesuai aturan program.');
  }
  if (!dnsHygiene.dmarcPresent || dnsHygiene.dmarcPolicy === 'none') {
    triageAdvice.push('DMARC belum aktif/masih p=none: bagus sebagai temuan hardening email UMKM, namun cek aturan program YesWeHack (sering dikecualikan di program bounty publik).');
  }
  if (securityTxt.found) {
    triageAdvice.push('Target memiliki /.well-known/security.txt (RFC 9116) — selalu ikuti kanal kontak & kebijakan safe harbor di file tersebut.');
  }

  // Generate clean YesWeHack-format Markdown template pre-populated with passive posture evidence
  const yesWeHackMarkdown = [
    `# [Draft Laporan] Evaluasi Konfigurasi Keamanan Web — ${hostname}`,
    ``,
    `**Program:** ${program ? `${program.platform} — ${program.name}` : 'Audit White-Hat Berizin'}`,
    `**Target:** \`${baseReport.finalUrl || baseReport.target}\``,
    `**Verifikasi Scope:** ${scopeCheck.status} (${scopeCheck.matchedRule || 'Manual'})`,
    `**Tanggal Observasi Pasif:** ${new Date().toISOString().slice(0, 10)}`,
    ``,
    `## 1. Ringkasan Temuan (Passive Posture Audit)`,
    `- Skor Header Keamanan: **${baseReport.grade} (${baseReport.score}/100)** (${baseReport.missingCount}/6 header utama belum aktif)`,
    `- Audit CSP: **${cspAudit.grade}**${cspAudit.issues.length ? ` (${cspAudit.issues.map((i) => i.msg).join('; ')})` : ''}`,
    `- Audit Cookie Sesi: ${cookieAudit.length ? cookieAudit.map((c) => `\`${c.name}\` [${c.issues.length ? c.issues.join(', ') : 'OK'}]`).join('; ') : 'Tidak ada Set-Cookie pada halaman beranda'}`,
    `- Audit CORS Pasif: \`ACAO=${corsAudit.acao || 'unset'}\`, \`ACAC=${corsAudit.acac || 'unset'}\``,
    `- DNS Email Hygiene (${dnsHygiene.apex}): SPF=${dnsHygiene.spfPresent ? 'Aktif' : 'Kosong'}, DMARC=${dnsHygiene.dmarcPresent ? dnsHygiene.dmarcPolicy : 'Kosong'}`,
    `- RFC 9116 security.txt: ${securityTxt.found ? 'Tersedia di /.well-known/security.txt' : 'Belum tersedia'}`,
    ``,
    `## 2. Dampak Keamanan & Konteks Bisnis`,
    `*(Lengkapi dengan bukti dampak bisnis nyata yang terverifikasi pada akun uji berizin kamu sebelum submit ke YesWeHack/HackerOne.)*`,
    ``,
    `## 3. Rekomendasi Perbaikan (Hardening)`,
    '```nginx',
    baseReport.nginxSnippet,
    '```',
    ``,
    `---`,
    `*Disusun menggunakan AI Studio HQ — Cyber SOC (Fajar & Dimas) dengan metode observasi pasif berizin.*`
  ].join('\n');

  return {
    ...baseReport,
    program: program ? { id: program.id, platform: program.platform, name: program.name } : null,
    scopeCheck,
    cspAudit,
    cookieAudit,
    corsAudit,
    crossOrigin: { coop, corp },
    dnsHygiene,
    securityTxt,
    robotsTxt: { found: robotsTxt.found, status: robotsTxt.status, lineCount: robotsTxt.preview ? robotsTxt.preview.split('\n').length : 0 },
    cloudflareSnippet,
    triageAdvice,
    yesWeHackMarkdown
  };
}

// ---------------------------------------------------------------------------
// 4. Branded CyberByte ID / YesWeHack Security Audit PDF Generator
// ---------------------------------------------------------------------------
function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function generateSecurityAuditPdf({ report, cvss, customTitle, customImpact, customSteps, programName }) {
  const r = report || {};
  const score = cvss?.score ?? null;
  const sev = cvss?.severity || (r.grade === 'A' ? 'Low' : r.grade === 'B' ? 'Low' : r.grade === 'C' ? 'Medium' : 'High');
  const sevColor = sev === 'Critical' ? '#DC2626' : sev === 'High' ? '#EA580C' : sev === 'Medium' ? '#D97706' : '#059669';

  const checksRows = (r.checks || [])
    .map(
      (c) => `
      <tr>
        <td><strong>${esc(c.label)}</strong><div style="font-size:8.5pt;color:#64748B;">${esc(c.present ? c.value : c.risk)}</div></td>
        <td style="text-align:center;"><span class="pill ${c.present ? 'ok' : 'warn'}">${c.present ? 'AKTIF' : 'BELUM AKTIF'}</span></td>
        <td class="mono" style="font-size:8.5pt;">${esc(c.present ? 'Terverifikasi' : c.fix)}</td>
      </tr>
    `
    )
    .join('');

  const cspRows = (r.cspAudit?.issues || [])
    .map((i) => `<li><strong>[${esc(i.level.toUpperCase())}]</strong> ${esc(i.msg)}</li>`)
    .join('') || '<li>Kebijakan CSP sudah cukup ketat atau tidak ditemukan kelemahan pasif mayor.</li>';

  const cookieRows = (r.cookieAudit || []).length
    ? r.cookieAudit
        .map((c) => `<li><code>${esc(c.name)}</code> — HttpOnly: <strong>${c.hasHttpOnly ? 'Ya' : 'Tidak'}</strong>, Secure: <strong>${c.hasSecure ? 'Ya' : 'Tidak'}</strong>, SameSite: <strong>${esc(c.sameSite)}</strong></li>`)
        .join('')
    : '<li>Tidak ada header Set-Cookie yang dikembalikan pada respons beranda publik.</li>';

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 13mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0F172A; margin: 0; font-size: 10.5pt; line-height: 1.5; }
  .head { background: linear-gradient(135deg, #0C151D 0%, #132533 100%); color: #F8FAFC; padding: 22px 24px; border-radius: 14px; border-bottom: 4px solid #28C78E; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .kicker { font-size: 8.5pt; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #28C78E; }
  .head h1 { margin: 6px 0 4px; font-size: 16.5pt; line-height: 1.25; }
  .head-sub { font-size: 9.5pt; color: #94A3B8; }
  .score-box { background: rgba(255,255,255,0.08); border: 1.5px solid ${sevColor}; border-radius: 12px; padding: 10px 14px; text-align: center; min-width: 120px; }
  .score-big { font-size: 20pt; font-weight: 900; color: ${sevColor}; line-height: 1.1; }
  .score-lbl { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.06em; color: #E2E8F0; margin-top: 3px; }
  .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 14px; }
  .card { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 10px; padding: 10px 12px; }
  .card-k { font-size: 8pt; font-weight: 700; text-transform: uppercase; color: #64748B; }
  .card-v { font-size: 10.5pt; font-weight: 800; color: #0F172A; margin-top: 2px; word-break: break-word; }
  h2 { font-size: 12pt; color: #0F3D3E; border-bottom: 1.5px solid #CBD5E1; padding-bottom: 4px; margin: 16px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  th { background: #0F172A; color: #F8FAFC; text-align: left; padding: 7px 8px; font-size: 8.5pt; text-transform: uppercase; }
  td { border-bottom: 1px solid #E2E8F0; padding: 7px 8px; vertical-align: top; }
  .pill { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 8pt; font-weight: 800; }
  .pill.ok { background: #D1FAE5; color: #065F46; }
  .pill.warn { background: #FEE2E2; color: #991B1B; }
  .mono { font-family: Consolas, monospace; }
  pre { background: #0C151D; color: #6EE7B7; padding: 11px 13px; border-radius: 10px; font-family: Consolas, monospace; font-size: 8.8pt; white-space: pre-wrap; margin: 6px 0 0; }
  ul { margin: 4px 0 0; padding-left: 18px; }
  li { margin-bottom: 4px; }
  .foot { margin-top: 18px; padding-top: 8px; border-top: 1px solid #CBD5E1; font-size: 8.5pt; color: #64748B; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="kicker">CyberByte ID • Laporan Audit &amp; Responsible Disclosure (White-Hat Pasif)</div>
      <h1>${esc(customTitle || `Laporan Postur Keamanan Web — ${r.hostname || 'Target Berizin'}`)}</h1>
      <div class="head-sub">${esc(programName || r.program?.name || 'Audit White-Hat Berizin')} • ${esc(r.finalUrl || r.target || '')}</div>
    </div>
    <div class="score-box">
      <div class="score-big">${score !== null ? `${score}` : esc(r.grade || 'B')}</div>
      <div class="score-lbl">${score !== null ? `CVSS ${esc(sev)}` : `Skor ${r.score ?? 0}/100`}</div>
    </div>
  </div>

  <div class="grid3">
    <div class="card"><div class="card-k">Status Scope</div><div class="card-v">${esc(r.scopeCheck?.status || 'AUTHORIZED')}</div></div>
    <div class="card"><div class="card-k">DNS SPF / DMARC</div><div class="card-v">SPF: ${r.dnsHygiene?.spfPresent ? 'Aktif' : 'Kosong'} • DMARC: ${esc(r.dnsHygiene?.dmarcPolicy || 'Kosong')}</div></div>
    <div class="card"><div class="card-k">RFC 9116 security.txt</div><div class="card-v">${r.securityTxt?.found ? 'Tersedia' : 'Belum Tersedia'}</div></div>
  </div>

  ${cvss?.vector ? `<div class="card" style="margin-top:10px;"><div class="card-k">CVSS v3.1 Vector</div><div class="card-v mono" style="font-size:9.5pt;">${esc(cvss.vector)} — ${esc(cvss.score)} (${esc(cvss.severity)})</div></div>` : ''}

  ${customImpact ? `<h2>Ringkasan Dampak &amp; Observasi</h2><p style="margin:0;">${esc(customImpact)}</p>` : ''}
  ${customSteps ? `<h2>Langkah Verifikasi Aman (Authorized Reproduction)</h2><pre style="background:#F1F5F9;color:#0F172A;border:1px solid #CBD5E1;">${esc(customSteps)}</pre>` : ''}

  ${checksRows ? `<h2>1. Matriks HTTP Security Headers</h2><table><thead><tr><th>Header</th><th style="width:95px;text-align:center;">Status</th><th>Rekomendasi Konfigurasi</th></tr></thead><tbody>${checksRows}</tbody></table>` : ''}

  <h2>2. Analisis Pasif CSP, Cookie &amp; CORS</h2>
  <ul>${cspRows}</ul>
  <ul>${cookieRows}</ul>
  <ul><li><strong>CORS Pasif:</strong> Allow-Origin = <code>${esc(r.corsAudit?.acao || 'unset')}</code>, Allow-Credentials = <code>${esc(r.corsAudit?.acac || 'unset')}</code></li></ul>

  <h2>3. Potongan Hardening Siap Pasang (Nginx)</h2>
  <pre>${esc(r.nginxSnippet || '# Semua header utama sudah aktif.')}</pre>

  <div class="foot">
    <span>AI Studio HQ • Cyber SOC (Fajar &amp; Dimas) — Strictly Passive White-Hat Verification</span>
    <span>Tanggal: ${new Date().toLocaleDateString('id-ID')}</span>
  </div>
</body>
</html>`;

  return await renderHtmlToPdfBuffer(html);
}
