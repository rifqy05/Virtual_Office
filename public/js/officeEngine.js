import { icon } from './icons.js';

// Walkable isometric corridor graph matching office-loft-empty.jpg doorways & aisles
// so characters walk naturally through doors & walkways (NEVER clipping through walls!)
const WAYPOINTS = {
  hall_center:    { x: 50.5, y: 54.5, room: 'all',      links: ['strategy_door', 'soc_door', 'creative_door', 'lounge_entry'] },
  strategy_door:  { x: 42.5, y: 46.5, room: 'strategy', links: ['hall_center', 'strategy_west', 'strategy_north', 'desk_ayu'] },
  strategy_west:  { x: 26.5, y: 41.0, room: 'strategy', links: ['strategy_door', 'desk_raka', 'whiteboard'] },
  strategy_north: { x: 38.0, y: 34.0, room: 'strategy', links: ['strategy_door', 'desk_nadia', 'desk_arif'] },
  whiteboard:     { x: 22.0, y: 31.5, room: 'strategy', links: ['strategy_west'] },
  desk_raka:      { x: 18.8, y: 37.2, room: 'strategy', links: ['strategy_west'], facing: 1, seated: true, behindDesk: true },
  desk_nadia:     { x: 34.0, y: 27.0, room: 'strategy', links: ['strategy_north'], facing: 1, seated: true, behindDesk: true },
  desk_ayu:       { x: 32.0, y: 49.4, room: 'strategy', links: ['strategy_door'], facing: -1, seated: true },
  desk_arif:      { x: 44.0, y: 38.6, room: 'strategy', links: ['strategy_north'], facing: -1, seated: true },

  soc_door:       { x: 60.5, y: 47.0, room: 'soc',      links: ['hall_center', 'soc_inside'] },
  soc_inside:     { x: 68.5, y: 36.5, room: 'soc',      links: ['soc_door', 'desk_fajar', 'desk_dimas', 'soc_server'] },
  desk_fajar:     { x: 63.2, y: 33.2, room: 'soc',      links: ['soc_inside'], facing: -1, seated: true, behindDesk: true },
  desk_dimas:     { x: 78.6, y: 33.4, room: 'soc',      links: ['soc_inside'], facing: 1, seated: true, behindDesk: true },
  soc_server:     { x: 70.5, y: 27.5, room: 'soc',      links: ['soc_inside'], facing: 1 },

  creative_door:  { x: 45.0, y: 63.0, room: 'creative', links: ['hall_center', 'creative_aisle'] },
  creative_aisle: { x: 34.5, y: 71.5, room: 'creative', links: ['creative_door', 'desk_tiara', 'desk_bima', 'desk_kirana', 'desk_salsa'] },
  desk_tiara:     { x: 42.2, y: 78.4, room: 'creative', links: ['creative_aisle'], facing: -1, seated: true },
  desk_bima:      { x: 33.8, y: 85.0, room: 'creative', links: ['creative_aisle'], facing: -1, seated: true },
  desk_kirana:    { x: 22.3, y: 76.2, room: 'creative', links: ['creative_aisle'], facing: -1, seated: true },
  desk_salsa:     { x: 30.0, y: 69.4, room: 'creative', links: ['creative_aisle'], facing: -1, seated: true },

  lounge_entry:   { x: 58.0, y: 66.0, room: 'lounge',   links: ['hall_center', 'espresso_left', 'espresso_front', 'monstera_spot', 'coffee_table'] },
  espresso_left:  { x: 61.5, y: 65.5, room: 'lounge',   links: ['lounge_entry', 'espresso_front'], facing: 1 },
  espresso_front: { x: 67.5, y: 72.0, room: 'lounge',   links: ['lounge_entry', 'espresso_left', 'coffee_table'], facing: 1 },
  monstera_spot:  { x: 53.5, y: 76.5, room: 'lounge',   links: ['lounge_entry', 'deck_south'], facing: 1 },
  deck_south:     { x: 63.5, y: 83.0, room: 'lounge',   links: ['monstera_spot', 'coffee_table', 'cat_cushion'], facing: 1 },
  coffee_table:   { x: 74.5, y: 76.5, room: 'lounge',   links: ['lounge_entry', 'espresso_front', 'deck_south', 'sofa_left', 'sofa_mid', 'sofa_front'] },
  sofa_left:      { x: 80.2, y: 72.4, room: 'lounge',   links: ['coffee_table', 'sofa_mid'], facing: -1, seated: true },
  sofa_mid:       { x: 85.2, y: 77.0, room: 'lounge',   links: ['coffee_table', 'sofa_left', 'sofa_front'], facing: -1, seated: true },
  sofa_front:     { x: 82.6, y: 82.6, room: 'lounge',   links: ['coffee_table', 'sofa_mid'], facing: -1, seated: true },
  cat_cushion:    { x: 71.5, y: 89.2, room: 'lounge',   links: ['deck_south', 'coffee_table'] }
};

const LOUNGE_SPOTS = ['espresso_left', 'espresso_front', 'monstera_spot', 'deck_south', 'coffee_table', 'sofa_left', 'sofa_mid', 'sofa_front'];

