/**
 * Cyber SOC Bug Bounty & Lab Notebook Store + Report Templates + Sanitized Content Bridge (Fase 5).
 * Migrates existing `data/bugbounty-workspace.json` cleanly without deleting existing programs/permissions/checklist.
 */

import { loadBugBountyWorkspace, saveBugBountyWorkspace } from './bugBountyToolkit.mjs';

export const FINDING_STATUSES = [
  'draf',
  'validasi',
  'dilaporkan',
  'triase',
  'duplikat',
  'diterima',
  'dibayar',
  'ditolak'
];

export const OPEN_FINDING_STATUSES = new Set(['draf', 'validasi', 'dilaporkan', 'triase']);
export const RESOLVED_FINDING_STATUSES = new Set(['diterima', 'dibayar']);

export const OWASP_WSTG_TEMPLATE = [
  { id: 'WSTG-INFO-02', category: 'Info Gathering', title: 'Fingerprint Web Server & Passive Headers', note: 'Catat header server, CSP, HSTS, dan security.txt secara pasif.' },
  { id: 'WSTG-CONF-07', category: 'Configuration', title: 'Test HTTP Strict Transport Security (HSTS)', note: 'Verifikasi max-age, includeSubDomains, dan kebijakan downgrade HTTP.' },
  { id: 'WSTG-CONF-06', category: 'Configuration', title: 'Review CORS & Cross-Origin Policies', note: 'Pastikan Access-Control-Allow-Origin tidak wildcard bersama credentials.' },
  { id: 'WSTG-IDNT-04', category: 'Identity', title: 'Account Enumeration & Error Consistency', note: 'Periksa keseragaman pesan login/reset pada akun uji milik sendiri.' },
  { id: 'WSTG-ATHN-06', category: 'Authentication', title: 'Authentication Bypass & MFA Enforcement', note: 'Verifikasi sesi pasca-login, rotasi token, dan proteksi langkah sensitif.' },
  { id: 'WSTG-ATHZ-02', category: 'Authorization', title: 'IDOR & Role Access Matrix (Authorized Accounts)', note: 'Uji batas akses antar 2 akun uji resmi pada endpoint objek/ID.' },
  { id: 'WSTG-SESS-02', category: 'Session Mgmt', title: 'Cookie Attributes (HttpOnly, Secure, SameSite)', note: 'Pastikan session cookie tidak terbaca JS dan invalidasi logout berjalan.' },
  { id: 'WSTG-INPV-01', category: 'Input Validation', title: 'Reflected / Stored Input Encoding & CSP', note: 'Audit output encoding dan direktif CSP tanpa unsafe-inline.' },
  { id: 'WSTG-CRYP-01', category: 'Cryptography', title: 'Weak TLS & Sensitive Data Exposure', note: 'Pastikan data sensitif tidak bocor lewat URL query atau cache publik.' },
  { id: 'WSTG-BUSL-01', category: 'Business Logic', title: 'Workflow & State Transition Integrity', note: 'Periksa urutan transaksi, batas kuota, dan validasi nilai di server.' }
];

export function ensureNotebookSchema(ws) {
  if (!Array.isArray(ws.assets)) ws.assets = [];
  if (!Array.isArray(ws.findings)) ws.findings = [];
  if (!Array.isArray(ws.reconNotes)) ws.reconNotes = [];
  if (!Array.isArray(ws.labLogs)) ws.labLogs = [];
  if (!ws.targetChecklists || typeof ws.targetChecklists !== 'object') ws.targetChecklists = {};
  for (const p of ws.programs || []) {
    if (!Array.isArray(ws.targetChecklists[p.id]) || !ws.targetChecklists[p.id].length) {
      ws.targetChecklists[p.id] = OWASP_WSTG_TEMPLATE.map((item) => ({ ...item, status: 'todo' }));
    }
  }
  return ws;
}

export function loadNotebookWorkspace(workspaceFile) {
  const ws = loadBugBountyWorkspace(workspaceFile);
  ensureNotebookSchema(ws);
  return ws;
}

