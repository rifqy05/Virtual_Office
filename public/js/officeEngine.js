import { icon } from './icons.js';

// Obstacle-free isometric corridor graph calibrated pixel-by-pixel against office-loft-empty.jpg!
// Every corridor link traces strictly over open floor (NEVER cutting through Strategy desk clusters,
// Creative monitor rows, glass SOC walls, espresso counter, or the round coffee table).
const WAYPOINTS = {
  // === Open Central Hallway ===
  hall_center:          { x: 50.8, y: 53.5, room: 'all',      links: ['hall_north', 'hall_soc', 'hall_creative', 'hall_lounge'] },
  hall_north:           { x: 48.2, y: 46.8, room: 'strategy', links: ['hall_center', 'strategy_entry', 'strategy_aisle_east'] },
  hall_soc:             { x: 56.8, y: 49.6, room: 'soc',      links: ['hall_center', 'soc_door'] },
  hall_creative:        { x: 48.2, y: 62.0, room: 'creative', links: ['hall_center', 'creative_entry'] },
  hall_lounge:          { x: 55.6, y: 61.2, room: 'lounge',   links: ['hall_center', 'lounge_west_1', 'espresso_front_1'] },

  // === Strategy & Bisnis Loft (Top-Left Warm Parquet — strictly around BOTH desk clusters!) ===
  strategy_entry:       { x: 43.2, y: 48.2, room: 'strategy', links: ['hall_north', 'strategy_aisle_south', 'strategy_aisle_mid'] },
  strategy_aisle_east:  { x: 47.6, y: 39.8, room: 'strategy', links: ['hall_north', 'desk_arif'] },
  strategy_aisle_south: { x: 36.2, y: 48.6, room: 'strategy', links: ['strategy_entry', 'desk_ayu'] },
  strategy_aisle_mid:   { x: 34.8, y: 42.2, room: 'strategy', links: ['strategy_entry', 'strategy_aisle_center'] },
  strategy_aisle_center:{ x: 29.8, y: 33.8, room: 'strategy', links: ['strategy_aisle_mid', 'strategy_aisle_north', 'strategy_aisle_west'] },
  strategy_aisle_north: { x: 31.2, y: 27.6, room: 'strategy', links: ['strategy_aisle_center', 'desk_nadia'] },
  strategy_aisle_west:  { x: 22.8, y: 33.2, room: 'strategy', links: ['strategy_aisle_center', 'desk_raka', 'whiteboard'] },
  whiteboard:           { x: 21.2, y: 30.8, room: 'strategy', links: ['strategy_aisle_west'], facing: -1 },
  desk_raka:            { x: 18.6, y: 36.4, room: 'strategy', links: ['strategy_aisle_west'], facing: 1,  seated: true, behindDesk: true },
  desk_ayu:             { x: 31.2, y: 47.6, room: 'strategy', links: ['strategy_aisle_south'], facing: -1, seated: true, behindDesk: false },
  desk_nadia:           { x: 34.1, y: 26.4, room: 'strategy', links: ['strategy_aisle_north'], facing: 1,  seated: true, behindDesk: true },
  desk_arif:            { x: 43.4, y: 36.6, room: 'strategy', links: ['strategy_aisle_east'], facing: -1, seated: true, behindDesk: false },

  // === Dark Glass Cyber SOC Pod (Top-Right — strictly through open glass door at x:61.8, y:47.5) ===
  soc_door:             { x: 61.8, y: 47.5, room: 'soc',      links: ['hall_soc', 'soc_inside'] },
  soc_inside:           { x: 67.2, y: 39.2, room: 'soc',      links: ['soc_door', 'desk_fajar', 'soc_right_walk'] },
  soc_right_walk:       { x: 73.2, y: 37.6, room: 'soc',      links: ['soc_inside', 'desk_dimas'] },
  desk_fajar:           { x: 64.0, y: 35.0, room: 'soc',      links: ['soc_inside'], facing: -1, seated: true, behindDesk: false },
  desk_dimas:           { x: 76.2, y: 34.4, room: 'soc',      links: ['soc_right_walk'], facing: 1, seated: true, behindDesk: true },

  // === Creative & Engineering Loft (Bottom-Left — TWO separate aisles so nobody EVER walks over monitors!) ===
  creative_entry:       { x: 46.8, y: 67.2, room: 'creative', links: ['hall_creative', 'creative_aisle_back_1', 'creative_aisle_front_1'] },
  // Upper aisle strictly between back row chairs & front row monitors
  creative_aisle_back_1:{ x: 35.0, y: 69.8, room: 'creative', links: ['creative_entry', 'creative_aisle_back_2', 'desk_salsa'] },
  creative_aisle_back_2:{ x: 25.8, y: 75.5, room: 'creative', links: ['creative_aisle_back_1', 'desk_kirana'] },
  // Lower aisle strictly behind front row chairs (southeast side of front desks)
  creative_aisle_front_1:{ x: 44.8, y: 76.0, room: 'creative', links: ['creative_entry', 'desk_tiara', 'creative_aisle_front_2'] },
  creative_aisle_front_2:{ x: 37.4, y: 83.4, room: 'creative', links: ['creative_aisle_front_1', 'desk_bima'] },
  desk_salsa:           { x: 29.8, y: 68.5, room: 'creative', links: ['creative_aisle_back_1'], facing: -1, seated: true, behindDesk: false },
  desk_kirana:          { x: 21.8, y: 74.2, room: 'creative', links: ['creative_aisle_back_2'], facing: -1, seated: true, behindDesk: false },
  desk_tiara:           { x: 41.2, y: 76.8, room: 'creative', links: ['creative_aisle_front_1'], facing: -1, seated: true, behindDesk: false },
  desk_bima:            { x: 33.8, y: 82.8, room: 'creative', links: ['creative_aisle_front_2'], facing: -1, seated: true, behindDesk: false },

  // === Botanical Coffee Lounge (Bottom-Right — strictly AROUND espresso counter & round coffee table!) ===
  // Both espresso spots sit cleanly on the open beige floor northwest of the marble counter!
  espresso_front_1:     { x: 60.4, y: 62.6, room: 'lounge',   links: ['hall_lounge', 'espresso_front_2', 'lounge_west_1'], facing: 1, isCoffeeSpot: true },
  espresso_front_2:     { x: 65.2, y: 59.6, room: 'lounge',   links: ['espresso_front_1'], facing: 1, isCoffeeSpot: true },
  lounge_west_1:        { x: 57.8, y: 76.0, room: 'lounge',   links: ['hall_lounge', 'espresso_front_1', 'lounge_west_2'], facing: 1 },
  lounge_west_2:        { x: 62.2, y: 83.2, room: 'lounge',   links: ['lounge_west_1', 'lounge_deck_south', 'lounge_rug_west'], facing: 1 },
  lounge_deck_south:    { x: 66.8, y: 87.0, room: 'lounge',   links: ['lounge_west_2', 'lounge_rug_south', 'cat_cushion'], facing: 1 },
  lounge_rug_west:      { x: 70.6, y: 78.6, room: 'lounge',   links: ['lounge_west_2', 'lounge_north_sofa', 'lounge_rug_south'], facing: 1 },
  lounge_north_sofa:    { x: 76.0, y: 70.2, room: 'lounge',   links: ['lounge_rug_west', 'sofa_left'], facing: 1 },
  lounge_rug_south:     { x: 77.2, y: 87.2, room: 'lounge',   links: ['lounge_deck_south', 'lounge_rug_west', 'sofa_front_walk'], facing: -1 },
  sofa_front_walk:      { x: 80.6, y: 82.6, room: 'lounge',   links: ['lounge_rug_south', 'sofa_front', 'sofa_mid'], facing: -1 },

  // 3 Exclusive Terracotta Sofa Cushions (strictly 1 occupant each, centered squarely on cushions!)
  sofa_left:            { x: 79.4, y: 71.8, room: 'lounge',   links: ['lounge_north_sofa'], facing: -1, seated: true, onSofa: true },
  sofa_mid:             { x: 83.2, y: 74.8, room: 'lounge',   links: ['sofa_front_walk'], facing: -1, seated: true, onSofa: true },
  sofa_front:           { x: 83.8, y: 80.2, room: 'lounge',   links: ['sofa_front_walk'], facing: -1, seated: true, onSofa: true },

  // Studio Cat Mochi's Exclusive Cushion
  cat_cushion:          { x: 71.6, y: 88.6, room: 'lounge',   links: ['lounge_deck_south'] }
};