const WORK_HOLO_MAP = {
  raka:   { glyph: 'TREND', label: 'Scan Tren AI', color: '#8FA368' },
  nadia:  { glyph: 'PLAN',  label: 'Sprint 7 Divisi', color: '#D4683E' },
  tiara:  { glyph: '9:16',  label: 'Storyboard Veo', color: '#E07A52' },
  bima:   { glyph: '7 PNG', label: 'Carousel Brand', color: '#C4552D' },
  kirana: { glyph: '{ }',   label: 'Code Micro-SaaS', color: '#4B8BB2' },
  salsa:  { glyph: 'QC 97', label: 'Audit Desain', color: '#C9953B' },
  fajar:  { glyph: 'OWASP', label: 'Scan Cyber SOC', color: '#28C78E' },
  dimas:  { glyph: 'DIFF',  label: 'Security Review', color: '#38B89A' },
  ayu:    { glyph: 'Rp59k', label: 'Funnel Lynk.id', color: '#D27750' },
  arif:   { glyph: 'DEAL',  label: 'Outreach UMKM', color: '#4B8A6E' }
};

// Realistic autonomous multi-agent collaboration & handoff scenarios across the 7 divisions
const AGENTIC_SCENARIOS = [
  {
    from: 'fajar',
    to: 'tiara',
    fromLine: 'Tiara! Ada pola CVE Session Cookie baru — cocok buat Pilot Ep.01!',
    toLine: 'Keren Fajar! Langsung kupasang di Scene 03 storyboard 9:16.',
    packetLabel: 'CVE Brief',
    color: '#28C78E'
  },
  {
    from: 'raka',
    to: 'nadia',
    fromLine: 'Nadia, sinyal demand micro-tool Security Header naik tajam minggu ini.',
    toLine: 'Siap Raka! Aku prioritasin ke Kirana & Arif buat jalur cuan.',
    packetLabel: 'Trend Report',
    color: '#C4552D'
  },
  {
    from: 'tiara',
    to: 'bima',
    fromLine: 'Bima, render frame Kiro Ep.01 beres. Siap buat hook carousel!',
    toLine: 'Mantap Tiara! Langsung kuracik 7 slide 1080×1350 buat CyberByte ID.',
    packetLabel: 'Render Frame',
    color: '#D4683E'
  },
  {
    from: 'ayu',
    to: 'bima',
    fromLine: 'Bima, selipin jembatan halus ke Kit Prompt Rp59k di slide 7 ya.',
    toLine: 'Beres Ayu! Copy CTA-nya udah rapi buat Lynk.id & Gumroad.',
    packetLabel: 'Offer CTA',
    color: '#C46E4B'
  },
  {
    from: 'kirana',
    to: 'salsa',
    fromLine: 'Salsa, validasi anti-SSRF Header Checker baru naik. Bantu QA ya!',
    toLine: 'Oke Kirana! Aku jalankan 14 test case & cek kontras UI sekarang.',
    packetLabel: 'MVP Build',
    color: '#3B6E8C'
  },
  {
    from: 'arif',
    to: 'fajar',
    fromLine: 'Fajar, 3 klinik lokal butuh mini-audit header web secara white-hat.',
    toLine: 'Kirim daftarnya Arif, kita siapkan laporan risiko 1 halaman gratis.',
    packetLabel: 'Client Lead',
    color: '#28C78E'
  },
  {
    from: 'dimas',
    to: 'kirana',
    fromLine: 'Kirana, security diff bersih! Tambahin header HSTS ketat satu baris lagi.',
    toLine: 'Noted Dimas, langsung ku-patch sekarang!',
    packetLabel: 'Sec Review',
    color: '#28C78E'
  }
];

