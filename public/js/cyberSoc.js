/**
 * Cyber SOC: Bug Bounty & Lab Notebook (Fase 5 — Dense Analyst Layout).
 * Strictly preserves Fase 0.5 server-side Scope Guard & Anti-SSRF guardrails.
 */
import { icon } from './icons.js';
import { escapeHtml } from './office.js';

function roundup1(x) {
  const i = Math.round(x * 100000);
  if (i % 10000 === 0) return i / 100000.0;
  return (Math.floor(i / 10000) + 1) / 10.0;
}

export function computeCvss31Local(m = {}) {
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
  let score = 0;
  if (impact > 0) {
    score = S === 'U' ? roundup1(Math.min(impact + exploitability, 10)) : roundup1(Math.min(1.08 * (impact + exploitability), 10));
  }
  const severity = score >= 9.0 ? 'Critical' : score >= 7.0 ? 'High' : score >= 4.0 ? 'Medium' : score > 0 ? 'Low' : 'None';
  const vector = `CVSS:3.1/AV:${AV}/AC:${AC}/PR:${PR}/UI:${UI}/S:${S}/C:${C}/I:${I}/A:${A}`;
  return { score: Number(score.toFixed(1)), severity, vector, metrics: { AV, AC, PR, UI, S, C, I, A } };
}

const CVSS_GROUPS = [
  { key: 'AV', label: 'Attack Vector', opts: [['N', 'Network'], ['A', 'Adjacent'], ['L', 'Local'], ['P', 'Physical']] },
  { key: 'AC', label: 'Complexity', opts: [['L', 'Low'], ['H', 'High']] },
  { key: 'PR', label: 'Privileges', opts: [['N', 'None'], ['L', 'Low'], ['H', 'High']] },
  { key: 'UI', label: 'User Inter.', opts: [['N', 'None'], ['R', 'Required']] },
  { key: 'S',  label: 'Scope', opts: [['U', 'Unchanged'], ['C', 'Changed']] },
  { key: 'C',  label: 'Confidentiality', opts: [['N', 'None'], ['L', 'Low'], ['H', 'High']] },
  { key: 'I',  label: 'Integrity', opts: [['N', 'None'], ['L', 'Low'], ['H', 'High']] },
  { key: 'A',  label: 'Availability', opts: [['N', 'None'], ['L', 'Low'], ['H', 'High']] }
];

const FINDING_STATUSES = ['draf', 'validasi', 'dilaporkan', 'triase', 'duplikat', 'diterima', 'dibayar', 'ditolak'];