export function addSocAsset(payload = {}, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  const host = String(payload.host || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!host) throw new Error('Host aset wajib diisi.');
  const asset = {
    id: `ast-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
    programId: String(payload.programId || ws.programs[0]?.id || ''),
    host,
    assetType: ['web', 'api', 'mobile', 'subdomain'].includes(payload.assetType) ? payload.assetType : 'web',
    techStack: String(payload.techStack || '').trim(),
    notes: String(payload.notes || '').trim(),
    createdAt: new Date().toISOString()
  };
  ws.assets.unshift(asset);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { asset, workspace: ws };
}

export function deleteSocAsset(assetId, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  ws.assets = ws.assets.filter((a) => a.id !== assetId);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { workspace: ws };
}

export function upsertSocFinding(payload = {}, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  const title = String(payload.title || '').trim();
  if (!title) throw new Error('Judul temuan wajib diisi.');
  const status = FINDING_STATUSES.includes(payload.status) ? payload.status : 'draf';
  const now = new Date().toISOString();

  if (payload.id) {
    const existing = ws.findings.find((f) => f.id === payload.id);
    if (!existing) throw new Error('Temuan tidak ditemukan.');
    const prevStatus = existing.status;
    existing.title = title;
    existing.programId = payload.programId ?? existing.programId;
    existing.assetId = payload.assetId ?? existing.assetId;
    existing.targetHost = String(payload.targetHost ?? existing.targetHost ?? '').trim();
    existing.status = status;
    existing.cvss = payload.cvss || existing.cvss;
    existing.impact = String(payload.impact ?? existing.impact ?? '').trim();
    existing.reproductionSteps = String(payload.reproductionSteps ?? existing.reproductionSteps ?? '').trim();
    existing.evidenceNotes = String(payload.evidenceNotes ?? existing.evidenceNotes ?? '').trim();
    existing.disclosureAllowed = payload.disclosureAllowed !== undefined ? Boolean(payload.disclosureAllowed) : Boolean(existing.disclosureAllowed);
    existing.payoutIdr = Math.max(0, Number(payload.payoutIdr ?? existing.payoutIdr ?? 0) || 0);
    existing.hoursSpent = Math.max(0, Number(payload.hoursSpent ?? existing.hoursSpent ?? 0) || 0);
    existing.updatedAt = now;
    if (!Array.isArray(existing.timeline)) existing.timeline = [];
    if (prevStatus !== status) {
      existing.timeline.unshift({ ts: now, event: `Status berubah: ${prevStatus} -> ${status}` });
    }
    saveBugBountyWorkspace(ws, workspaceFile);
    return { finding: existing, workspace: ws };
  }

  const finding = {
    id: `fnd-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
    programId: String(payload.programId || ws.programs[0]?.id || ''),
    assetId: String(payload.assetId || ''),
    title,
    targetHost: String(payload.targetHost || '').trim(),
    status,
    cvss: payload.cvss || { score: 5.3, severity: 'Medium', vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N' },
    impact: String(payload.impact || '').trim(),
    reproductionSteps: String(payload.reproductionSteps || '').trim(),
    evidenceNotes: String(payload.evidenceNotes || '').trim(),
    disclosureAllowed: Boolean(payload.disclosureAllowed),
    payoutIdr: Math.max(0, Number(payload.payoutIdr || 0) || 0),
    hoursSpent: Math.max(0, Number(payload.hoursSpent || 0) || 0),
    timeline: [{ ts: now, event: `Temuan dicatat (${status})` }],
    createdAt: now,
    updatedAt: now
  };
  ws.findings.unshift(finding);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { finding, workspace: ws };
}

export function deleteSocFinding(findingId, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  ws.findings = ws.findings.filter((f) => f.id !== findingId);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { workspace: ws };
}

export function addReconNote(payload = {}, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  const body = String(payload.body || '').trim();
  if (!body) throw new Error('Isi catatan recon wajib diisi.');
  const note = {
    id: `rcn-${Date.now().toString(36)}`,
    programId: String(payload.programId || ws.programs[0]?.id || ''),
    host: String(payload.host || '').trim(),
    category: String(payload.category || 'Arsitektur & Endpoint').trim(),
    body,
    createdAt: new Date().toISOString()
  };
  ws.reconNotes.unshift(note);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { note, workspace: ws };
}

export function deleteReconNote(noteId, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  ws.reconNotes = ws.reconNotes.filter((n) => n.id !== noteId);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { workspace: ws };
}

export function addLabLog(payload = {}, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  const roomName = String(payload.roomName || '').trim();
  if (!roomName) throw new Error('Nama lab / room wajib diisi.');
  const log = {
    id: `lab-${Date.now().toString(36)}`,
    platform: String(payload.platform || 'PortSwigger').trim(),
    roomName,
    durationMin: Math.max(5, Number(payload.durationMin || 45) || 45),
    technique: String(payload.technique || 'Web Security').trim(),
    lessonsLearned: String(payload.lessonsLearned || '').trim(),
    date: String(payload.date || new Date().toISOString().slice(0, 10)),
    createdAt: new Date().toISOString()
  };
  ws.labLogs.unshift(log);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { log, workspace: ws };
}

export function deleteLabLog(logId, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  ws.labLogs = ws.labLogs.filter((l) => l.id !== logId);
  saveBugBountyWorkspace(ws, workspaceFile);
  return { workspace: ws };
}

export function toggleWstgItem(programId, wstgId, status, workspaceFile) {
  const ws = loadNotebookWorkspace(workspaceFile);
  const pid = programId || ws.programs[0]?.id;
  if (!pid) throw new Error('Program belum dipilih.');
  if (!Array.isArray(ws.targetChecklists[pid])) {
    ws.targetChecklists[pid] = OWASP_WSTG_TEMPLATE.map((item) => ({ ...item, status: 'todo' }));
  }
  const item = ws.targetChecklists[pid].find((x) => x.id === wstgId);
  if (!item) throw new Error('Item WSTG tidak ditemukan.');
  item.status = ['todo', 'pass', 'finding', 'na'].includes(status)
    ? status
    : item.status === 'todo'
    ? 'pass'
    : item.status === 'pass'
    ? 'finding'
    : 'todo';
  saveBugBountyWorkspace(ws, workspaceFile);
  return { workspace: ws, progress: computeWstgProgress(ws.targetChecklists[pid]) };
}

export function computeWstgProgress(items = []) {
  const total = items.length || 1;
  const completed = items.filter((i) => ['pass', 'finding', 'na'].includes(i.status)).length;
  const findings = items.filter((i) => i.status === 'finding').length;
  return {
    total: items.length,
    completed,
    findings,
    pct: Math.round((completed / total) * 100)
  };
}

export function getSocNotebookMetrics(ws) {
  ensureNotebookSchema(ws);
  const findings = ws.findings || [];
  const openFindings = findings.filter((f) => OPEN_FINDING_STATUSES.has(f.status));
  const acceptedFindings = findings.filter((f) => RESOLVED_FINDING_STATUSES.has(f.status));
  const totalPayoutIdr = findings.reduce((sum, f) => sum + (Number(f.payoutIdr) || 0), 0);
  const totalBountyHours = findings.reduce((sum, f) => sum + (Number(f.hoursSpent) || 0), 0);
  const totalLabMin = (ws.labLogs || []).reduce((sum, l) => sum + (Number(l.durationMin) || 0), 0);
  const byStatus = {};
  for (const st of FINDING_STATUSES) {
    byStatus[st] = findings.filter((f) => f.status === st).length;
  }
  return {
    programCount: (ws.programs || []).length,
    assetCount: (ws.assets || []).length,
    findingCount: findings.length,
    openFindingCount: openFindings.length,
    acceptedFindingCount: acceptedFindings.length,
    totalPayoutIdr,
    totalBountyHours: Number(totalBountyHours.toFixed(1)),
    totalLabHours: Number((totalLabMin / 60).toFixed(1)),
    byStatus
  };
}

export function hasConcreteEvidence(finding = {}) {
  const notes = String(finding?.evidenceNotes || '').trim();
  const steps = String(finding?.reproductionSteps || '').trim();
  const combined = `${notes}\n${steps}`;
  if (notes.includes('[VERIFIED HTTP EVIDENCE')) return true;
  if (/(?:HTTP\/\d|HTTP\s+[1-5]\d\d|status\s*:\s*[1-5]\d\d|curl\s+-|set-cookie|strict-transport-security|content-security-policy|har\b|screenshot|tangkapan layar|request\/response)/i.test(combined)) {
    return true;
  }
  return notes.length >= 28 && steps.length >= 20;
}

/**
 * Per-platform structured bug bounty / disclosure Markdown templates.
 */
export function buildPlatformReportMarkdown(finding, program, platform = 'YesWeHack') {
  const pName = program?.name || 'Program Berizin';
  const cvssStr = finding.cvss ? `${finding.cvss.score} (${finding.cvss.severity}) - \`${finding.cvss.vector}\`` : 'Belum dihitung';
  const host = finding.targetHost || 'target-in-scope';
  const steps = finding.reproductionSteps || '1. Masuk dengan akun uji berizin.\n2. Amati respons pada endpoint terkait.';
  const impact = finding.impact || 'Lengkapi analisis dampak keamanan terukur.';
  const verifiedEvidence = hasConcreteEvidence(finding);
  const evidence = finding.evidenceNotes || 'PERINGATAN VERIFICATION GATE: Lengkapi bukti respons HTTP nyata sebelum mengirim laporan.';
  const gateBanner = verifiedEvidence
    ? ''
    : '> [PERINGATAN VERIFICATION GATE] Temuan ini belum melampirkan bukti respons HTTP/konfigurasi nyata. Verifikasi dulu di target berizin sebelum submit.\n\n';

  if (platform === 'HackerOne') {
    return [
      `# ${finding.title}`,
      '',
      `**Program:** ${pName}`,
      `**Asset:** \`${host}\``,
      `**Severity (CVSS v3.1):** ${cvssStr}`,
      '',
      '## Summary',
      impact,
      '',
      '## Steps To Reproduce',
      steps,
      '',
      '## Supporting Material / Evidence',
      evidence,
      '',
      '## Impact',
      impact,
      '',
      '## Suggested Remediation',
      'Terapkan validasi otorisasi server-side dan header keamanan standar OWASP sesuai temuan di atas.'
    ].join('\n');
  }

  if (platform === 'Bugcrowd') {
    return [
      `# [Bugcrowd Submission] ${finding.title}`,
      '',
      `- **Target:** \`${host}\``,
      `- **Program:** ${pName}`,
      `- **CVSS v3.1:** ${cvssStr}`,
      '',
      '## Vulnerability Details',
      impact,
      '',
      '## Reproduction Steps',
      steps,
      '',
      '## Proof of Concept Notes',
      evidence,
      '',
      '## Mitigation',
      'Perbaiki validasi di sisi server dan pastikan pengujian regresi dijalankan.'
    ].join('\n');
  }

  if (platform === 'Program Sendiri') {
    return [
      `# Laporan Temuan Keamanan: ${finding.title}`,
      '',
      `- **Klien / Program:** ${pName}`,
      `- **Host Teruji (Berizin):** \`${host}\``,
      `- **Skor CVSS v3.1:** ${cvssStr}`,
      `- **Status:** ${finding.status}`,
      '',
      '## 1. Dampak Risiko',
      impact,
      '',
      '## 2. Langkah Verifikasi',
      steps,
      '',
      '## 3. Catatan Bukti Lokal',
      evidence,
      '',
      '## 4. Rekomendasi Perbaikan',
      'Terapkan kontrol akses ketat di server serta hardening HTTP header pada reverse proxy.'
    ].join('\n');
  }

  // Default: YesWeHack
  return gateBanner + [
    `# ${finding.title}`,
    '',
    `**Platform:** YesWeHack (${pName})`,
    `**Scope / Target:** \`${host}\``,
    `**CVSS v3.1:** ${cvssStr}`,
    '',
    '## Description & Security Impact',
    impact,
    '',
    '## Steps to Reproduce',
    steps,
    '',
    '## Evidence Reference',
    evidence,
    '',
    '## Remediation Recommendation',
    'Terapkan validasi izin ketat di server dan pastikan konfigurasi keamanan mengikuti rekomendasi OWASP WSTG.'
  ].join('\n');
}

/**
 * Sanitizes a Cyber SOC finding into a safe Sosmed educational draft ("Jadikan Konten").
 * STRICT RULE (Fase 5):
 *  - Strips target name, program name, domains, URLs, IP addresses, and emails UNLESS
 *    finding is resolved (`diterima` or `dibayar`) AND `disclosureAllowed === true`.
 *  - Always returns status `'butuh-lu'` (NEVER auto-published!).
 */
function redactSensitiveTokens(text, sensitiveLiterals = []) {
  let out = String(text || '');
  // 1. Strip URLs, emails, and IPv4s FIRST before literal domain tokens break email patterns!
  out = out.replace(/https?:\/\/[^\s)>"']+/gi, '[url-disamarkan]');
  out = out.replace(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi, '[email-disamarkan]');
  out = out.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip-disamarkan]');
  // 2. Strip explicit sensitive names/hosts
  for (const lit of sensitiveLiterals) {
    const clean = String(lit || '').trim();
    if (clean.length >= 3) {
      const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(escaped, 'gi'), '[target-disamarkan]');
    }
  }
  // 3. Strip any remaining FQDN domains
  out = out.replace(/\b(?:[a-z0-9-]+\.)+(?:com|net|org|id|io|co|dev|app|gov|edu|eu|fr|uk|sg|my|ai)\b/gi, '[domain-disamarkan]');
  // Remove em dashes so draft passes Stop-Slop Copy Linter cleanly
  out = out.replace(/\u2014/g, ', ').replace(/\s+/g, ' ').trim();
  return out;
}

