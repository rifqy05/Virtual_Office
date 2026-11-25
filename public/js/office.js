import { icon } from './icons.js';
import { officeEngine } from './officeEngine.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getCameraTransform(roomId, rooms) {
  if (!roomId || roomId === 'all') return 'scale(1) translate(0%, 0%)';
  const room = rooms.find((r) => r.id === roomId);
  if (!room || !room.focusBox) return 'scale(1) translate(0%, 0%)';
  const { x, y, scale } = room.focusBox;
  const tx = (50 - x) * 0.72;
  const ty = (50 - y) * 0.72;
  return `scale(${scale}) translate(${tx.toFixed(1)}%, ${ty.toFixed(1)}%)`;
}

export function renderOfficeStageHtml(ctx, { compact = false } = {}) {
  const { employees, rooms, officeMode, roomFilter, selectedEmployeeId } = ctx;
  const mode = officeMode || 'siang';
  const autoOn = officeEngine.autonomousMode;

  const zones = [
    { id: 'strategy', label: 'Strategy & Bisnis Loft', x: 6, y: 10, soc: false },
    { id: 'soc', label: 'Dark Glass Cyber SOC Pod', x: 56, y: 7, soc: true },
    { id: 'creative', label: 'Creative & Engineering Loft', x: 5, y: 52, soc: false },
    { id: 'lounge', label: 'Botanical Coffee Lounge', x: 75, y: 93, soc: false }
  ];

  const roomChips = rooms
    .map(
      (r) => `<button type="button" class="seg-btn ${roomFilter === r.id ? 'active' : ''}" data-room-filter="${r.id}">${escapeHtml(r.label)}</button>`
    )
    .join('');

  return `
    <div class="office-stage-shell ${compact ? 'office-compact' : ''}" id="${compact ? 'office-shell-compact' : 'office-shell-main'}">
      <div class="office-toolbar">
        <div class="toolbar-group">
          <div class="segmented" role="group" aria-label="Mode pencahayaan kantor">
            <button type="button" class="seg-btn ${mode === 'siang' ? 'active' : ''}" data-office-mode="siang">${icon('sun')} Siang</button>
            <button type="button" class="seg-btn ${mode === 'senja' ? 'active' : ''}" data-office-mode="senja">${icon('sunset')} Senja</button>
            <button type="button" class="seg-btn ${mode === 'malam' ? 'active' : ''}" data-office-mode="malam">${icon('moon')} Malam</button>
          </div>
          ${compact ? '' : `<div class="segmented" role="group" aria-label="Filter ruangan">${roomChips}</div>`}
        </div>

        <div class="toolbar-group">
          <button type="button" class="btn ${autoOn ? 'btn-primary' : 'btn-sage'} btn-sm" data-toggle-autonomous title="Mode LIVE BACKEND hanya menggerakkan meja saat job nyata berjalan; klik untuk mode demo SIMULATION">
            ${icon('sparkles')} ${autoOn ? 'SIMULATION: ON' : 'Mode: LIVE BACKEND'}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-trigger-handoff title="Simulasi demo serah terima antar divisi">
            ${icon('send')} Demo Handoff
          </button>
          ${
            compact
              ? `<button type="button" class="btn btn-primary btn-sm" data-goto-tab="kantor">Buka Kantor Penuh</button>`
              : `<button type="button" class="btn btn-secondary btn-sm" data-toggle-fullscreen>${icon('expand')} Layar Penuh</button>`
          }
        </div>
      </div>

      <div class="office-viewport" data-office-viewport>
        <div class="office-camera mode-${mode}" data-office-camera style="transform:${getCameraTransform(compact ? 'all' : roomFilter, rooms)};">
          <img class="office-bg-img" src="/assets/office-loft-empty.jpg" alt="Kantor Virtual Isometrik 2.5D AI Studio HQ" draggable="false" />
          <div class="office-atmosphere"></div>
          ${zones
            .map(
              (z) =>
                `<div class="zone-tag ${z.soc ? 'soc' : ''} ${!compact && roomFilter !== 'all' && roomFilter !== z.id ? 'dimmed' : ''}" style="left:${z.x}%; top:${z.y}%;">${z.label}</div>`
            )
            .join('')}
          <div class="fx-layer" data-fx-layer></div>
          <div class="actors-layer" data-actors-layer></div>
        </div>
        ${compact ? '' : `<div class="office-hint-pill">Klik lantai untuk arahkan <strong>${escapeHtml((employees.find((e) => e.id === selectedEmployeeId) || employees[0]).name)}</strong> berjalan lewat koridor</div>`}
      </div>

      ${
        compact
          ? ''
          : `
        <div class="office-roster-bar" id="office-roster-bar" aria-label="Daftar 10 Karyawan AI">
          ${employees
            .map((e) => {
              const snap = officeEngine.getActorSnapshot(e.id);
              const working = snap ? snap.isWorking : false;
              const badge = snap?.liveJob
                ? 'LIVE'
                : snap?.serverWorking
                ? 'AGY'
                : snap?.attentionState === 'failed'
                ? 'ERR'
                : snap?.attentionState === 'approval'
                ? 'HITL'
                : snap?.activity === 'walking'
                ? 'JALAN'
                : working
                ? 'SIM'
                : 'IDLE';
              return `
                <button type="button" class="roster-chip ${selectedEmployeeId === e.id ? 'selected' : ''} ${working ? 'working' : ''}" data-select-employee="${e.id}">
                  <img src="${e.avatar}" alt="${escapeHtml(e.name)}" />
                  <span>${escapeHtml(e.name)}</span>
                  <span class="mono roster-state" data-roster-state="${e.id}" style="font-size:10px;color:${working ? '#2D6A54' : '#7C7165'};">${badge}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      `
      }
    </div>
  `;
}

export function renderInspectorHtml(ctx) {
  const { employees, workers, state, memories, selectedEmployeeId } = ctx;
  const emp = employees.find((e) => e.id === selectedEmployeeId) || employees[0];
  const snap = officeEngine.getActorSnapshot(emp.id) || { isWorking: false, serverWorking: false, statusText: 'Santai di Lounge', taskLabel: emp.defaultWorkTask };
  const empWorker = workers.find((w) => w.employeeId === emp.id && w.status === 'running') || workers.find((w) => w.employeeId === emp.id);
  const mem = memories[emp.divisionId];
  const empJobs = (ctx.jobSummary?.recentJobs || []).filter((j) => j.employee_id === emp.id).slice(0, 3);
  const empSkills = (ctx.curatedSkills?.groups || []).flatMap((g) => g.skills || []).filter((s) => s.assignedEmployee === emp.id);

  const feedItems = (state.activityLog || [])
    .slice(0, 10)
    .map((log) => {
      const timeStr = new Date(log.ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      return `
        <div class="feed-item">
          <div class="feed-item-top">
            <span class="feed-item-title">${escapeHtml(log.title)}</span>
            <span class="feed-item-time">${timeStr}</span>
          </div>
          <div class="feed-item-detail">${escapeHtml(log.detail)}</div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="panel inspector-card">
      <div class="inspector-head">
        <div class="inspector-sprite-box">
          <img src="/assets/sprites/${emp.id}.png" alt="${escapeHtml(emp.name)}" />
        </div>
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <h2 class="inspector-name">${escapeHtml(emp.name)}</h2>
            <span class="pill-tag ${snap.serverWorking ? 'soc' : snap.isWorking ? 'sage' : 'terracotta'}">${escapeHtml(snap.statusText)}</span>
          </div>
          <div class="inspector-role">${escapeHtml(emp.role)} • ${escapeHtml(emp.divisionName)}</div>
          <div class="mono" style="font-size:11px;color:var(--ink-muted);margin-top:2px;">agy --agent ${escapeHtml(emp.agentSlug)}</div>
        </div>
      </div>

      <div class="quick-cmd-row" role="group" aria-label="Perintah gerak cepat">
        <button type="button" class="btn btn-secondary btn-sm" data-cmd-emp="${emp.id}" data-cmd-type="desk">Ke Meja</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cmd-emp="${emp.id}" data-cmd-type="coffee">Ngopi</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cmd-emp="${emp.id}" data-cmd-type="whiteboard">Whiteboard</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cmd-emp="${emp.id}" data-cmd-type="handoff">Handoff</button>
      </div>

      <form data-dispatch-form="${emp.id}" style="margin-top:10px;">
        <label class="field-label" for="dispatch-prompt">Tugaskan nyata via Antigravity CLI (<span class="mono">${escapeHtml(emp.workspaceDir)}</span>)</label>
        <textarea
          id="dispatch-prompt"
          name="prompt"
          class="textarea"
          style="min-height:60px;"
          placeholder="Contoh: Baca NEXT_JOBDESC.md dan RULES_MEMORY.md lalu perbarui draf prioritas minggu ini..."
        ></textarea>
        <div style="margin-top:7px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
          ${
            empWorker && empWorker.status === 'running'
              ? `<button type="button" class="btn btn-secondary btn-sm" data-stop-worker="${empWorker.workerId}">${icon('stop')} Stop</button>`
              : `<button type="button" class="btn btn-ghost btn-sm" data-simulate-sprint>${icon('bolt')} Sprint Semua</button>`
          }
          <button type="submit" class="btn btn-primary btn-sm">${icon('terminal')} Jalankan ${escapeHtml(emp.agentSlug)}</button>
        </div>
      </form>

      ${
        empWorker
          ? `
        <div class="terminal-box" id="worker-terminal">
          ${empWorker.logs.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}
        </div>
      `
          : ''
      }

      ${
        empJobs.length
          ? `
        <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--border-oak);">
          <div style="font-size:11.5px;font-weight:700;margin-bottom:5px;">Job Queue Nyata (${emp.name})</div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${empJobs
              .map(
                (j) => `
              <div style="padding:6px 8px;border-radius:8px;background:var(--bg-inset);border:1px solid var(--border-oak);font-size:11px;">
                <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
                  <span class="mono" style="font-weight:700;">${escapeHtml(j.job_id.slice(0, 14))}</span>
                  <span class="pill-tag ${j.status === 'COMPLETED' ? 'sage' : j.status === 'FAILED' ? 'terracotta' : j.status === 'WAITING_APPROVAL' ? 'terracotta' : 'soc'} mono" style="font-size:9.5px;padding:1px 6px;">${escapeHtml(j.status)}</span>
                </div>
                <div style="color:var(--ink-secondary);margin-top:2px;">${escapeHtml(j.stage || j.description)}</div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `
          : ''
      }

      ${
        empSkills.length
          ? `
        <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--border-oak);">
          <div style="font-size:11.5px;font-weight:700;margin-bottom:5px;">Skill Modular MIT Aktif (${empSkills.length})</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${empSkills.map((s) => `<span class="pill-tag mono" style="font-size:10px;" title="${escapeHtml(s.description)}">${escapeHtml(s.slug)}</span>`).join('')}
          </div>
        </div>
      `
          : ''
      }

      ${
        mem && mem.rules.length
          ? `
        <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--border-oak);">
          <div style="font-size:11.5px;font-weight:700;margin-bottom:3px;">Memori Aturan Divisi (${mem.rules.length})</div>
          <ul class="memory-list" style="max-height:90px;">
            ${mem.rules.slice(-3).map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
          </ul>
        </div>
      `
          : ''
      }
    </div>

    <div class="panel inspector-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <h3 class="panel-title">Feed Agentic &amp; Hook Real-Time</h3>
        <span class="mono" style="font-size:11px;color:var(--accent-sage);">60fps Live</span>
      </div>
      <div class="feed-list" id="live-activity-feed">${feedItems}</div>
    </div>
  `;
}

export function renderKantorTab(ctx) {
  return `
    <div class="section-header" style="margin-bottom:12px;">
      <div>
        <h1 class="page-title">Kantor Virtual 2.5D — Living Agentic Studio</h1>
        <p class="page-sub">10 figur 3D full-body + Mochi hidup &amp; berjalan mandiri lewat koridor, kolaborasi handoff antar divisi, dan langsung ke meja saat hook Antigravity aktif.</p>
      </div>
      <div class="toolbar-group">
        <span class="pill-tag sage">Hook Antigravity: Aktif</span>
        <span class="pill-tag">Drive D:\ai-studio-hq</span>
      </div>
    </div>

    <div class="office-workspace">
      ${renderOfficeStageHtml(ctx, { compact: false })}
      <aside class="inspector-column" id="office-inspector-mount">
        ${renderInspectorHtml(ctx)}
      </aside>
    </div>
  `;
}