function findNearestNode(x, y) {
  let best = 'hall_center';
  let bestD = Infinity;
  for (const [id, n] of Object.entries(WAYPOINTS)) {
    const d = (n.x - x) ** 2 + (n.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best;
}

function findPath(startNode, endNode) {
  if (startNode === endNode) return [WAYPOINTS[endNode]];
  const queue = [[startNode]];
  const visited = new Set([startNode]);
  while (queue.length) {
    const path = queue.shift();
    const last = path[path.length - 1];
    const links = WAYPOINTS[last]?.links || [];
    for (const next of links) {
      if (next === endNode) {
        return [...path.slice(1), next].map((id) => ({ id, ...WAYPOINTS[id] }));
      }
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }
  return [{ id: endNode, ...WAYPOINTS[endNode] }];
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class OfficeLiveEngine {
  constructor() {
    this.mountEl = null;
    this.stageEl = null;
    this.fxLayerEl = null;
    this.actors = new Map(); // id -> simulation state + DOM refs
    this.mochi = null;
    this.rafId = null;
    this.lastTs = 0;
    this.autonomousMode = false; // Default: LIVE BACKEND mode (Idle Lounge + Real Backend Jobs; toggle explicitly for SIMULATION)
    this.scenarioCooldown = 4.5;
    this.scenarioIdx = 0;
    this.activeHandoff = null;
    this.roomFilter = 'all';
    this.selectedEmployeeId = 'nadia';
    this.compact = false;
    this.initialized = false;
    this.onAutonomousEvent = null;
  }

  initActors(employees, serverStates, studioCat) {
    if (this.initialized) {
      this.syncServerStates(serverStates);
      return;
    }
    this.initialized = true;

    // Default IDLE LOUNGE composition: all idle employees relax naturally in Botanical Coffee Lounge
    // until a REAL backend job/hook assigns them to their desk (or operator enables explicit SIMULATION).
    const idleLoungeLayout = [
      { mode: 'coffee', node: 'espresso_left' },
      { mode: 'lounge', node: 'sofa_left' },
      { mode: 'coffee', node: 'espresso_front' },
      { mode: 'lounge', node: 'sofa_mid' },
      { mode: 'lounge', node: 'coffee_table' },
      { mode: 'lounge', node: 'sofa_front' },
      { mode: 'lounge', node: 'monstera_spot' },
      { mode: 'lounge', node: 'deck_south' },
      { mode: 'coffee', node: 'lounge_entry' },
      { mode: 'lounge', node: 'coffee_table' }
    ];

    employees.forEach((emp, idx) => {
      const serverSt = serverStates[emp.id] || { status: 'idle' };
      const preset = idleLoungeLayout[idx % idleLoungeLayout.length];
      const startNodeId = serverSt.status === 'working'
        ? `desk_${emp.id}`
        : preset.node;
      const startPt = WAYPOINTS[startNodeId] || WAYPOINTS.lounge_entry;

      const actor = {
        emp,
        id: emp.id,
        x: startPt.x,
        y: startPt.y,
        currentNode: startNodeId,
        facing: startPt.facing || 1,
        path: [],
        speed: 9.2 + (idx % 3) * 1.1,
        walkPhase: idx * 1.3,
        idlePhase: idx * 0.9,
        activity: serverSt.status === 'working' ? 'hook_work' : preset.mode,
        nextActivity: null,
        serverWorking: serverSt.status === 'working',
        liveJob: null,
        attentionState: null, // 'approval' | 'failed' | null
        taskLabel: serverSt.status === 'working' ? (serverSt.taskLabel || emp.defaultWorkTask) : '',
        bubbleText: '',
        bubbleTimer: 0,
        stateTimer: 8 + (idx * 2.3) % 12,
        stepFxTimer: 0,
        el: null
      };

      this.actors.set(emp.id, actor);
    });

    // Initialize full-body Studio Cat Mochi
    const startCat = WAYPOINTS.cat_cushion;
    this.mochi = {
      cat: studioCat,
      x: startCat.x,
      y: startCat.y,
      currentNode: 'cat_cushion',
      facing: -1,
      path: [],
      speed: 7.4,
      walkPhase: 0,
      idlePhase: 0,
      activity: 'napping', // 'napping' | 'walking' | 'visiting'
      stateTimer: 5.5,
      bubbleText: 'Mrrr... Zzz',
      bubbleTimer: 4.5,
      el: null
    };
  }

  _routeActor(actor, targetNodeId, arrivalActivity, taskLabel = null) {
    const startId = findNearestNode(actor.x, actor.y);
    const waypoints = findPath(startId, targetNodeId);
    actor.path = waypoints;
    actor.targetNode = targetNodeId;
    actor.activity = 'walking';
    actor.nextActivity = arrivalActivity;
    if (taskLabel) actor.taskLabel = taskLabel;
  }

  syncServerStates(serverStates) {
    if (!serverStates) return;
    for (const [empId, st] of Object.entries(serverStates)) {
      const actor = this.actors.get(empId);
      if (!actor) continue;
      const nowWorking = st.status === 'working';
      const wasWorking = actor.serverWorking;
      actor.serverWorking = nowWorking;

      if (nowWorking) {
        actor.taskLabel = st.taskLabel || actor.emp.defaultWorkTask;
        const deskId = `desk_${empId}`;
        if (!wasWorking || (actor.activity !== 'hook_work' && actor.targetNode !== deskId)) {
          actor.speed = 15.5; // Hurry briskly when real Antigravity hook/worker activates!
          this._routeActor(actor, deskId, 'hook_work', actor.taskLabel);
          actor.bubbleText = `Siap! OTW meja: ${actor.taskLabel.slice(0, 28)}`;
          actor.bubbleTimer = 3.2;
        }
      } else if (wasWorking && !nowWorking) {
        actor.speed = 9.8;
        const loungeSpot = LOUNGE_SPOTS[Math.floor(Math.random() * LOUNGE_SPOTS.length)];
        this._routeActor(actor, loungeSpot, 'coffee', '');
        actor.bubbleText = 'Tugas beres! Ngopi dulu di Lounge.';
        actor.bubbleTimer = 4.2;
      }
    }
  }

  /**
   * Synchronize 2.5D office actors with REAL persistent SQLite Job Queue state (Charter V2 §12).
   * Active RUNNING/VALIDATING jobs drive desk work; WAITING_APPROVAL & FAILED set clear attention badges.
   */
  syncBackendJobs(jobSummary) {
    if (!jobSummary) return;
    const activeByEmp = new Map();
    const attentionByEmp = new Map();

    for (const j of jobSummary.activeJobs || []) {
      activeByEmp.set(j.employee_id, j);
    }
    for (const j of jobSummary.waitingApproval || []) {
      if (!attentionByEmp.has(j.employee_id)) attentionByEmp.set(j.employee_id, { kind: 'approval', job: j });
    }
    for (const j of (jobSummary.recentJobs || []).slice(0, 12)) {
      if (j.status === 'FAILED' && !attentionByEmp.has(j.employee_id)) {
        attentionByEmp.set(j.employee_id, { kind: 'failed', job: j });
      }
    }

    for (const actor of this.actors.values()) {
      const liveJob = activeByEmp.get(actor.id) || null;
      const att = attentionByEmp.get(actor.id) || null;
      const hadJob = Boolean(actor.liveJob);
      actor.liveJob = liveJob;
      actor.attentionState = att ? att.kind : null;
      actor.attentionJob = att ? att.job : null;

      if (liveJob) {
        actor.serverWorking = true;
        actor.taskLabel = `${liveJob.stage || liveJob.job_type}`;
        const deskId = `desk_${actor.id}`;
        if (!hadJob || (actor.activity !== 'hook_work' && actor.targetNode !== deskId)) {
          actor.speed = 15.5;
          this._routeActor(actor, deskId, 'hook_work', actor.taskLabel);
          actor.bubbleText = `[${liveJob.job_id.slice(0, 10)}] ${actor.taskLabel.slice(0, 28)}`;
          actor.bubbleTimer = 3.5;
        }
      } else if (hadJob && !liveJob) {
        actor.serverWorking = false;
        actor.speed = 9.8;
        const spot = LOUNGE_SPOTS[Math.floor(Math.random() * LOUNGE_SPOTS.length)];
        this._routeActor(actor, spot, 'coffee', '');
      }
    }
  }

  /**
   * Play a real backend SQLite handoff packet animation between two employees!
   */
  playRealHandoff(handoff) {
    if (!handoff) return;
    const fromActor = this.actors.get(handoff.from_employee);
    const toActor = this.actors.get(handoff.to_employee);
    if (!fromActor || !toActor) return;
    this._spawnHandoffPacket(fromActor, toActor, handoff.packet_label || 'Handoff', '#28C78E');
    fromActor.bubbleText = `Kirim ${handoff.packet_label || 'Brief'} → ${toActor.emp.name}`;
    fromActor.bubbleTimer = 3.4;
    toActor.bubbleText = `Diterima! Siap proses (${handoff.packet_label || 'Task'})`;
    toActor.bubbleTimer = 3.6;
  }

  setAutonomousMode(enabled) {
    this.autonomousMode = Boolean(enabled);
    if (!this.autonomousMode) {
      // Send all non-hook employees gently to Botanical Coffee Lounge
      let i = 0;
      for (const actor of this.actors.values()) {
        if (!actor.serverWorking) {
          const spot = LOUNGE_SPOTS[i % LOUNGE_SPOTS.length];
          this._routeActor(actor, spot, 'lounge', '');
          i++;
        }
      }
    } else {
      // Immediately kick off lively autonomous studio rhythm
      this.scenarioCooldown = 1.5;
      for (const id of ['tiara', 'fajar', 'kirana', 'ayu']) {
        const a = this.actors.get(id);
        if (a && !a.serverWorking) {
          this._routeActor(a, `desk_${id}`, 'auto_work', WORK_HOLO_MAP[id]?.label);
        }
      }
    }
  }

  commandEmployee(empId, destType) {
    const actor = this.actors.get(empId);
    if (!actor) return;
    if (destType === 'desk') {
      this._routeActor(actor, `desk_${empId}`, 'auto_work', WORK_HOLO_MAP[empId]?.label || actor.emp.defaultWorkTask);
      actor.bubbleText = 'Oke, langsung fokus di meja!';
      actor.bubbleTimer = 3.2;
    } else if (destType === 'coffee') {
      this._routeActor(actor, 'espresso_front', 'coffee', '');
      actor.bubbleText = 'Bikin espresso dulu sebentar~';
      actor.bubbleTimer = 3.4;
    } else if (destType === 'whiteboard') {
      this._routeActor(actor, 'whiteboard', 'whiteboard', 'Brainstorming strategi');
      actor.bubbleText = 'Cek peta strategi di whiteboard...';
      actor.bubbleTimer = 3.6;
    } else if (destType === 'handoff') {
      const sc = AGENTIC_SCENARIOS.find((s) => s.from === empId) || AGENTIC_SCENARIOS[0];
      this._triggerHandoffScenario(sc);
    }
  }

  walkSelectedToPoint(xPct, yPct) {
    const actor = this.actors.get(this.selectedEmployeeId);
    if (!actor || actor.serverWorking) return;
    const nearest = findNearestNode(xPct, yPct);
    const arrival = nearest.startsWith('desk_')
      ? 'auto_work'
      : nearest.startsWith('espresso')
      ? 'coffee'
      : nearest === 'whiteboard'
      ? 'whiteboard'
      : 'lounge';
    this._routeActor(actor, nearest, arrival);
    actor.bubbleText = 'Meluncur!';
    actor.bubbleTimer = 2.0;
  }

  petCat() {
    if (!this.mochi) return;
    const targets = ['cat_cushion', 'coffee_table', 'hall_center', 'creative_aisle', 'soc_door', 'strategy_door'];
    const next = targets[Math.floor(Math.random() * targets.length)];
    const start = findNearestNode(this.mochi.x, this.mochi.y);
    this.mochi.path = findPath(start, next);
    this.mochi.targetNode = next;
    this.mochi.activity = 'walking';
    this.mochi.bubbleText = 'Mrrr~ meow! Patroli studio!';
    this.mochi.bubbleTimer = 4.2;
  }

  _triggerHandoffScenario(sc) {
    const sender = this.actors.get(sc.from);
    const receiver = this.actors.get(sc.to);
    if (!sender || !receiver || sender.serverWorking || receiver.serverWorking) return;

    // Make sure receiver is at their desk, and sender physically walks over to receiver's desk!
    const recvDesk = `desk_${receiver.id}`;
    if (receiver.currentNode !== recvDesk) {
      this._routeActor(receiver, recvDesk, 'auto_work', WORK_HOLO_MAP[receiver.id]?.label);
    }
    this._routeActor(sender, recvDesk, 'handoff_deliver', `Handoff → ${receiver.emp.name}`);
    sender.handoffMeta = { scenario: sc, receiverId: receiver.id };
    sender.bubbleText = `Bawa ${sc.packetLabel} ke ${receiver.emp.name}...`;
    sender.bubbleTimer = 3.2;
  }

  _spawnHandoffPacket(fromActor, toActor, label, color) {
    if (!this.fxLayerEl) return;
    const pkt = document.createElement('div');
    pkt.className = 'handoff-packet';
    pkt.style.left = `${fromActor.x}%`;
    pkt.style.top = `${fromActor.y - 5}%`;
    pkt.style.setProperty('--pkt-color', color || '#C4552D');
    pkt.textContent = label;
    this.fxLayerEl.appendChild(pkt);

    requestAnimationFrame(() => {
      pkt.style.left = `${toActor.x}%`;
      pkt.style.top = `${toActor.y - 6}%`;
      pkt.classList.add('arriving');
    });
    setTimeout(() => pkt.remove(), 1450);
  }

  _spawnFootstep(x, y) {
    if (!this.fxLayerEl) return;
    const dot = document.createElement('span');
    dot.className = 'footstep-ripple';
    dot.style.left = `${x}%`;
    dot.style.top = `${y}%`;
    this.fxLayerEl.appendChild(dot);
    setTimeout(() => dot.remove(), 650);
  }

  getActiveDeskCount() {
    let n = 0;
    for (const a of this.actors.values()) {
      if (a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work') n++;
    }
    return n;
  }

  mount(stageContainer, { compact = false, roomFilter = 'all', selectedEmployeeId = 'nadia' } = {}) {
    this.mountEl = stageContainer;
    this.compact = compact;
    this.roomFilter = roomFilter;
    this.selectedEmployeeId = selectedEmployeeId;

    const actorsLayer = stageContainer.querySelector('[data-actors-layer]');
    const fxLayer = stageContainer.querySelector('[data-fx-layer]');
    if (!actorsLayer) return;

    this.stageEl = actorsLayer;
    this.fxLayerEl = fxLayer;
    actorsLayer.innerHTML = '';

    // Create persistent DOM node for every full-body 3D clay employee
    for (const actor of this.actors.values()) {
      const holo = WORK_HOLO_MAP[actor.id] || { glyph: 'AI', color: actor.emp.accent };
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'living-actor';
      btn.dataset.selectEmployee = actor.id;
      btn.style.setProperty('--actor-accent', actor.emp.accent);
      btn.style.setProperty('--holo-color', holo.color);
      btn.innerHTML = `
        <div class="living-bubble hidden" data-bubble></div>
        <div class="living-work-tag hidden" data-work-tag>
          <span class="work-live-dot"></span>
          <span data-work-text></span>
        </div>
        <div class="work-holo hidden" data-holo>
          <span class="holo-chip">${escapeHtml(holo.glyph)}</span>
        </div>
        <div class="coffee-steam hidden" data-steam>
          <span></span><span></span><span></span>
        </div>
        <div class="actor-floor-ring" data-ring></div>
        <div class="actor-ground-shadow" data-shadow></div>
        <div class="sprite-rig" data-rig>
          <img class="sprite-img" src="/assets/sprites/${actor.id}.png" alt="${escapeHtml(actor.emp.name)}" draggable="false" />
        </div>
        <span class="living-nameplate" data-nameplate>${escapeHtml(actor.emp.name)}</span>
      `;
      actorsLayer.appendChild(btn);
      actor.el = btn;
      actor.refs = {
        bubble: btn.querySelector('[data-bubble]'),
        workTag: btn.querySelector('[data-work-tag]'),
        workText: btn.querySelector('[data-work-text]'),
        holo: btn.querySelector('[data-holo]'),
        steam: btn.querySelector('[data-steam]'),
        rig: btn.querySelector('[data-rig]'),
        img: btn.querySelector('.sprite-img'),
        shadow: btn.querySelector('[data-shadow]')
      };
      actor.currentSpriteMode = 'stand';
    }

    // Create persistent DOM node for full-body Studio Cat Mochi
    if (this.mochi) {
      const catBtn = document.createElement('button');
      catBtn.type = 'button';
      catBtn.className = 'living-actor is-cat';
      catBtn.dataset.petCat = '1';
      catBtn.innerHTML = `
        <div class="living-bubble hidden" data-bubble></div>
        <div class="actor-ground-shadow cat-shadow" data-shadow></div>
        <div class="sprite-rig cat-rig" data-rig>
          <img class="sprite-img cat-sprite" src="/assets/sprites/mochi-sit.png" alt="Mochi Kucing Studio" draggable="false" />
        </div>
        <span class="living-nameplate cat-nameplate">Mochi</span>
      `;
      actorsLayer.appendChild(catBtn);
      this.mochi.el = catBtn;
      this.mochi.currentSpriteMode = 'nap';
      this.mochi.refs = {
        bubble: catBtn.querySelector('[data-bubble]'),
        rig: catBtn.querySelector('[data-rig]'),
        img: catBtn.querySelector('.cat-sprite'),
        shadow: catBtn.querySelector('[data-shadow]')
      };
    }

    this._renderFrameToDom();
    this.start();
  }

  updateViewPrefs({ roomFilter, selectedEmployeeId }) {
    if (roomFilter !== undefined) this.roomFilter = roomFilter;
    if (selectedEmployeeId !== undefined) this.selectedEmployeeId = selectedEmployeeId;
    this._renderFrameToDom();
  }

  start() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this._stepSimulation(dt);
      this._renderFrameToDom();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _stepSimulation(dt) {
    // 1. Periodic autonomous cross-division agentic handoff scenario
    if (this.autonomousMode) {
      this.scenarioCooldown -= dt;
      if (this.scenarioCooldown <= 0) {
        const sc = AGENTIC_SCENARIOS[this.scenarioIdx % AGENTIC_SCENARIOS.length];
        this.scenarioIdx++;
        this._triggerHandoffScenario(sc);
        this.scenarioCooldown = 14 + Math.random() * 8;
      }
    }

    // 2. Step each of the 10 employees
    for (const actor of this.actors.values()) {
      actor.idlePhase += dt * 2.8;
      if (actor.bubbleTimer > 0) {
        actor.bubbleTimer = Math.max(0, actor.bubbleTimer - dt);
        if (actor.bubbleTimer === 0) actor.bubbleText = '';
      }

      if (actor.activity === 'walking' && actor.path.length > 0) {
        const nextPt = actor.path[0];
        const dx = nextPt.x - actor.x;
        const dy = nextPt.y - actor.y;
        const dist = Math.hypot(dx, dy);

        if (Math.abs(dx) > 0.3) actor.facing = dx >= 0 ? 1 : -1;
        actor.walkPhase += dt * (actor.serverWorking ? 14 : 11);
        actor.stepFxTimer -= dt;
        if (actor.stepFxTimer <= 0) {
          this._spawnFootstep(actor.x, actor.y);
          actor.stepFxTimer = 0.34;
        }

        const step = actor.speed * dt;
        if (dist <= step) {
          actor.x = nextPt.x;
          actor.y = nextPt.y;
          actor.currentNode = nextPt.id;
          actor.path.shift();

          if (actor.path.length === 0) {
            // Arrived at destination!
            if (nextPt.facing) actor.facing = nextPt.facing;
            if (actor.nextActivity === 'handoff_deliver' && actor.handoffMeta) {
              const { scenario, receiverId } = actor.handoffMeta;
              const recv = this.actors.get(receiverId);
              actor.activity = 'chatting';
              actor.stateTimer = 5.4;
              actor.bubbleText = scenario.fromLine;
              actor.bubbleTimer = 3.2;
              if (recv) {
                actor.facing = recv.x >= actor.x ? 1 : -1;
                recv.facing = actor.x >= recv.x ? 1 : -1;
                this._spawnHandoffPacket(actor, recv, scenario.packetLabel, scenario.color);
                setTimeout(() => {
                  if (recv) {
                    recv.bubbleText = scenario.toLine;
                    recv.bubbleTimer = 3.4;
                    if (!recv.serverWorking) {
                      recv.activity = 'auto_work';
                      recv.taskLabel = WORK_HOLO_MAP[recv.id]?.label || recv.emp.defaultWorkTask;
                      recv.stateTimer = 18;
                    }
                  }
                }, 1700);
                if (this.onAutonomousEvent) {
                  this.onAutonomousEvent({
                    from: actor.emp.name,
                    to: recv.emp.name,
                    packet: scenario.packetLabel,
                    line: scenario.fromLine
                  });
                }
              }
              actor.handoffMeta = null;
            } else {
              actor.activity = actor.nextActivity || (actor.serverWorking ? 'hook_work' : 'lounge');
              actor.stateTimer = actor.activity === 'auto_work' ? 14 + Math.random() * 12 : 7 + Math.random() * 8;
              if (actor.activity === 'coffee') {
                actor.bubbleText = actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
                actor.bubbleTimer = 4.2;
              } else if (actor.activity === 'whiteboard') {
                actor.bubbleText = 'Memetakan peluang cuan minggu ini...';
                actor.bubbleTimer = 4.0;
              }
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
        }
      } else if (!actor.serverWorking && !this.autonomousMode) {
        // IDLE LOUNGE natural ambient behavior (alive in Botanical Coffee Lounge, NEVER faking desk work!)
        actor.stateTimer -= dt;
        if (actor.stateTimer <= 0) {
          const roll = Math.random();
          if (roll < 0.45) {
            const nextSpot = LOUNGE_SPOTS[Math.floor(Math.random() * LOUNGE_SPOTS.length)];
            this._routeActor(actor, nextSpot, nextSpot.startsWith('espresso') ? 'coffee' : 'lounge', '');
          } else {
            actor.stateTimer = 10 + Math.random() * 10;
            actor.bubbleText = actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
            actor.bubbleTimer = 4.2;
          }
        }
      } else if (!actor.serverWorking && this.autonomousMode) {
        // Autonomous FSM transitions when not locked by a real Antigravity hook/worker
        actor.stateTimer -= dt;
        if (actor.stateTimer <= 0) {
          const roll = Math.random();
          if (actor.activity === 'auto_work') {
            // Take a coffee break or stroll to lounge / whiteboard
            if (roll < 0.55) {
              const spot = Math.random() < 0.45 ? 'espresso_front' : LOUNGE_SPOTS[Math.floor(Math.random() * LOUNGE_SPOTS.length)];
              this._routeActor(actor, spot, spot.startsWith('espresso') ? 'coffee' : 'lounge', '');
            } else if (roll < 0.72 && ['raka', 'nadia', 'ayu', 'arif'].includes(actor.id)) {
              this._routeActor(actor, 'whiteboard', 'whiteboard', 'Brainstorming');
            } else {
              // Stay focused at desk with a fresh micro-thought
              actor.stateTimer = 11 + Math.random() * 9;
              actor.bubbleText = `Progres ${WORK_HOLO_MAP[actor.id]?.label || 'divisi'} lancar!`;
              actor.bubbleTimer = 3.0;
            }
          } else {
            // Currently in lounge/coffee/chatting/whiteboard -> return to desk OR move to another lounge spot
            if (roll < 0.52) {
              this._routeActor(actor, `desk_${actor.id}`, 'auto_work', WORK_HOLO_MAP[actor.id]?.label || actor.emp.defaultWorkTask);
            } else if (roll < 0.8) {
              const nextSpot = LOUNGE_SPOTS[Math.floor(Math.random() * LOUNGE_SPOTS.length)];
              this._routeActor(actor, nextSpot, nextSpot.startsWith('espresso') ? 'coffee' : 'lounge', '');
            } else {
              actor.stateTimer = 6 + Math.random() * 6;
              actor.bubbleText = actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
              actor.bubbleTimer = 4.0;
            }
          }
        }
      }
    }

    // 3. Step Studio Cat Mochi
    if (this.mochi) {
      const m = this.mochi;
      m.idlePhase += dt * 3.4;
      if (m.bubbleTimer > 0) {
        m.bubbleTimer = Math.max(0, m.bubbleTimer - dt);
        if (m.bubbleTimer === 0) m.bubbleText = '';
      }
      if (m.activity === 'walking' && m.path.length > 0) {
        const nextPt = m.path[0];
        const dx = nextPt.x - m.x;
        const dy = nextPt.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.25) m.facing = dx >= 0 ? 1 : -1;
        m.walkPhase += dt * 15;
        const step = m.speed * dt;
        if (dist <= step) {
          m.x = nextPt.x;
          m.y = nextPt.y;
          m.currentNode = nextPt.id;
          m.path.shift();
          if (m.path.length === 0) {
            m.activity = m.currentNode === 'cat_cushion' ? 'napping' : 'visiting';
            m.stateTimer = 8 + Math.random() * 8;
            m.bubbleText = m.currentNode === 'cat_cushion' ? 'Mrrr... Zzz di bantal terakota' : 'Meow~ ngecek kerjaan tim!';
            m.bubbleTimer = 4.0;
          }
        } else {
          m.x += (dx / dist) * step;
          m.y += (dy / dist) * step;
        }
      } else {
        m.stateTimer -= dt;
        if (m.stateTimer <= 0) {
          const spots = ['cat_cushion', 'cat_cushion', 'coffee_table', 'hall_center', 'creative_aisle', 'soc_door', 'strategy_door'];
          const pick = spots[Math.floor(Math.random() * spots.length)];
          const start = findNearestNode(m.x, m.y);
          m.path = findPath(start, pick);
          m.activity = 'walking';
        }
      }
    }
  }

  _renderFrameToDom() {
    if (!this.stageEl) return;

    for (const actor of this.actors.values()) {
      const btn = actor.el;
      if (!btn) continue;
      const r = actor.refs;

      const isWalking = actor.activity === 'walking';
      const isWorking = actor.serverWorking || actor.activity === 'auto_work' || actor.activity === 'hook_work';
      const isCoffee = actor.activity === 'coffee';
      const curNodeObj = WAYPOINTS[actor.currentNode];
      const isSeatedPose = !isWalking && (isWorking || Boolean(curNodeObj?.seated));
      const isBehindDesk = isSeatedPose && Boolean(curNodeObj?.behindDesk);
      const curRoom = WAYPOINTS[findNearestNode(actor.x, actor.y)]?.room || 'all';
      const dimmed = !this.compact && this.roomFilter !== 'all' && curRoom !== 'all' && curRoom !== this.roomFilter;
      const selected = !this.compact && this.selectedEmployeeId === actor.id;

      // Dynamically swap between TRUE Seated 3D sprite (<id>-sit.png) & Standing/Walking sprite (<id>.png)
      const desiredSpriteMode = isSeatedPose ? 'sit' : 'stand';
      if (actor.currentSpriteMode !== desiredSpriteMode && r.img) {
        actor.currentSpriteMode = desiredSpriteMode;
        r.img.src = desiredSpriteMode === 'sit'
          ? `/assets/sprites/${actor.id}-sit.png`
          : `/assets/sprites/${actor.id}.png`;
      }

      // Exact isometric depth-sorted position
      btn.style.left = `${actor.x.toFixed(2)}%`;
      btn.style.top = `${actor.y.toFixed(2)}%`;
      btn.style.zIndex = String(selected ? 950 : Math.round(actor.y * 10));

      btn.classList.toggle('is-walking', isWalking);
      btn.classList.toggle('is-seated', isSeatedPose);
      btn.classList.toggle('behind-desk', isBehindDesk);
      btn.classList.toggle('is-working', isWorking);
      btn.classList.toggle('is-hook-live', actor.serverWorking);
      btn.classList.toggle('has-approval-badge', !isWorking && actor.attentionState === 'approval');
      btn.classList.toggle('has-error-badge', !isWorking && actor.attentionState === 'failed');
      btn.classList.toggle('is-coffee', isCoffee);
      btn.classList.toggle('dimmed', dimmed);
      btn.classList.toggle('selected', selected);

      // Natural human kinematics: calm breathing, realistic typing bursts (NOT metronome cardboard rocking!)
      const flipX = -actor.facing;
      let tx = 0;
      let ty = 0;
      let rot = 0;
      let skewX = 0;
      let sx = flipX;
      let sy = 1;
      let shadowScale = 1;

      if (isWalking) {
        // Restrained natural human stride (gentle lift, subtle lean, zero cartoon pendulum wobble)
        const hop = Math.abs(Math.sin(actor.walkPhase));
        const stride = Math.sin(actor.walkPhase);
        ty = -hop * 2.6;
        rot = stride * 1.45 + actor.facing * 1.2;
        skewX = stride * 1.2;
        sy = 1 + (hop - 0.5) * 0.025;
        sx = flipX;
        shadowScale = 1 - hop * 0.14;
      } else if (isSeatedPose) {
        // Natural human seated rhythm: steady calm reading alternating with realistic subtle typing bursts
        const breath = Math.sin(actor.idlePhase * 0.65);
        const burstCycle = Math.sin(actor.idlePhase * 0.25); // alternates typing vs reading pause
        const isTypingBurst = isWorking && burstCycle > 0.1;
        const typeMicro = isTypingBurst ? Math.sin(actor.idlePhase * 6.5) * 0.45 : 0;
        ty = breath * 0.55 + Math.abs(typeMicro) * 0.4;
        rot = isTypingBurst ? typeMicro * 0.45 : breath * 0.35;
        sy = 1 + breath * 0.01;
        shadowScale = isBehindDesk ? 0.01 : 0.84;
      } else {
        // Relaxed natural standing weight-shift (espresso bar, whiteboard, chat)
        const breath = Math.sin(actor.idlePhase * 0.6);
        ty = -breath * 0.65;
        rot = actor.activity === 'chatting' ? Math.sin(actor.idlePhase * 1.4) * 1.1 : breath * 0.45;
        sy = 1 + breath * 0.009;
      }

      r.rig.style.transform = `translate3d(${tx}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) skewX(${skewX.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      r.shadow.style.transform = `translateX(-50%) scale(${shadowScale.toFixed(2)})`;

      // Floating holographic monitor work tag & live status badge
      r.holo.classList.toggle('hidden', !isWorking);
      r.steam.classList.toggle('hidden', !isCoffee);

      if (actor.bubbleText) {
        r.bubble.textContent = actor.bubbleText;
        r.bubble.classList.remove('hidden');
        r.workTag.classList.add('hidden');
      } else {
        r.bubble.classList.add('hidden');
        if (isWorking) {
          r.workText.textContent = actor.liveJob
            ? `LIVE • ${actor.liveJob.stage || actor.liveJob.job_type}`
            : actor.serverWorking
            ? `AGY • ${actor.taskLabel}`
            : `SIM • ${actor.taskLabel}`;
          r.workTag.classList.remove('hidden');
        } else if (actor.attentionState === 'failed') {
          r.workText.textContent = 'ERROR • Cek Log';
          r.workTag.classList.remove('hidden');
        } else if (actor.attentionState === 'approval') {
          r.workText.textContent = 'BUTUH APPROVAL';
          r.workTag.classList.remove('hidden');
        } else {
          r.workTag.classList.add('hidden');
        }
      }
    }

    // Render full-body Studio Cat Mochi
    if (this.mochi && this.mochi.el) {
      const m = this.mochi;
      const curRoom = WAYPOINTS[findNearestNode(m.x, m.y)]?.room || 'lounge';
      const dimmed = !this.compact && this.roomFilter !== 'all' && curRoom !== 'all' && curRoom !== this.roomFilter;
      m.el.style.left = `${m.x.toFixed(2)}%`;
      m.el.style.top = `${m.y.toFixed(2)}%`;
      m.el.style.zIndex = String(Math.round(m.y * 10) + 1);
      m.el.classList.toggle('dimmed', dimmed);

      const desiredCatMode = m.activity === 'napping' ? 'nap' : 'walk';
      if (m.currentSpriteMode !== desiredCatMode && m.refs.img) {
        m.currentSpriteMode = desiredCatMode;
        m.refs.img.src = desiredCatMode === 'nap' ? '/assets/sprites/mochi-sit.png' : '/assets/sprites/mochi.png';
      }
      m.el.classList.toggle('is-napping', m.activity === 'napping');

      let ty = 0;
      let rot = 0;
      let sy = 1;
      if (m.activity === 'walking') {
        const hop = Math.abs(Math.sin(m.walkPhase));
        ty = -hop * 4.5;
        rot = Math.sin(m.walkPhase) * 5;
      } else if (m.activity === 'napping') {
        const purr = Math.sin(m.idlePhase * 0.85);
        sy = 1 + purr * 0.032;
        ty = 1;
      }
      m.refs.rig.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${-m.facing}, ${sy.toFixed(3)})`;
      if (m.bubbleText) {
        m.refs.bubble.textContent = m.bubbleText;
        m.refs.bubble.classList.remove('hidden');
      } else {
        m.refs.bubble.classList.add('hidden');
      }
    }
  }

  getActorSnapshot(empId) {
    const a = this.actors.get(empId);
    if (!a) return null;
    const isWorking = a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work';
    const labelMap = {
      hook_work: a.liveJob ? `LIVE JOB (${a.liveJob.job_id.slice(0, 10)})` : 'LIVE Antigravity di Meja',
      auto_work: 'SIMULATION — Meja Kerja',
      walking: 'Sedang Berjalan di Koridor',
      coffee: 'IDLE LOUNGE — Espresso Bar',
      chatting: 'Diskusi / Handoff',
      whiteboard: 'SIMULATION — Whiteboard',
      lounge: 'IDLE LOUNGE — Botanical Lounge'
    };
    return {
      activity: a.activity,
      isWorking,
      serverWorking: a.serverWorking,
      liveJob: a.liveJob || null,
      attentionState: a.attentionState || null,
      attentionJob: a.attentionJob || null,
      statusText: a.liveJob
        ? `LIVE JOB • ${a.liveJob.status}`
        : a.serverWorking
        ? 'LIVE Antigravity di Meja'
        : a.attentionState === 'failed'
        ? 'PERLU PERHATIAN (FAILED)'
        : a.attentionState === 'approval'
        ? 'MENUNGGU APPROVAL RIFQY'
        : (labelMap[a.activity] || 'IDLE LOUNGE'),
      taskLabel: a.taskLabel || a.emp.defaultWorkTask
    };
  }

  triggerNextHandoff() {
    const sc = AGENTIC_SCENARIOS[this.scenarioIdx % AGENTIC_SCENARIOS.length];
    this.scenarioIdx++;
    this._triggerHandoffScenario(sc);
    return sc;
  }
}

export const officeEngine = new OfficeLiveEngine();