function fmtRp(n) {
  return `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
}

function statusColor(st) {
  if (st === 'dibayar' || st === 'diterima') return '#2EC48E';
  if (st === 'dilaporkan' || st === 'triase' || st === 'validasi') return '#E5A93B';
  if (st === 'ditolak' || st === 'duplikat') return '#E05252';
  return '#96AAB9';
}

export function renderBugBountyWorkbench(ctx) {
  const ws = ctx.bugBountyWorkspace || { programs: [], assets: [], findings: [], reconNotes: [], labLogs: [], targetChecklists: {}, authorizedPermissions: [] };
  const programs = ws.programs || [];
  const activeProgId = ctx.socSelectedProgramId || programs[0]?.id || '';
  const activeProg = programs.find((p) => p.id === activeProgId) || programs[0] || null;
  const subTab = ctx.socSubTab || 'inspector';
  const r = ctx.socInspectResult || ctx.scanResult || null;
  const cvss = computeCvss31Local(ctx.socCvss);
  const sevTone = cvss.severity === 'Critical' ? '#E05252' : cvss.severity === 'High' ? '#E58A35' : cvss.severity === 'Medium' ? '#E5B841' : '#2EC48E';

  const findings = ws.findings || [];
  const progFindings = activeProg ? findings.filter((f) => f.programId === activeProg.id) : findings;
  const openFindings = findings.filter((f) => ['draf', 'validasi', 'dilaporkan', 'triase'].includes(f.status));
  const assets = (ws.assets || []).filter((a) => !activeProg || a.programId === activeProg.id);
  const reconNotes = (ws.reconNotes || []).filter((n) => !activeProg || n.programId === activeProg.id);
  const labLogs = ws.labLogs || [];
  const wstgList = (activeProg && ws.targetChecklists?.[activeProg.id]) || ws.checklist || [];
  const wstgDone = wstgList.filter((x) => ['pass', 'finding', 'na'].includes(x.status)).length;
  const wstgPct = wstgList.length ? Math.round((wstgDone / wstgList.length) * 100) : 0;

  const totalPayout = findings.reduce((s, f) => s + (Number(f.payoutIdr) || 0), 0);
  const totalHours = findings.reduce((s, f) => s + (Number(f.hoursSpent) || 0), 0) + labLogs.reduce((s, l) => s + (Number(l.durationMin) || 0) / 60, 0);
  const auditEntries = (ctx.socAuditLog || []).slice(0, 12);

  return `
    <section class="soc-workbench soc-analyst-notebook">
      <!-- Top Analyst Header & Program Selector -->
      <div class="soc-wb-head">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h2 class="panel-title" style="color:var(--div-ink);margin:0;">${icon('shield')} Bug Bounty &amp; Lab Notebook</h2>
            <span class="pill-tag soc mono">Scope Guard Wajib Aktif</span>
            <span class="pill-tag mono">Anti-SSRF + Audit Log</span>
          </div>
          <p style="margin:4px 0 0;font-size:12px;color:var(--div-muted);">
            Catatan kerja nyata Fajar &amp; Dimas: Program berizin, inventaris aset, pipeline temuan (draf sampai dibayar), OWASP WSTG per target, inspektor pasif 1 request, dan log latihan lab.
          </p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <select class="select soc-input" style="max-width:100%;width:min(390px,100%);height:34px;font-size:12px;" data-select-soc-program aria-label="Pilih program aktif">
            ${programs.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === activeProg?.id ? 'selected' : ''}>${escapeHtml(p.platform)}: ${escapeHtml(p.name)}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-primary btn-sm" data-toggle-add-program>
            ${ctx.socShowAddProgram ? 'Tutup Form' : '+ Program Baru'}
          </button>
        </div>
      </div>

      <!-- Dense Analyst KPI Strip (Tabular Numbers) -->
      <div class="soc-kpi-strip">
        <div class="soc-kpi-cell">
          <span class="soc-kpi-k">Temuan Terbuka</span>
          <strong class="soc-kpi-v mono">${openFindings.length} / ${findings.length}</strong>
        </div>
        <div class="soc-kpi-cell">
          <span class="soc-kpi-k">Progres WSTG Target</span>
          <strong class="soc-kpi-v mono">${wstgPct}% (${wstgDone}/${wstgList.length})</strong>
        </div>
        <div class="soc-kpi-cell">
          <span class="soc-kpi-k">Aset &amp; Catatan Recon</span>
          <strong class="soc-kpi-v mono">${assets.length} aset • ${reconNotes.length} catatan</strong>
        </div>
        <div class="soc-kpi-cell">
          <span class="soc-kpi-k">Jam Riset &amp; Lab</span>
          <strong class="soc-kpi-v mono">${totalHours.toFixed(1)} jam</strong>
        </div>
        <div class="soc-kpi-cell">
          <span class="soc-kpi-k">Total Payout Bounty</span>
          <strong class="soc-kpi-v mono" style="color:var(--div-accent);">${fmtRp(totalPayout)}</strong>
        </div>
      </div>

      ${
        ctx.socShowAddProgram
          ? `
        <form class="soc-subcard" data-add-soc-program-form style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <label class="field-label">Platform</label>
            <select name="platform" class="select soc-input">
              <option value="YesWeHack">YesWeHack</option>
              <option value="HackerOne">HackerOne</option>
              <option value="Bugcrowd">Bugcrowd</option>
              <option value="Program Sendiri">Program Sendiri / VDP</option>
            </select>
          </div>
          <div>
            <label class="field-label">Nama Program Berizin</label>
            <input name="name" class="input soc-input" required placeholder="Mis. YesWeHack Acme Fintech" />
          </div>
          <div>
            <label class="field-label">In-Scope (pisah koma / baris)</label>
            <textarea name="inScope" class="textarea soc-input mono" style="min-height:54px;" placeholder="*.target.com, api.target.com" required></textarea>
          </div>
          <div>
            <label class="field-label">Out-of-Scope (selalu diblokir)</label>
            <textarea name="outOfScope" class="textarea soc-input mono" style="min-height:54px;" placeholder="blog.target.com, status.target.com"></textarea>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <div style="flex:1;">
              <label class="field-label">Rate Limit (detik/host)</label>
              <input name="rateLimitSec" type="number" min="5" value="15" class="input soc-input mono" />
            </div>
            <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;margin-top:18px;color:var(--div-ink);">
              <input type="checkbox" name="noAutomation" /> Tolak Otomasi (noAutomation)
            </label>
          </div>
          <div style="display:flex;align-items:flex-end;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary btn-sm">Simpan Program &amp; Aktifkan Scope Guard</button>
          </div>
        </form>
      `
          : ''
      }

      <!-- Analyst Sub-Navigation -->
      <div class="soc-subtabs" role="tablist" aria-label="Ruang kerja Cyber SOC">
        <button type="button" class="soc-subtab ${subTab === 'inspector' ? 'active' : ''}" data-soc-subtab="inspector">1. Inspektor Pasif, Scope &amp; Audit Log</button>
        <button type="button" class="soc-subtab ${subTab === 'findings' ? 'active' : ''}" data-soc-subtab="findings">2. Temuan (${findings.length}), Laporan &amp; Konten</button>
        <button type="button" class="soc-subtab ${subTab === 'wstg' ? 'active' : ''}" data-soc-subtab="wstg">3. Aset (${assets.length}), Recon &amp; WSTG (${wstgPct}%)</button>
        <button type="button" class="soc-subtab ${subTab === 'labs' ? 'active' : ''}" data-soc-subtab="labs">4. Lab &amp; CTF Log (${labLogs.length})</button>
      </div>

      ${
        subTab === 'inspector'
          ? `
        <div class="soc-wb-grid">
          <div class="soc-subcard">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;">
              <span class="soc-kicker">Scope Guard Server-Side (Wajib Aktif)</span>
              <button type="button" class="btn btn-soc btn-sm" data-toggle-add-permission>${ctx.socShowAddPermission ? 'Tutup' : `+ Izin Tertulis (${(ws.authorizedPermissions || []).length})`}</button>
            </div>
            ${
              activeProg
                ? `
              <div style="font-size:11.5px;color:var(--div-muted);margin-bottom:8px;">
                <strong style="color:var(--div-ink);">${escapeHtml(activeProg.name)}</strong> • Rate limit <span class="mono">${activeProg.rateLimitSec || 15}s</span> ${activeProg.noAutomation ? '• <strong style="color:#E05252;">noAutomation AKTIF</strong>' : ''}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">
                <span class="mono" style="font-size:10px;color:#2EC48E;font-weight:700;">IN:</span>
                ${(activeProg.inScope || []).map((d) => `<span class="soc-scope-pill in mono">${escapeHtml(d)}</span>`).join('')}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;">
                <span class="mono" style="font-size:10px;color:#E05252;font-weight:700;">OUT:</span>
                ${(activeProg.outOfScope || []).map((d) => `<span class="soc-scope-pill out mono">${escapeHtml(d)}</span>`).join('') || '<span style="font-size:11px;color:var(--div-muted);">Kosong</span>'}
              </div>
            `
                : ''
            }

            <form data-soc-inspect-form style="display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <input type="text" name="domain" class="input soc-input mono" style="flex:1;min-width:200px;" placeholder="Host In-Scope atau domain berizin tertulis..." value="" required />
                <button type="submit" class="btn btn-primary btn-sm" ${ctx.socInspecting ? 'disabled' : ''}>
                  ${icon('bolt')} ${ctx.socInspecting ? 'Memeriksa...' : 'Audit Pasif (1 GET)'}
                </button>
              </div>
              <div style="font-size:11px;color:var(--div-muted);">Anti-SSRF memblokir IP privat/loopback/metadata dan memvalidasi ulang redirect. Respons 403/429/WAF berstatus "tidak dapat dinilai".</div>
            </form>

            ${
              ctx.socShowAddPermission
                ? `
              <form data-add-soc-permission-form style="margin-top:10px;padding-top:10px;border-top:1px solid var(--div-border);display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <input name="domain" class="input soc-input mono" placeholder="Domain berizin (mis. lab.example.com)" required />
                <input name="ownerName" class="input soc-input" placeholder="Nama pemilik / organisasi" required />
                <input name="grantedDate" type="date" class="input soc-input mono" required />
                <input name="evidenceRef" class="input soc-input" placeholder="Nomor surat / tiket / email izin" required />
                <div style="grid-column:1 / -1;display:flex;justify-content:flex-end;">
                  <button type="submit" class="btn btn-primary btn-sm">Simpan Izin Tertulis</button>
                </div>
              </form>
              ${(ws.authorizedPermissions || [])
                .map(
                  (p) => `
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;padding:4px 8px;margin-top:4px;background:var(--bg-inset);border:1px solid var(--div-border);">
                  <span class="mono">${escapeHtml(p.domain)} (${escapeHtml(p.ownerName)} • ${escapeHtml(p.grantedDate)} • ${escapeHtml(p.evidenceRef)})</span>
                  <button type="button" class="btn btn-ghost btn-sm" data-delete-soc-permission="${escapeHtml(p.id)}">×</button>
                </div>
              `
                )
                .join('')}
            `
                : ''
            }
          </div>

          <!-- CVSS v3.1 FIRST Standard -->
          <div class="soc-subcard">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <div>
                <span class="soc-kicker">Kalkulator CVSS v3.1 (FIRST.org)</span>
                <div class="mono" style="font-size:10.5px;color:var(--div-muted);margin-top:2px;">${escapeHtml(cvss.vector)}</div>
              </div>
              <span class="mono" style="padding:4px 10px;border-radius:4px;font-size:13px;font-weight:700;border:1px solid ${sevTone};color:${sevTone};">
                ${cvss.score.toFixed(1)} ${cvss.severity}
              </span>
            </div>
            <div class="cvss-grid">
              ${CVSS_GROUPS.map(
                (g) => `
                <div class="cvss-row">
                  <span class="cvss-lbl">${g.label}</span>
                  <div class="cvss-btns">
                    ${g.opts
                      .map(
                        ([val, lbl]) => `
                      <button type="button" class="cvss-btn ${cvss.metrics[g.key] === val ? 'active' : ''}" data-cvss-key="${g.key}" data-cvss-val="${val}" title="${lbl}">
                        ${val} · ${lbl}
                      </button>
                    `
                      )
                      .join('')}
                  </div>
                </div>
              `
              ).join('')}
            </div>
            <div style="margin-top:8px;display:flex;justify-content:flex-end;">
              <button type="button" class="btn btn-soc btn-sm" data-copy-text="${escapeHtml(`${cvss.vector} (${cvss.score.toFixed(1)} ${cvss.severity})`)}">${icon('copy')} Salin Vector</button>
            </div>
          </div>
        </div>

        ${
          r
            ? `
          <div class="soc-subcard">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
              <div>
                <span class="mono" style="font-size:14px;font-weight:700;color:var(--div-accent);">${escapeHtml(r.hostname)}</span>
                <span class="pill-tag mono">HTTP ${r.httpStatus}</span>
                ${r.assessable === false ? `<span class="soc-scope-pill out mono">TIDAK DAPAT DINILAI</span>` : `<span class="pill-tag sage mono">Skor ${escapeHtml(r.grade)} (${r.score}/100)</span>`}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" data-export-soc-pdf ${ctx.socExportingPdf ? 'disabled' : ''}>${ctx.socExportingPdf ? 'Mencetak...' : 'Unduh PDF'}</button>
                ${r.evidenceBundle?.evidenceMarkdown ? `<button type="button" class="btn btn-soc btn-sm" data-copy-text="${escapeHtml(r.evidenceBundle.evidenceMarkdown)}">Salin Bukti HTTP</button>` : ''}
                ${r.evidenceBundle?.curlReadOnlyCmd ? `<button type="button" class="btn btn-ghost btn-sm mono" data-copy-text="${escapeHtml(r.evidenceBundle.curlReadOnlyCmd)}">Salin curl -sSI</button>` : ''}
                ${r.yesWeHackMarkdown ? `<button type="button" class="btn btn-soc btn-sm" data-copy-text="${escapeHtml(r.yesWeHackMarkdown)}">Salin Markdown</button>` : ''}
              </div>
            </div>
            ${
              r.assessable === false
                ? `<div style="font-size:12px;color:#F2C166;">${escapeHtml(r.assessmentReason || 'Respons 403/429/WAF/Challenge tidak dapat dinilai.')}</div>`
                : `
              <div class="soc-wb-grid">
                <div style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;">
                  ${(r.checks || []).map((c) => `<div style="display:flex;justify-content:space-between;padding:4px 8px;background:var(--bg-inset);"><span>${escapeHtml(c.label)}</span><span class="mono" style="color:${c.present ? '#2EC48E' : '#E05252'};">${c.present ? 'AKTIF' : 'KOSONG'}</span></div>`).join('')}
                </div>
                <pre class="mono" style="margin:0;padding:10px;background:var(--bg-inset);color:var(--div-accent);font-size:11px;white-space:pre-wrap;border:1px solid var(--div-border);">${escapeHtml(r.nginxSnippet || '')}</pre>
              </div>
            `
            }
          </div>
        `
            : ''
        }

        <!-- Live Append-Only Server Audit Log -->
        <div class="soc-subcard">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="soc-kicker">Log Audit Request Server (Append-Only JSONL)</span>
            <button type="button" class="btn btn-ghost btn-sm" data-refresh-soc-audit-log>Muat Ulang Log</button>
          </div>
          ${
            auditEntries.length
              ? `
            <div style="overflow-x:auto;">
              <table class="soc-dense-table mono">
                <thead><tr><th>Waktu</th><th>Keputusan</th><th>Host / Input</th><th>Status</th><th>Alasan</th></tr></thead>
                <tbody>
                  ${auditEntries
                    .map(
                      (e) => `
                    <tr>
                      <td>${new Date(e.ts).toLocaleTimeString('id-ID')}</td>
                      <td style="color:${e.decision === 'ALLOWED' ? '#2EC48E' : '#E05252'};font-weight:700;">${escapeHtml(e.decision)}</td>
                      <td>${escapeHtml(e.hostname || e.rawInput || '-')}</td>
                      <td>${escapeHtml(e.httpStatus ?? e.assessmentStatus ?? '-')}</td>
                      <td style="font-family:var(--font-body);color:var(--div-muted);" title="${escapeHtml(String(e.reason || '').replace(/\u2014/g, '-'))}">${escapeHtml(String(e.reason || '').replace(/\u2014/g, '-').slice(0, 110))}${String(e.reason || '').length > 110 ? '...' : ''}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `
              : `<div style="font-size:12px;color:var(--div-muted);">Belum ada request inspeksi tercatat di data/soc-audit-log.jsonl.</div>`
          }
        </div>
      `
          : subTab === 'findings'
          ? `
        <div class="soc-wb-grid">
          <!-- Add Finding Form -->
          <form class="soc-subcard" data-add-soc-finding-form style="display:flex;flex-direction:column;gap:8px;">
            <span class="soc-kicker">Catat Temuan Baru (CVSS Otomatis dari Kalkulator: ${cvss.score.toFixed(1)} ${cvss.severity})</span>
            <input name="title" class="input soc-input" required placeholder="Judul temuan (mis. IDOR pada endpoint profil akun uji)" />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input name="targetHost" class="input soc-input mono" placeholder="Host target (mis. api.example.com)" />
              <select name="status" class="select soc-input">
                ${FINDING_STATUSES.map((st) => `<option value="${st}">Status: ${st}</option>`).join('')}
              </select>
            </div>
            <textarea name="impact" class="textarea soc-input" style="min-height:58px;" placeholder="Dampak keamanan terverifikasi..." required></textarea>
            <textarea name="reproductionSteps" class="textarea soc-input mono" style="min-height:60px;" placeholder="Langkah reproduksi aman (1. ... 2. ...)"></textarea>
            <textarea name="evidenceNotes" class="textarea soc-input" style="min-height:44px;" placeholder="Catatan lokasi bukti lokal (folder tangkapan layar / HAR lokal)"></textarea>
            <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center;">
              <input name="hoursSpent" type="number" step="0.5" min="0" class="input soc-input mono" placeholder="Jam riset (mis. 2.5)" />
              <input name="payoutIdr" type="number" min="0" class="input soc-input mono" placeholder="Payout Rp (jika dibayar)" />
              <label style="font-size:11px;display:flex;align-items:center;gap:5px;color:var(--div-muted);">
                <input type="checkbox" name="disclosureAllowed" /> Izin Disclosure Publik
              </label>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Simpan Temuan ke Notebook</button>
          </form>

          <!-- Findings Pipeline & Sanitized Content Bridge -->
          <div class="soc-subcard" style="display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="soc-kicker">Daftar Temuan (${progFindings.length} di program ini • ${findings.length} total)</span>
              <span class="mono" style="font-size:11px;color:var(--div-muted);">Jadikan Konten otomatis menyamarkan target</span>
            </div>
            ${
              findings.length
                ? findings
                    .map((f) => {
                      const hasEv = Boolean(
                        String(f.evidenceNotes || '').includes('[VERIFIED HTTP EVIDENCE') ||
                        /(?:HTTP\/\d|HTTP\s+[1-5]\d\d|curl\s+-|strict-transport-security|set-cookie|har\b|screenshot|tangkapan layar)/i.test(`${f.evidenceNotes || ''} ${f.reproductionSteps || ''}`) ||
                        (String(f.evidenceNotes || '').trim().length >= 28 && String(f.reproductionSteps || '').trim().length >= 20)
                      );
                      return `
                  <div class="soc-finding-card">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
                      <div>
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                          <span style="font-weight:700;font-size:13px;color:var(--div-ink);">${escapeHtml(f.title)}</span>
                          <span class="mono" style="font-size:10px;font-weight:700;padding:2px 6px;border-radius:3px;border:1px solid ${hasEv ? '#2EC48E' : '#E5A93B'};color:${hasEv ? '#2EC48E' : '#E5A93B'};" title="${hasEv ? 'Memenuhi Verification Gate (ada bukti konkret)' : 'Verification Gate: lampirkan bukti HTTP/konfigurasi nyata sebelum melapor'}">${hasEv ? 'BUKTI TERVERIFIKASI' : 'BUTUH BUKTI NYATA'}</span>
                        </div>
                        <div class="mono" style="font-size:11px;color:var(--div-muted);margin-top:2px;">
                          ${escapeHtml(f.targetHost || 'target-belum-diisi')} • CVSS ${f.cvss?.score ?? '-'} (${escapeHtml(f.cvss?.severity || '-')}) • ${f.hoursSpent || 0} jam ${f.payoutIdr ? `• ${fmtRp(f.payoutIdr)}` : ''}
                        </div>
                      </div>
                      <select class="select soc-input mono" style="width:auto;height:28px;font-size:11px;color:${statusColor(f.status)};" data-change-finding-status="${escapeHtml(f.id)}" aria-label="Status temuan">
                        ${FINDING_STATUSES.map((st) => `<option value="${st}" ${f.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                      </select>
                    </div>
                    <div style="font-size:12px;color:var(--div-muted);margin:6px 0;">${escapeHtml(f.impact)}</div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                      <button type="button" class="btn btn-soc btn-sm" data-copy-finding-report="${escapeHtml(f.id)}" data-platform="YesWeHack">Salin YesWeHack</button>
                      <button type="button" class="btn btn-soc btn-sm" data-copy-finding-report="${escapeHtml(f.id)}" data-platform="HackerOne">HackerOne</button>
                      <button type="button" class="btn btn-soc btn-sm" data-copy-finding-report="${escapeHtml(f.id)}" data-platform="Bugcrowd">Bugcrowd</button>
                      <button type="button" class="btn btn-soc btn-sm" data-copy-finding-report="${escapeHtml(f.id)}" data-platform="Program Sendiri">Program Sendiri</button>
                      <button type="button" class="btn btn-primary btn-sm" data-finding-to-content="${escapeHtml(f.id)}" title="Buat draf Sosmed tersanitasi (masuk antrean Butuh Lu, tidak pernah auto-publish)">Jadikan Konten</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-delete-finding="${escapeHtml(f.id)}" title="Hapus temuan">Hapus</button>
                    </div>
                    ${
                      (f.timeline || []).length
                        ? `<div class="mono" style="font-size:10px;color:var(--div-muted);margin-top:6px;">Timeline terakhir: ${escapeHtml(f.timeline[0].event)} (${new Date(f.timeline[0].ts).toLocaleDateString('id-ID')})</div>`
                        : ''
                    }
                  </div>
                `;
                    })
                    .join('')
                : `<div class="empty-state">Belum ada temuan tercatat. Tambahkan temuan pertama di form sebelah kiri.</div>`
            }
          </div>
        </div>
      `
          : subTab === 'wstg'
          ? `
        <div class="soc-wb-grid">
          <div style="display:flex;flex-direction:column;gap:12px;">
            <!-- Assets Inventory -->
            <div class="soc-subcard">
              <span class="soc-kicker">Inventaris Aset Target (${assets.length})</span>
              <form data-add-soc-asset-form style="display:grid;grid-template-columns:1fr auto 1fr auto;gap:6px;margin:8px 0;">
                <input name="host" class="input soc-input mono" placeholder="api.example.com" required />
                <select name="assetType" class="select soc-input" style="width:auto;"><option value="web">web</option><option value="api">api</option><option value="subdomain">sub</option><option value="mobile">mobile</option></select>
                <input name="techStack" class="input soc-input" placeholder="Stack (Nginx, Node)" />
                <button type="submit" class="btn btn-primary btn-sm">+ Aset</button>
              </form>
              ${
                assets.length
                  ? assets
                      .map(
                        (a) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 8px;border-bottom:1px solid var(--div-border);font-size:12px;">
                      <div><strong class="mono">${escapeHtml(a.host)}</strong> <span class="pill-tag mono" style="font-size:10px;">${escapeHtml(a.assetType)}</span> <span style="color:var(--div-muted);">${escapeHtml(a.techStack)}</span></div>
                      <button type="button" class="btn btn-ghost btn-sm" data-delete-soc-asset="${escapeHtml(a.id)}">×</button>
                    </div>
                  `
                      )
                      .join('')
                  : `<div style="font-size:12px;color:var(--div-muted);">Belum ada aset dicatat untuk program ini.</div>`
              }
            </div>

            <!-- Recon Notes -->
            <div class="soc-subcard">
              <span class="soc-kicker">Catatan Recon (${reconNotes.length})</span>
              <form data-add-soc-recon-form style="display:flex;flex-direction:column;gap:6px;margin:8px 0;">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <input name="host" class="input soc-input mono" placeholder="Host terkait" />
                  <input name="category" class="input soc-input" placeholder="Kategori (Auth, API, CSP)" />
                </div>
                <textarea name="body" class="textarea soc-input" style="min-height:54px;" placeholder="Catatan arsitektur, alur auth, endpoint penting..." required></textarea>
                <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-end;">Simpan Catatan Recon</button>
              </form>
              ${reconNotes
                .map(
                  (n) => `
                <div style="padding:7px 9px;border:1px solid var(--div-border);background:var(--bg-inset);margin-top:6px;">
                  <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--div-muted);">
                    <span class="mono">${escapeHtml(n.host || 'umum')} • ${escapeHtml(n.category)}</span>
                    <button type="button" class="btn btn-ghost btn-sm" data-delete-soc-recon="${escapeHtml(n.id)}">×</button>
                  </div>
                  <div style="font-size:12px;margin-top:3px;">${escapeHtml(n.body)}</div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <!-- OWASP WSTG Per-Target Checklist with Progress Bar -->
          <div class="soc-subcard">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span class="soc-kicker">OWASP WSTG Checklist per Target</span>
              <span class="mono" style="font-size:12px;color:var(--div-accent);font-weight:700;">${wstgPct}% selesai</span>
            </div>
            <div class="wstg-progress-track"><div class="wstg-progress-fill" style="width:${wstgPct}%;"></div></div>
            <div style="display:flex;flex-direction:column;gap:5px;margin-top:10px;">
              ${wstgList
                .map((c) => {
                  const col = c.status === 'pass' ? '#2EC48E' : c.status === 'finding' ? '#E05252' : '#96AAB9';
                  const lbl = c.status === 'pass' ? 'PASS' : c.status === 'finding' ? 'TEMUAN' : 'TODO';
                  return `
                  <button type="button" class="soc-check-row" data-wstg-toggle="${escapeHtml(c.id)}">
                    <div style="text-align:left;">
                      <div style="font-size:12px;font-weight:700;color:var(--div-ink);"><span class="mono" style="color:var(--div-accent);">${escapeHtml(c.id)}</span> ${escapeHtml(c.title)}</div>
                      <div style="font-size:11px;color:var(--div-muted);">${escapeHtml(c.note)}</div>
                    </div>
                    <span class="mono" style="font-size:10px;font-weight:700;padding:2px 7px;border:1px solid ${col};color:${col};border-radius:3px;">${lbl}</span>
                  </button>
                `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `
          : `
        <!-- Lab & CTF Study Log -->
        <div class="soc-wb-grid">
          <form class="soc-subcard" data-add-soc-lab-form style="display:flex;flex-direction:column;gap:8px;">
            <span class="soc-kicker">Catat Sesi Latihan Lab / CTF</span>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <select name="platform" class="select soc-input">
                <option value="PortSwigger">PortSwigger Web Security Academy</option>
                <option value="TryHackMe">TryHackMe</option>
                <option value="HackTheBox">HackTheBox</option>
                <option value="Local Lab">Local Lab (OWASP Juice Shop / DVWA)</option>
              </select>
              <input name="durationMin" type="number" min="5" value="45" class="input soc-input mono" placeholder="Durasi (menit)" />
            </div>
            <input name="roomName" class="input soc-input" required placeholder="Nama lab / room (mis. Access Control Lab 03)" />
            <input name="technique" class="input soc-input" placeholder="Fokus teknik (mis. IDOR, CORS, JWT, CSRF)" />
            <textarea name="lessonsLearned" class="textarea soc-input" style="min-height:66px;" placeholder="Pelajaran utama yang bisa diterapkan pada audit nyata..."></textarea>
            <button type="submit" class="btn btn-primary btn-sm">Simpan Log Lab</button>
          </form>

          <div class="soc-subcard">
            <span class="soc-kicker">Riwayat Lab &amp; CTF (${labLogs.length} sesi)</span>
            ${
              labLogs.length
                ? labLogs
                    .map(
                      (l) => `
                  <div style="padding:8px 10px;border:1px solid var(--div-border);background:var(--bg-inset);margin-top:8px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <div>
                        <strong style="font-size:12.5px;">${escapeHtml(l.roomName)}</strong>
                        <span class="pill-tag mono" style="font-size:10px;margin-left:6px;">${escapeHtml(l.platform)} • ${l.durationMin} mnt</span>
                      </div>
                      <button type="button" class="btn btn-ghost btn-sm" data-delete-soc-lab="${escapeHtml(l.id)}">×</button>
                    </div>
                    <div class="mono" style="font-size:11px;color:var(--div-accent);margin-top:3px;">${escapeHtml(l.technique)} • ${escapeHtml(l.date)}</div>
                    <div style="font-size:12px;color:var(--div-muted);margin-top:4px;">${escapeHtml(l.lessonsLearned)}</div>
                  </div>
                `
                    )
                    .join('')
                : `<div class="empty-state" style="margin-top:8px;">Belum ada sesi lab/CTF dicatat. Mulai catat latihan PortSwigger, HTB, atau THM di kiri.</div>`
            }
          </div>
        </div>
      `
      }
    </section>
  `;
}
