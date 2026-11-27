import { icon } from './icons.js';
import { escapeHtml, renderInspectorHtml, renderKantorTab, renderOfficeStageHtml } from './office.js';
import { officeEngine } from './officeEngine.js';
import { renderHitlWorkspace } from './hitl.js';
import { cgiStudio3d } from './cgiStudio3d.js';
import { renderBugBountyWorkbench, computeCvss31Local } from './cyberSoc.js';
import { renderCrmWorkspace } from './crmPanel.js';
import { renderSosmedComposerPanel } from './sosmedStudio.js';
import { groupQueueByDivision, formatRelativeAgeId, getItemTimestampMs, classifyRamStatus } from './queueHelpers.js';

const ctx = {
  tab: 'ringkasan',
  brands: {},
  rooms: [],
  divisions: [],
  employees: [],
  studioCat: { name: 'Mochi', avatar: '/assets/avatars/mochi.png', waypoints: [{ x: 71.5, y: 88.5, room: 'lounge', bubble: 'Mrrr...' }] },
  employeeStates: {},
  state: { items: [], calendar: [], activityLog: [], officeMode: 'siang' },
  memories: {},
  workers: [],
  autopilot: { enabled: true, intervalMinutes: 60, running: false, lastSummary: 'Siap meriset pengetahuan umum & tren sosmed otomatis ke antrean Butuh Lu.' },
  telemetry: { freeGB: 0, totalGB: 0, usedPct: 0, activeWorkers: 0, workingEmployees: 0 },
  lastHeartbeatMs: Date.now(),
  wsConnected: false,
  officeMode: 'siang',
  roomFilter: 'all',
  brandFilter: 'all',
  hitlStatusFilter: 'butuh-lu',
  selectedEmployeeId: 'nadia',
  selectedItemId: null,
  renderingItemId: null,
  opuscar: { installed: false, count: 0, featured: [], styles: [] },
  curatedSkills: { totalCuratedSkills: 0, groups: [] },
  jobSummary: { counts: {}, activeJobs: [], waitingApproval: [], recentJobs: [], resources: null },
  handoffs: [],
  knowledgeCount: 0,
  selectedOpuscarStyle: 'iso-infographic',
  selectedOpuscarSpec: null,
  renderingOpuscarId: null,
  scanResult: null,
  scanningHeaders: false,
  bugBountyWorkspace: { programs: [], assets: [], findings: [], reconNotes: [], labLogs: [], targetChecklists: {}, checklist: [], reports: [] },
  socAuditLog: [],
  socSubTab: 'inspector',
  socSelectedProgramId: null,
  socShowAddProgram: false,
  socShowAddPermission: false,
  socInspectResult: null,
  socInspecting: false,
  socExportingPdf: false,
  socCvss: { AV: 'N', AC: 'L', PR: 'N', UI: 'R', S: 'U', C: 'L', I: 'L', A: 'N' },
  socReportDraft: { title: '', impact: '', steps: '' },
  crm: { leads: [], digitalProducts: [], metrics: { totalLeads: 0, activeCount: 0, wonCount: 0, pipelineIdr: 0, wonIdr: 0 } },
  ledger: null,
  cuanSubTab: 'buku-kas',
  crmShowAddLead: false,
  itemKeyframesMap: {},
  uploadingKeyframesId: null,
  inlineEditItemId: null,
  showVideoSafeZone: false,
  sosmedStudioMode: 'compose',
  sosmedComposerOpen: true,
  sosmedPreviewMode: 'grid',
  sosmedCopyTab: 'ig',
  sosmedSwipeIdx: 0,
  sosmedComposing: false,
  repurposingAnimId: null,
  readyUploadPacks: [],
  showcaseMode: false,
  lightbox: { itemId: null, index: 0 }
};

let ws = null;
const mainEl = document.getElementById('main-content');
const params = new URLSearchParams(location.search);
if (params.get('tab')) ctx.tab = params.get('tab');
if (params.get('mode')) ctx.officeMode = params.get('mode');
if (params.get('room')) ctx.roomFilter = params.get('room');
if (params.get('item')) ctx.selectedItemId = params.get('item');
if (params.get('status')) ctx.hitlStatusFilter = params.get('status');

