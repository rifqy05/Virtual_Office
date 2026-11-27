import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import { APP_ROOT } from './catalog.mjs';
import { safePassiveGet, parseAndNormalizePublicUrl } from './safeHttpClient.mjs';
import { evaluatePassiveHeadersResponse } from './headerScanner.mjs';
import { renderHtmlToPdfBuffer } from './exportPackager.mjs';

const DEFAULT_WORKSPACE_FILE = path.join(APP_ROOT, 'data', 'bugbounty-workspace.json');
const DEFAULT_AUDIT_LOG_FILE = path.join(APP_ROOT, 'data', 'soc-audit-log.jsonl');
const DEFAULT_HOST_COOLDOWN_MS = 15_000;

// In-memory per-host rate limit tracker (timestamp of last passive request per hostname)
const globalHostRateLimiter = new Map();

const DEFAULT_OWASP_CHECKLIST = [
  { id: 'A01', title: 'A01: Broken Access Control (IDOR / Role Matrix Review)', status: 'todo', note: 'Verifikasi batas otorisasi antar peran pada akun uji milik sendiri (authorized test accounts).' },
  { id: 'A02', title: 'A02: Cryptographic Failures (HTTPS/HSTS/TLS & Cookie Flags)', status: 'todo', note: 'Pastikan HSTS aktif, cookie sesi memakai Secure + HttpOnly + SameSite.' },
  { id: 'A03', title: 'A03: Input Validation & Output Encoding (CSP & Sanitization)', status: 'todo', note: 'Audit CSP (tanpa unsafe-inline/unsafe-eval) serta validasi skema input server-side.' },
  { id: 'A05', title: 'A05: Security Misconfiguration (CORS, Headers, Stack Leak)', status: 'todo', note: 'Cek header keamanan, CORS allow-origin, dan nonaktifkan versi server / stack trace.' },
  { id: 'A07', title: 'A07: Auth & Session Management (TTL, Rotation, MFA)', status: 'todo', note: 'Pastikan session ID berotasi saat login & logout membatalkan token di server.' },
  { id: 'DNS', title: 'Email & Domain Hygiene (SPF, DMARC, security.txt RFC 9116)', status: 'todo', note: 'Pastikan SPF & DMARC terpasang untuk mencegah spoofing email organisasi.' }
];

function createDefaultWorkspace() {
  return {
    programs: [
      {
        id: 'ywh-starter',
        platform: 'YesWeHack',
        name: 'YesWeHack Lab Template (RFC 2606)',
        inScope: ['*.example.com', 'example.com'],
        outOfScope: ['status.example.com', 'blog.example.com'],
        bountyRange: 'Template VDP / Bounty',
        rateLimitSec: 15,
        noAutomation: false,
        safeHarbor: 'Hanya aset In-Scope pada program aktif. Dilarang DoS, brute force, atau pengujian di luar izin.',
        notes: 'Template contoh memakai domain dokumentasi example.com. Tambahkan program resmi kamu beserta scope & batasannya.',
        createdAt: new Date().toISOString()
      }
    ],
    authorizedPermissions: [],
    checklist: DEFAULT_OWASP_CHECKLIST,
    reports: [],
    updatedAt: new Date().toISOString()
  };
}

export function loadBugBountyWorkspace(workspaceFile = DEFAULT_WORKSPACE_FILE) {
  try {
    if (fs.existsSync(workspaceFile)) {
      const parsed = JSON.parse(fs.readFileSync(workspaceFile, 'utf8'));
      if (Array.isArray(parsed.programs)) {
        if (!Array.isArray(parsed.authorizedPermissions)) parsed.authorizedPermissions = [];
        if (!Array.isArray(parsed.checklist) || !parsed.checklist.length) parsed.checklist = DEFAULT_OWASP_CHECKLIST;
        if (!Array.isArray(parsed.reports)) parsed.reports = [];
        return parsed;
      }
    }
  } catch {}
  const fresh = createDefaultWorkspace();
  saveBugBountyWorkspace(fresh, workspaceFile);
  return fresh;
}