// 12 exclusive open lounge/corridor spots (more spots than 10 employees -> ZERO double-sitting ever!)
const EXCLUSIVE_LOUNGE_SPOTS = [
  'sofa_left',
  'sofa_mid',
  'sofa_front',
  'espresso_front_1',
  'espresso_front_2',
  'lounge_west_1',
  'lounge_west_2',
  'lounge_deck_south',
  'lounge_rug_west',
  'lounge_rug_south',
  'hall_lounge',
  'hall_soc'
];

const WORK_HOLO_MAP = {
  raka:   { glyph: 'TREND', label: 'Scan Tren AI', color: '#8FA368' },
  nadia:  { glyph: 'PLAN',  label: 'Sprint 7 Divisi', color: '#D4683E' },
  tiara:  { glyph: '9:16',  label: 'Opuscar Film', color: '#E07A52' },
  bima:   { glyph: '7 PNG', label: 'Carousel Brand', color: '#C4552D' },
  kirana: { glyph: '{ }',   label: 'Code Micro-SaaS', color: '#4B8BB2' },
  salsa:  { glyph: 'QC 97', label: 'Audit Desain', color: '#C9953B' },
  fajar:  { glyph: 'OWASP', label: 'Blue Team SOC', color: '#28C78E' },
  dimas:  { glyph: 'DIFF',  label: 'Red/AppSec', color: '#38B89A' },
  ayu:    { glyph: 'Rp59k', label: 'Funnel Lynk.id', color: '#D27750' },
  arif:   { glyph: 'DEAL',  label: 'Outreach UMKM', color: '#4B8A6E' }
};