function showToast(msg, type = 'default') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function isUserTyping() {
  const el = document.activeElement;
  return Boolean(el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

function updateTopTelemetry() {
  const t = ctx.telemetry;
  const ramEl = document.getElementById('ram-value');
  const ramPill = document.getElementById('ram-pill');
  const actEl = document.getElementById('active-count');
  const dotEl = document.getElementById('active-dot');
  const wsLabel = document.getElementById('ws-label');
  const wsPill = document.getElementById('ws-pill');

  if (ramEl && t.totalGB) {
    const ramSt = classifyRamStatus(t.freeGB, t.totalGB);
    ramEl.textContent = `${t.freeGB.toFixed(1)} / ${t.totalGB.toFixed(0)} GB`;
    if (ramPill) {
      ramPill.classList.toggle('ram-warn', ramSt.level === 'warn');
      ramPill.classList.toggle('ram-danger', ramSt.level === 'danger');
      ramPill.title = `RAM bebas: ${t.freeGB.toFixed(1)} GB dari ${t.totalGB.toFixed(0)} GB (${ramSt.freePct}% • ${ramSt.label}). Amber <25%, Merah <12%.`;
    }
  }
  const workingCount = officeEngine.initialized
    ? officeEngine.getActiveDeskCount()
    : Object.values(ctx.employeeStates).filter((s) => s.status === 'working').length;
  if (actEl) actEl.textContent = `${workingCount}/10 Meja`;
  if (dotEl) dotEl.classList.toggle('busy', workingCount > 0);

  if (wsLabel) {
    if (ctx.wsConnected) {
      const ageSec = Math.max(0, Math.floor((Date.now() - (ctx.lastHeartbeatMs || Date.now())) / 1000));
      wsLabel.textContent = ageSec <= 2 ? 'Live • baru' : `Live • ${ageSec}d lalu`;
      if (wsPill) wsPill.title = `WebSocket aktif • Heartbeat terakhir ${ageSec} detik lalu`;
    } else {
      wsLabel.textContent = 'Terputus';
      if (wsPill) wsPill.title = 'Koneksi WebSocket sedang menyambung ulang...';
    }
  }

  if (officeEngine.initialized) {
    const sc = officeEngine.getStatusCounts();
    const wEl = document.querySelector('[data-vl-working]');
    const wtEl = document.querySelector('[data-vl-waiting]');
    const cEl = document.querySelector('[data-vl-chill]');
    if (wEl) wEl.textContent = String(sc.working);
    if (wtEl) wtEl.textContent = String(sc.waiting);
    if (cEl) cEl.textContent = String(sc.chill);
  }

  // Sync roster chips dynamically without wiping the running 60fps stage
  document.querySelectorAll('[data-roster-state]').forEach((el) => {
    const id = el.dataset.rosterState;
    const snap = officeEngine.getActorSnapshot(id);
    if (!snap) return;
    const badge = snap.liveJob
      ? 'LIVE'
      : snap.serverWorking
      ? 'AGY'
      : snap.attentionState === 'failed'
      ? 'ERR'
      : snap.attentionState === 'approval'
      ? 'HITL'
      : snap.activity === 'masjid'
      ? 'MASJID'
      : snap.activity === 'swim'
      ? 'RENANG'
      : snap.activity === 'nap'
      ? 'TIDUR'
      : snap.activity === 'billiard'
      ? 'BILIAR'
      : snap.activity === 'coffee'
      ? 'NGOPI'
      : snap.activity === 'walking'
      ? 'JALAN'
      : snap.isWorking
      ? 'SIM'
      : 'SANTAI';
    el.textContent = badge;
    el.style.color =
      snap.attentionState === 'failed'
        ? '#C44536'
        : snap.attentionState === 'approval'
        ? '#B4691E'
        : snap.activity === 'masjid'
        ? '#1F6F50'
        : snap.activity === 'swim'
        ? '#0284C7'
        : snap.isWorking
        ? '#2D6A54'
        : '#7C7165';
    const chip = el.closest('.roster-chip');
    if (chip) {
      chip.classList.toggle('working', snap.isWorking);
      chip.classList.toggle('selected', id === ctx.selectedEmployeeId);
    }
  });

  const catLabels = { sosmed: 'Sosmed', animasi: 'Animasi AI', cuan: 'Cuan & Bisnis', cyber: 'Cyber SOC' };
  for (const cat of Object.keys(catLabels)) {
    const count = (ctx.state.items || []).filter((i) => i.category === cat && i.status === 'butuh-lu').length;
    const badge = document.getElementById(`badge-${cat}`);
    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('zero', count === 0);
      badge.title = `${count} item berstatus Butuh Lu menunggu keputusanmu di tab ${catLabels[cat]}`;
    }
  }
}

function refreshInspectorOnly() {
  const mount = document.getElementById('office-inspector-mount');
  if (!mount || isUserTyping()) return;
  mount.innerHTML = renderInspectorHtml(ctx);
}

function mountLiveOfficeIfVisible() {
  const shell = document.getElementById('office-shell-main') || document.getElementById('office-shell-compact');
  if (shell) {
    officeEngine.mount(shell, {
      compact: ctx.tab === 'ringkasan',
      roomFilter: ctx.tab === 'ringkasan' ? 'all' : ctx.roomFilter,
      selectedEmployeeId: ctx.selectedEmployeeId
    });
  } else {
    officeEngine.stop();
  }
}

function renderLiveHeaderScannerWidget() {
  const r = ctx.scanResult;
  return `
    <section class="scanner-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <h2 class="panel-title" style="color:var(--soc-ink);">${icon('shield')} Live Micro-Tool: Passive Security Header Checker + Auto-Outreach (Kirana • Fajar • Arif)</h2>
          <div style="font-size:12px;color:var(--soc-muted);margin-top:2px;">Pindai header HTTP publik (white-hat pasif, anti-SSRF memblokir IP internal) → langsung dapat skor A–F, potongan Nginx, &amp; pesan WhatsApp personal siap kirim ke prospek UMKM.</div>
        </div>
        <span class="pill-tag soc">Anti-SSRF Aktif</span>
      </div>
      <form class="scanner-form" data-header-scan-form>
        <input type="text" name="domain" class="input mono" placeholder="Masukkan host In-Scope atau domain dengan izin tertulis..." value="" required />
        <button type="submit" class="btn btn-primary" ${ctx.scanningHeaders ? 'disabled' : ''}>
          ${icon('bolt')} ${ctx.scanningHeaders ? 'Memindai Pasif...' : 'Cek Header Pasif (Berizin)'}
        </button>
      </form>
      ${
        r
          ? `
        <div class="scanner-grid">
          <div style="background:var(--soc-surface);border:1px solid var(--soc-border);border-radius:11px;padding:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <div>
                <div class="mono" style="font-size:13px;font-weight:700;color:var(--soc-emerald);">${escapeHtml(r.hostname)} (HTTP ${r.httpStatus})</div>
                <div style="font-size:11.5px;color:var(--soc-muted);">${r.assessable === false ? escapeHtml(r.assessmentReason || 'Tidak dapat dinilai') : `${r.missingCount} dari 6 header keamanan utama belum aktif`}</div>
              </div>
              <span class="pill-tag soc mono" style="font-size:14px;font-weight:800;">${r.assessable === false ? 'Tidak dapat dinilai' : `Skor ${escapeHtml(r.grade)} (${r.score}/100)`}</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:5px;font-size:11.5px;">
              ${(r.checks || [])
                .map(
                  (c) => `
                <div style="display:flex;justify-content:space-between;gap:8px;padding:4px 7px;border-radius:6px;background:rgba(255,255,255,0.03);">
                  <span>${escapeHtml(c.label)}</span>
                  <span class="mono" style="color:${c.present ? '#28C78E' : '#FF8E77'};font-weight:700;">${c.present ? 'ADA' : 'KOSONG'}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="background:var(--soc-surface);border:1px solid var(--soc-border);border-radius:11px;padding:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
                <span style="font-size:12px;font-weight:700;color:var(--soc-ink);">Laporan &amp; Hardening Berizin (Fajar)</span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm" data-export-soc-pdf ${ctx.socExportingPdf ? 'disabled' : ''}>${icon('check')} Unduh Laporan Audit PDF</button>
                </div>
              </div>
              <div style="font-size:12px;color:var(--soc-muted);line-height:1.5;">Scope Guard aktif di sisi server. Hanya host In-Scope program aktif atau berizin tertulis pemilik yang dapat diinspeksi.</div>
            </div>

            <div style="background:var(--soc-surface);border:1px solid var(--soc-border);border-radius:11px;padding:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span style="font-size:12px;font-weight:700;color:var(--soc-ink);">Potongan Perbaikan Nginx (Fajar)</span>
                <button type="button" class="btn btn-soc btn-sm" data-copy-text="${escapeHtml(r.nginxSnippet)}">${icon('copy')} Salin Config</button>
              </div>
              <pre class="mono" style="margin:0;font-size:10.5px;color:var(--soc-emerald);white-space:pre-wrap;">${escapeHtml(r.nginxSnippet)}</pre>
            </div>
          </div>
        </div>
      `
          : ''
      }
    </section>
  `;
}

function renderAutopilotBar() {
  const ap = ctx.autopilot || {};
  const packs = ctx.readyUploadPacks || [];
  const dur = Number(ap.targetDurationSec || 60) >= 50 ? 60 : 30;
  const quota = Number(ap.dailyQuota || 1);
  const doneToday = Number(ap.completedToday || 0);
  const cap = Number(ap.maxQueueCap || 6);
  const sched = ap.scheduleHour || '08:00';
  return `
    <section class="autopilot-bar daily-auto-panel">
      <div class="autopilot-info" style="flex:1;min-width:260px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="panel-title">Otomatisasi 95%: Riset -> Video ${dur}d -> Carousel 7 PNG -> siap-upload</span>
          <span class="pill-tag ${ap.running ? 'terracotta' : ap.enabled ? 'sage' : ''} mono">
            ${ap.running ? 'Sedang Jalan...' : `Kuota ${doneToday}/${quota} hari ini`}
          </span>
          <span class="pill-tag mono" title="Status guard RAM dan batas antrean Butuh Lu">${escapeHtml(ap.guardStatus || 'SIAP JALAN')}</span>
        </div>
        <div style="font-size:12px;color:var(--ink-secondary);margin-top:3px;">${escapeHtml(ap.lastSummary || 'Setiap paket harian otomatis menghasilkan MP4 lulus QA, Carousel 7 slide bermedia frame asli, 3 Hook A/B/C, link UTM Tab Cuan, dan .ZIP ke D:\\ai-studio-hq\\siap-upload\\ lalu berhenti rapi di Butuh Lu.')}</div>
        ${
          packs.length
            ? `<div class="mono" style="font-size:11px;color:var(--div-muted);margin-top:5px;">Folder siap-upload: <strong>${packs.length} paket .ZIP</strong> terbaru (${escapeHtml(packs[0].date)} • ${escapeHtml(packs[0].filename)})</div>`
            : `<div class="mono" style="font-size:11px;color:var(--div-muted);margin-top:5px;">Target folder ekspor otomatis: D:\\ai-studio-hq\\siap-upload\\YYYY-MM-DD\\</div>`
        }
      </div>

      <div class="autopilot-controls" style="display:flex;flex-direction:column;gap:8px;align-items:flex-end;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:flex-end;">
          <input
            type="text"
            id="autopilot-topic-input"
            class="input"
            style="width:210px;height:34px;font-size:12px;"
            placeholder="Topik opsional (kosong = riset otomatis)..."
          />
          <select id="autopilot-dur-select" class="select" style="width:auto;height:34px;font-size:12px;" aria-label="Durasi video otomatis">
            <option value="60" ${dur === 60 ? 'selected' : ''}>Durasi: 60d (1 Menit)</option>
            <option value="30" ${dur === 30 ? 'selected' : ''}>Durasi: 30d (Cepat)</option>
          </select>
          <button type="button" class="btn btn-primary btn-sm" data-run-daily-now title="Jalankan 1 paket penuh: Riset -> Video -> QA -> Repurpose Carousel -> 7 PNG -> UTM -> .ZIP siap-upload">
            ${icon('bolt')} Jalankan 1 Paket Lengkap
          </button>
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:flex-end;font-size:11.5px;">
          <label class="mono" style="display:inline-flex;align-items:center;gap:4px;">
            Kuota/hr:
            <select id="ap-quota-sel" class="select" style="width:54px;height:28px;font-size:11.5px;padding:0 6px;">
              ${[1, 2, 3].map((n) => `<option value="${n}" ${quota === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </label>
          <label class="mono" style="display:inline-flex;align-items:center;gap:4px;">
            Jam:
            <input type="time" id="ap-hour-inp" class="input mono" style="width:94px;height:28px;font-size:11.5px;padding:0 6px;" value="${escapeHtml(sched)}" />
          </label>
          <label class="mono" style="display:inline-flex;align-items:center;gap:4px;">
            Cap antrean:
            <select id="ap-cap-sel" class="select" style="width:58px;height:28px;font-size:11.5px;padding:0 6px;">
              ${[4, 6, 10, 15].map((n) => `<option value="${n}" ${cap === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="btn btn-secondary btn-sm" data-save-daily-autopilot>Simpan Jadwal</button>
          <button type="button" class="btn ${ap.enabled ? 'btn-sage' : 'btn-ghost'} btn-sm" data-toggle-autopilot>
            ${ap.enabled ? 'Jadwal Harian: ON' : 'Jadwal Harian: OFF'}
          </button>
        </div>
      </div>
    </section>
  `;
}

function renderObservabilityPanel() {
  const js = ctx.jobSummary || {};
  const res = js.resources || { freeRamMB: 0, activeHeavy: 0, activeLight: 0, limits: { heavyMax: 1, lightMax: 2, minHeavyFreeRamMB: 900 } };
  const recentJobs = (js.recentJobs || []).slice(0, 8);
  const handoffs = (ctx.handoffs || []).slice(0, 5);
  const skillsTotal = ctx.curatedSkills?.totalCuratedSkills || 0;

  const statusTone = (st) =>
    st === 'COMPLETED' ? 'sage' : st === 'FAILED' ? 'terracotta' : st === 'WAITING_APPROVAL' ? 'terracotta' : 'soc';

  const jobRows = recentJobs.length
    ? recentJobs
        .map(
          (j) => `
      <tr>
        <td class="mono" style="font-size:11px;font-weight:700;">${escapeHtml(j.job_id.slice(0, 14))}</td>
        <td>
          <div style="font-weight:700;font-size:12px;">${escapeHtml(j.description.slice(0, 56))}</div>
          <div style="font-size:11px;color:var(--ink-muted);">${escapeHtml(j.employee_id)} • ${escapeHtml(j.stage || j.job_type)} ${j.defer_reason ? `• ⚠ ${escapeHtml(j.defer_reason)}` : ''}</div>
        </td>
        <td><span class="pill-tag ${statusTone(j.status)} mono" style="font-size:10px;">${escapeHtml(j.status)}</span></td>
        <td class="mono" style="font-size:11px;">${j.retry_count}/${j.max_retries}</td>
        <td class="mono" style="font-size:11px;">${j.duration_ms ? `${(j.duration_ms / 1000).toFixed(1)}s` : '-'}</td>
        <td style="text-align:right;white-space:nowrap;">
          ${j.status === 'FAILED' ? `<button type="button" class="btn btn-secondary btn-sm" data-retry-job="${j.job_id}">Retry</button>` : ''}
          ${['PENDING', 'RETRYING'].includes(j.status) ? `<button type="button" class="btn btn-ghost btn-sm" data-cancel-job="${j.job_id}">Batal</button>` : ''}
        </td>
      </tr>
    `
        )
        .join('')
    : `<tr><td colspan="6" style="text-align:center;color:var(--ink-muted);padding:16px;">Belum ada job di SQLite Queue. Klik "Pipeline Penuh" di atas untuk memulai alur otonom nyata!</td></tr>`;

  return `
    <div class="panel" style="overflow:hidden;">
      <div style="padding:14px 16px;border-bottom:1px solid var(--border-oak);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <h2 class="panel-title">Observability: Persistent SQLite Job Queue &amp; Resource Guard</h2>
          <div style="font-size:11.5px;color:var(--ink-secondary);margin-top:2px;">
            Heavy: <strong class="mono">${res.activeHeavy}/${res.limits?.heavyMax ?? 1}</strong> • Light: <strong class="mono">${res.activeLight}/${res.limits?.lightMax ?? 2}</strong> • RAM Floor Heavy: <strong class="mono">${res.limits?.minHeavyFreeRamMB ?? 900} MB</strong> (Bebas: <strong class="mono">${res.freeRamMB || 0} MB</strong>)
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="pill-tag sage mono">KB Terverifikasi: ${ctx.knowledgeCount || 0}</span>
          <span class="pill-tag mono">Skill MIT: ${skillsTotal} + Opuscar 99</span>
          <span class="pill-tag terracotta mono">Handoff: ${handoffs.length}</span>
        </div>
      </div>
      <div style="overflow-x:auto;">
        <table class="division-table">
          <thead>
            <tr>
              <th>Job ID</th>
              <th>Tahapan &amp; Pemilik</th>
              <th>Status</th>
              <th>Retry</th>
              <th>Durasi</th>
              <th></th>
            </tr>
          </thead>
          <tbody>${jobRows}</tbody>
        </table>
      </div>
      ${
        handoffs.length
          ? `
        <div style="padding:10px 16px;border-top:1px solid var(--border-oak);background:var(--bg-inset);display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <span style="font-size:11px;font-weight:700;color:var(--ink-secondary);">Handoff SQLite Terakhir:</span>
          ${handoffs
            .slice(0, 3)
            .map(
              (h) => `<span class="pill-tag mono" style="font-size:10.5px;">${escapeHtml(h.from_employee)} → ${escapeHtml(h.to_employee)}: ${escapeHtml(h.packet_label)}</span>`
            )
            .join('')}
        </div>
      `
          : ''
      }
    </div>
  `;
}

function renderRingkasanTab() {
  const items = ctx.state.items || [];
  const butuhLu = items.filter((i) => i.status === 'butuh-lu');
  const groupedQueue = groupQueueByDivision(butuhLu, ctx.divisions, Date.now());
  const terjadwal = (ctx.state.calendar || []).filter((c) => c.status === 'terjadwal').length;
  const workingNow = officeEngine.initialized ? officeEngine.getActiveDeskCount() : 0;
  const totalRules = Object.values(ctx.memories || {}).reduce((acc, m) => acc + (m.rules?.length || 0), 0);
  const ramSt = classifyRamStatus(ctx.telemetry.freeGB, ctx.telemetry.totalGB);

  const groupedQueueHtml = groupedQueue.length
    ? groupedQueue
        .map(
          (grp) => `
        <div class="action-queue-group">
          <div class="aq-group-head">
            <span class="aq-group-title">${escapeHtml(grp.divisionName)}</span>
            <span class="mono aq-group-count">${grp.items.length} item</span>
          </div>
          <div class="aq-group-list">
            ${grp.items
              .map((item) => {
                const emp = ctx.employees.find((e) => e.id === item.ownerId) || ctx.employees[0];
                const brand = ctx.brands[item.brandId] || ctx.brands.aicraft;
                const ageStr = formatRelativeAgeId(getItemTimestampMs(item, Date.now()));
                const thumbUrl =
                  item.category === 'animasi'
                    ? (item.opuscarFilm?.posterUrl || item.carousel?.slides?.[0]?.url || null)
                    : (item.carousel?.slides?.[0]?.url || item.opuscarFilm?.posterUrl || null);
                const durationOrMeta = item.opuscarFilm?.durationSec
                  ? `${item.opuscarFilm.durationSec}d • 9:16`
                  : item.carousel?.slides?.length
                  ? `${item.carousel.slides.length} slide PNG`
                  : item.animationPack?.duration || item.format;
                const prio = String(item.priority || 'P2').toUpperCase();
                return `
                  <article class="action-queue-card">
                    <div class="aq-card-main">
                      ${
                        thumbUrl
                          ? `<img class="aq-thumb" src="${thumbUrl}" alt="${escapeHtml(item.title)}" />`
                          : `<div class="aq-thumb aq-thumb-meta mono">${escapeHtml(prio)}</div>`
                      }
                      <div class="aq-card-body">
                        <div class="aq-card-meta">
                          <span class="aq-prio aq-prio-${prio.toLowerCase()} mono">${escapeHtml(prio)}</span>
                          <span style="color:${brand.theme.accent};font-weight:700;">${escapeHtml(brand.name)}</span>
                          <span class="mono">${escapeHtml(durationOrMeta)}</span>
                          <span class="mono aq-age">${escapeHtml(ageStr)}</span>
                        </div>
                        <button type="button" class="aq-title-btn" data-jump-item="${item.id}" data-jump-cat="${item.category}">
                          ${escapeHtml(item.title)}
                        </button>
                        <div class="aq-owner">Oleh <strong>${escapeHtml(emp.name)}</strong> • ${escapeHtml(item.platform)}</div>
                      </div>
                    </div>
                    <div class="aq-actions">
                      <button type="button" class="btn btn-sage btn-sm" data-quick-approve="${item.id}">Setujui</button>
                      <button type="button" class="btn btn-secondary btn-sm" data-quick-revise="${item.id}" data-jump-cat="${item.category}">Revisi</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-quick-reject="${item.id}">Tolak</button>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        </div>
      `
        )
        .join('')
    : `<div class="empty-state">Semua antrean Butuh Lu sudah bersih. Tidak ada item yang menunggu keputusanmu.</div>`;

  const divRows = ctx.divisions
    .map((div) => {
      const members = div.members.map((id) => ctx.employees.find((e) => e.id === id)).filter(Boolean);
      const anyWorking = members.some((m) => officeEngine.getActorSnapshot(m.id)?.isWorking);
      const divItems = items.filter((i) => i.divisionId === div.id);
      const pending = divItems.filter((i) => i.status === 'butuh-lu').length;
      const memCount = ctx.memories[div.id]?.rules?.length || 0;
      return `
        <tr>
          <td>
            <div style="font-weight:700;color:var(--ink-primary);">${escapeHtml(div.name)}</div>
            <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHtml(div.revenueRole)}</div>
          </td>
          <td>
            <div class="avatar-stack">
              ${members.map((m) => `<img class="mini-ava" src="${m.avatar}" alt="${escapeHtml(m.name)}" title="${escapeHtml(m.name)}" />`).join('')}
              <span style="font-weight:600;">${members.map((m) => m.name).join(' & ')}</span>
            </div>
          </td>
          <td>
            <span class="pill-tag ${anyWorking ? 'sage' : ''}">${anyWorking ? 'Aktif di Meja' : 'Santai'}</span>
          </td>
          <td class="mono" style="white-space:nowrap;">${pending} butuh lu</td>
          <td class="mono" style="white-space:nowrap;">${memCount} aturan</td>
          <td style="text-align:right;">
            <button type="button" class="btn btn-secondary btn-sm" data-goto-tab="${div.tab}">Buka</button>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="section-header">
      <div>
        <h1 class="page-title">Ringkasan Keputusan &amp; Studio</h1>
        <p class="page-sub">Antrean aksi "Butuh Lu" diurutkan berdasarkan prioritas dan umur agar keputusan cepat beres, didampingi pantauan Kantor Live.</p>
      </div>
      <div class="toolbar-group">
        <button type="button" class="btn btn-secondary" data-trigger-handoff>${icon('send')} Demo Handoff</button>
        <button type="button" class="btn btn-primary" data-goto-tab="kantor">Buka Kantor Penuh</button>
      </div>
    </div>

    ${renderAutopilotBar()}

    <div class="summary-strip">
      <div class="metric-cell">
        <div>
          <div class="metric-label">Butuh Keputusanmu</div>
          <div class="metric-num mono">${butuhLu.length}</div>
          <div class="metric-sub">Tersebar di ${groupedQueue.length} divisi</div>
        </div>
      </div>
      <div class="metric-cell">
        <div>
          <div class="metric-label">Agen Aktif di Meja</div>
          <div class="metric-num mono">${workingNow}/10</div>
          <div class="metric-sub">Sinkron dengan job backend</div>
        </div>
      </div>
      <div class="metric-cell">
        <div>
          <div class="metric-label">Kalender 7 Hari</div>
          <div class="metric-num mono">${(ctx.state.calendar || []).length}</div>
          <div class="metric-sub">${terjadwal} slot sudah disetujui</div>
        </div>
      </div>
      <div class="metric-cell ${ramSt.level === 'danger' ? 'metric-danger' : ramSt.level === 'warn' ? 'metric-warn' : ''}">
        <div>
          <div class="metric-label">RAM Bebas (${ramSt.label})</div>
          <div class="metric-num mono">${ctx.telemetry.freeGB ? `${ctx.telemetry.freeGB.toFixed(1)} GB` : '-- GB'}</div>
          <div class="metric-sub">${totalRules} aturan memori di Drive D:</div>
        </div>
      </div>
    </div>

    <div class="overview-grid overview-action-first">
      <section class="panel aq-dominant-panel">
        <div class="aq-panel-head">
          <div>
            <h2 class="panel-title" style="margin:0;">Antrean Aksi "Butuh Lu"</h2>
            <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">Urutan prioritas (P0 ke P3) lalu item terlama lebih dulu. Setujui, revisi, atau tolak langsung dari sini.</div>
          </div>
          <span class="pill-tag terracotta mono">${butuhLu.length} menunggu</span>
        </div>
        <div class="aq-groups-wrap">
          ${groupedQueueHtml}
        </div>
      </section>

      <div class="overview-companion-col">
        ${renderOfficeStageHtml(ctx, { compact: true })}
        ${renderObservabilityPanel()}
      </div>
    </div>

    <div class="panel" style="overflow:hidden;margin-top:16px;">
      <div style="padding:14px 16px;border-bottom:1px solid var(--border-oak);display:flex;justify-content:space-between;align-items:center;">
        <h2 class="panel-title">Status 7 Divisi (Drive D:\\ai-studio-hq)</h2>
        <span class="mono" style="font-size:11.5px;color:var(--ink-muted);">6 Tab Kerja • 10 Agen</span>
      </div>
      <div style="overflow-x:auto;">
        <table class="division-table">
          <thead>
            <tr>
              <th>Divisi</th>
              <th>Agen</th>
              <th>Posisi</th>
              <th>Antrean</th>
              <th>Memori</th>
              <th></th>
            </tr>
          </thead>
          <tbody>${divRows}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderCurrentView() {
  document.documentElement.dataset.division = ctx.tab;
  document.body.dataset.division = ctx.tab;
  mainEl.dataset.division = ctx.tab;
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === ctx.tab);
  });

  if (ctx.tab === 'ringkasan') {
    mainEl.innerHTML = renderRingkasanTab();
  } else if (ctx.tab === 'kantor') {
    mainEl.innerHTML = renderKantorTab(ctx);
  } else if (ctx.tab === 'sosmed') {
    mainEl.innerHTML =
      renderSosmedComposerPanel(ctx) +
      renderHitlWorkspace(ctx, {
        category: 'sosmed',
        title: 'Sosmed & Kalender Tayang 7 Hari',
        subtitle: 'Content Studio 3 brand (CyberByte ID, AI Craft Studio, Personal Rifqy): buat brief baru, repurpose frame video Animasi AI, pilih Hook A/B/C, preview IG/Thread, dan unduh .ZIP.',
        showCalendar: true
      });
  } else if (ctx.tab === 'animasi') {
    mainEl.innerHTML =
      renderAutopilotBar() +
      renderHitlWorkspace(ctx, {
        category: 'animasi',
        title: 'Animasi AI Studio: Screening Room 9:16',
        subtitle: 'Raka meriset mekanisme sains, sejarah, ekologi, dan kearifan lokal. Tiara merender video 24 fps deterministik dengan QA motion energy anti-tipu.',
        showCalendar: false
      });
  } else if (ctx.tab === 'cuan') {
    mainEl.innerHTML =
      renderCrmWorkspace(ctx) +
      renderHitlWorkspace(ctx, {
        category: 'cuan',
        title: 'Cuan & Bisnis: Buku Kas, Produk Digital & Lead',
        subtitle: 'Pembukuan jujur tanpa angka demo palsu, atribusi UTM per konten, produk digital Lynk.id/Gumroad, dan lead berbasis izin.',
        showCalendar: false
      });
  } else if (ctx.tab === 'cyber') {
    mainEl.innerHTML =
      renderBugBountyWorkbench(ctx) +
      renderHitlWorkspace(ctx, {
        category: 'cyber',
        title: 'Cyber Security SOC: Bug Bounty & Lab Notebook',
        subtitle: 'Program berizin, Scope Guard wajib aktif, inspeksi header pasif anti-SSRF, kalkulator CVSS v3.1, catatan lab, dan ekspor laporan resmi.',
        showCalendar: false
      });
  }

  mountLiveOfficeIfVisible();
  const animaticMount = document.getElementById('animatic-mount');
  if (animaticMount && ctx.tab === 'animasi') {
    const animItems = (ctx.state.items || []).filter((i) => i.category === 'animasi');
    const filtered = animItems.filter((i) => ctx.hitlStatusFilter === 'all' || i.status === ctx.hitlStatusFilter);
    const activeAnim = filtered.find((i) => i.id === ctx.selectedItemId) || filtered[0] || animItems[0];
    const initShot = Number(params.get('shot') || 0);
    const modeOverride = params.get('vmode') || null;
    if (activeAnim) {
      cgiStudio3d.mount(animaticMount, activeAnim, initShot, modeOverride);
      if (ctx.itemKeyframesMap[activeAnim.id] === undefined) {
        ctx.itemKeyframesMap[activeAnim.id] = [];
        api(`/api/items/${encodeURIComponent(activeAnim.id)}/keyframes`)
          .then((r) => {
            if (r.ok) {
              ctx.itemKeyframesMap[activeAnim.id] = r.keyframes || [];
              if (!isUserTyping() && ctx.tab === 'animasi') renderCurrentView();
            }
          })
          .catch(() => {});
      }
    }
  } else {
    cgiStudio3d.destroyRenderer();
  }
  updateTopTelemetry();
}

function renderCurrentViewSafe() {
  if (isUserTyping()) return;
  if (ctx.tab === 'kantor') {
    // Keep the 60fps stage running seamlessly; only refresh the side inspector!
    refreshInspectorOnly();
    updateTopTelemetry();
    return;
  }
  renderCurrentView();
}

function applyModeClassInPlace(mode) {
  const cam = document.querySelector('[data-office-camera]');
  if (cam) {
    cam.classList.remove('mode-siang', 'mode-senja', 'mode-malam');
    cam.classList.add(`mode-${mode}`);
  }
  document.querySelectorAll('[data-office-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.officeMode === mode);
  });
  if (mode === 'senja' || mode === 'malam') {
    officeEngine.triggerPrayerTimeRotation(mode);
  }
}

function applyRoomFilterInPlace(roomId) {
  const cam = document.querySelector('[data-office-camera]');
  if (cam) {
    const room = ctx.rooms.find((r) => r.id === roomId);
    if (!room || !room.focusBox) {
      cam.style.transform = 'scale(1) translate(0%, 0%)';
    } else {
      const tx = (50 - room.focusBox.x) * 0.72;
      const ty = (50 - room.focusBox.y) * 0.72;
      cam.style.transform = `scale(${room.focusBox.scale}) translate(${tx.toFixed(1)}%, ${ty.toFixed(1)}%)`;
    }
  }
  document.querySelectorAll('[data-room-filter]').forEach((b) => {
    b.classList.toggle('active', b.dataset.roomFilter === roomId);
  });
  officeEngine.updateViewPrefs({ roomFilter: roomId });
}

function openLightbox(itemId, slideIdx) {
  const item = ctx.state.items.find((i) => i.id === itemId);
  const slides = item?.carousel?.slides || [];
  if (!slides.length) return;
  const safeIdx = ((slideIdx % slides.length) + slides.length) % slides.length;
  ctx.lightbox = { itemId, index: safeIdx };
  const sl = slides[safeIdx];
  document.getElementById('lightbox-title').textContent = `Slide 0${sl.index} / 0${slides.length} : ${sl.headline}`;
  document.getElementById('lightbox-img').src = sl.url;
  const dl = document.getElementById('lightbox-download');
  dl.href = sl.url;
  dl.download = `${item.id}-slide-0${sl.index}.png`;
  document.getElementById('lightbox').classList.remove('hidden');
}

function closeLightbox() {
  document.getElementById('lightbox').classList.add('hidden');
}

// Persist modular layout & custom props cleanly to D:\ai-studio-hq-app\data\office-layout.json
officeEngine.onLayoutChange = (layoutPayload) => {
  api('/api/office/layout', { method: 'POST', body: JSON.stringify(layoutPayload) }).catch(() => {});
};

// Log live autonomous handoff events cleanly into the activity feed
officeEngine.onAutonomousEvent = (ev) => {
  ctx.state.activityLog = ctx.state.activityLog || [];
  ctx.state.activityLog.unshift({
    id: `auto-${Date.now()}`,
    ts: new Date().toISOString(),
    source: 'agentic',
    title: `Handoff ${ev.from} → ${ev.to} (${ev.packet})`,
    detail: ev.line
  });
  if (ctx.state.activityLog.length > 40) ctx.state.activityLog.pop();
  const feedEl = document.getElementById('live-activity-feed');
  if (feedEl) {
    const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const row = document.createElement('div');
    row.className = 'feed-item';
    row.innerHTML = `<div class="feed-item-top"><span class="feed-item-title">${escapeHtml(`Handoff ${ev.from} → ${ev.to} (${ev.packet})`)}</span><span class="feed-item-time">${timeStr}</span></div><div class="feed-item-detail">${escapeHtml(ev.line)}</div>`;
    feedEl.prepend(row);
    while (feedEl.children.length > 10) feedEl.lastElementChild.remove();
  }
};

// Event delegation on document
document.addEventListener('click', async (ev) => {
  // Interactive click on isometric floor walks the selected employee cleanly through corridors!
  const cameraEl = ev.target.closest('[data-office-camera]');
  if (cameraEl && !ev.target.closest('button') && ctx.tab === 'kantor') {
    const rect = cameraEl.getBoundingClientRect();
    const xPct = ((ev.clientX - rect.left) / rect.width) * 100;
    const yPct = ((ev.clientY - rect.top) / rect.height) * 100;
    officeEngine.walkSelectedToPoint(xPct, yPct);
    return;
  }

  const target = ev.target.closest('button, [data-close-lightbox]');
  if (!target) return;

  if (target.hasAttribute('data-close-lightbox')) {
    closeLightbox();
    return;
  }
  if (target.id === 'lightbox-prev') {
    openLightbox(ctx.lightbox.itemId, ctx.lightbox.index - 1);
    return;
  }
  if (target.id === 'lightbox-next') {
    openLightbox(ctx.lightbox.itemId, ctx.lightbox.index + 1);
    return;
  }

  if (target.classList.contains('nav-tab')) {
    ctx.tab = target.dataset.tab;
    ctx.hitlStatusFilter = 'butuh-lu';
    ctx.selectedItemId = null;
    renderCurrentView();
    return;
  }

  if (target.dataset.gotoTab) {
    ctx.tab = target.dataset.gotoTab;
    renderCurrentView();
    return;
  }

  if (target.dataset.officeMode) {
    const mode = target.dataset.officeMode;
    ctx.officeMode = mode;
    applyModeClassInPlace(mode);
    api('/api/office/mode', { method: 'POST', body: JSON.stringify({ mode }) }).catch(() => {});
    return;
  }

  if (target.dataset.roomFilter) {
    ctx.roomFilter = target.dataset.roomFilter;
    applyRoomFilterInPlace(ctx.roomFilter);
    return;
  }

  if (target.dataset.zoomDelta) {
    officeEngine.setZoom(officeEngine.zoom + Number(target.dataset.zoomDelta));
    return;
  }

  if (target.hasAttribute('data-switch-layout')) {
    const nextTheme = officeEngine.themeId === 'pixel-villa' ? 'clay-loft' : 'pixel-villa';
    officeEngine.setTheme(nextTheme, true);
    ctx.roomFilter = 'all';
    showToast(`Layout kantor diganti ke ${nextTheme === 'pixel-villa' ? 'Tropical Pixel Villa + Masjid' : '3D Clay Loft Minimalis'}!`, 'success');
    renderCurrentView();
    return;
  }

  if (target.hasAttribute('data-toggle-edit-office')) {
    officeEngine.setEditMode(!officeEngine.editMode);
    renderCurrentView();
    return;
  }

  if (target.dataset.addProp) {
    const p = officeEngine.addCustomProp(target.dataset.addProp);
    showToast(`${p.label} ditambahkan! Drag langsung di peta untuk atur posisinya.`, 'success');
    return;
  }

  if (target.dataset.removeProp) {
    officeEngine.removeCustomProp(target.dataset.removeProp);
    showToast('Prop dihapus dari layout kantor.');
    return;
  }

  if (target.hasAttribute('data-toggle-autonomous')) {
    const next = !officeEngine.autonomousMode;
    officeEngine.setAutonomousMode(next);
    target.className = `btn ${next ? 'btn-primary' : 'btn-sage'} btn-sm`;
    target.innerHTML = `${icon('sparkles')} ${next ? 'SIMULATION: ON' : 'Mode: LIVE BACKEND'}`;
    showToast(next ? 'Mode SIMULATION aktif (hanya demo visual; job nyata tetap terpisah).' : 'Mode LIVE BACKEND aktif : meja hanya terisi saat job/hook nyata berjalan!');
    updateTopTelemetry();
    return;
  }

  if (target.hasAttribute('data-run-daily-now')) {
    const topic = document.getElementById('autopilot-topic-input')?.value?.trim() || '';
    const dur = Number(document.getElementById('autopilot-dur-select')?.value || 60);
    showToast(`Menjalankan 1 Paket Lengkap (${dur}d): Riset -> Video -> QA -> Carousel 7 PNG -> siap-upload...`);
    try {
      const res = await api('/api/autopilot/daily-now', {
        method: 'POST',
        body: JSON.stringify({ topic, targetDurationSec: dur })
      });
      if (res.status) ctx.autopilot = res.status;
      showToast(`Paket Lengkap ${dur}d masuk SQLite Job Queue! Pantau progres live di tabel Observability & Kantor.`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-save-daily-autopilot')) {
    const dailyQuota = Number(document.getElementById('ap-quota-sel')?.value || 1);
    const scheduleHour = document.getElementById('ap-hour-inp')?.value || '08:00';
    const maxQueueCap = Number(document.getElementById('ap-cap-sel')?.value || 6);
    const targetDurationSec = Number(document.getElementById('autopilot-dur-select')?.value || 60);
    try {
      const res = await api('/api/autopilot/config', {
        method: 'POST',
        body: JSON.stringify({ dailyQuota, scheduleHour, maxQueueCap, targetDurationSec })
      });
      ctx.autopilot = res.autopilot;
      showToast(`Jadwal Harian tersimpan (${dailyQuota} paket/hari, ${targetDurationSec}d, jam ${scheduleHour} WIB).`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-export-weekly-review')) {
    try {
      const res = await api('/api/ledger/weekly-review/export', { method: 'POST', body: '{}' });
      showToast(`Review Mingguan (${res.stamp}) diekspor ke ${res.filePath}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-run-full-pipeline')) {
    const topic = document.getElementById('autopilot-topic-input')?.value?.trim() || '';
    showToast('Memasukkan Pipeline Penuh ke SQLite Job Queue (Scout → Analyst → Nadia Score → Tiara Render → Salsa QC → Bima Approval)...');
    try {
      const res = await api('/api/pipeline/run', {
        method: 'POST',
        body: JSON.stringify({ topic, autoRender: true })
      });
      showToast(
        res.duplicate
          ? `Job identik sudah ada di antrean (${res.job.job_id.slice(0, 12)}) : anti-duplikat aktif!`
          : `Pipeline Penuh dimulai (${res.job.job_id.slice(0, 12)})! Pantau progres live di tabel Observability & Kantor 2.5D.`,
        'success'
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.retryJob) {
    try {
      await api(`/api/jobs/${target.dataset.retryJob}/retry`, { method: 'POST', body: '{}' });
      showToast('Job dijadwalkan ulang (PENDING).', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.cancelJob) {
    try {
      await api(`/api/jobs/${target.dataset.cancelJob}/cancel`, { method: 'POST', body: '{}' });
      showToast('Job dibatalkan.');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-trigger-handoff')) {
    const sc = officeEngine.triggerNextHandoff();
    const fromEmp = ctx.employees.find((e) => e.id === sc.from);
    const toEmp = ctx.employees.find((e) => e.id === sc.to);
    showToast(`${fromEmp?.name || sc.from} berjalan membawa ${sc.packetLabel} ke meja ${toEmp?.name || sc.to}!`, 'success');
    return;
  }

  if (target.dataset.runAutopilot) {
    const mode = target.dataset.runAutopilot;
    const customTopic = document.getElementById('autopilot-topic-input')?.value?.trim() || '';
    showToast(mode === 'live-agy' ? 'Raka menjalankan riset web nyata via agy --agent trend-researcher...' : 'Raka, Tiara & Bima meriset ide pengetahuan unik → masuk antrean Butuh Lu!');
    try {
      const res = await api('/api/autopilot/run', {
        method: 'POST',
        body: JSON.stringify({ mode, customTopic })
      });
      if (res.ok) {
        const first = res.createdItems?.[0];
        showToast(`Berhasil! ${res.createdItems?.length || 1} ide baru masuk antrean "Butuh Lu" menunggu persetujuan kamu.`, 'success');
        if (first) {
          ctx.tab = first.category === 'animasi' ? 'animasi' : 'sosmed';
          ctx.hitlStatusFilter = 'butuh-lu';
          ctx.selectedItemId = first.id;
        }
        renderCurrentView();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-toggle-autopilot')) {
    const next = !ctx.autopilot?.enabled;
    try {
      const res = await api('/api/autopilot/config', { method: 'POST', body: JSON.stringify({ enabled: next }) });
      ctx.autopilot = res.autopilot;
      showToast(next ? 'Autopilot terjadwal AKTIF : tim riset & animasi otomatis mengusulkan ide ke Butuh Lu.' : 'Autopilot terjadwal dijeda.');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.exportProduction) {
    const id = target.dataset.exportProduction;
    try {
      const res = await api(`/api/items/${id}/export-production`, { method: 'POST', body: '{}' });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      showToast(`Paket Produksi (VO + .SRT + Prompts) diekspor ke ${res.exported.outputDir}`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.visualMode) {
    cgiStudio3d.setVisualMode(target.dataset.visualMode);
    return;
  }

  if (target.hasAttribute('data-toggle-safezone')) {
    cgiStudio3d.toggleSafeZone();
    return;
  }

  if (target.dataset.genVo) {
    const id = target.dataset.genVo;
    const voice = document.getElementById(`vo-voice-${id}`)?.value || 'id-ID-ArdiNeural';
    showToast(`Meracik VO Indonesia Neural (${voice}) + BGM Auto-Ducking...`);
    try {
      const res = await api(`/api/items/${id}/generate-vo`, { method: 'POST', body: JSON.stringify({ voice }) });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      cgiStudio3d.attachAudioPack(res.voPack);
      showToast(`VO Indonesia (${res.voPack.totalDuration}s) + BGM siap! Klik "Play + VO Indonesia".`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.renderMp4) {
    const id = target.dataset.renderMp4;
    const voice = document.getElementById(`vo-voice-${id}`)?.value || 'id-ID-ArdiNeural';
    showToast('FFmpeg merender MP4 1080×1920 Full HD + VO Indonesia Neural + BGM Auto-Ducking + Karaoke Safe-Zone (±15 detik)...');
    target.disabled = true;
    try {
      const res = await api(`/api/items/${id}/render-mp4`, { method: 'POST', body: JSON.stringify({ voice }) });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      showToast(`MP4 1080×1920 selesai (${res.rendered.sizeMB} MB)! Siap putar & unduh untuk TikTok/Reels/Shorts.`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(`Gagal render MP4: ${err.message}`, 'error');
      target.disabled = false;
    }
    return;
  }

  if (target.dataset.pickOpuscarStyle) {
    const slug = target.dataset.pickOpuscarStyle;
    ctx.selectedOpuscarStyle = slug;
    renderCurrentView();
    api(`/api/opuscar/styles/${slug}`)
      .then((res) => {
        if (res.ok) {
          ctx.selectedOpuscarSpec = res.spec;
          renderCurrentView();
        }
      })
      .catch(() => {});
    return;
  }

  if (target.dataset.renderOpuscar) {
    const id = target.dataset.renderOpuscar;
    const voice = document.getElementById(`vo-voice-${id}`)?.value || 'id-ID-ArdiNeural';
    const targetDurationSec = Number(document.getElementById(`opuscar-dur-${id}`)?.value || 60);
    const styleSlug = ctx.selectedOpuscarStyle || 'iso-infographic';
    ctx.renderingOpuscarId = id;
    renderCurrentView();
    showToast(`Merender ${styleSlug} (${targetDurationSec}d) frame-by-frame deterministik + foley + -14 LUFS (${targetDurationSec >= 50 ? '±2-3 menit' : '±45 detik'})...`);
    try {
      const res = await api(`/api/items/${id}/render-opuscar`, {
        method: 'POST',
        body: JSON.stringify({ styleSlug, voice, targetDurationSec })
      });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      showToast(`Film ${res.rendered.durationSec}d (${styleSlug}) selesai! ${res.rendered.sizeMB} MB • ${res.rendered.loudness.integratedLUFS} LUFS.`, 'success');
    } catch (err) {
      showToast(`Gagal render Opuscar: ${err.message}`, 'error');
    } finally {
      ctx.renderingOpuscarId = null;
      renderCurrentView();
    }
    return;
  }

  if (target.dataset.dispatchOpuscarTiara) {
    const id = target.dataset.dispatchOpuscarTiara;
    const item = ctx.state.items.find((i) => i.id === id);
    const styleSlug = target.dataset.styleSlug || ctx.selectedOpuscarStyle || 'iso-infographic';
    try {
      await api('/api/workers/dispatch', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: 'tiara',
          taskLabel: `Opuscar Custom (${styleSlug}): ${(item?.title || id).slice(0, 28)}`,
          prompt: `Aktifkan skill lemo-opuscar! Baca D:\\ai-studio-hq\\skills\\lemo-opuscar\\DIRECTOR.md dan D:\\ai-studio-hq\\skills\\lemo-opuscar\\styles\\${styleSlug}\\STYLE.md serta D:\\ai-studio-hq\\divisi-animasi-ai\\RULES_MEMORY.md. Lalu buat TREATMENT.md dan film kode deterministik 9:16 (window.render(t) + window.EV) untuk topik "${item?.title || id}" di D:\\ai-studio-hq\\divisi-animasi-ai\\films\\${id}-${styleSlug}-custom\\ dan render lewat node D:\\ai-studio-hq-app\\scripts\\render-opuscar.mjs.`
        })
      });
      showToast(`Tiara (ai-animator) aktif memakai skill lemo-opuscar (${styleSlug})! Pantau di tab Kantor.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.animaticPlay) {
    const item = ctx.state.items.find((i) => i.id === target.dataset.animaticPlay);
    cgiStudio3d.togglePlay(item);
    return;
  }

  if (target.hasAttribute('data-animatic-tts')) {
    cgiStudio3d.toggleTts();
    return;
  }

  if (target.hasAttribute('data-animatic-record')) {
    try {
      if (cgiStudio3d.recording) {
        cgiStudio3d.stopRecording();
        showToast('Video 3D CGI 9:16 (.webm) selesai direkam & diunduh!', 'success');
      } else {
        cgiStudio3d.startRecording();
        showToast('Merekam video 3D CGI 9:16 + subtitle karaoke (.webm)... akan otomatis terunduh saat selesai!');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.animaticJump !== undefined) {
    cgiStudio3d.jumpScene(Number(target.dataset.animaticJump));
    return;
  }

  if (target.dataset.exportSales) {
    try {
      const res = await api(`/api/items/${target.dataset.exportSales}/export-sales`, { method: 'POST', body: '{}' });
      showToast(`Sales Page Lynk.id/Gumroad diekspor ke ${res.filePath}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-toggle-video-safezone')) {
    ctx.showVideoSafeZone = !ctx.showVideoSafeZone;
    renderCurrentView();
    return;
  }

  if (target.hasAttribute('data-toggle-showcase')) {
    ctx.showcaseMode = !ctx.showcaseMode;
    document.body.classList.toggle('showcase-clean', ctx.showcaseMode);
    renderCurrentView();
    if (ctx.showcaseMode) showToast('Mode Showcase aktif : layar Villa bersih siap direkam untuk konten!', 'success');
    return;
  }

  if (target.dataset.cuanSubtab) {
    ctx.cuanSubTab = target.dataset.cuanSubtab;
    renderCurrentView();
    return;
  }

  if (target.hasAttribute('data-ledger-enable-demo')) {
    try {
      const res = await api('/api/ledger/demo/enable', { method: 'POST', body: '{}' });
      ctx.ledger = res.summary;
      showToast('Mode Demo aktif (seluruh entri simulasi ditandai [DEMO]).', 'default');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  if (target.hasAttribute('data-ledger-clear-demo')) {
    try {
      const res = await api('/api/ledger/demo/clear', { method: 'POST', body: '{}' });
      ctx.ledger = res.summary;
      showToast('Seluruh data demo dihapus. Kembali ke data nyata.', 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  if (target.dataset.ledgerDelTx) {
    try {
      const res = await api(`/api/ledger/entries/${encodeURIComponent(target.dataset.ledgerDelTx)}`, { method: 'DELETE' });
      ctx.ledger = res.summary;
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  if (target.dataset.ledgerDelLead) {
    try {
      const res = await api(`/api/ledger/leads/${encodeURIComponent(target.dataset.ledgerDelLead)}`, { method: 'DELETE' });
      ctx.ledger = res.summary;
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  if (target.dataset.socSubtab) {
    ctx.socSubTab = target.dataset.socSubtab;
    renderCurrentView();
    return;
  }

  if (target.hasAttribute('data-refresh-soc-audit-log')) {
    try {
      const res = await api('/api/soc/audit-log?limit=25');
      ctx.socAuditLog = res.entries || [];
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.wstgToggle) {
    try {
      const programId = ctx.socSelectedProgramId || ctx.bugBountyWorkspace?.programs?.[0]?.id;
      const res = await api('/api/soc/wstg/toggle', {
        method: 'POST',
        body: JSON.stringify({ programId, wstgId: target.dataset.wstgToggle })
      });
      ctx.bugBountyWorkspace = res.workspace;
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.copyFindingReport) {
    try {
      const res = await api(`/api/soc/findings/${encodeURIComponent(target.dataset.copyFindingReport)}/report`, {
        method: 'POST',
        body: JSON.stringify({ platform: target.dataset.platform || 'YesWeHack' })
      });
      await navigator.clipboard.writeText(res.markdown || '');
      showToast(`Template laporan ${res.platform} disalin ke clipboard!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.findingToContent) {
    try {
      const res = await api(`/api/soc/findings/${encodeURIComponent(target.dataset.findingToContent)}/to-content`, {
        method: 'POST',
        body: '{}'
      });
      showToast(`Draft Sosmed tersimpan di antrean Butuh Lu (${res.sanitized ? 'Target Disamarkan' : 'Public Disclosed'})`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.deleteFinding) {
    try {
      const res = await api(`/api/soc/findings/${encodeURIComponent(target.dataset.deleteFinding)}`, { method: 'DELETE' });
      ctx.bugBountyWorkspace = res.workspace;
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  if (target.dataset.deleteSocAsset) {
    try {
      const res = await api(`/api/soc/assets/${encodeURIComponent(target.dataset.deleteSocAsset)}`, { method: 'DELETE' });
      ctx.bugBountyWorkspace = res.workspace;
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  if (target.dataset.deleteSocRecon) {
    try {
      const res = await api(`/api/soc/recon-notes/${encodeURIComponent(target.dataset.deleteSocRecon)}`, { method: 'DELETE' });
      ctx.bugBountyWorkspace = res.workspace;
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  if (target.dataset.deleteSocLab) {
    try {
      const res = await api(`/api/soc/lab-logs/${encodeURIComponent(target.dataset.deleteSocLab)}`, { method: 'DELETE' });
      ctx.bugBountyWorkspace = res.workspace;
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  if (target.hasAttribute('data-toggle-add-program')) {
    ctx.socShowAddProgram = !ctx.socShowAddProgram;
    renderCurrentView();
    return;
  }

  if (target.hasAttribute('data-toggle-add-permission')) {
    ctx.socShowAddPermission = !ctx.socShowAddPermission;
    renderCurrentView();
    return;
  }

  if (target.dataset.deleteSocPermission) {
    try {
      const res = await api(`/api/soc/permissions/${encodeURIComponent(target.dataset.deleteSocPermission)}`, { method: 'DELETE' });
      ctx.bugBountyWorkspace = res.workspace;
      showToast('Catatan izin tertulis dihapus.', 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.toggleInlineEdit) {
    const id = target.dataset.toggleInlineEdit;
    ctx.inlineEditItemId = ctx.inlineEditItemId === id ? null : id;
    renderCurrentView();
    return;
  }

  if (target.dataset.deleteKeyframe) {
    const id = target.dataset.deleteKeyframe;
    const fname = target.dataset.kfFile;
    try {
      const res = await api(`/api/items/${encodeURIComponent(id)}/keyframes/${encodeURIComponent(fname)}`, { method: 'DELETE' });
      ctx.itemKeyframesMap[id] = res.keyframes || [];
      showToast('Keyframe 3D dihapus.', 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-save-to-crm')) {
    const report = ctx.socInspectResult || ctx.scanResult;
    if (!report) {
      showToast('Jalankan Audit Pasif dulu pada domain prospek sebelum menyimpan ke CRM.', 'error');
      return;
    }
    const missingStr = (report.checks || []).filter((c) => !c.present).map((c) => c.key.toUpperCase()).slice(0, 4).join(', ');
    try {
      const res = await api('/api/crm/leads', {
        method: 'POST',
        body: JSON.stringify({
          company: report.hostname,
          domain: report.hostname,
          grade: report.grade,
          score: report.score,
          missingHeaders: missingStr || 'Review Hardening',
          outreachDraft: report.outreachDraft || ''
        })
      });
      ctx.crm = res.crm;
      showToast(`Prospek "${report.hostname}" disimpan ke Pipeline CRM Arif di tab Cuan & Bisnis!`, 'success');
      if (ctx.tab === 'cuan') renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-toggle-add-crm-lead')) {
    ctx.crmShowAddLead = !ctx.crmShowAddLead;
    renderCurrentView();
    return;
  }

  if (target.dataset.crmDelete) {
    try {
      const res = await api(`/api/crm/leads/${encodeURIComponent(target.dataset.crmDelete)}`, { method: 'DELETE' });
      ctx.crm = res.crm;
      showToast('Prospek dihapus dari pipeline.', 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.crmAddSale) {
    try {
      const res = await api(`/api/crm/products/${encodeURIComponent(target.dataset.crmAddSale)}`, {
        method: 'PATCH',
        body: JSON.stringify({ salesCount: Number(target.dataset.crmNextSales || 1) })
      });
      ctx.crm = res.crm;
      showToast('Penjualan produk digital dicatat! Omzet diperbarui.', 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.cvssKey && target.dataset.cvssVal) {
    ctx.socCvss = { ...ctx.socCvss, [target.dataset.cvssKey]: target.dataset.cvssVal };
    renderCurrentView();
    return;
  }

  if (target.dataset.socChecklistId) {
    try {
      const res = await api(`/api/soc/checklist/${encodeURIComponent(target.dataset.socChecklistId)}`, {
        method: 'POST',
        body: JSON.stringify({ status: target.dataset.socChecklistNext })
      });
      ctx.bugBountyWorkspace = res.workspace;
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.hasAttribute('data-copy-soc-report-md')) {
    const title = document.getElementById('soc-rpt-title')?.value?.trim() || `Evaluasi Keamanan : ${ctx.socInspectResult?.hostname || 'Target Berizin'}`;
    const impact = document.getElementById('soc-rpt-impact')?.value?.trim() || 'Ringkasan dampak terverifikasi secara sah.';
    const steps = document.getElementById('soc-rpt-steps')?.value?.trim() || '1. Observasi pasif pada URL berizin.';
    ctx.socReportDraft = { title, impact, steps };
    const cvss = computeCvss31Local(ctx.socCvss);
    const baseMd = ctx.socInspectResult?.yesWeHackMarkdown || '';
    const fullMd = `# ${title}\n\n**CVSS v3.1:** ${cvss.score.toFixed(1)} (${cvss.severity}) : \`${cvss.vector}\`\n\n## Dampak Keamanan\n${impact}\n\n## Langkah Verifikasi Aman\n${steps}\n\n${baseMd}`;
    try {
      await navigator.clipboard.writeText(fullMd);
      showToast('Draft Laporan Markdown YesWeHack disalin ke clipboard!', 'success');
    } catch {
      showToast('Gagal menyalin otomatis.', 'error');
    }
    return;
  }

  if (target.hasAttribute('data-export-soc-pdf')) {
    const report = ctx.socInspectResult || ctx.scanResult;
    if (!report) {
      showToast('Jalankan Audit Pasif dulu pada 1 domain berizin sebelum ekspor PDF.', 'error');
      return;
    }
    const title = document.getElementById('soc-rpt-title')?.value?.trim() || '';
    const impact = document.getElementById('soc-rpt-impact')?.value?.trim() || '';
    const steps = document.getElementById('soc-rpt-steps')?.value?.trim() || '';
    ctx.socReportDraft = { title, impact, steps };
    const activeProg = (ctx.bugBountyWorkspace?.programs || []).find((p) => p.id === ctx.socSelectedProgramId);
    const cvss = computeCvss31Local(ctx.socCvss);
    ctx.socExportingPdf = true;
    renderCurrentView();
    showToast('Fajar sedang mencetak Laporan Audit PDF (CyberByte ID) via Chrome headless...');
    try {
      const resp = await fetch('/api/soc/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report,
          cvss,
          customTitle: title,
          customImpact: impact,
          customSteps: steps,
          programName: activeProg ? `${activeProg.platform} : ${activeProg.name}` : undefined
        })
      });
      if (!resp.ok) {
        const j = await resp.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CyberByte-Audit-${report.hostname || 'target'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Laporan Audit PDF berhasil diunduh & diarsipkan ke D:\\ai-studio-hq\\divisi-cyber-soc\\reports!', 'success');
    } catch (err) {
      showToast(`Gagal cetak PDF: ${err.message}`, 'error');
    } finally {
      ctx.socExportingPdf = false;
      renderCurrentView();
    }
    return;
  }

  if (target.dataset.toggleFullscreen !== undefined || target.hasAttribute('data-toggle-fullscreen')) {
    const shell = document.getElementById('office-shell-main') || document.getElementById('office-shell-compact');
    if (shell) {
      if (!document.fullscreenElement) {
        shell.requestFullscreen?.().catch(() => showToast('Browser menolak mode layar penuh.', 'error'));
      } else {
        document.exitFullscreen?.();
      }
    }
    return;
  }

  if (target.hasAttribute('data-simulate-sprint')) {
    try {
      await api('/api/office/simulate', { method: 'POST', body: JSON.stringify({ employeeIds: ['raka', 'nadia', 'tiara', 'bima', 'kirana', 'salsa', 'fajar', 'dimas', 'ayu', 'arif'] }) });
      showToast('Seluruh 10 karyawan bergerak cepat ke meja masing-masing!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.selectEmployee) {
    ctx.selectedEmployeeId = target.dataset.selectEmployee;
    if (ctx.tab !== 'kantor') {
      ctx.tab = 'kantor';
      renderCurrentView();
    } else {
      officeEngine.updateViewPrefs({ selectedEmployeeId: ctx.selectedEmployeeId });
      refreshInspectorOnly();
      const hint = document.querySelector('.office-hint-pill strong');
      const emp = ctx.employees.find((e) => e.id === ctx.selectedEmployeeId);
      if (hint && emp) hint.textContent = emp.name;
      updateTopTelemetry();
    }
    return;
  }

  if (target.dataset.cmdEmp) {
    officeEngine.commandEmployee(target.dataset.cmdEmp, target.dataset.cmdType);
    setTimeout(refreshInspectorOnly, 250);
    return;
  }

  if (target.hasAttribute('data-pet-cat')) {
    officeEngine.petCat();
    showToast('Mochi mendengkur senang lalu berjalan patroli studio!');
    return;
  }

  if (target.dataset.stopWorker) {
    try {
      await api(`/api/workers/${target.dataset.stopWorker}/stop`, { method: 'POST', body: '{}' });
      showToast('Worker dihentikan.');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.brandFilter) {
    ctx.brandFilter = target.dataset.brandFilter;
    renderCurrentView();
    return;
  }

  if (target.dataset.hitlStatus) {
    ctx.hitlStatusFilter = target.dataset.hitlStatus;
    ctx.selectedItemId = null;
    renderCurrentView();
    return;
  }

  if (target.dataset.selectItem) {
    ctx.selectedItemId = target.dataset.selectItem;
    renderCurrentView();
    return;
  }

  if (target.dataset.openItem) {
    const item = ctx.state.items.find((i) => i.id === target.dataset.openItem);
    if (item) {
      ctx.tab = item.category === 'sosmed' ? 'sosmed' : item.category;
      ctx.hitlStatusFilter = item.status;
      ctx.selectedItemId = item.id;
      renderCurrentView();
    }
    return;
  }

  if (target.dataset.jumpItem) {
    ctx.tab = target.dataset.jumpCat || 'sosmed';
    ctx.hitlStatusFilter = 'butuh-lu';
    ctx.selectedItemId = target.dataset.jumpItem;
    renderCurrentView();
    return;
  }

  if (target.dataset.quickApprove) {
    const id = target.dataset.quickApprove;
    try {
      await api(`/api/items/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'selesai' }) });
      const item = ctx.state.items.find((i) => i.id === id);
      if (item) item.status = 'selesai';
      showToast('Item disetujui dan dipindahkan ke Selesai.', 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.quickRevise) {
    const id = target.dataset.quickRevise;
    ctx.tab = target.dataset.jumpCat || 'sosmed';
    ctx.hitlStatusFilter = 'butuh-lu';
    ctx.selectedItemId = id;
    ctx.inlineEditItemId = id;
    renderCurrentView();
    return;
  }

  if (target.dataset.quickReject) {
    const id = target.dataset.quickReject;
    try {
      await api(`/api/items/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'parkir' }) });
      const item = ctx.state.items.find((i) => i.id === id);
      if (item) item.status = 'parkir';
      showToast('Item ditolak dan dipindahkan ke Parkir.');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.sosmedStudioMode) {
    ctx.sosmedStudioMode = target.dataset.sosmedStudioMode;
    ctx.sosmedComposerOpen = true;
    renderCurrentView();
    return;
  }

  if (target.hasAttribute('data-toggle-sosmed-composer')) {
    ctx.sosmedComposerOpen = !(ctx.sosmedComposerOpen !== false);
    renderCurrentView();
    return;
  }

  if (target.dataset.sosmedPreview) {
    ctx.sosmedPreviewMode = target.dataset.sosmedPreview;
    ctx.sosmedSwipeIdx = 0;
    renderCurrentView();
    return;
  }

  if (target.dataset.sosmedSwipe !== undefined) {
    ctx.sosmedSwipeIdx = Number(target.dataset.sosmedSwipe || 0);
    renderCurrentView();
    return;
  }

  if (target.dataset.sosmedCopyTab) {
    ctx.sosmedCopyTab = target.dataset.sosmedCopyTab;
    renderCurrentView();
    return;
  }

  if (target.dataset.selectHook) {
    const id = target.dataset.selectHook;
    const hookIndex = Number(target.dataset.hookIdx || 0);
    try {
      const res = await api(`/api/items/${encodeURIComponent(id)}/select-hook`, {
        method: 'POST',
        body: JSON.stringify({ hookIndex })
      });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      showToast(`Hook diperbarui ke "${res.chosen?.label || `Opsi ${hookIndex + 1}`}". Klik Render untuk cetak PNG baru.`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.repurposeAnim) {
    const animId = target.dataset.repurposeAnim;
    const series = document.getElementById('repurpose-series-select')?.value || 'editorial-magazine';
    ctx.repurposingAnimId = animId;
    renderCurrentView();
    showToast('Mengekstrak frame video asli Animasi AI dan menyusun Carousel + Thread + LinkedIn...');
    try {
      const res = await api(`/api/sosmed/repurpose/${encodeURIComponent(animId)}`, {
        method: 'POST',
        body: JSON.stringify({ series, format: 'carousel-7' })
      });
      ctx.state.items.unshift(res.item);
      ctx.selectedItemId = res.item.id;
      ctx.hitlStatusFilter = 'butuh-lu';
      ctx.sosmedComposerOpen = false;
      showToast(`Repurpose selesai (${res.item.repurposedFrom?.extractedFrames || 0} frame asli)! Klik Render untuk cetak PNG.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      ctx.repurposingAnimId = null;
      renderCurrentView();
    }
    return;
  }

  if (target.dataset.registerUtm) {
    const id = target.dataset.registerUtm;
    const found = (ctx.state.items || []).find((i) => i.id === id);
    if (!found) return;
    try {
      const res = await api('/api/ledger/attributions', {
        method: 'POST',
        body: JSON.stringify({
          itemId: found.id,
          title: found.title,
          brandId: found.brandId || 'aicraft',
          category: found.category || 'sosmed'
        })
      });
      ctx.ledger = res.summary;
      const utmLink = found.utmUrl || res.attribution?.utmUrl || '';
      if (utmLink) {
        try { await navigator.clipboard.writeText(utmLink); } catch {}
      }
      showToast(`Link UTM tercatat di Tab Cuan dan disalin: ${utmLink.slice(0, 64)}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.deleteSlideMedia) {
    const id = target.dataset.deleteSlideMedia;
    const slideIndex = Number(target.dataset.slideIndex || 0);
    try {
      const res = await api(`/api/items/${encodeURIComponent(id)}/slide-media/${slideIndex}`, { method: 'DELETE' });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      showToast(`Gambar Slide 0${slideIndex + 1} dihapus.`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.renderCarousel) {
    const id = target.dataset.renderCarousel;
    const seriesEl = document.getElementById(`sosmed-series-${id}`);
    const formatEl = document.getElementById(`sosmed-format-${id}`);
    const payload = {
      series: seriesEl?.value || undefined,
      format: formatEl?.value || 'carousel-7'
    };
    ctx.renderingItemId = id;
    renderCurrentView();
    showToast(`Merender ${payload.format} (${payload.series || 'otomatis'}) + audit Kritikus Desain...`);
    try {
      const res = await api(`/api/items/${id}/render-carousel`, { method: 'POST', body: JSON.stringify(payload) });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      if (payload.format === 'text-thread') ctx.sosmedPreviewMode = 'thread';
      showToast(`Selesai! Skor Kritikus Desain: ${res.manifest.designCritique.score}/100`, 'success');
    } catch (err) {
      showToast(`Gagal render carousel: ${err.message}`, 'error');
    } finally {
      ctx.renderingItemId = null;
      renderCurrentView();
    }
    return;
  }

  if (target.dataset.approveSchedule) {
    const id = target.dataset.approveSchedule;
    const date = document.getElementById(`sched-date-${id}`)?.value;
    const time = document.getElementById(`sched-time-${id}`)?.value;
    try {
      const res = await api(`/api/items/${id}/schedule`, {
        method: 'POST',
        body: JSON.stringify({ date, time })
      });
      ctx.state.calendar = res.calendar;
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      ctx.hitlStatusFilter = 'selesai';
      showToast(`Disetujui & dijadwalkan ke Kalender 7 Hari (${res.item.scheduledDate} ${res.item.scheduledTime})!`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.openLightboxUrl) {
    document.getElementById('lightbox-title').textContent = target.dataset.openLightboxTitle || 'Contact Sheet 1 fps';
    document.getElementById('lightbox-img').src = target.dataset.openLightboxUrl;
    const dl = document.getElementById('lightbox-download');
    if (dl) dl.href = target.dataset.openLightboxUrl;
    document.getElementById('lightbox').classList.remove('hidden');
    return;
  }

  if (target.dataset.openLightbox) {
    openLightbox(target.dataset.openLightbox, Number(target.dataset.slideIdx || 0));
    return;
  }

  if (target.dataset.copyText !== undefined) {
    try {
      await navigator.clipboard.writeText(target.dataset.copyText);
      showToast('Berhasil disalin ke clipboard!', 'success');
    } catch {
      showToast('Gagal menyalin otomatis.', 'error');
    }
    return;
  }

  if (target.dataset.handoffAnimasi) {
    try {
      const res = await api(`/api/items/${target.dataset.handoffAnimasi}/handoff-animasi`, { method: 'POST', body: '{}' });
      ctx.state.items.unshift(res.item);
      showToast('Sudut cerita Cyber SOC dikirim ke Tiara (Divisi Animasi AI)!', 'success');
      ctx.tab = 'animasi';
      ctx.hitlStatusFilter = 'antrean';
      ctx.selectedItemId = res.item.id;
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  if (target.dataset.quickDispatch) {
    const empId = target.dataset.quickDispatch;
    const title = target.dataset.itemTitle || '';
    try {
      await api('/api/workers/dispatch', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: empId,
          taskLabel: `Memproses: ${title.slice(0, 32)}`,
          prompt: `Tinjau deliverable "${title}", baca RULES_MEMORY.md divisi kamu, lalu tulis pembaruan draf di folder divisi kamu.`
        })
      });
      showToast('Worker Antigravity diluncurkan! Pantau progres live di tab Kantor.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
});

document.addEventListener('change', async (ev) => {
  const slideMediaInput = ev.target.closest('[data-upload-slide-media]');
  if (slideMediaInput && slideMediaInput.files?.length) {
    const id = slideMediaInput.dataset.uploadSlideMedia;
    const slideIndex = Number(slideMediaInput.dataset.slideIndex || 0);
    const file = slideMediaInput.files[0];
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || ''));
        fr.onerror = reject;
        fr.readAsDataURL(file);
      });
      const res = await api(`/api/items/${encodeURIComponent(id)}/slide-media/${slideIndex}`, {
        method: 'POST',
        body: JSON.stringify({ dataUrl })
      });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      showToast(`Gambar Slide 0${slideIndex + 1} tersimpan (${res.media.sizeKB} KB). Klik Render untuk lihat hasilnya!`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(`Gagal unggah gambar slide: ${err.message}`, 'error');
    }
    return;
  }

  const kfInput = ev.target.closest('[data-upload-keyframes]');
  if (kfInput && kfInput.files?.length) {
    const id = kfInput.dataset.uploadKeyframes;
    ctx.uploadingKeyframesId = id;
    renderCurrentView();
    try {
      const readDataUrl = (file) =>
        new Promise((resolve, reject) => {
          const fr = new FileReader();
          fr.onload = () => resolve({ name: file.name, dataUrl: String(fr.result || '') });
          fr.onerror = reject;
          fr.readAsDataURL(file);
        });
      const files = await Promise.all([...kfInput.files].slice(0, 6).map(readDataUrl));
      const res = await api(`/api/items/${encodeURIComponent(id)}/keyframes`, {
        method: 'POST',
        body: JSON.stringify({ files })
      });
      ctx.itemKeyframesMap[id] = res.keyframes || [];
      ctx.selectedOpuscarStyle = 'hardcore-info';
      showToast(`${res.saved.length} Keyframe 3D terunggah! Style otomatis diarahkan ke hardcore-info : tinggal klik Render Film Opuscar!`, 'success');
    } catch (err) {
      showToast(`Gagal unggah keyframe: ${err.message}`, 'error');
    } finally {
      ctx.uploadingKeyframesId = null;
      renderCurrentView();
    }
    return;
  }

  const ledgerLeadStage = ev.target.closest('[data-ledger-lead-stage]');
  if (ledgerLeadStage) {
    try {
      const res = await api(`/api/ledger/leads/${encodeURIComponent(ledgerLeadStage.dataset.ledgerLeadStage)}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: ledgerLeadStage.value })
      });
      ctx.ledger = res.summary;
      showToast('Tahap lead diperbarui.', 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const findingStatusSel = ev.target.closest('[data-change-finding-status]');
  if (findingStatusSel) {
    try {
      const res = await api(`/api/soc/findings/${encodeURIComponent(findingStatusSel.dataset.changeFindingStatus)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: findingStatusSel.value })
      });
      ctx.bugBountyWorkspace = res.workspace;
      showToast(`Status temuan diperbarui ke "${findingStatusSel.value}"`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  const crmStageSel = ev.target.closest('[data-crm-stage]');
  if (crmStageSel) {
    try {
      const res = await api(`/api/crm/leads/${encodeURIComponent(crmStageSel.dataset.crmStage)}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: crmStageSel.value })
      });
      ctx.crm = res.crm;
      showToast('Tahap pipeline klien diperbarui!', 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  const progSel = ev.target.closest('[data-select-soc-program]');
  if (progSel) {
    ctx.socSelectedProgramId = progSel.value;
    renderCurrentView();
    return;
  }

  const scopeChk = ev.target.closest('[data-toggle-enforce-scope]');
  if (scopeChk) {
    ctx.socEnforceScope = Boolean(scopeChk.checked);
    return;
  }

  const opuscarSel = ev.target.closest('[data-opuscar-select]');
  if (opuscarSel) {
    const slug = opuscarSel.value;
    ctx.selectedOpuscarStyle = slug;
    renderCurrentView();
    api(`/api/opuscar/styles/${slug}`)
      .then((res) => {
        if (res.ok) {
          ctx.selectedOpuscarSpec = res.spec;
          renderCurrentView();
        }
      })
      .catch(() => {});
    return;
  }

  const select = ev.target.closest('[data-change-status]');
  if (!select) return;
  const id = select.dataset.changeStatus;
  try {
    await api(`/api/items/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: select.value }) });
    const item = ctx.state.items.find((i) => i.id === id);
    if (item) item.status = select.value;
    showToast(`Status diubah ke "${select.options[select.selectedIndex].text.replace('Status: ', '')}".`);
    renderCurrentView();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.addEventListener('submit', async (ev) => {
  const sosmedComposeForm = ev.target.closest('[data-sosmed-compose-form]');
  if (sosmedComposeForm) {
    ev.preventDefault();
    const fd = new FormData(sosmedComposeForm);
    ctx.sosmedComposing = true;
    renderCurrentView();
    try {
      const res = await api('/api/sosmed/compose', {
        method: 'POST',
        body: JSON.stringify({
          title: fd.get('title'),
          brandId: fd.get('brandId'),
          series: fd.get('series'),
          format: fd.get('format'),
          notes: fd.get('notes'),
          statValue: fd.get('statValue'),
          statLabel: fd.get('statLabel'),
          codeSnippet: fd.get('codeSnippet')
        })
      });
      ctx.state.items.unshift(res.item);
      ctx.selectedItemId = res.item.id;
      ctx.hitlStatusFilter = 'butuh-lu';
      ctx.sosmedComposerOpen = false;
      showToast(`Draf Sosmed baru dibuat dengan 3 variasi Hook A/B/C!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      ctx.sosmedComposing = false;
      renderCurrentView();
    }
    return;
  }

  const bimaResearchForm = ev.target.closest('[data-sosmed-bima-research]');
  if (bimaResearchForm) {
    ev.preventDefault();
    const topic = String(new FormData(bimaResearchForm).get('topic') || '').trim();
    if (!topic) return;
    try {
      await api('/api/workers/dispatch', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: 'bima',
          taskLabel: `Riset Sosmed: ${topic.slice(0, 26)}`,
          prompt: `Baca D:\\ai-studio-hq\\divisi-content-growth\\RULES_MEMORY.md. Riset dan susun 1 konsep konten Sosmed (judul, 3 opsi hook konkret tanpa basa-basi atau em dash, 7 slide dengan data/mekanisme nyata, caption IG, Thread X, dan LinkedIn) untuk topik: "${topic}". Simpan hasilnya di D:\\ai-studio-hq\\divisi-content-growth\\drafts\\.`
        })
      });
      bimaResearchForm.reset();
      showToast('Bima (content-growth) diluncurkan untuk riset topik segar! Pantau progres live di tab Kantor.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  const inlineForm = ev.target.closest('[data-inline-edit-form]');
  if (inlineForm) {
    ev.preventDefault();
    const id = inlineForm.dataset.inlineEditForm;
    const item = ctx.state.items.find((i) => i.id === id);
    const fd = new FormData(inlineForm);
    const submitterMode = ev.submitter?.dataset?.editMode || 'save';
    const slides = (item?.script?.slides || []).map((sl, idx) => ({
      ...sl,
      tag: String(fd.get(`slide_tag_${idx}`) ?? sl.tag ?? ''),
      archetype: String(fd.get(`slide_arch_${idx}`) || '') || undefined,
      headline: String(fd.get(`slide_head_${idx}`) ?? sl.headline ?? ''),
      body: String(fd.get(`slide_body_${idx}`) ?? sl.body ?? ''),
      statValue: String(fd.get(`slide_stat_${idx}`) ?? sl.statValue ?? '').trim() || undefined,
      statLabel: String(fd.get(`slide_stat_label_${idx}`) ?? sl.statLabel ?? '').trim() || undefined,
      beforeText: String(fd.get(`slide_before_${idx}`) ?? sl.beforeText ?? '').trim() || undefined,
      afterText: String(fd.get(`slide_after_${idx}`) ?? sl.afterText ?? '').trim() || undefined
    }));
    const payload = {
      title: String(fd.get('title') || item?.title || ''),
      script: {
        hook: String(fd.get('hook') || ''),
        body: String(fd.get('body') || ''),
        cta: String(fd.get('cta') || ''),
        ...(slides.length ? { slides } : {})
      },
      captions: {
        igTiktok: String(fd.get('captionIg') || ''),
        xThread: String(fd.get('captionX') || ''),
        linkedin: String(fd.get('captionLinkedin') ?? item?.captions?.linkedin ?? '')
      }
    };
    try {
      const res = await api(`/api/items/${encodeURIComponent(id)}/content`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      ctx.inlineEditItemId = null;
      if (submitterMode === 'save-render') {
        const series = document.getElementById(`sosmed-series-${id}`)?.value || res.item.sosmedSeries || undefined;
        const format = document.getElementById(`sosmed-format-${id}`)?.value || res.item.sosmedFormat || 'carousel-7';
        ctx.renderingItemId = id;
        renderCurrentView();
        showToast('Teks & slide disimpan! Merender ulang PNG terbaru + audit Kritikus Desain...');
        const r2 = await api(`/api/items/${encodeURIComponent(id)}/render-carousel`, {
          method: 'POST',
          body: JSON.stringify({ series, format })
        });
        if (idx >= 0) ctx.state.items[idx] = r2.item;
        ctx.renderingItemId = null;
        showToast(`Slide PNG terbaru selesai dirender! Skor Kritikus Desain: ${r2.manifest.designCritique.score}/100`, 'success');
      } else {
        showToast('Perubahan naskah, slide & caption tersimpan!', 'success');
      }
      renderCurrentView();
    } catch (err) {
      ctx.renderingItemId = null;
      showToast(err.message, 'error');
      renderCurrentView();
    }
    return;
  }

  const crmLeadForm = ev.target.closest('[data-add-crm-lead-form]');
  if (crmLeadForm) {
    ev.preventDefault();
    const fd = new FormData(crmLeadForm);
    try {
      const res = await api('/api/crm/leads', {
        method: 'POST',
        body: JSON.stringify({
          company: fd.get('company'),
          domain: fd.get('domain'),
          contact: fd.get('contact'),
          packageName: fd.get('packageName'),
          valueIdr: Number(fd.get('valueIdr') || 1250000)
        })
      });
      ctx.crm = res.crm;
      ctx.crmShowAddLead = false;
      showToast(`Prospek "${res.lead.company}" masuk pipeline Arif!`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  const ledgerTxForm = ev.target.closest('[data-ledger-add-tx-form]');
  if (ledgerTxForm) {
    ev.preventDefault();
    const fd = new FormData(ledgerTxForm);
    try {
      const res = await api('/api/ledger/entries', {
        method: 'POST',
        body: JSON.stringify({
          type: fd.get('type'),
          category: fd.get('category'),
          amountIdr: Number(fd.get('amountIdr') || 0),
          date: fd.get('date'),
          description: fd.get('description'),
          attributionId: fd.get('attributionId')
        })
      });
      ctx.ledger = res.summary;
      ledgerTxForm.reset();
      showToast('Transaksi dicatat di Buku Kas!', 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const ledgerTargetForm = ev.target.closest('[data-ledger-target-form]');
  if (ledgerTargetForm) {
    ev.preventDefault();
    const fd = new FormData(ledgerTargetForm);
    try {
      const res = await api('/api/ledger/target', {
        method: 'POST',
        body: JSON.stringify({ targetIdr: Number(fd.get('targetIdr') || 2000000) })
      });
      ctx.ledger = res.summary;
      showToast('Target bulanan diperbarui.', 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const ledgerAttrForm = ev.target.closest('[data-ledger-add-attr-form]');
  if (ledgerAttrForm) {
    ev.preventDefault();
    const fd = new FormData(ledgerAttrForm);
    const itemId = fd.get('itemId');
    const found = (ctx.state?.items || []).find((i) => i.id === itemId);
    try {
      const res = await api('/api/ledger/attributions', {
        method: 'POST',
        body: JSON.stringify({
          itemId,
          title: found?.title || itemId,
          brandId: found?.brandId || 'aicraft',
          category: found?.category || 'sosmed',
          views: Number(fd.get('views') || 0),
          clicks: Number(fd.get('clicks') || 0),
          saves: Number(fd.get('saves') || 0),
          leads: Number(fd.get('leads') || 0),
          sales: Number(fd.get('sales') || 0),
          revenueIdr: Number(fd.get('revenueIdr') || 0)
        })
      });
      ctx.ledger = res.summary;
      ledgerAttrForm.reset();
      showToast('Metrik atribusi UTM tersimpan.', 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const ledgerAttrCsvForm = ev.target.closest('[data-ledger-import-attr-csv]');
  if (ledgerAttrCsvForm) {
    ev.preventDefault();
    const fd = new FormData(ledgerAttrCsvForm);
    try {
      const res = await api('/api/ledger/attributions/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csv: fd.get('csv') })
      });
      ctx.ledger = res.summary;
      ledgerAttrCsvForm.reset();
      showToast(`${res.imported} baris atribusi CSV diimpor!`, 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const ledgerSalesCsvForm = ev.target.closest('[data-ledger-import-sales-csv]');
  if (ledgerSalesCsvForm) {
    ev.preventDefault();
    const fd = new FormData(ledgerSalesCsvForm);
    try {
      const res = await api('/api/ledger/products/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csv: fd.get('csv'), platform: fd.get('platform') })
      });
      ctx.ledger = res.summary;
      ledgerSalesCsvForm.reset();
      showToast(`Impor selesai: ${res.imported} transaksi baru (${res.skipped} duplikat dilewati).`, 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const ledgerLeadForm = ev.target.closest('[data-ledger-add-lead-form]');
  if (ledgerLeadForm) {
    ev.preventDefault();
    const fd = new FormData(ledgerLeadForm);
    try {
      const res = await api('/api/ledger/leads', {
        method: 'POST',
        body: JSON.stringify({
          name: fd.get('name'),
          source: fd.get('source'),
          auditPermissionStatus: fd.get('auditPermissionStatus'),
          contact: fd.get('contact'),
          domain: fd.get('domain'),
          notes: fd.get('notes'),
          permissionGranted: fd.get('permissionGranted') === 'on'
        })
      });
      ctx.ledger = res.summary;
      ledgerLeadForm.reset();
      showToast('Lead berbasis izin tersimpan!', 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const addFindingForm = ev.target.closest('[data-add-soc-finding-form]');
  if (addFindingForm) {
    ev.preventDefault();
    const fd = new FormData(addFindingForm);
    try {
      const cvss = computeCvss31Local(ctx.socCvss);
      const res = await api('/api/soc/findings', {
        method: 'POST',
        body: JSON.stringify({
          programId: ctx.socSelectedProgramId || ctx.bugBountyWorkspace?.programs?.[0]?.id,
          title: fd.get('title'),
          targetHost: fd.get('targetHost'),
          status: fd.get('status'),
          impact: fd.get('impact'),
          reproductionSteps: fd.get('reproductionSteps'),
          evidenceNotes: fd.get('evidenceNotes'),
          hoursSpent: Number(fd.get('hoursSpent') || 0),
          payoutIdr: Number(fd.get('payoutIdr') || 0),
          disclosureAllowed: fd.get('disclosureAllowed') === 'on',
          cvss
        })
      });
      ctx.bugBountyWorkspace = res.workspace;
      addFindingForm.reset();
      showToast('Temuan disimpan ke Bug Bounty Notebook!', 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const addAssetForm = ev.target.closest('[data-add-soc-asset-form]');
  if (addAssetForm) {
    ev.preventDefault();
    const fd = new FormData(addAssetForm);
    try {
      const res = await api('/api/soc/assets', {
        method: 'POST',
        body: JSON.stringify({
          programId: ctx.socSelectedProgramId || ctx.bugBountyWorkspace?.programs?.[0]?.id,
          host: fd.get('host'),
          assetType: fd.get('assetType'),
          techStack: fd.get('techStack')
        })
      });
      ctx.bugBountyWorkspace = res.workspace;
      addAssetForm.reset();
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const addReconForm = ev.target.closest('[data-add-soc-recon-form]');
  if (addReconForm) {
    ev.preventDefault();
    const fd = new FormData(addReconForm);
    try {
      const res = await api('/api/soc/recon-notes', {
        method: 'POST',
        body: JSON.stringify({
          programId: ctx.socSelectedProgramId || ctx.bugBountyWorkspace?.programs?.[0]?.id,
          host: fd.get('host'),
          category: fd.get('category'),
          body: fd.get('body')
        })
      });
      ctx.bugBountyWorkspace = res.workspace;
      addReconForm.reset();
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const addLabForm = ev.target.closest('[data-add-soc-lab-form]');
  if (addLabForm) {
    ev.preventDefault();
    const fd = new FormData(addLabForm);
    try {
      const res = await api('/api/soc/lab-logs', {
        method: 'POST',
        body: JSON.stringify({
          platform: fd.get('platform'),
          durationMin: Number(fd.get('durationMin') || 45),
          roomName: fd.get('roomName'),
          technique: fd.get('technique'),
          lessonsLearned: fd.get('lessonsLearned')
        })
      });
      ctx.bugBountyWorkspace = res.workspace;
      addLabForm.reset();
      showToast('Sesi lab tersimpan!', 'success');
      renderCurrentView();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }

  const addProgForm = ev.target.closest('[data-add-soc-program-form]');
  if (addProgForm) {
    ev.preventDefault();
    const fd = new FormData(addProgForm);
    try {
      const res = await api('/api/soc/programs', {
        method: 'POST',
        body: JSON.stringify({
          platform: fd.get('platform'),
          name: fd.get('name'),
          inScope: fd.get('inScope'),
          outOfScope: fd.get('outOfScope'),
          bountyRange: fd.get('bountyRange'),
          rateLimitSec: Number(fd.get('rateLimitSec') || 15),
          noAutomation: fd.get('noAutomation') === 'on'
        })
      });
      ctx.bugBountyWorkspace = res.workspace;
      ctx.socSelectedProgramId = res.program.id;
      ctx.socShowAddProgram = false;
      showToast(`Program "${res.program.name}" disimpan & Scope Guard aktif!`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  const addPermForm = ev.target.closest('[data-add-soc-permission-form]');
  if (addPermForm) {
    ev.preventDefault();
    const fd = new FormData(addPermForm);
    try {
      const res = await api('/api/soc/permissions', {
        method: 'POST',
        body: JSON.stringify({
          domain: fd.get('domain'),
          ownerName: fd.get('ownerName'),
          grantedDate: fd.get('grantedDate'),
          evidenceRef: fd.get('evidenceRef')
        })
      });
      ctx.bugBountyWorkspace = res.workspace;
      addPermForm.reset();
      showToast(`Izin tertulis untuk ${res.permission.domain} tersimpan!`, 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  const socInspectForm = ev.target.closest('[data-soc-inspect-form]');
  if (socInspectForm) {
    ev.preventDefault();
    const domain = socInspectForm.querySelector('[name="domain"]')?.value?.trim();
    if (!domain) return;
    ctx.socInspecting = true;
    renderCurrentView();
    try {
      const programId = ctx.socSelectedProgramId || ctx.bugBountyWorkspace?.programs?.[0]?.id || null;
      const res = await api('/api/soc/passive-inspect', {
        method: 'POST',
        body: JSON.stringify({ domain, programId })
      });
      ctx.socInspectResult = res.report;
      ctx.scanResult = res.report;
      const msg = res.report.assessable === false
        ? `Audit Pasif ${res.report.hostname}: Tidak dapat dinilai (${res.report.httpStatus})`
        : `Audit Pasif ${res.report.hostname} selesai: Skor ${res.report.grade} (${res.report.score}/100)`;
      showToast(msg, res.report.assessable === false ? 'default' : 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      ctx.socInspecting = false;
      renderCurrentView();
    }
    return;
  }

  const scanForm = ev.target.closest('[data-header-scan-form]');
  if (scanForm) {
    ev.preventDefault();
    const domain = scanForm.querySelector('[name="domain"]')?.value?.trim();
    if (!domain) return;
    ctx.scanningHeaders = true;
    renderCurrentView();
    try {
      const programId = ctx.socSelectedProgramId || ctx.bugBountyWorkspace?.programs?.[0]?.id || null;
      const res = await api('/api/tools/check-headers', { method: 'POST', body: JSON.stringify({ domain, programId }) });
      ctx.scanResult = res.report;
      const msg = res.report.assessable === false
        ? `Header check ${res.report.hostname}: Tidak dapat dinilai (${res.report.httpStatus})`
        : `Header scan selesai: ${res.report.hostname} → Skor ${res.report.grade} (${res.report.score}/100)`;
      showToast(msg, res.report.assessable === false ? 'default' : 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      ctx.scanningHeaders = false;
      renderCurrentView();
    }
    return;
  }

  const dispatchForm = ev.target.closest('[data-dispatch-form]');
  if (dispatchForm) {
    ev.preventDefault();
    const empId = dispatchForm.dataset.dispatchForm;
    const prompt = dispatchForm.querySelector('[name="prompt"]')?.value || '';
    try {
      await api('/api/workers/dispatch', {
        method: 'POST',
        body: JSON.stringify({ employeeId: empId, prompt })
      });
      dispatchForm.reset();
      showToast('Worker agy --agent aktif! Karyawan langsung berjalan cepat ke meja.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }

  const revForm = ev.target.closest('[data-revision-form]');
  if (revForm) {
    ev.preventDefault();
    const id = revForm.dataset.revisionForm;
    const note = revForm.querySelector('[name="note"]')?.value?.trim();
    const dispatchAgent = Boolean(revForm.querySelector('[name="dispatchAgent"]')?.checked);
    if (!note) return;
    try {
      const res = await api(`/api/items/${id}/revise`, {
        method: 'POST',
        body: JSON.stringify({ note, dispatchAgent })
      });
      const idx = ctx.state.items.findIndex((i) => i.id === id);
      if (idx >= 0) ctx.state.items[idx] = res.item;
      ctx.memories = res.memories;
      revForm.reset();
      showToast('Revisi tersimpan permanen ke RULES_MEMORY.md divisi!', 'success');
      renderCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
});

document.addEventListener('keydown', (ev) => {
  if (document.getElementById('lightbox').classList.contains('hidden')) return;
  if (ev.key === 'Escape') closeLightbox();
  if (ev.key === 'ArrowLeft') openLightbox(ctx.lightbox.itemId, ctx.lightbox.index - 1);
  if (ev.key === 'ArrowRight') openLightbox(ctx.lightbox.itemId, ctx.lightbox.index + 1);
});

function connectWebSocket() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws`);
  const pill = document.getElementById('ws-pill');
  const label = document.getElementById('ws-label');

  ws.addEventListener('open', () => {
    ctx.wsConnected = true;
    ctx.lastHeartbeatMs = Date.now();
    pill.classList.add('connected');
    pill.classList.remove('offline');
    updateTopTelemetry();
  });

  ws.addEventListener('close', () => {
    ctx.wsConnected = false;
    pill.classList.remove('connected');
    pill.classList.add('offline');
    updateTopTelemetry();
    setTimeout(connectWebSocket, 2500);
  });

  ws.addEventListener('message', (ev) => {
    ctx.lastHeartbeatMs = Date.now();
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }

    if (msg.type === 'bootstrap') {
      Object.assign(ctx, {
        brands: msg.payload.brands,
        rooms: msg.payload.rooms,
        divisions: msg.payload.divisions,
        employees: msg.payload.employees,
        studioCat: msg.payload.studioCat,
        employeeStates: msg.payload.employeeStates,
        state: msg.payload.state,
        memories: msg.payload.memories,
        workers: msg.payload.workers,
        autopilot: msg.payload.autopilot || ctx.autopilot,
        opuscar: msg.payload.opuscar || ctx.opuscar,
        curatedSkills: msg.payload.curatedSkills || ctx.curatedSkills,
        jobSummary: msg.payload.jobSummary || ctx.jobSummary,
        handoffs: msg.payload.handoffs || ctx.handoffs,
        knowledgeCount: msg.payload.knowledgeCount ?? ctx.knowledgeCount,
        bugBountyWorkspace: msg.payload.bugBountyWorkspace || ctx.bugBountyWorkspace,
        socAuditLog: msg.payload.socAuditLog || ctx.socAuditLog,
        socSelectedProgramId: ctx.socSelectedProgramId || msg.payload.bugBountyWorkspace?.programs?.[0]?.id || null,
        crm: msg.payload.crm || ctx.crm,
        ledger: msg.payload.ledger || ctx.ledger,
        readyUploadPacks: msg.payload.readyUploadPacks || ctx.readyUploadPacks,
        telemetry: msg.payload.telemetry,
        officeMode: params.get('mode') || msg.payload.state?.officeMode || 'siang'
      });
      if (msg.payload.officeLayout) officeEngine.setLayoutConfig(msg.payload.officeLayout);
      officeEngine.initActors(ctx.employees, ctx.employeeStates, ctx.studioCat);
      officeEngine.syncBackendJobs(ctx.jobSummary);
      renderCurrentViewSafe();
    } else if (msg.type === 'crm_sync') {
      ctx.crm = msg.payload;
      if (ctx.tab === 'cuan') renderCurrentViewSafe();
    } else if (msg.type === 'ledger_sync') {
      ctx.ledger = msg.payload;
      if (ctx.tab === 'cuan') renderCurrentViewSafe();
    } else if (msg.type === 'soc_workspace_sync') {
      ctx.bugBountyWorkspace = msg.payload;
      if (ctx.tab === 'cyber') renderCurrentViewSafe();
    } else if (msg.type === 'office_layout') {
      officeEngine.setLayoutConfig(msg.payload);
      if (ctx.tab === 'kantor' || ctx.tab === 'ringkasan') renderCurrentView();
    } else if (msg.type === 'jobs_summary') {
      ctx.jobSummary = msg.payload;
      officeEngine.syncBackendJobs(ctx.jobSummary);
      if (ctx.tab === 'ringkasan') renderCurrentViewSafe();
      else refreshInspectorOnly();
      updateTopTelemetry();
    } else if (msg.type === 'handoff_created') {
      ctx.handoffs = [msg.payload, ...(ctx.handoffs || [])].slice(0, 20);
      officeEngine.playRealHandoff(msg.payload);
      if (ctx.tab === 'ringkasan') renderCurrentViewSafe();
    } else if (msg.type === 'job_updated') {
      refreshInspectorOnly();
      updateTopTelemetry();
    } else if (msg.type === 'autopilot_status') {
      ctx.autopilot = msg.payload;
      if (!isUserTyping() && ['ringkasan', 'sosmed', 'animasi'].includes(ctx.tab)) {
        renderCurrentView();
      }
    } else if (msg.type === 'telemetry') {
      ctx.telemetry = msg.payload;
      updateTopTelemetry();
    } else if (msg.type === 'employee_state') {
      ctx.employeeStates[msg.payload.employeeId] = msg.payload;
      officeEngine.syncServerStates(ctx.employeeStates);
      updateTopTelemetry();
      refreshInspectorOnly();
    } else if (msg.type === 'office_mode') {
      ctx.officeMode = msg.payload.mode;
      applyModeClassInPlace(ctx.officeMode);
    } else if (msg.type === 'state_sync') {
      ctx.state = msg.payload;
      renderCurrentViewSafe();
    } else if (msg.type === 'memories_sync') {
      ctx.memories = msg.payload;
      renderCurrentViewSafe();
    } else if (msg.type === 'activity_sync') {
      ctx.state.activityLog = msg.payload;
      refreshInspectorOnly();
    } else if (msg.type === 'workers_sync') {
      ctx.workers = msg.payload;
      refreshInspectorOnly();
    } else if (msg.type === 'worker_log') {
      const w = ctx.workers.find((x) => x.workerId === msg.payload.workerId);
      if (w) {
        w.logs.push(...msg.payload.lines);
        const term = document.getElementById('worker-terminal');
        if (term && ctx.selectedEmployeeId === msg.payload.employeeId) {
          for (const line of msg.payload.lines) {
            const d = document.createElement('div');
            d.textContent = line;
            term.appendChild(d);
          }
          term.scrollTop = term.scrollHeight;
        }
      }
    }
  });
}

// Keep top bar & roster state pills synced every 1.2s without touching the 60fps stage
setInterval(() => {
  updateTopTelemetry();
}, 1200);

// One-shot client storage cleanup (removes any legacy real-domain sample entries like webdev.dana.id)
(function runClientStorageCleanupOnce() {
  try {
    const blocked = ['webdev.dana.id', 'dana.id'];
    for (const store of [window.localStorage, window.sessionStorage]) {
      if (!store) continue;
      const keys = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k !== null) keys.push(k);
      }
      for (const k of keys) {
        const v = String(store.getItem(k) || '').toLowerCase();
        if (blocked.some((b) => k.toLowerCase().includes(b) || v.includes(b))) {
          store.removeItem(k);
        }
      }
    }
    if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
      indexedDB.databases().then((dbs) => {
        for (const db of dbs || []) {
          const nm = String(db?.name || '').toLowerCase();
          if (blocked.some((b) => nm.includes(b))) indexedDB.deleteDatabase(db.name);
        }
      }).catch(() => {});
    }
  } catch {}
})();

api('/api/bootstrap')
  .then((data) => {
    Object.assign(ctx, {
      brands: data.brands,
      rooms: data.rooms,
      divisions: data.divisions,
      employees: data.employees,
      studioCat: data.studioCat,
      employeeStates: data.employeeStates,
      state: data.state,
      memories: data.memories,
      workers: data.workers,
      autopilot: data.autopilot || ctx.autopilot,
      opuscar: data.opuscar || ctx.opuscar,
      curatedSkills: data.curatedSkills || ctx.curatedSkills,
      jobSummary: data.jobSummary || ctx.jobSummary,
      handoffs: data.handoffs || ctx.handoffs,
      knowledgeCount: data.knowledgeCount ?? ctx.knowledgeCount,
      bugBountyWorkspace: data.bugBountyWorkspace || ctx.bugBountyWorkspace,
      socAuditLog: data.socAuditLog || ctx.socAuditLog,
      socSelectedProgramId: ctx.socSelectedProgramId || data.bugBountyWorkspace?.programs?.[0]?.id || null,
      crm: data.crm || ctx.crm,
      ledger: data.ledger || ctx.ledger,
      readyUploadPacks: data.readyUploadPacks || ctx.readyUploadPacks,
      telemetry: data.telemetry,
      officeMode: params.get('mode') || data.state?.officeMode || 'siang'
    });
    if (data.officeLayout) officeEngine.setLayoutConfig(data.officeLayout);
    officeEngine.initActors(ctx.employees, ctx.employeeStates, ctx.studioCat);
    officeEngine.syncBackendJobs(ctx.jobSummary);
    renderCurrentView();
    connectWebSocket();
  })
  .catch((err) => {
    mainEl.innerHTML = `<div class="panel" style="padding:24px;"><h2>Gagal terhubung ke server AI Studio HQ</h2><p>${escapeHtml(err.message)}</p></div>`;
  });