export function saveBugBountyWorkspace(ws, workspaceFile = DEFAULT_WORKSPACE_FILE) {
  fs.mkdirSync(path.dirname(workspaceFile), { recursive: true });
  ws.updatedAt = new Date().toISOString();
  const tmp = `${workspaceFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(ws, null, 2), 'utf8');
  fs.renameSync(tmp, workspaceFile);
  return ws;
}

export function upsertProgram(payload, workspaceFile = DEFAULT_WORKSPACE_FILE) {
  const ws = loadBugBountyWorkspace(workspaceFile);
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
    rateLimitSec: Math.max(5, Number(payload?.rateLimitSec ?? 15) || 15),
    noAutomation: Boolean(payload?.noAutomation),
    safeHarbor: String(payload?.safeHarbor || 'Patuhi aturan scope & safe harbor program.').trim(),
    notes: String(payload?.notes || '').trim(),
    createdAt: new Date().toISOString()
  };
  const idx = ws.programs.findIndex((p) => p.id === id);
  if (idx >= 0) ws.programs[idx] = { ...ws.programs[idx], ...entry };
  else ws.programs.unshift(entry);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { program: entry, workspace: ws };
}

export function addAuthorizedPermission(payload, workspaceFile = DEFAULT_WORKSPACE_FILE) {
  const ws = loadBugBountyWorkspace(workspaceFile);
  const rawDomain = String(payload?.domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const ownerName = String(payload?.ownerName || '').trim();
  const grantedDate = String(payload?.grantedDate || '').trim();
  const evidenceRef = String(payload?.evidenceRef || '').trim();
  if (!rawDomain) throw new Error('Domain berizin wajib diisi.');
  if (!ownerName) throw new Error('Nama pemilik/organisasi pemberi izin wajib diisi.');
  if (!grantedDate) throw new Error('Tanggal izin tertulis wajib diisi (YYYY-MM-DD).');
  if (!evidenceRef) throw new Error('Referensi bukti izin tertulis (nomor surat/email/tiket) wajib diisi.');

  const perm = {
    id: `perm-${Date.now().toString(36)}`,
    domain: rawDomain,
    ownerName,
    grantedDate,
    evidenceRef,
    notes: String(payload?.notes || '').trim(),
    createdAt: new Date().toISOString()
  };
  ws.authorizedPermissions = [perm, ...(ws.authorizedPermissions || []).filter((p) => p.domain !== rawDomain)];
  saveBugBountyWorkspace(ws, workspaceFile);
  return { permission: perm, workspace: ws };
}

export function deleteAuthorizedPermission(permId, workspaceFile = DEFAULT_WORKSPACE_FILE) {
  const ws = loadBugBountyWorkspace(workspaceFile);
  ws.authorizedPermissions = (ws.authorizedPermissions || []).filter((p) => p.id !== permId);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { workspace: ws };
}

export function toggleChecklistItem(itemId, status, workspaceFile = DEFAULT_WORKSPACE_FILE) {
  const ws = loadBugBountyWorkspace(workspaceFile);
  const found = ws.checklist.find((c) => c.id === itemId);
  if (!found) throw new Error('Checklist item tidak ditemukan.');
  found.status = ['todo', 'pass', 'finding'].includes(status) ? status : found.status === 'pass' ? 'todo' : 'pass';
  saveBugBountyWorkspace(ws, workspaceFile);
  return ws;
}

// ---------------------------------------------------------------------------
// 1. Append-Only SOC Audit Logger (logs EVERY allowed & denied request!)
// ---------------------------------------------------------------------------
export function appendSocAuditLog(entry, auditLogFile = DEFAULT_AUDIT_LOG_FILE) {
  const record = {
    ts: new Date().toISOString(),
    endpoint: entry.endpoint || 'passive-inspect',
    rawInput: String(entry.rawInput || '').slice(0, 200),
    hostname: entry.hostname || null,
    resolvedIps: Array.isArray(entry.resolvedIps) ? entry.resolvedIps : [],
    decision: entry.decision || 'DENIED',
    reason: String(entry.reason || ''),
    programId: entry.programId || null,
    permissionId: entry.permissionId || null,
    httpStatus: entry.httpStatus ?? null,
    assessmentStatus: entry.assessmentStatus || null
  };
  try {
    fs.mkdirSync(path.dirname(auditLogFile), { recursive: true });
    fs.appendFileSync(auditLogFile, `${JSON.stringify(record)}\n`, 'utf8');
  } catch {}
  return record;
}

export function readSocAuditLog(limit = 50, auditLogFile = DEFAULT_AUDIT_LOG_FILE) {
  try {
    if (!fs.existsSync(auditLogFile)) return [];
    const lines = fs.readFileSync(auditLogFile, 'utf8').split(/\r?\n/).filter(Boolean);
    return lines
      .slice(-Math.max(1, Math.min(200, Number(limit) || 50)))
      .reverse()
      .map((ln) => {
        try {
          return JSON.parse(ln);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// 2. Mandatory Server-Side Scope Guard (ALWAYS ON — ZERO DISABLE OPTION!)
//    Out-of-Scope ALWAYS overrides In-Scope.
//    Allowed ONLY via active Program In-Scope OR valid Written Permission record.
// ---------------------------------------------------------------------------
function matchDomainRule(hostname, rule) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  const r = String(rule || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!h || !r) return false;
  if (r.startsWith('*.')) {
    const base = r.slice(2);
    return h === base || h.endsWith(`.${base}`);
  }
  return h === r;
}

export function checkScopeCompliance(hostname, program, authorizedPermissions = []) {
  const cleanHost = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!cleanHost) {
    return {
      allowed: false,
      status: 'INVALID',
      matchedRule: null,
      reason: 'Diblokir Scope Guard: hostname kosong atau tidak valid.'
    };
  }

  // 1. Out-of-Scope check on active program ALWAYS wins
  if (program) {
    for (const outRule of program.outOfScope || []) {
      if (matchDomainRule(cleanHost, outRule)) {
        return {
          allowed: false,
          status: 'OUT_OF_SCOPE',
          matchedRule: outRule,
          programId: program.id,
          reason: `Diblokir Scope Guard: "${cleanHost}" termasuk OUT-OF-SCOPE (${outRule}) pada program ${program.name}.`
        };
      }
    }
    if (program.noAutomation) {
      return {
        allowed: false,
        status: 'AUTOMATION_FORBIDDEN',
        matchedRule: 'noAutomation=true',
        programId: program.id,
        reason: `Diblokir Scope Guard: program "${program.name}" melarang request/pemindaian otomatis (noAutomation aktif).`
      };
    }
    for (const inRule of program.inScope || []) {
      if (matchDomainRule(cleanHost, inRule)) {
        return {
          allowed: true,
          status: 'IN_SCOPE',
          matchedRule: inRule,
          programId: program.id,
          reason: `Diizinkan Scope Guard: cocok In-Scope (${inRule}) pada program ${program.name}.`
        };
      }
    }
  }

  // 2. Fallback: Explicit Written Owner Permission (MUST include grantedDate AND evidenceRef!)
  for (const perm of authorizedPermissions || []) {
    if (matchDomainRule(cleanHost, perm.domain)) {
      if (!perm.grantedDate || !perm.evidenceRef) {
        return {
          allowed: false,
          status: 'PERMISSION_INCOMPLETE',
          matchedRule: perm.domain,
          permissionId: perm.id,
          reason: `Diblokir Scope Guard: catatan izin tertulis untuk "${cleanHost}" belum mencantumkan tanggal izin dan bukti izin.`
        };
      }
      return {
        allowed: true,
        status: 'WRITTEN_PERMISSION',
        matchedRule: perm.domain,
        permissionId: perm.id,
        reason: `Diizinkan via Izin Tertulis Pemilik (${perm.ownerName}, ${perm.grantedDate}, ref: ${perm.evidenceRef}).`
      };
    }
  }

  return {
    allowed: false,
    status: 'UNLISTED',
    matchedRule: null,
    programId: program?.id || null,
    reason: program
      ? `Diblokir Scope Guard: "${cleanHost}" tidak ada di In-Scope program "${program.name}" dan tidak memiliki catatan izin tertulis pemilik.`
      : `Diblokir Scope Guard: pilih Program aktif atau daftarkan catatan Izin Tertulis Pemilik untuk "${cleanHost}".`
  };
}

// ---------------------------------------------------------------------------
// 3. Per-Host Rate Limiter (single passive request per cooldown window)
// ---------------------------------------------------------------------------
export function checkAndRecordHostRateLimit(
  hostname,
  { cooldownMs = DEFAULT_HOST_COOLDOWN_MS, nowFn = Date.now, rateLimiterMap = globalHostRateLimiter } = {}
) {
  const key = String(hostname || '').trim().toLowerCase();
  const now = nowFn();
  const last = rateLimiterMap.get(key) || 0;
  const elapsed = now - last;
  if (last > 0 && elapsed < cooldownMs) {
    const waitSec = Math.ceil((cooldownMs - elapsed) / 1000);
    return {
      allowed: false,
      retryAfterSec: waitSec,
      reason: `Dibatasi rate limit pasif: tunggu ${waitSec} detik sebelum menginspeksi "${key}" kembali.`
    };
  }
  rateLimiterMap.set(key, now);
  return { allowed: true, retryAfterSec: 0, reason: null };
}

// ---------------------------------------------------------------------------
// 4. Official FIRST.org CVSS v3.1 Base Score Calculator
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
// 5. Passive Posture Analyzers (CSP, Set-Cookie, CORS, Passive DNS SPF/DMARC)
// ---------------------------------------------------------------------------
function getH(headers, key) {
  const val = headers?.[key.toLowerCase()];
  if (Array.isArray(val)) return val.join('; ');
  return val ? String(val) : null;
}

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
    issues.push({ level: 'medium', msg: 'Sumber skrip terlalu longgar (wildcard * atau skema umum).' });
  }
  if (!directives['object-src']) {
    issues.push({ level: 'low', msg: "Tambahkan object-src 'none' untuk menutup plugin legacy." });
  }
  if (!directives['frame-ancestors']) {
    issues.push({ level: 'low', msg: 'Direktif frame-ancestors belum ditentukan (rekomendasi anti-clickjacking).' });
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
    if (!hasHttpOnly) issues.push('Tanpa HttpOnly');
    if (!hasSecure) issues.push('Tanpa Secure');
    if (!sameSiteAttr) issues.push('Tanpa SameSite');
    if (sameSiteAttr === 'samesite=none' && !hasSecure) issues.push('SameSite=None wajib disertai Secure');
    results.push({ name, hasHttpOnly, hasSecure, sameSite: sameSiteAttr ? sameSiteAttr.split('=')[1] : 'unset', issues });
  }
  return results;
}

function analyzeCors(headers) {
  const acao = getH(headers, 'access-control-allow-origin');
  const acac = getH(headers, 'access-control-allow-credentials');
  const issues = [];
  if (acao === '*' && acac === 'true') {
    issues.push({ level: 'high', msg: 'Access-Control-Allow-Origin: * bersama Allow-Credentials: true.' });
  } else if (acao === '*') {
    issues.push({ level: 'info', msg: 'Access-Control-Allow-Origin: * (aman untuk API publik non-autentikasi).' });
  } else if (acao === 'null') {
    issues.push({ level: 'medium', msg: 'Access-Control-Allow-Origin: null berisiko bila dipakai bersama kredensial.' });
  }
  return { acao, acac, issues };
}

async function passiveDnsEmailHygiene(hostname, dnsTxtFn = null) {
  const apex = hostname.replace(/^www\./i, '');
  const resolveTxt = dnsTxtFn || ((h) => dns.resolveTxt(h));
  let spf = null;
  let dmarc = null;
  try {
    const txts = await resolveTxt(apex);
    const flat = txts.map((r) => (Array.isArray(r) ? r.join('') : String(r)));
    spf = flat.find((t) => /^v=spf1\b/i.test(t)) || null;
  } catch {}
  try {
    const dm = await resolveTxt(`_dmarc.${apex}`);
    const flat = dm.map((r) => (Array.isArray(r) ? r.join('') : String(r)));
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

/**
 * Strictly guarded, single-GET passive inspection (server-side Scope Guard ALWAYS ON).
 * Ignores any client attempt to disable scope checking.
 */
export async function runPassiveBugBountyInspect(
  rawUrl,
  {
    programId = null,
    endpoint = '/api/soc/passive-inspect',
    workspaceFile = DEFAULT_WORKSPACE_FILE,
    auditLogFile = DEFAULT_AUDIT_LOG_FILE,
    lookupFn = null,
    transportFn = null,
    dnsTxtFn = null,
    nowFn = Date.now,
    rateLimiterMap = globalHostRateLimiter,
    skipDnsTxt = false,
    maxRedirects,
    maxBytes,
    timeoutMs
  } = {}
) {
  const ws = loadBugBountyWorkspace(workspaceFile);
  const program = programId
    ? ws.programs.find((p) => p.id === programId) || null
    : ws.programs[0] || null;
  const permissions = ws.authorizedPermissions || [];

  // Early parse to log exact hostname even when blocked
  let initialHostname = null;
  try {
    initialHostname = parseAndNormalizePublicUrl(rawUrl).hostname;
  } catch (parseErr) {
    appendSocAuditLog(
      { endpoint, rawInput: rawUrl, hostname: null, decision: 'DENIED', reason: parseErr.message, programId: program?.id || null },
      auditLogFile
    );
    throw parseErr;
  }

  // Enforce per-host rate limit BEFORE opening network socket
  const cooldownMs = Math.max(DEFAULT_HOST_COOLDOWN_MS, (Number(program?.rateLimitSec) || 15) * 1000);
  const preScope = checkScopeCompliance(initialHostname, program, permissions);
  if (!preScope.allowed) {
    appendSocAuditLog(
      {
        endpoint,
        rawInput: rawUrl,
        hostname: initialHostname,
        decision: 'DENIED',
        reason: preScope.reason,
        programId: preScope.programId || program?.id || null,
        permissionId: preScope.permissionId || null
      },
      auditLogFile
    );
    const err = new Error(preScope.reason);
    err.statusCode = 403;
    err.code = 'SCOPE_DENIED';
    throw err;
  }

  const rl = checkAndRecordHostRateLimit(initialHostname, { cooldownMs, nowFn, rateLimiterMap });
  if (!rl.allowed) {
    appendSocAuditLog(
      {
        endpoint,
        rawInput: rawUrl,
        hostname: initialHostname,
        decision: 'DENIED',
        reason: rl.reason,
        programId: preScope.programId || null,
        permissionId: preScope.permissionId || null
      },
      auditLogFile
    );
    const err = new Error(rl.reason);
    err.statusCode = 429;
    err.code = 'RATE_LIMITED';
    throw err;
  }

  // Execute strictly 1 single passive GET (re-checking Scope Guard & Anti-SSRF on EVERY redirect hop!)
  let httpResult;
  try {
    httpResult = await safePassiveGet(rawUrl, {
      scopeValidator: (host) => checkScopeCompliance(host, program, permissions),
      lookupFn,
      transportFn,
      maxRedirects,
      maxBytes,
      timeoutMs
    });
  } catch (err) {
    appendSocAuditLog(
      {
        endpoint,
        rawInput: rawUrl,
        hostname: err.hostname || initialHostname,
        decision: 'DENIED',
        reason: err.message,
        programId: preScope.programId || program?.id || null,
        permissionId: preScope.permissionId || null
      },
      auditLogFile
    );
    throw err;
  }

  const baseReport = evaluatePassiveHeadersResponse(httpResult);
  const dnsHygiene = skipDnsTxt ? null : await passiveDnsEmailHygiene(httpResult.hostname, dnsTxtFn);

  appendSocAuditLog(
    {
      endpoint,
      rawInput: rawUrl,
      hostname: httpResult.hostname,
      resolvedIps: httpResult.resolvedIps,
      decision: 'ALLOWED',
      reason: httpResult.scopeCheck?.reason || preScope.reason,
      programId: httpResult.scopeCheck?.programId || preScope.programId || null,
      permissionId: httpResult.scopeCheck?.permissionId || preScope.permissionId || null,
      httpStatus: httpResult.statusCode,
      assessmentStatus: baseReport.assessmentStatus
    },
    auditLogFile
  );

  // If 403 / 429 / WAF / challenge -> return "tidak dapat dinilai" without fabricating CSP/cookie grades!
  if (!baseReport.assessable) {
    return {
      ...baseReport,
      program: program ? { id: program.id, platform: program.platform, name: program.name } : null,
      cspAudit: { present: false, grade: 'TIDAK_DAPAT_DINILAI', issues: [], directives: {} },
      cookieAudit: [],
      corsAudit: { acao: null, acac: null, issues: [] },
      crossOrigin: { coop: null, corp: null },
      dnsHygiene,
      cloudflareSnippet: '# Target mengembalikan 403/429/WAF/Challenge sehingga tidak dapat dinilai.',
      triageAdvice: [
        `Respons tidak dapat dinilai: ${baseReport.assessmentReason}`,
        'Jangan menuliskan skor F dari halaman error WAF/403/429 ke laporan bug bounty.'
      ],
      yesWeHackMarkdown: `# [Observasi Tidak Dapat Dinilai] ${httpResult.hostname}\n\n- Status HTTP: ${httpResult.statusCode}\n- Alasan: ${baseReport.assessmentReason}\n`
    };
  }

  const cspAudit = analyzeCspHeader(getH(httpResult.headers, 'content-security-policy'));
  const cookieAudit = analyzeCookies(httpResult.setCookie);
  const corsAudit = analyzeCors(httpResult.headers);
  const coop = getH(httpResult.headers, 'cross-origin-opener-policy');
  const corp = getH(httpResult.headers, 'cross-origin-resource-policy');

  const cloudflareSnippet = [
    `# Cloudflare Response Header Transform Rule (${httpResult.hostname})`,
    ...baseReport.checks.filter((c) => !c.present).map((c) => `Set static "${c.key}" = "${c.fix.split(': ').slice(1).join(': ')}"`),
    ...(cspAudit.issues.length && cspAudit.present ? ['# Perketat CSP: hapus unsafe-inline/unsafe-eval dan tambahkan frame-ancestors'] : [])
  ].join('\n');

  const triageAdvice = [];
  if (baseReport.missingCount > 0) {
    triageAdvice.push('Catatan Triage: header keamanan yang hilang saja (tanpa dampak nyata pada aksi sensitif) umumnya masuk Informative atau Out-of-Scope di program publik.');
  }
  if (cookieAudit.some((c) => c.issues.length)) {
    triageAdvice.push('Cookie tanpa HttpOnly/SameSite ditemukan: pastikan hanya dilaporkan bila terikat pada sesi terautentikasi sesuai aturan program.');
  }
  if (dnsHygiene && (!dnsHygiene.dmarcPresent || dnsHygiene.dmarcPolicy === 'none')) {
    triageAdvice.push('DMARC belum aktif/masih p=none: periksa aturan program sebelum melaporkannya karena sering dikecualikan.');
  }

  const yesWeHackMarkdown = [
    `# [Draft Laporan] Evaluasi Konfigurasi Keamanan Web: ${httpResult.hostname}`,
    '',
    `**Program:** ${program ? `${program.platform} (${program.name})` : 'Izin Tertulis Pemilik'}`,
    `**Target:** \`${baseReport.finalUrl}\``,
    `**Verifikasi Scope:** ${httpResult.scopeCheck.status} (${httpResult.scopeCheck.matchedRule || 'Manual'})`,
    `**Tanggal Observasi Pasif:** ${new Date().toISOString().slice(0, 10)}`,
    '',
    '## 1. Ringkasan Observasi Pasif',
    `- Skor Header Keamanan: **${baseReport.grade} (${baseReport.score}/100)** (${baseReport.missingCount}/6 header utama belum aktif)`,
    `- Audit CSP: **${cspAudit.grade}**${cspAudit.issues.length ? ` (${cspAudit.issues.map((i) => i.msg).join('; ')})` : ''}`,
    `- Audit Cookie Sesi: ${cookieAudit.length ? cookieAudit.map((c) => `\`${c.name}\` [${c.issues.length ? c.issues.join(', ') : 'OK'}]`).join('; ') : 'Tidak ada Set-Cookie pada halaman beranda'}`,
    `- Audit CORS Pasif: \`ACAO=${corsAudit.acao || 'unset'}\`, \`ACAC=${corsAudit.acac || 'unset'}\``,
    ...(dnsHygiene ? [`- DNS Email Hygiene (${dnsHygiene.apex}): SPF=${dnsHygiene.spfPresent ? 'Aktif' : 'Kosong'}, DMARC=${dnsHygiene.dmarcPresent ? dnsHygiene.dmarcPolicy : 'Kosong'}`] : []),
    '',
    '## 2. Dampak Keamanan',
    '*(Lengkapi dengan bukti dampak nyata yang terverifikasi pada akun uji berizin kamu sebelum submit.)*',
    '',
    '## 3. Rekomendasi Perbaikan (Hardening)',
    '```nginx',
    baseReport.nginxSnippet,
    '```'
  ].join('\n');

  return {
    ...baseReport,
    program: program ? { id: program.id, platform: program.platform, name: program.name } : null,
    cspAudit,
    cookieAudit,
    corsAudit,
    crossOrigin: { coop, corp },
    dnsHygiene,
    cloudflareSnippet,
    triageAdvice,
    yesWeHackMarkdown,
    evidenceBundle: buildPassiveEvidenceBundle(httpResult, baseReport, program)
  };
}

