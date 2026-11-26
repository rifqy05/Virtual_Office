import { icon } from './icons.js';
import { escapeHtml } from './office.js';

// Client-side exact mirror of FIRST.org CVSS v3.1 Base Score formula for instant 0ms UI updates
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

export function renderBugBountyWorkbench(ctx) {
  const ws = ctx.bugBountyWorkspace || { programs: [], checklist: [] };
  const programs = ws.programs || [];
  const activeProgId = ctx.socSelectedProgramId || programs[0]?.id || '';
  const activeProg = programs.find((p) => p.id === activeProgId) || programs[0] || null;
  const r = ctx.socInspectResult || ctx.scanResult || null;
  const cvss = computeCvss31Local(ctx.socCvss);
  const sevTone =
    cvss.severity === 'Critical'
      ? '#EF4444'
      : cvss.severity === 'High'
      ? '#F97316'
      : cvss.severity === 'Medium'
      ? '#F59E0B'
      : '#28C78E';

  const checklist = ws.checklist || [];
  const passCount = checklist.filter((c) => c.status === 'pass').length;
  const findCount = checklist.filter((c) => c.status === 'finding').length;

  return `
    <section class="soc-workbench">
      <!-- Ethical & Scope Header -->
      <div class="soc-wb-head">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h2 class="panel-title" style="color:var(--soc-ink);margin:0;">${icon('shield')} Cyber SOC Bug Bounty &amp; White-Hat Workbench (YesWeHack • HackerOne • UMKM)</h2>
            <span class="pill-tag soc mono">Passive Posture • Anti-SSRF • Scope Guard</span>
          </div>
          <p style="margin:4px 0 0;font-size:12px;color:var(--soc-muted);">
            Alat kerja resmi <strong>Fajar &amp; Dimas</strong> untuk program berizin: manajemen Scope In/Out-of-Scope, inspeksi pasif (7 Header + CSP + Cookie + CORS + DNS SPF/DMARC + <span class="mono">security.txt</span>), kalkulator <strong>CVSS v3.1</strong>, checklist OWASP, serta ekspor <strong>PDF Laporan Audit / YesWeHack Markdown</strong> dalam 1 klik. <em>Tanpa eksploitasi otomatis atau fuzzing intrusif.</em>
          </p>
        </div>
        <button type="button" class="btn btn-soc btn-sm" data-toggle-add-program>
          ${ctx.socShowAddProgram ? 'Tutup Form Program' : '+ Tambah Program YesWeHack'}
        </button>
      </div>

      ${
        ctx.socShowAddProgram
          ? `
        <form class="soc-subcard" data-add-soc-program-form style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <label class="field-label" style="color:var(--soc-muted);">Platform</label>
            <select name="platform" class="select soc-input">
              <option value="YesWeHack">YesWeHack</option>
              <option value="HackerOne">HackerOne</option>
              <option value="Bugcrowd">Bugcrowd</option>
              <option value="Audit UMKM (CyberByte ID)">Audit UMKM (CyberByte ID)</option>
            </select>
          </div>
          <div>
            <label class="field-label" style="color:var(--soc-muted);">Nama Program / Klien Berizin</label>
            <input name="name" class="input soc-input" required placeholder="Mis. YesWeHack — Acme Fintech Web" />
          </div>
          <div>
            <label class="field-label" style="color:var(--soc-muted);">In-Scope Domains (pisah koma / baris)</label>
            <textarea name="inScope" class="textarea soc-input mono" style="min-height:54px;" placeholder="*.target.com, api.target.com" required></textarea>
          </div>
          <div>
            <label class="field-label" style="color:var(--soc-muted);">Out-of-Scope Domains (selalu diblokir)</label>
            <textarea name="outOfScope" class="textarea soc-input mono" style="min-height:54px;" placeholder="blog.target.com, status.target.com"></textarea>
          </div>
          <div>
            <label class="field-label" style="color:var(--soc-muted);">Rentang Bounty / Tarif Audit</label>
            <input name="bountyRange" class="input soc-input" placeholder="€100 – €3.000 / Paket Hardening Rp1,5jt" />
          </div>
          <div style="display:flex;align-items:flex-end;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary btn-sm">Simpan Program &amp; Aktifkan Scope Guard</button>
          </div>
        </form>
      `
          : ''
      }

      <!-- 2-Column Top Grid: Scope Guard + Passive Posture Inspector -->
      <div class="soc-wb-grid">
        <div class="soc-subcard">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
            <span class="soc-kicker">1. Program &amp; Scope Guard</span>
            <select class="select soc-input" style="width:auto;max-width:290px;height:34px;padding:4px 28px 4px 10px;font-size:11.5px;line-height:1.3;" data-select-soc-program aria-label="Pilih program Bug Bounty">
              ${programs.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === activeProg?.id ? 'selected' : ''}>${escapeHtml(p.platform)} — ${escapeHtml(p.name)}</option>`).join('')}
            </select>
          </div>

          ${
            activeProg
              ? `
            <div style="font-size:11.5px;color:var(--soc-muted);margin-bottom:8px;">
              <strong style="color:var(--soc-ink);">${escapeHtml(activeProg.bountyRange)}</strong> • ${escapeHtml(activeProg.safeHarbor)}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">
              <div>
                <div style="font-size:10.5px;font-weight:700;color:#28C78E;margin-bottom:3px;">IN-SCOPE (DIIZINKAN):</div>
                <div style="display:flex;flex-wrap:wrap;gap:5px;">
                  ${(activeProg.inScope || []).map((d) => `<span class="soc-scope-pill in mono">${escapeHtml(d)}</span>`).join('') || '<span style="font-size:11px;color:var(--soc-muted);">Belum diatur</span>'}
                </div>
              </div>
              <div>
                <div style="font-size:10.5px;font-weight:700;color:#FF8E77;margin-bottom:3px;">OUT-OF-SCOPE (DIBLOKIR OTOMATIS):</div>
                <div style="display:flex;flex-wrap:wrap;gap:5px;">
                  ${(activeProg.outOfScope || []).map((d) => `<span class="soc-scope-pill out mono">${escapeHtml(d)}</span>`).join('') || '<span style="font-size:11px;color:var(--soc-muted);">Tidak ada</span>'}
                </div>
              </div>
            </div>
          `
              : ''
          }

          <form data-soc-inspect-form style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input type="text" name="domain" class="input soc-input mono" style="flex:1;min-width:200px;" placeholder="Masukkan host In-Scope atau domain berizin tertulis..." value="" required />
              <button type="submit" class="btn btn-primary btn-sm" ${ctx.socInspecting ? 'disabled' : ''}>
                ${icon('bolt')} ${ctx.socInspecting ? 'Menginspeksi Pasif...' : 'Audit Pasif (1 Request)'}
              </button>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:#34D399;">
              <span><strong>Scope Guard WAJIB AKTIF (Server-Side):</strong> Hanya host In-Scope program aktif atau tercatat di Izin Tertulis Pemilik yang diizinkan.</span>
              <button type="button" class="btn btn-soc btn-sm" data-toggle-add-permission>${ctx.socShowAddPermission ? 'Tutup Izin Tertulis' : `+ Izin Tertulis (${(ws.authorizedPermissions || []).length})`}</button>
            </div>
          </form>

          ${
            ctx.socShowAddPermission
              ? `
            <form data-add-soc-permission-form style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.16);display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input name="domain" class="input soc-input mono" placeholder="Domain berizin (mis. lab.example.com)" required />
              <input name="ownerName" class="input soc-input" placeholder="Nama pemilik / organisasi pemberi izin" required />
              <input name="grantedDate" type="date" class="input soc-input mono" required />
              <input name="evidenceRef" class="input soc-input" placeholder="Bukti izin (nomor surat / tiket / email)" required />
              <div style="grid-column:1 / -1;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:11px;color:var(--soc-muted);">Izin tertulis tercatat di workspace &amp; diverifikasi di server sebelum request keluar.</span>
                <button type="submit" class="btn btn-sage btn-sm">Simpan Izin Tertulis</button>
              </div>
            </form>
            ${
              (ws.authorizedPermissions || []).length
                ? `
              <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;">
                ${(ws.authorizedPermissions || [])
                  .map(
                    (p) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px;padding:4px 8px;border-radius:6px;background:rgba(40,199,142,0.08);">
                    <span class="mono" style="color:#6EE7B7;">${escapeHtml(p.domain)} (${escapeHtml(p.ownerName)} • ${escapeHtml(p.grantedDate)} • ${escapeHtml(p.evidenceRef)})</span>
                    <button type="button" class="btn btn-ghost btn-sm" data-delete-soc-permission="${escapeHtml(p.id)}" title="Hapus izin">×</button>
                  </div>
                `
                  )
                  .join('')}
              </div>
            `
                : ''
            }
          `
              : ''
          }
        </div>

        <!-- Panel 2: Interactive CVSS v3.1 Severity Calculator -->
        <div class="soc-subcard">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
            <div>
              <span class="soc-kicker">2. Kalkulator CVSS v3.1 (YesWeHack Standard)</span>
              <div class="mono" style="font-size:10.5px;color:var(--soc-muted);margin-top:2px;">${escapeHtml(cvss.vector)}</div>
            </div>
            <div style="text-align:right;">
              <span class="mono" style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:13px;font-weight:900;background:${sevTone}22;color:${sevTone};border:1px solid ${sevTone}88;">
                ${cvss.score.toFixed(1)} • ${cvss.severity}
              </span>
            </div>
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
                      ${val}:${lbl.slice(0, 4)}
                    </button>
                  `
                    )
                    .join('')}
                </div>
              </div>
            `
            ).join('')}
          </div>

          <div style="margin-top:8px;display:flex;justify-content:flex-end;gap:6px;">
            <button type="button" class="btn btn-soc btn-sm" data-copy-text="${escapeHtml(`${cvss.vector} (${cvss.score.toFixed(1)} ${cvss.severity})`)}">${icon('copy')} Salin Vector CVSS</button>
          </div>
        </div>
      </div>

      ${
        r
          ? `
        <!-- Live Passive Inspection Results Matrix -->
        <div class="soc-subcard" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="mono" style="font-size:14px;font-weight:800;color:var(--soc-emerald);">${escapeHtml(r.hostname)}</span>
                <span class="pill-tag soc mono">HTTP ${r.httpStatus}</span>
                ${r.scopeCheck ? `<span class="soc-scope-pill ${r.scopeCheck.allowed ? 'in' : 'out'} mono">${escapeHtml(r.scopeCheck.status)}</span>` : ''}
                ${r.cspAudit ? `<span class="pill-tag soc mono">CSP: ${escapeHtml(r.cspAudit.grade)}</span>` : ''}
                ${r.dnsHygiene ? `<span class="pill-tag soc mono">DMARC: ${escapeHtml(r.dnsHygiene.dmarcPolicy)}</span>` : ''}
                ${r.assessable === false ? `<span class="soc-scope-pill out mono">TIDAK DAPAT DINILAI</span>` : ''}
              </div>
              <div style="font-size:11.5px;color:var(--soc-muted);margin-top:2px;">
                ${
                  r.assessable === false
                    ? `<strong style="color:#FDE68A;">Tidak dapat dinilai:</strong> ${escapeHtml(r.assessmentReason || 'Respons 403/429/WAF/Challenge')}`
                    : `Skor Header: <strong>${escapeHtml(r.grade)} (${r.score}/100)</strong> • ${r.missingCount} dari 6 header utama belum aktif • Diinspeksi pasif ${new Date(r.scannedAt).toLocaleTimeString('id-ID')}`
                }
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-export-soc-pdf ${ctx.socExportingPdf ? 'disabled' : ''}>
                ${icon('check')} ${ctx.socExportingPdf ? 'Mencetak PDF...' : 'Unduh Laporan Audit PDF'}
              </button>
              ${r.yesWeHackMarkdown ? `<button type="button" class="btn btn-soc btn-sm" data-copy-text="${escapeHtml(r.yesWeHackMarkdown)}">${icon('copy')} Salin Draft Laporan (.md)</button>` : ''}
            </div>
          </div>

          <div class="soc-wb-grid">
            <div style="display:flex;flex-direction:column;gap:5px;font-size:11.5px;">
              <div class="soc-kicker" style="margin-bottom:3px;">HTTP Security Headers</div>
              ${(r.checks || [])
                .map(
                  (c) => `
                <div style="display:flex;justify-content:space-between;gap:8px;padding:5px 8px;border-radius:6px;background:rgba(255,255,255,0.03);">
                  <span>${escapeHtml(c.label)}</span>
                  <span class="mono" style="color:${c.present ? '#28C78E' : '#FF8E77'};font-weight:700;">${c.present ? 'AKTIF' : 'KOSONG'}</span>
                </div>
              `
                )
                .join('')}
            </div>

            <div style="display:flex;flex-direction:column;gap:8px;font-size:11.5px;">
              <div>
                <div class="soc-kicker" style="margin-bottom:4px;">Deep Passive Audit (CSP • Cookie • CORS • DNS)</div>
                <ul class="soc-mini-list">
                  ${(r.cspAudit?.issues || []).map((x) => `<li><strong>CSP [${escapeHtml(x.level)}]:</strong> ${escapeHtml(x.msg)}</li>`).join('') || '<li>CSP: Tidak terdeteksi direktif berisiko pasif.</li>'}
                  ${(r.cookieAudit || []).map((c) => `<li><strong>Cookie <span class="mono">${escapeHtml(c.name)}</span>:</strong> ${c.issues.length ? escapeHtml(c.issues.join(', ')) : 'Flag aman (HttpOnly+Secure+SameSite)'}</li>`).join('') || '<li>Cookie: Tidak ada Set-Cookie pada beranda publik.</li>'}
                  ${r.dnsHygiene ? `<li><strong>DNS Email (${escapeHtml(r.dnsHygiene.apex)}):</strong> SPF ${r.dnsHygiene.spfPresent ? 'Aktif' : 'Kosong'} • DMARC ${escapeHtml(r.dnsHygiene.dmarcPolicy)}</li>` : ''}
                  ${r.corsAudit?.acao ? `<li><strong>CORS Pasif:</strong> ACAO=${escapeHtml(r.corsAudit.acao)} • ACAC=${escapeHtml(r.corsAudit.acac || 'unset')}</li>` : ''}
                </ul>
              </div>
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                  <span class="soc-kicker">Hardening Siap Pasang (Nginx)</span>
                  <button type="button" class="btn btn-soc btn-sm" data-copy-text="${escapeHtml(r.nginxSnippet || '')}">${icon('copy')} Salin Nginx</button>
                </div>
                <pre class="mono" style="margin:0;padding:8px 10px;border-radius:8px;background:#081017;color:var(--soc-emerald);font-size:10.5px;white-space:pre-wrap;">${escapeHtml(r.nginxSnippet || '')}</pre>
              </div>
            </div>
          </div>

          ${
            (r.triageAdvice || []).length
              ? `
            <div style="padding:9px 12px;border-radius:9px;background:rgba(245,158,11,0.10);border:1px solid rgba(245,158,11,0.34);font-size:11.5px;color:#FDE68A;">
              <strong>Saran Triage Bug Bounty (Anti-Duplicate / Anti-N/A):</strong>
              <ul style="margin:4px 0 0;padding-left:16px;">
                ${r.triageAdvice.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
              </ul>
            </div>
          `
              : ''
          }
        </div>
      `
          : ''
      }

      <!-- Bottom Grid: OWASP Defensive Checklist + YesWeHack Report Customizer -->
      <div class="soc-wb-grid">
        <div class="soc-subcard">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="soc-kicker">3. OWASP Defensive Audit Checklist</span>
            <span class="mono" style="font-size:11px;color:var(--soc-emerald);">${passCount} Pass • ${findCount} Temuan</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${checklist
              .map((c) => {
                const badgeCol = c.status === 'pass' ? '#28C78E' : c.status === 'finding' ? '#F97316' : '#94A3B8';
                const badgeTxt = c.status === 'pass' ? 'PASS' : c.status === 'finding' ? 'TEMUAN' : 'TODO';
                const nextStatus = c.status === 'todo' ? 'pass' : c.status === 'pass' ? 'finding' : 'todo';
                return `
                <button type="button" class="soc-check-row" data-soc-checklist-id="${escapeHtml(c.id)}" data-soc-checklist-next="${nextStatus}">
                  <div style="text-align:left;">
                    <div style="font-size:12px;font-weight:700;color:var(--soc-ink);">${escapeHtml(c.title)}</div>
                    <div style="font-size:11px;color:var(--soc-muted);">${escapeHtml(c.note)}</div>
                  </div>
                  <span class="mono" style="font-size:10px;font-weight:800;padding:3px 7px;border-radius:999px;border:1px solid ${badgeCol}66;color:${badgeCol};flex-shrink:0;">${badgeTxt}</span>
                </button>
              `;
              })
              .join('')}
          </div>
        </div>

        <div class="soc-subcard" style="display:flex;flex-direction:column;gap:8px;">
          <span class="soc-kicker">4. YesWeHack / Klien Disclosure Report Builder (PDF &amp; Markdown)</span>
          <input type="text" id="soc-rpt-title" class="input soc-input" placeholder="Judul Temuan (mis. Missing HSTS &amp; Weak CSP pada Subdomain Publik)" value="${escapeHtml(ctx.socReportDraft?.title || '')}" />
          <textarea id="soc-rpt-impact" class="textarea soc-input" style="min-height:62px;" placeholder="Ringkasan Dampak Keamanan &amp; Bisnis (yang terverifikasi secara sah pada akun uji)...">${escapeHtml(ctx.socReportDraft?.impact || '')}</textarea>
          <textarea id="soc-rpt-steps" class="textarea soc-input mono" style="min-height:66px;" placeholder="Langkah Verifikasi Aman / Observasi (1. Buka URL berizin... 2. Amati respons header/konfigurasi...)">${escapeHtml(ctx.socReportDraft?.steps || '')}</textarea>
          <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
            <button type="button" class="btn btn-soc btn-sm" data-copy-soc-report-md>${icon('copy')} Salin Markdown YesWeHack</button>
            <button type="button" class="btn btn-primary btn-sm" data-export-soc-pdf ${ctx.socExportingPdf ? 'disabled' : ''}>
              ${icon('check')} ${ctx.socExportingPdf ? 'Mencetak PDF...' : 'Ekspor PDF Laporan Resmi'}
            </button>
          </div>
        </div>
      </div>
    </section>
  `;
}