const AGENTIC_SCENARIOS = [
  { from: 'fajar', to: 'tiara', fromLine: 'Tiara! Ada pola CVE baru — cocok buat Pilot!', toLine: 'Siap Fajar! Kupasang di storyboard 9:16.', packetLabel: 'CVE Brief', color: '#28C78E' },
  { from: 'raka', to: 'nadia', fromLine: 'Nadia, sumber primer riset baru sudah terverifikasi.', toLine: 'Oke Raka! Aku skor & teruskan ke Tiara.', packetLabel: 'Research KB', color: '#C4552D' },
  { from: 'tiara', to: 'bima', fromLine: 'Bima, render 9:16 lulus QC Salsa (-14 LUFS).', toLine: 'Mantap Tiara! Siap racik caption & jadwal.', packetLabel: 'MP4 Master', color: '#D4683E' },
  { from: 'kirana', to: 'salsa', fromLine: 'Salsa, update Header Checker siap dites QA.', toLine: 'Oke Kirana! Aku cek seluruh edge-case sekarang.', packetLabel: 'MVP Build', color: '#3B6E8C' }
];

function findNearestNode(x, y, allowSeats = true) {
  let best = 'hall_center';
  let bestD = Infinity;
  for (const [id, n] of Object.entries(WAYPOINTS)) {
    if (id === 'cat_cushion') continue;
    if (!allowSeats && (n.seated || id.startsWith('desk_'))) continue;
    const d = (n.x - x) ** 2 + (n.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best;
}

function findPath(startNode, endNode) {
  if (startNode === endNode) return [{ id: endNode, ...WAYPOINTS[endNode] }];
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
    this.actors = new Map();
    this.reservedNodes = new Map(); // nodeId -> empId (STRICT capacity = 1, prevents ALL double-sitting!)
    this.mochi = null;
    this.rafId = null;
    this.lastTs = 0;
    this.autonomousMode = false; // Default: LIVE BACKEND (Idle Lounge + Real Jobs; toggle for explicit SIMULATION)
    this.scenarioCooldown = 5.5;
    this.scenarioIdx = 0;
    this.roomFilter = 'all';
    this.selectedEmployeeId = 'nadia';
    this.compact = false;
    this.initialized = false;
    this.onAutonomousEvent = null;
  }

  _releaseReservation(empId) {
    for (const [nodeId, owner] of this.reservedNodes.entries()) {
      if (owner === empId) this.reservedNodes.delete(nodeId);
    }
  }

  _isNodeFree(nodeId, empId) {
    const owner = this.reservedNodes.get(nodeId);
    return !owner || owner === empId;
  }

  _reserveNode(empId, nodeId) {
    this._releaseReservation(empId);
    if (nodeId) this.reservedNodes.set(nodeId, empId);
  }

  _pickFreeLoungeSpot(empId, excludeNode = null) {
    const free = EXCLUSIVE_LOUNGE_SPOTS.filter((id) => id !== excludeNode && this._isNodeFree(id, empId));
    if (!free.length) return excludeNode || 'hall_lounge';
    return free[Math.floor(Math.random() * free.length)];
  }

  initActors(employees, serverStates, studioCat) {
    if (this.initialized) {
      this.syncServerStates(serverStates);
      return;
    }
    this.initialized = true;
    this.reservedNodes.clear();

    // Assign EVERY single employee to a STRICTLY UNIQUE exclusive spot (spread naturally across lounge + atrium!)
    const initialExclusiveSpots = [
      'espresso_front_1', // raka
      'sofa_left',        // nadia
      'hall_lounge',      // tiara (open sunlit atrium entrance — uncrowded lounge!)
      'sofa_mid',         // bima
      'lounge_rug_west',  // kirana
      'sofa_front',       // salsa
      'espresso_front_2', // fajar
      'lounge_west_2',    // dimas
      'lounge_deck_south',// ayu
      'hall_soc'          // arif (open central walkway — keeps coffee table 100% clear!)
    ];

    employees.forEach((emp, idx) => {
      const serverSt = serverStates[emp.id] || { status: 'idle' };
      const isWorkingNow = serverSt.status === 'working';
      const startNodeId = isWorkingNow
        ? `desk_${emp.id}`
        : initialExclusiveSpots[idx % initialExclusiveSpots.length];
      const startPt = WAYPOINTS[startNodeId] || WAYPOINTS.hall_lounge;
      this._reserveNode(emp.id, startNodeId);

      const initialAct = isWorkingNow
        ? 'hook_work'
        : startPt.isCoffeeSpot
        ? 'coffee'
        : 'lounge';

      const actor = {
        emp,
        id: emp.id,
        x: startPt.x,
        y: startPt.y,
        currentNode: startNodeId,
        targetNode: startNodeId,
        facing: startPt.facing || 1,
        path: [],
        baseSpeed: 5.4 + (idx % 3) * 0.35, // Natural relaxed human walking speed (no frantic ice-skating!)
        curSpeed: 0,
        walkPhase: idx * 1.1,
        idlePhase: idx * 0.85,
        activity: initialAct,
        nextActivity: null,
        serverWorking: isWorkingNow,
        liveJob: null,
        attentionState: null,
        attentionJob: null,
        taskLabel: isWorkingNow ? (serverSt.taskLabel || emp.defaultWorkTask) : '',
        bubbleText: '',
        bubbleTimer: 0,
        stateTimer: 10 + ((idx * 3.1) % 14),
        stepFxTimer: 0,
        el: null
      };

      this.actors.set(emp.id, actor);
    });

    const startCat = WAYPOINTS.cat_cushion;
    this.mochi = {
      cat: studioCat,
      x: startCat.x,
      y: startCat.y,
      currentNode: 'cat_cushion',
      facing: -1,
      path: [],
      speed: 4.8,
      walkPhase: 0,
      idlePhase: 0,
      activity: 'napping',
      stateTimer: 7.5,
      bubbleText: 'Mrrr... Zzz',
      bubbleTimer: 4.2,
      el: null
    };
  }

  _routeActor(actor, requestedNodeId, arrivalActivity, taskLabel = null, { urgent = false } = {}) {
    let targetNodeId = requestedNodeId;
    // Enforce strict seat lock: if another employee already holds a non-desk spot, pick nearest free spot!
    if (!targetNodeId.startsWith('desk_') && !this._isNodeFree(targetNodeId, actor.id)) {
      targetNodeId = this._pickFreeLoungeSpot(actor.id, actor.currentNode);
      const pt = WAYPOINTS[targetNodeId];
      arrivalActivity = pt?.isCoffeeSpot ? 'coffee' : 'lounge';
    }

    this._reserveNode(actor.id, targetNodeId);
    const startId = WAYPOINTS[actor.currentNode] ? actor.currentNode : findNearestNode(actor.x, actor.y, false);
    const waypoints = findPath(startId, targetNodeId);

    actor.path = waypoints;
    actor.targetNode = targetNodeId;
    actor.targetSpeed = urgent ? 8.2 : actor.baseSpeed;
    actor.activity = 'walking';
    actor.nextActivity = arrivalActivity;
    if (taskLabel !== null) actor.taskLabel = taskLabel;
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
          this._routeActor(actor, deskId, 'hook_work', actor.taskLabel, { urgent: true });
          // Cap simultaneous hallway speech bubbles at 2 so sprint walks stay clean & cinematic!
          let activeBubbles = 0;
          for (const other of this.actors.values()) {
            if (other.bubbleTimer > 0) activeBubbles++;
          }
          if (activeBubbles < 2) {
            actor.bubbleText = `Menuju meja: ${actor.taskLabel.slice(0, 24)}`;
            actor.bubbleTimer = 2.6;
          }
        }
      } else if (wasWorking && !nowWorking && !actor.liveJob) {
        const spot = this._pickFreeLoungeSpot(empId);
        const pt = WAYPOINTS[spot];
        this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : 'lounge', '');
        actor.bubbleText = 'Tugas beres! Istirahat di Lounge.';
        actor.bubbleTimer = 3.6;
      }
    }
  }

  syncBackendJobs(jobSummary) {
    if (!jobSummary) return;
    const activeByEmp = new Map();
    const attentionByEmp = new Map();

    for (const j of jobSummary.activeJobs || []) activeByEmp.set(j.employee_id, j);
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
          this._routeActor(actor, deskId, 'hook_work', actor.taskLabel, { urgent: true });
          actor.bubbleText = `[${liveJob.job_id.slice(0, 10)}] ${actor.taskLabel.slice(0, 26)}`;
          actor.bubbleTimer = 3.4;
        }
      } else if (hadJob && !liveJob) {
        actor.serverWorking = false;
        const spot = this._pickFreeLoungeSpot(actor.id);
        const pt = WAYPOINTS[spot];
        this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : 'lounge', '');
      }
    }
  }

  playRealHandoff(handoff) {
    if (!handoff) return;
    const fromActor = this.actors.get(handoff.from_employee);
    const toActor = this.actors.get(handoff.to_employee);
    if (!fromActor || !toActor) return;
    this._spawnHandoffPacket(fromActor, toActor, handoff.packet_label || 'Handoff', '#28C78E');
    fromActor.bubbleText = `Kirim ${handoff.packet_label || 'Brief'} → ${toActor.emp.name}`;
    fromActor.bubbleTimer = 3.4;
    toActor.bubbleText = `Diterima! (${handoff.packet_label || 'Task'})`;
    toActor.bubbleTimer = 3.6;
  }

  setAutonomousMode(enabled) {
    this.autonomousMode = Boolean(enabled);
    if (!this.autonomousMode) {
      for (const actor of this.actors.values()) {
        if (!actor.serverWorking && !actor.liveJob) {
          const spot = this._pickFreeLoungeSpot(actor.id);
          const pt = WAYPOINTS[spot];
          this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : 'lounge', '');
        }
      }
    } else {
      this.scenarioCooldown = 2.0;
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
      actor.bubbleText = 'Oke, langsung ke meja kerja!';
      actor.bubbleTimer = 2.8;
    } else if (destType === 'coffee') {
      const coffeeNode = this._isNodeFree('espresso_front_1', empId) ? 'espresso_front_1' : 'espresso_front_2';
      this._routeActor(actor, coffeeNode, 'coffee', '');
      actor.bubbleText = 'Ambil kopi dulu sebentar~';
      actor.bubbleTimer = 3.0;
    } else if (destType === 'whiteboard') {
      this._routeActor(actor, 'whiteboard', 'whiteboard', 'Brainstorming');
      actor.bubbleText = 'Cek papan strategi...';
      actor.bubbleTimer = 3.2;
    } else if (destType === 'handoff') {
      const sc = AGENTIC_SCENARIOS.find((s) => s.from === empId) || AGENTIC_SCENARIOS[0];
      this._triggerHandoffScenario(sc);
    }
  }

  walkSelectedToPoint(xPct, yPct) {
    const actor = this.actors.get(this.selectedEmployeeId);
    if (!actor || actor.serverWorking) return;
    const nearest = findNearestNode(xPct, yPct, true);
    const pt = WAYPOINTS[nearest];
    const arrival = nearest.startsWith('desk_')
      ? 'auto_work'
      : pt?.isCoffeeSpot
      ? 'coffee'
      : nearest === 'whiteboard'
      ? 'whiteboard'
      : 'lounge';
    this._routeActor(actor, nearest, arrival);
  }

  petCat() {
    if (!this.mochi) return;
    const targets = ['cat_cushion', 'lounge_deck_south', 'lounge_west_2', 'hall_lounge', 'hall_center'];
    const next = targets[Math.floor(Math.random() * targets.length)];
    const start = WAYPOINTS[this.mochi.currentNode] ? this.mochi.currentNode : 'cat_cushion';
    this.mochi.path = findPath(start, next);
    this.mochi.activity = 'walking';
    this.mochi.bubbleText = 'Mrrr~ patroli studio!';
    this.mochi.bubbleTimer = 3.6;
  }

  _triggerHandoffScenario(sc) {
    const sender = this.actors.get(sc.from);
    const receiver = this.actors.get(sc.to);
    if (!sender || !receiver || sender.serverWorking || receiver.serverWorking) return;
    const recvDesk = `desk_${receiver.id}`;
    if (receiver.currentNode !== recvDesk) {
      this._routeActor(receiver, recvDesk, 'auto_work', WORK_HOLO_MAP[receiver.id]?.label);
    }
    // Sender walks to the aisle node right beside receiver's desk (NEVER overlapping on top of receiver's chair!)
    const adjacentNode = WAYPOINTS[recvDesk]?.links?.[0] || 'hall_center';
    this._routeActor(sender, adjacentNode, 'handoff_deliver', `Demo → ${receiver.emp.name}`);
    sender.handoffMeta = { scenario: sc, receiverId: receiver.id };
    sender.bubbleText = `Bawa ${sc.packetLabel} ke ${receiver.emp.name}...`;
    sender.bubbleTimer = 3.0;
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

    for (const actor of this.actors.values()) {
      const holo = WORK_HOLO_MAP[actor.id] || { glyph: 'AI', color: actor.emp.accent };
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'living-actor';
      btn.dataset.selectEmployee = actor.id;
      btn.style.setProperty('--actor-accent', actor.emp.accent);
      btn.style.setProperty('--holo-color', holo.color);
      // 3-layer articulated walking rig + single clean seated sprite + cozy sofa ceramic mug!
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
          <img class="sprite-img sprite-single" src="/assets/sprites/${actor.id}.png" alt="${escapeHtml(actor.emp.name)}" draggable="false" />
          <div class="walk-rig hidden" data-walk-rig>
            <img class="walk-part walk-leg-l" src="/assets/sprites/${actor.id}.png" alt="" draggable="false" />
            <img class="walk-part walk-leg-r" src="/assets/sprites/${actor.id}.png" alt="" draggable="false" />
            <img class="walk-part walk-upper" src="/assets/sprites/${actor.id}.png" alt="" draggable="false" />
          </div>
          <span class="sofa-mug hidden" data-sofa-mug aria-hidden="true"></span>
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
        img: btn.querySelector('.sprite-single'),
        walkRig: btn.querySelector('[data-walk-rig]'),
        legL: btn.querySelector('.walk-leg-l'),
        legR: btn.querySelector('.walk-leg-r'),
        upper: btn.querySelector('.walk-upper'),
        sofaMug: btn.querySelector('[data-sofa-mug]'),
        shadow: btn.querySelector('[data-shadow]')
      };
      actor.currentSpriteMode = 'stand';
    }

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
    if (this.autonomousMode) {
      this.scenarioCooldown -= dt;
      if (this.scenarioCooldown <= 0) {
        const sc = AGENTIC_SCENARIOS[this.scenarioIdx % AGENTIC_SCENARIOS.length];
        this.scenarioIdx++;
        this._triggerHandoffScenario(sc);
        this.scenarioCooldown = 16 + Math.random() * 8;
      }
    }

    for (const actor of this.actors.values()) {
      actor.idlePhase += dt * 2.2;
      if (actor.bubbleTimer > 0) {
        actor.bubbleTimer = Math.max(0, actor.bubbleTimer - dt);
        if (actor.bubbleTimer === 0) actor.bubbleText = '';
      }

      if (actor.activity === 'walking' && actor.path.length > 0) {
        const nextPt = actor.path[0];
        const dx = nextPt.x - actor.x;
        const dy = nextPt.y - actor.y;
        const dist = Math.hypot(dx, dy);

        // Smooth facing with hysteresis (prevents jarring rapid left/right snapping)
        if (Math.abs(dx) > 0.6) actor.facing = dx >= 0 ? 1 : -1;

        // Smooth human ease-in / ease-out velocity
        const isLastLeg = actor.path.length === 1;
        const desiredSpd = isLastLeg && dist < 3.5 ? Math.max(2.2, (dist / 3.5) * (actor.targetSpeed || actor.baseSpeed)) : (actor.targetSpeed || actor.baseSpeed);
        actor.curSpeed += (desiredSpd - actor.curSpeed) * Math.min(1, dt * 7);
        actor.walkPhase += dt * (actor.curSpeed * 1.45);

        const step = actor.curSpeed * dt;
        if (dist <= step) {
          actor.x = nextPt.x;
          actor.y = nextPt.y;
          actor.currentNode = nextPt.id;
          actor.path.shift();

          if (actor.path.length === 0) {
            actor.curSpeed = 0;
            if (nextPt.facing) actor.facing = nextPt.facing;
            if (actor.nextActivity === 'handoff_deliver' && actor.handoffMeta) {
              const { scenario, receiverId } = actor.handoffMeta;
              const recv = this.actors.get(receiverId);
              actor.activity = 'chatting';
              actor.stateTimer = 5.5;
              actor.bubbleText = scenario.fromLine;
              actor.bubbleTimer = 3.2;
              if (recv) {
                actor.facing = recv.x >= actor.x ? 1 : -1;
                this._spawnHandoffPacket(actor, recv, scenario.packetLabel, scenario.color);
                setTimeout(() => {
                  if (recv) {
                    recv.bubbleText = scenario.toLine;
                    recv.bubbleTimer = 3.2;
                  }
                }, 1500);
              }
              actor.handoffMeta = null;
            } else {
              actor.activity = actor.nextActivity || (actor.serverWorking ? 'hook_work' : 'lounge');
              actor.stateTimer = actor.activity === 'auto_work' ? 16 + Math.random() * 12 : 11 + Math.random() * 12;
              if (actor.activity === 'coffee') {
                actor.bubbleText = actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
                actor.bubbleTimer = 4.0;
              }
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
        }
      } else if (!actor.serverWorking && !this.autonomousMode) {
        // IDLE LOUNGE natural relaxed behavior — ONLY moves to STRICTLY FREE lounge spots!
        actor.stateTimer -= dt;
        if (actor.stateTimer <= 0) {
          const roll = Math.random();
          if (roll < 0.32) {
            const nextSpot = this._pickFreeLoungeSpot(actor.id, actor.currentNode);
            const pt = WAYPOINTS[nextSpot];
            this._routeActor(actor, nextSpot, pt?.isCoffeeSpot ? 'coffee' : 'lounge', '');
          } else {
            actor.stateTimer = 11 + Math.random() * 12;
            actor.bubbleText = actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
            actor.bubbleTimer = 4.0;
          }
        }
      } else if (!actor.serverWorking && this.autonomousMode) {
        actor.stateTimer -= dt;
        if (actor.stateTimer <= 0) {
          if (actor.activity === 'auto_work') {
            const spot = this._pickFreeLoungeSpot(actor.id);
            const pt = WAYPOINTS[spot];
            this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : 'lounge', '');
          } else if (Math.random() < 0.5) {
            this._routeActor(actor, `desk_${actor.id}`, 'auto_work', WORK_HOLO_MAP[actor.id]?.label);
          } else {
            const spot = this._pickFreeLoungeSpot(actor.id, actor.currentNode);
            const pt = WAYPOINTS[spot];
            this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : 'lounge', '');
          }
        }
      }
    }

    // Step Studio Cat Mochi
    if (this.mochi) {
      const m = this.mochi;
      m.idlePhase += dt * 3.0;
      if (m.bubbleTimer > 0) {
        m.bubbleTimer = Math.max(0, m.bubbleTimer - dt);
        if (m.bubbleTimer === 0) m.bubbleText = '';
      }
      if (m.activity === 'walking' && m.path.length > 0) {
        const nextPt = m.path[0];
        const dx = nextPt.x - m.x;
        const dy = nextPt.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.3) m.facing = dx >= 0 ? 1 : -1;
        m.walkPhase += dt * 11;
        const step = m.speed * dt;
        if (dist <= step) {
          m.x = nextPt.x;
          m.y = nextPt.y;
          m.currentNode = nextPt.id;
          m.path.shift();
          if (m.path.length === 0) {
            m.activity = m.currentNode === 'cat_cushion' ? 'napping' : 'visiting';
            m.stateTimer = 10 + Math.random() * 10;
            m.bubbleText = m.currentNode === 'cat_cushion' ? 'Mrrr... Zzz' : 'Meow~';
            m.bubbleTimer = 3.5;
          }
        } else {
          m.x += (dx / dist) * step;
          m.y += (dy / dist) * step;
        }
      } else {
        m.stateTimer -= dt;
        if (m.stateTimer <= 0) {
          const spots = ['cat_cushion', 'cat_cushion', 'lounge_deck_south', 'lounge_west_2', 'hall_lounge'];
          const pick = spots[Math.floor(Math.random() * spots.length)];
          const start = WAYPOINTS[m.currentNode] ? m.currentNode : 'cat_cushion';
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
      const curNodeObj = WAYPOINTS[actor.currentNode];
      const isOnSofa = !isWalking && Boolean(curNodeObj?.onSofa);
      const isSeatedPose = !isWalking && (isWorking || Boolean(curNodeObj?.seated));
      const isBehindDesk = isSeatedPose && Boolean(curNodeObj?.behindDesk);
      const isCoffee = !isWalking && (actor.activity === 'coffee' || isOnSofa);
      const curRoom = WAYPOINTS[findNearestNode(actor.x, actor.y, true)]?.room || 'all';
      const dimmed = !this.compact && this.roomFilter !== 'all' && curRoom !== 'all' && curRoom !== this.roomFilter;
      const selected = !this.compact && this.selectedEmployeeId === actor.id;

      // Isometric depth perspective scale: people at the back wall are naturally smaller than foreground!
      const depthScale = 0.84 + (actor.y / 100) * 0.24;

      // Toggle articulated 3-part walking rig vs clean standing/seated sprite
      if (r.walkRig && r.img) {
        r.walkRig.classList.toggle('hidden', !isWalking);
        r.img.classList.toggle('hidden', isWalking);
      }
      if (r.sofaMug) {
        r.sofaMug.classList.toggle('hidden', !isOnSofa);
      }

      const desiredSpriteMode = isSeatedPose ? 'sit' : 'stand';
      if (actor.currentSpriteMode !== desiredSpriteMode && r.img) {
        actor.currentSpriteMode = desiredSpriteMode;
        r.img.src = desiredSpriteMode === 'sit'
          ? `/assets/sprites/${actor.id}-sit.png`
          : `/assets/sprites/${actor.id}.png`;
      }

      btn.style.left = `${actor.x.toFixed(2)}%`;
      btn.style.top = `${actor.y.toFixed(2)}%`;
      btn.style.zIndex = String(selected ? 950 : Math.round(actor.y * 10));

      btn.classList.toggle('is-walking', isWalking);
      btn.classList.toggle('is-seated', isSeatedPose);
      btn.classList.toggle('on-sofa', isOnSofa);
      btn.classList.toggle('behind-desk', isBehindDesk);
      btn.classList.toggle('is-working', isWorking);
      btn.classList.toggle('is-hook-live', actor.serverWorking);
      btn.classList.toggle('has-approval-badge', !isWorking && actor.attentionState === 'approval');
      btn.classList.toggle('has-error-badge', !isWorking && actor.attentionState === 'failed');
      btn.classList.toggle('is-coffee', isCoffee);
      btn.classList.toggle('dimmed', dimmed);
      btn.classList.toggle('selected', selected);

      // Seated & standing sprites natively face LEFT (-1); flip horizontally when facing RIGHT (+1)
      const flipX = -actor.facing;
      let ty = 0;
      let rot = 0;
      let sy = 1;
      let shadowScale = depthScale;

      if (isWalking) {
        // Articulated bipedal stride: opposing hip-pivoted legs + subtle head/torso bob!
        const stride = Math.sin(actor.walkPhase);
        const bob = Math.abs(Math.cos(actor.walkPhase));
        ty = -bob * 1.1;
        rot = actor.facing * 0.8;
        if (r.legL && r.legR && r.upper) {
          const swing = stride * 12;
          r.legL.style.transform = `rotate(${swing.toFixed(1)}deg) translateY(${Math.min(0, stride * 1.4).toFixed(1)}px)`;
          r.legR.style.transform = `rotate(${(-swing).toFixed(1)}deg) translateY(${Math.min(0, -stride * 1.4).toFixed(1)}px)`;
          r.upper.style.transform = `rotate(${(stride * -1.4).toFixed(2)}deg) translateY(${(-bob * 0.8).toFixed(2)}px)`;
        }
        shadowScale = depthScale * (0.94 + bob * 0.08);
      } else if (isOnSofa) {
        // Relaxed lounge sofa lean-back holding warm coffee cup!
        const breath = Math.sin(actor.idlePhase * 0.55);
        ty = breath * 0.45;
        rot = -2.2 * flipX;
        sy = 1 + breath * 0.008;
        shadowScale = 0.01; // legs tucked inside sofa cushion
      } else if (isSeatedPose) {
        const breath = Math.sin(actor.idlePhase * 0.6);
        const isTyping = isWorking && Math.sin(actor.idlePhase * 0.28) > 0.05;
        const typeMicro = isTyping ? Math.sin(actor.idlePhase * 5.8) * 0.35 : 0;
        ty = breath * 0.45 + Math.abs(typeMicro) * 0.3;
        rot = isTyping ? typeMicro * 0.4 : breath * 0.25;
        sy = 1 + breath * 0.008;
        shadowScale = isBehindDesk ? 0.01 : depthScale * 0.78;
      } else {
        const breath = Math.sin(actor.idlePhase * 0.55);
        ty = -breath * 0.45;
        rot = breath * 0.35;
        sy = 1 + breath * 0.007;
      }

      const sx = flipX * depthScale;
      const finalSy = sy * depthScale;
      r.rig.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${finalSy.toFixed(3)})`;
      r.shadow.style.transform = `translateX(-50%) scale(${shadowScale.toFixed(2)})`;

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

    if (this.mochi && this.mochi.el) {
      const m = this.mochi;
      const curRoom = WAYPOINTS[findNearestNode(m.x, m.y, true)]?.room || 'lounge';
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

      const depthS = 0.85 + (m.y / 100) * 0.2;
      let ty = 0, rot = 0, sy = 1;
      if (m.activity === 'walking') {
        const hop = Math.abs(Math.sin(m.walkPhase));
        ty = -hop * 2.2;
        rot = Math.sin(m.walkPhase) * 3.2;
      } else if (m.activity === 'napping') {
        sy = 1 + Math.sin(m.idlePhase * 0.85) * 0.025;
        ty = 1;
      }
      m.refs.rig.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(-m.facing * depthS).toFixed(3)}, ${(sy * depthS).toFixed(3)})`;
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
      walking: 'Berjalan di Koridor',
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