const EVIDENCE_HEADER_ALLOWLIST = [
  'strict-transport-security',
  'content-security-policy',
  'x-frame-options',
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy',
  'access-control-allow-origin',
  'access-control-allow-credentials',
  'cache-control',
  'server',
  'x-powered-by',
  'cross-origin-opener-policy',
  'cross-origin-resource-policy'
];

export function buildPassiveEvidenceBundle(httpResult, baseReport, program = null) {
  const headersSnapshot = {};
  for (const key of EVIDENCE_HEADER_ALLOWLIST) {
    const val = getH(httpResult?.headers, key);
    if (val) headersSnapshot[key] = String(val).slice(0, 260);
  }
  const cookieNames = (httpResult?.setCookie || []).map((raw) => {
    const parts = String(raw || '').split(';').map((p) => p.trim()).filter(Boolean);
    const name = (parts[0] || '').split('=')[0] || 'cookie';
    const flags = parts.slice(1).join('; ');
    return `${name}=<disamarkan>${flags ? `; ${flags}` : ''}`;
  });
  const verifiedAt = new Date().toISOString();
  const safeUrl = baseReport?.finalUrl || `https://${httpResult?.hostname || 'example.com'}/`;
  const curlReadOnlyCmd = `curl -sSI "${safeUrl}"`;
  const lines = [
    `[VERIFIED HTTP EVIDENCE • ${verifiedAt}]`,
    `Target: ${safeUrl}`,
    `Resolved IP (Public): ${(httpResult?.resolvedIps || []).join(', ') || '-'}`,
    `Scope: ${httpResult?.scopeCheck?.status || 'VERIFIED'} (${program?.name || 'Izin Tertulis Pemilik'})`,
    `HTTP Status: ${httpResult?.statusCode ?? '-'} (${baseReport?.assessable === false ? `Tidak dapat dinilai: ${baseReport.assessmentReason}` : `Skor Header ${baseReport?.grade || '-'} ${baseReport?.score ?? '-'}/100`})`,
    `Read-Only Command: ${curlReadOnlyCmd}`,
    'Observed Headers:',
    ...(Object.keys(headersSnapshot).length
      ? Object.entries(headersSnapshot).map(([k, v]) => `  ${k}: ${v}`)
      : ['  (tidak ada header keamanan terpasang)']),
    ...(cookieNames.length ? ['Set-Cookie Flags:', ...cookieNames.map((c) => `  ${c}`)] : [])
  ];
  return {
    verifiedAt,
    hostname: httpResult?.hostname || baseReport?.hostname || '',
    finalUrl: safeUrl,
    resolvedIps: httpResult?.resolvedIps || [],
    httpStatus: httpResult?.statusCode ?? null,
    assessable: baseReport?.assessable !== false,
    assessmentReason: baseReport?.assessmentReason || null,
    scopeStatus: httpResult?.scopeCheck?.status || null,
    headersSnapshot,
    cookieSummary: cookieNames,
    curlReadOnlyCmd,
    evidenceMarkdown: lines.join('\n')
  };
}