export function buildSanitizedSosmedDraftFromFinding(finding, program = null) {
  const canRevealPublicly = RESOLVED_FINDING_STATUSES.has(finding.status) && Boolean(finding.disclosureAllowed);

  const sensitiveLiterals = [];
  if (!canRevealPublicly) {
    if (finding.targetHost) sensitiveLiterals.push(finding.targetHost);
    if (program?.name) sensitiveLiterals.push(program.name);
    for (const d of program?.inScope || []) {
      sensitiveLiterals.push(String(d).replace(/^\*\./, ''));
    }
  }

  const sanitize = (txt) => (canRevealPublicly ? String(txt || '').replace(/\u2014/g, ', ').trim() : redactSensitiveTokens(txt, sensitiveLiterals));

  const cleanTitle = sanitize(finding.title);
  const cleanImpact = sanitize(finding.impact || 'Celah konfigurasi atau otorisasi yang dapat memengaruhi keamanan akun pengguna.');
  const sev = finding.cvss?.severity || 'Medium';
  const score = finding.cvss?.score ?? 5.3;

  const hook = `Catatan bug bounty (CVSS ${score} ${sev}): ${cleanTitle.slice(0, 70)}.`;
  const body = `${cleanImpact.slice(0, 160)} Seluruh detail sensitif target dijaga sesuai aturan responsible disclosure.`;
  const cta = 'Simpan pelajaran hardening ini dan cek ulang kontrol otorisasi serta header aplikasi kamu.';

  return {
    id: `socmed-from-${finding.id}`,
    sourceFindingId: finding.id,
    sanitized: !canRevealPublicly,
    disclosureMode: canRevealPublicly ? 'public-disclosed' : 'redacted-anonymized',
    title: `[Bedah Kasus SOC] ${cleanTitle}`,
    category: 'sosmed',
    divisionId: 'divisi-content-growth',
    ownerId: 'bima',
    brandId: 'cyberbyte',
    sosmedSeries: 'lab-notes-tech',
    platform: 'Instagram + Threads + X',
    format: 'Carousel 7 Slide (1080x1350)',
    status: 'butuh-lu', // NEVER auto-publish!
    priority: 'P1',
    scheduledDate: new Date().toISOString().slice(0, 10),
    scheduledTime: '19:30 WIB',
    summary: body,
    script: {
      hook,
      body,
      cta,
      slides: [
        { tag: 'CYBERBYTE • STUDI KASUS', archetype: 'cover', headline: cleanTitle.slice(0, 56), body: `Pelajaran defensif dari temuan CVSS ${score} (${sev}) tanpa membuka data sensitif.`, highlight: 'Bedah 7 slide' },
        { tag: 'TINGKAT RISIKO', archetype: 'big-stat', statValue: `${score}`, statLabel: `Skor CVSS v3.1 (${sev})`, headline: 'Dampak Teknis yang Terverifikasi', body: cleanImpact.slice(0, 120) },
        { tag: 'POLA MASALAH', archetype: 'before-after', headline: 'Kondisi Rentan vs Setelah Perbaikan', body: 'Beda perilaku sistem saat validasi server belum ketat vs sudah diperbaiki.', beforeText: 'Permintaan melewati pengecekan otorisasi atau header keamanan belum aktif.', afterText: 'Server memvalidasi hak akses per objek dan mengirim header hardening lengkap.' },
        { tag: 'ALUR DEFENSIF', archetype: 'flow-diagram', headline: 'Urutan Penutupan Celah Aman', body: 'Tiga tahap penanganan temuan sesuai standar responsible disclosure.', flowSteps: [
          { num: '01', label: 'Reproduksi Aman', note: 'Verifikasi dampak pada akun uji berizin' },
          { num: '02', label: 'Patch Server', note: 'Perbaiki akar masalah di kode backend' },
          { num: '03', label: 'Uji Regresi', note: 'Pastikan celah tidak muncul lagi saat rilis' }
        ] },
        { tag: 'CHECKLIST', archetype: 'checklist', headline: 'Pengecekan Ulang untuk Tim Dev', body: 'Pastikan pola serupa tidak terulang di layanan lain.', checklistItems: [
          'Validasi hak akses objek di setiap endpoint API server',
          'Aktifkan HttpOnly, Secure, SameSite, dan header HSTS',
          'Catat temuan di log audit dan buat tes regresi otomatis',
          'Jangan publikasikan detail target sebelum izin disclosure resmi'
        ] },
        { tag: 'CATATAN ETIS', archetype: 'finding-quote', headline: 'Responsible Disclosure Menjaga Pengguna', body: canRevealPublicly ? 'Kasus ini telah diselesaikan dan disetujui untuk edukasi publik.' : 'Nama target, domain, dan IP disamarkan sepenuhnya demi keamanan.', quoteSource: 'CyberByte ID White-Hat Guideline' },
        { tag: 'TERAPKAN', archetype: 'cta', headline: 'Audit Endpoint Kritis Aplikasi Kamu', body: cta, highlight: '@cyberbyte.id' }
      ]
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}