/**
 * Strictly read-only, non-destructive single-request HTTP Evidence Snapshot Verifier.
 * Enforces mandatory Scope Guard + Anti-SSRF + noAutomation + rate limit + JSONL audit log.
 */
export async function capturePassiveHttpEvidence(rawUrl, options = {}) {
  const report = await runPassiveBugBountyInspect(rawUrl, {
    ...options,
    endpoint: options.endpoint || 'soc-verify-evidence'
  });
  return {
    report,
    evidence: report.evidenceBundle || buildPassiveEvidenceBundle(
      { hostname: report.hostname, statusCode: report.httpStatus, headers: {}, setCookie: [], resolvedIps: report.resolvedIps || [], scopeCheck: report.scopeCheck },
      report,
      report.program
    )
  };
}

// ---------------------------------------------------------------------------
// 6. Branded Security Audit PDF Generator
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
  const isAssessable = r.assessable !== false;
  const score = cvss?.score ?? null;
  const sev = cvss?.severity || (!isAssessable ? 'N/A' : r.grade === 'A' || r.grade === 'B' ? 'Low' : r.grade === 'C' ? 'Medium' : 'High');
  const sevColor = sev === 'Critical' ? '#DC2626' : sev === 'High' ? '#EA580C' : sev === 'Medium' ? '#D97706' : !isAssessable ? '#64748B' : '#059669';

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
        .map((c) => `<li><code>${esc(c.name)}</code> (HttpOnly: ${c.hasHttpOnly ? 'Ya' : 'Tidak'}, Secure: ${c.hasSecure ? 'Ya' : 'Tidak'}, SameSite: ${esc(c.sameSite)})</li>`)
        .join('')
    : '<li>Tidak ada header Set-Cookie pada respons beranda publik.</li>';

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 13mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0F172A; margin: 0; font-size: 10.5pt; line-height: 1.5; }
  .head { background: #0C151D; color: #F8FAFC; padding: 20px 24px; border-radius: 12px; border-bottom: 4px solid #28C78E; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .kicker { font-size: 8.5pt; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #28C78E; }
  .head h1 { margin: 6px 0 4px; font-size: 16pt; line-height: 1.25; }
  .head-sub { font-size: 9.5pt; color: #94A3B8; }
  .score-box { background: rgba(255,255,255,0.06); border: 1.5px solid ${sevColor}; border-radius: 10px; padding: 10px 14px; text-align: center; min-width: 120px; }
  .score-big { font-size: 18pt; font-weight: 900; color: ${sevColor}; line-height: 1.1; }
  .score-lbl { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.06em; color: #E2E8F0; margin-top: 3px; }
  .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 14px; }
  .card { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 12px; }
  .card-k { font-size: 8pt; font-weight: 700; text-transform: uppercase; color: #64748B; }
  .card-v { font-size: 10pt; font-weight: 800; color: #0F172A; margin-top: 2px; word-break: break-word; }
  h2 { font-size: 12pt; color: #0F3D3E; border-bottom: 1.5px solid #CBD5E1; padding-bottom: 4px; margin: 16px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  th { background: #0F172A; color: #F8FAFC; text-align: left; padding: 7px 8px; font-size: 8.5pt; text-transform: uppercase; }
  td { border-bottom: 1px solid #E2E8F0; padding: 7px 8px; vertical-align: top; }
  .pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 8pt; font-weight: 800; }
  .pill.ok { background: #D1FAE5; color: #065F46; }
  .pill.warn { background: #FEE2E2; color: #991B1B; }
  .mono { font-family: Consolas, monospace; }
  pre { background: #0C151D; color: #6EE7B7; padding: 11px 13px; border-radius: 8px; font-family: Consolas, monospace; font-size: 8.8pt; white-space: pre-wrap; margin: 6px 0 0; }
  ul { margin: 4px 0 0; padding-left: 18px; }
  li { margin-bottom: 4px; }
  .foot { margin-top: 18px; padding-top: 8px; border-top: 1px solid #CBD5E1; font-size: 8.5pt; color: #64748B; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="kicker">CyberByte ID • Laporan Audit Pasif &amp; Responsible Disclosure</div>
      <h1>${esc(customTitle || `Laporan Postur Keamanan Web: ${r.hostname || 'Target Berizin'}`)}</h1>
      <div class="head-sub">${esc(programName || r.program?.name || 'Audit Berizin')} • ${esc(r.finalUrl || r.target || '')}</div>
    </div>
    <div class="score-box">
      <div class="score-big">${score !== null ? `${score}` : isAssessable ? esc(r.grade || '-') : 'N/A'}</div>
      <div class="score-lbl">${score !== null ? `CVSS ${esc(sev)}` : isAssessable ? `Skor ${r.score ?? 0}/100` : 'Tidak Dapat Dinilai'}</div>
    </div>
  </div>

  <div class="grid3">
    <div class="card"><div class="card-k">Status Scope</div><div class="card-v">${esc(r.scopeCheck?.status || 'AUTHORIZED')}</div></div>
    <div class="card"><div class="card-k">Status Penilaian</div><div class="card-v">${esc(r.assessmentStatus || 'dinilai')}</div></div>
    <div class="card"><div class="card-k">DNS SPF / DMARC</div><div class="card-v">SPF: ${r.dnsHygiene?.spfPresent ? 'Aktif' : 'Kosong'} | DMARC: ${esc(r.dnsHygiene?.dmarcPolicy || 'Kosong')}</div></div>
  </div>

  ${!isAssessable ? `<div class="card" style="margin-top:10px;border-color:#F59E0B;background:#FFFBEB;"><div class="card-k">Alasan Tidak Dapat Dinilai</div><div class="card-v" style="font-weight:600;">${esc(r.assessmentReason || 'Respons 403/429/WAF/Challenge')}</div></div>` : ''}
  ${cvss?.vector ? `<div class="card" style="margin-top:10px;"><div class="card-k">CVSS v3.1 Vector</div><div class="card-v mono" style="font-size:9.5pt;">${esc(cvss.vector)} (${esc(cvss.score)} ${esc(cvss.severity)})</div></div>` : ''}
  ${customImpact ? `<h2>Ringkasan Dampak</h2><p style="margin:0;">${esc(customImpact)}</p>` : ''}
  ${customSteps ? `<h2>Langkah Verifikasi Aman</h2><pre style="background:#F1F5F9;color:#0F172A;border:1px solid #CBD5E1;">${esc(customSteps)}</pre>` : ''}
  ${checksRows ? `<h2>1. Matriks HTTP Security Headers</h2><table><thead><tr><th>Header</th><th style="width:95px;text-align:center;">Status</th><th>Rekomendasi Konfigurasi</th></tr></thead><tbody>${checksRows}</tbody></table>` : ''}
  ${isAssessable ? `<h2>2. Analisis Pasif CSP, Cookie &amp; CORS</h2><ul>${cspRows}</ul><ul>${cookieRows}</ul><ul><li><strong>CORS Pasif:</strong> Allow-Origin = <code>${esc(r.corsAudit?.acao || 'unset')}</code>, Allow-Credentials = <code>${esc(r.corsAudit?.acac || 'unset')}</code></li></ul>` : ''}
  <h2>${isAssessable ? '3.' : '1.'} Catatan Hardening (Nginx)</h2>
  <pre>${esc(r.nginxSnippet || '# Tidak ada potongan hardening.')}</pre>

  <div class="foot">
    <span>AI Studio HQ • Cyber SOC (Fajar &amp; Dimas) • Strictly Passive Guarded Audit</span>
    <span>Tanggal: ${new Date().toLocaleDateString('id-ID')}</span>
  </div>
</body>
</html>`;

  return await renderHtmlToPdfBuffer(html);
}
