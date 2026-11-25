import {
  EXCLUSIVE_LOUNGE_SPOT_IDS,
  buildOfficeGrid,
  findTilePath,
  getRoomAtTile
} from './officeMap.js';
import { Office3DRenderer } from './office3dRenderer.js';

const WORK_TASK_MAP = {
  raka:   'Scan Tren AI',
  nadia:  'Sprint 7 Divisi',
  tiara:  'Opuscar Film 9:16',
  bima:   'Carousel 3 Brand',
  kirana: 'Code Micro-SaaS',
  salsa:  'Audit QC Desain',
  fajar:  'Blue Team SOC',
  dimas:  'Red/AppSec Diff',
  ayu:    'Funnel Lynk.id',
  arif:   'Outreach UMKM'
};

const AGENTIC_SCENARIOS = [
  { from: 'fajar', to: 'tiara', fromLine: 'Tiara! Ada pola CVE baru — cocok buat Pilot!', toLine: 'Siap Fajar! Kupasang di storyboard 9:16.', packetLabel: 'CVE Brief', color: '#28C78E' },
  { from: 'raka', to: 'nadia', fromLine: 'Nadia, sumber primer riset baru sudah terverifikasi.', toLine: 'Oke Raka! Aku skor & teruskan ke Tiara.', packetLabel: 'Research KB', color: '#C4552D' },
  { from: 'tiara', to: 'bima', fromLine: 'Bima, render 9:16 lulus QC Salsa (-14 LUFS).', toLine: 'Mantap Tiara! Siap racik caption & jadwal.', packetLabel: 'MP4 Master', color: '#D4683E' },
  { from: 'kirana', to: 'salsa', fromLine: 'Salsa, update Header Checker siap dites QA.', toLine: 'Oke Kirana! Aku cek seluruh edge-case sekarang.', packetLabel: 'MVP Build', color: '#3B6E8C' }
];

export class OfficeLiveEngine {
  constructor() {
    const { walkable, seats } = buildOfficeGrid();
    this.walkable = walkable;
    this.seats = seats;
    this.renderer3d = new Office3DRenderer();

    this.mountEl = null;
    this.actors = new Map();
    this.employeesList = [];
    this.reservedSpots = new Map(); // spotId -> empId (STRICT capacity = 1 -> ZERO double-sitting!)
    this.mochi = null;
    this.clickMarker = null;

    this.rafId = null;
    this.lastTs = 0;
    this.clock = 0;
    this.autonomousMode = false; // Default: LIVE BACKEND (Idle Lounge + Real Backend Jobs)
    this.scenarioCooldown = 6.0;
    this.scenarioIdx = 0;
    this.roomFilter = 'all';
    this.officeMode = 'siang';
    this.selectedEmployeeId = 'nadia';
    this.compact = false;
    this.initialized = false;
    this.onAutonomousEvent = null;
  }

  _releaseReservation(empId) {
    for (const [spotId, owner] of this.reservedSpots.entries()) {
      if (owner === empId) this.reservedSpots.delete(spotId);
    }
  }

  _isSpotFree(spotId, empId) {
    const owner = this.reservedSpots.get(spotId);
    return !owner || owner === empId;
  }

  _reserveSpot(empId, spotId) {
    this._releaseReservation(empId);
    if (spotId) this.reservedSpots.set(spotId, empId);
  }

  _pickFreeLoungeSpot(empId, excludeId = null) {
    const free = EXCLUSIVE_LOUNGE_SPOT_IDS.filter((id) => id !== excludeId && this._isSpotFree(id, empId));
    if (!free.length) return excludeId || 'atrium_center';
    return free[Math.floor(Math.random() * free.length)];
  }

  initActors(employees, serverStates, studioCat) {
    this.employeesList = employees || [];
    if (this.initialized) {
      this.syncServerStates(serverStates);
      return;
    }
    this.initialized = true;
    this.reservedSpots.clear();

    // 10 strictly unique, well-spaced initial lounge/atrium positions (ZERO double-sitting on boot!)
    const initialExclusiveSpots = [
      'espresso_1',    // raka
      'lounge_north',  // nadia
      'atrium_south',  // tiara
      'sofa_top',      // bima
      'lounge_west_2', // kirana
      'sofa_low',      // salsa
      'espresso_3',    // fajar
      'lounge_west_1', // dimas
      'lounge_south_1',// ayu
      'sofa_chaise'    // arif
    ];

    employees.forEach((emp, idx) => {
      const serverSt = serverStates[emp.id] || { status: 'idle' };
      const isWorkingNow = serverSt.status === 'working';
      const startSpotId = isWorkingNow
        ? `desk_${emp.id}`
        : initialExclusiveSpots[idx % initialExclusiveSpots.length];
      const spot = this.seats.get(startSpotId) || this.seats.get('atrium_center');
      this._reserveSpot(emp.id, startSpotId);

      const initialAct = isWorkingNow
        ? 'hook_work'
        : spot.kind === 'coffee'
        ? 'coffee'
        : 'lounge';

      const actor = {
        emp,
        id: emp.id,
        x: spot.col,
        y: spot.row,
        room: getRoomAtTile(spot.col, spot.row),
        dir: spot.facing || 'down',
        currentSpot: startSpotId,
        targetSpot: startSpotId,
        onSofa: Boolean(spot.onSofa),
        path: [],
        baseSpeed: 2.9 + (idx % 3) * 0.25, // Smooth natural human walking pace in 3D meters/sec
        targetSpeed: 3.0,
        walkPhase: idx * 0.7,
        idlePhase: idx * 1.15,
        activity: initialAct,
        nextActivity: null,
        serverWorking: isWorkingNow,
        liveJob: null,
        attentionState: null,
        attentionJob: null,
        taskLabel: isWorkingNow ? (serverSt.taskLabel || emp.defaultWorkTask) : '',
        bubbleText: '',
        bubbleTimer: 0,
        stateTimer: 9 + ((idx * 3.3) % 12),
        handoffMeta: null
      };

      this.actors.set(emp.id, actor);
    });

    const catSpot = this.seats.get('cat_bed') || { col: 22, row: 17 };
    this.mochi = {
      cat: studioCat,
      x: catSpot.col,
      y: catSpot.row,
      room: 'lounge',
      dir: 'right',
      path: [],
      speed: 2.2,
      walkPhase: 0,
      activity: 'napping',
      stateTimer: 8.5
    };
  }

  _routeActorToSpot(actor, requestedSpotId, arrivalActivity, taskLabel = null, { urgent = false } = {}) {
    let targetSpotId = requestedSpotId;
    if (!targetSpotId.startsWith('desk_') && !this._isSpotFree(targetSpotId, actor.id)) {
      targetSpotId = this._pickFreeLoungeSpot(actor.id, actor.currentSpot);
      const sp = this.seats.get(targetSpotId);
      arrivalActivity = sp?.kind === 'coffee' ? 'coffee' : 'lounge';
    }
    const spot = this.seats.get(targetSpotId);
    if (!spot) return;

    this._reserveSpot(actor.id, targetSpotId);
    const tilePath = findTilePath(this.walkable, actor.x, actor.y, spot.col, spot.row);
    actor.path = tilePath;
    actor.targetSpot = targetSpotId;
    actor.targetSpeed = urgent ? 4.3 : actor.baseSpeed;
    actor.onSofa = false;
    actor.nextActivity = arrivalActivity;
    if (taskLabel !== null) actor.taskLabel = taskLabel;

    if (tilePath.length > 0) {
      actor.activity = 'walking';
    } else {
      actor.x = spot.col;
      actor.y = spot.row;
      actor.dir = spot.facing || actor.dir;
      actor.currentSpot = targetSpotId;
      actor.onSofa = Boolean(spot.onSofa);
      actor.activity = arrivalActivity;
    }
  }

  _routeActorToTile(actor, goalCol, goalRow, arrivalActivity = 'lounge') {
    this._releaseReservation(actor.id);
    const tilePath = findTilePath(this.walkable, actor.x, actor.y, goalCol, goalRow);
    actor.path = tilePath;
    actor.targetSpot = null;
    actor.targetSpeed = actor.baseSpeed;
    actor.onSofa = false;
    actor.nextActivity = arrivalActivity;
    if (tilePath.length > 0) actor.activity = 'walking';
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
        if (!wasWorking || (actor.activity !== 'hook_work' && actor.targetSpot !== deskId)) {
          this._routeActorToSpot(actor, deskId, 'hook_work', actor.taskLabel, { urgent: true });
          let activeBubbles = 0;
          for (const other of this.actors.values()) if (other.bubbleTimer > 0) activeBubbles++;
          if (activeBubbles < 2) {
            actor.bubbleText = `Ke meja: ${actor.taskLabel.slice(0, 22)}`;
            actor.bubbleTimer = 2.6;
          }
        }
      } else if (wasWorking && !nowWorking && !actor.liveJob) {
        const spot = this._pickFreeLoungeSpot(empId);
        const sp = this.seats.get(spot);
        this._routeActorToSpot(actor, spot, sp?.kind === 'coffee' ? 'coffee' : 'lounge', '');
        actor.bubbleText = 'Beres! Rehat di Lounge.';
        actor.bubbleTimer = 3.0;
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
        if (!hadJob || (actor.activity !== 'hook_work' && actor.targetSpot !== deskId)) {
          this._routeActorToSpot(actor, deskId, 'hook_work', actor.taskLabel, { urgent: true });
          actor.bubbleText = `[${liveJob.job_id.slice(0, 10)}] ${actor.taskLabel.slice(0, 20)}`;
          actor.bubbleTimer = 3.2;
        }
      } else if (hadJob && !liveJob) {
        actor.serverWorking = false;
        const spot = this._pickFreeLoungeSpot(actor.id);
        const sp = this.seats.get(spot);
        this._routeActorToSpot(actor, spot, sp?.kind === 'coffee' ? 'coffee' : 'lounge', '');
      }
    }
  }

  playRealHandoff(handoff) {
    if (!handoff) return;
    const fromActor = this.actors.get(handoff.from_employee);
    const toActor = this.actors.get(handoff.to_employee);
    if (!fromActor || !toActor) return;
    fromActor.bubbleText = `Kirim ${handoff.packet_label || 'Brief'} → ${toActor.emp.name}`;
    fromActor.bubbleTimer = 3.2;
    toActor.bubbleText = `Diterima! (${handoff.packet_label || 'Task'})`;
    toActor.bubbleTimer = 3.4;
  }

  setAutonomousMode(enabled) {
    this.autonomousMode = Boolean(enabled);
    if (!this.autonomousMode) {
      for (const actor of this.actors.values()) {
        if (!actor.serverWorking && !actor.liveJob) {
          const spot = this._pickFreeLoungeSpot(actor.id);
          const sp = this.seats.get(spot);
          this._routeActorToSpot(actor, spot, sp?.kind === 'coffee' ? 'coffee' : 'lounge', '');
        }
      }
    } else {
      this.scenarioCooldown = 2.5;
      for (const id of ['tiara', 'fajar', 'kirana', 'ayu']) {
        const a = this.actors.get(id);
        if (a && !a.serverWorking) {
          this._routeActorToSpot(a, `desk_${id}`, 'auto_work', WORK_TASK_MAP[id]);
        }
      }
    }
  }

  commandEmployee(empId, destType) {
    const actor = this.actors.get(empId);
    if (!actor) return;
    if (destType === 'desk') {
      this._routeActorToSpot(actor, `desk_${empId}`, 'auto_work', WORK_TASK_MAP[empId] || actor.emp.defaultWorkTask);
      actor.bubbleText = 'Oke, langsung ke meja!';
      actor.bubbleTimer = 2.6;
    } else if (destType === 'coffee') {
      const spot = ['espresso_1', 'espresso_2', 'espresso_3'].find((s) => this._isSpotFree(s, empId)) || 'espresso_1';
      this._routeActorToSpot(actor, spot, 'coffee', '');
      actor.bubbleText = 'Ngopi bentar di Espresso Bar~';
      actor.bubbleTimer = 2.8;
    } else if (destType === 'whiteboard') {
      this._routeActorToSpot(actor, 'whiteboard', 'whiteboard', 'Brainstorming');
      actor.bubbleText = 'Cek papan strategi...';
      actor.bubbleTimer = 2.8;
    } else if (destType === 'handoff') {
      const sc = AGENTIC_SCENARIOS.find((s) => s.from === empId) || AGENTIC_SCENARIOS[0];
      this._triggerHandoffScenario(sc);
    }
  }

  // Exact 3D Raycast click handler (ignores camera orbit drags!)
  handleCanvasClick(clientX, clientY) {
    if (this.renderer3d.dragMoved) return null;
    return this.renderer3d.raycastClientPoint(clientX, clientY);
  }

  walkSelectedToTile(col, row) {
    const actor = this.actors.get(this.selectedEmployeeId);
    if (!actor || actor.serverWorking) return;

    for (const [id, sp] of this.seats.entries()) {
      if (sp.col === col && sp.row === row && id !== 'cat_bed') {
        if (id.startsWith('desk_') && id !== `desk_${actor.id}`) break;
        const arrival = id.startsWith('desk_') ? 'auto_work' : sp.kind === 'coffee' ? 'coffee' : 'lounge';
        this.clickMarker = { col, row, life: 1.0 };
        this._routeActorToSpot(actor, id, arrival);
        return;
      }
    }

    this.clickMarker = { col, row, life: 1.0 };
    this._routeActorToTile(actor, col, row, 'lounge');
  }

  resetCamera() {
    this.renderer3d.setRoomFocus('all', false);
  }

  petCat() {
    if (!this.mochi) return;
    const targets = [
      { col: 22, row: 17 },
      { col: 25, row: 15 },
      { col: 18, row: 13 },
      { col: 17, row: 10 },
      { col: 12, row: 10 },
      { col: 24, row: 13 }
    ];
    const pick = targets[Math.floor(Math.random() * targets.length)];
    this.mochi.path = findTilePath(this.walkable, this.mochi.x, this.mochi.y, pick.col, pick.row);
    this.mochi.activity = this.mochi.path.length ? 'walking' : 'napping';
  }

  _triggerHandoffScenario(sc) {
    const sender = this.actors.get(sc.from);
    const receiver = this.actors.get(sc.to);
    if (!sender || !receiver || sender.serverWorking || receiver.serverWorking) return;
    const recvDeskId = `desk_${receiver.id}`;
    const recvSeat = this.seats.get(recvDeskId);
    if (!recvSeat) return;

    if (receiver.currentSpot !== recvDeskId) {
      this._routeActorToSpot(receiver, recvDeskId, 'auto_work', WORK_TASK_MAP[receiver.id]);
    }
    const standCol = this.walkable[recvSeat.row]?.[recvSeat.col + 2] ? recvSeat.col + 2 : recvSeat.col - 2;
    this._routeActorToTile(sender, standCol, recvSeat.row, 'handoff_deliver');
    sender.handoffMeta = { scenario: sc, receiverId: receiver.id };
    sender.bubbleText = `Bawa ${sc.packetLabel} → ${receiver.emp.name}`;
    sender.bubbleTimer = 2.8;
  }

  getActiveDeskCount() {
    let n = 0;
    for (const a of this.actors.values()) {
      if (a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work') n++;
    }
    return n;
  }

  mount(stageContainer, { compact = false, roomFilter = 'all', selectedEmployeeId = 'nadia', officeMode = null } = {}) {
    this.mountEl = stageContainer;
    this.compact = compact;
    this.roomFilter = roomFilter;
    this.selectedEmployeeId = selectedEmployeeId;
    if (officeMode) this.officeMode = officeMode;

    const canvas = stageContainer.querySelector('[data-office-3d-canvas]');
    const hudLayer = stageContainer.querySelector('[data-hud-layer]');
    if (!canvas) return;

    this.renderer3d.mount(canvas, hudLayer, this.employeesList, {
      compact,
      roomFilter,
      officeMode: this.officeMode
    });
    this._render3d();
    this.start();
  }

  updateViewPrefs({ roomFilter, selectedEmployeeId, officeMode }) {
    if (roomFilter !== undefined) {
      this.roomFilter = roomFilter;
      this.renderer3d.setRoomFocus(this.compact ? 'all' : roomFilter, false);
    }
    if (selectedEmployeeId !== undefined) this.selectedEmployeeId = selectedEmployeeId;
    if (officeMode !== undefined) {
      this.officeMode = officeMode;
      this.renderer3d.setOfficeMode(officeMode);
    }
  }

  start() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.clock += dt;
      this._stepSimulation(dt);
      this._render3d();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.renderer3d.dispose();
  }

  _stepSimulation(dt) {
    if (this.clickMarker) {
      this.clickMarker.life = Math.max(0, this.clickMarker.life - dt * 1.4);
      if (this.clickMarker.life <= 0) this.clickMarker = null;
    }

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
      if (actor.bubbleTimer > 0) {
        actor.bubbleTimer = Math.max(0, actor.bubbleTimer - dt);
        if (actor.bubbleTimer === 0) actor.bubbleText = '';
      }

      if (actor.activity === 'walking' && actor.path.length > 0) {
        const nextTile = actor.path[0];
        const dx = nextTile.col - actor.x;
        const dy = nextTile.row - actor.y;
        const dist = Math.hypot(dx, dy);

        if (Math.abs(dx) >= Math.abs(dy)) actor.dir = dx >= 0 ? 'right' : 'left';
        else actor.dir = dy >= 0 ? 'down' : 'up';

        const spd = actor.targetSpeed || actor.baseSpeed;
        actor.walkPhase += dt * (spd * 0.42);
        const step = spd * dt;

        if (dist <= step) {
          actor.x = nextTile.col;
          actor.y = nextTile.row;
          actor.room = getRoomAtTile(actor.x, actor.y);
          actor.path.shift();

          if (actor.path.length === 0) {
            const spot = actor.targetSpot ? this.seats.get(actor.targetSpot) : null;
            if (spot) {
              actor.currentSpot = actor.targetSpot;
              actor.dir = spot.facing || actor.dir;
              actor.onSofa = Boolean(spot.onSofa);
            }
            if (actor.nextActivity === 'handoff_deliver' && actor.handoffMeta) {
              const { scenario, receiverId } = actor.handoffMeta;
              const recv = this.actors.get(receiverId);
              actor.activity = 'chatting';
              actor.stateTimer = 5.0;
              actor.bubbleText = scenario.fromLine;
              actor.bubbleTimer = 3.2;
              if (recv) {
                actor.dir = recv.x >= actor.x ? 'right' : 'left';
                setTimeout(() => {
                  if (recv) {
                    recv.bubbleText = scenario.toLine;
                    recv.bubbleTimer = 3.2;
                  }
                }, 1100);
                if (this.onAutonomousEvent) {
                  this.onAutonomousEvent({ from: actor.emp.name, to: recv.emp.name, packet: scenario.packetLabel, line: scenario.fromLine });
                }
              }
              actor.handoffMeta = null;
            } else {
              actor.activity = actor.nextActivity || (actor.serverWorking ? 'hook_work' : 'lounge');
              actor.stateTimer = actor.activity === 'auto_work' ? 16 + Math.random() * 10 : 10 + Math.random() * 12;
              if (actor.activity === 'coffee') {
                actor.bubbleText = actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
                actor.bubbleTimer = 3.6;
              }
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
          actor.room = getRoomAtTile(Math.round(actor.x), Math.round(actor.y));
        }
      } else if (!actor.serverWorking && !this.autonomousMode) {
        actor.stateTimer -= dt;
        if (actor.stateTimer <= 0) {
          if (Math.random() < 0.34) {
            const nextSpot = this._pickFreeLoungeSpot(actor.id, actor.currentSpot);
            const sp = this.seats.get(nextSpot);
            this._routeActorToSpot(actor, nextSpot, sp?.kind === 'coffee' ? 'coffee' : 'lounge', '');
          } else {
            actor.stateTimer = 11 + Math.random() * 12;
            let activeBubbles = 0;
            for (const other of this.actors.values()) if (other.bubbleTimer > 0) activeBubbles++;
            if (activeBubbles < 2) {
              actor.bubbleText = actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
              actor.bubbleTimer = 3.8;
            }
          }
        }
      } else if (!actor.serverWorking && this.autonomousMode) {
        actor.stateTimer -= dt;
        if (actor.stateTimer <= 0) {
          if (actor.activity === 'auto_work') {
            const spot = this._pickFreeLoungeSpot(actor.id);
            const sp = this.seats.get(spot);
            this._routeActorToSpot(actor, spot, sp?.kind === 'coffee' ? 'coffee' : 'lounge', '');
          } else if (Math.random() < 0.5) {
            this._routeActorToSpot(actor, `desk_${actor.id}`, 'auto_work', WORK_TASK_MAP[actor.id]);
          } else {
            const spot = this._pickFreeLoungeSpot(actor.id, actor.currentSpot);
            const sp = this.seats.get(spot);
            this._routeActorToSpot(actor, spot, sp?.kind === 'coffee' ? 'coffee' : 'lounge', '');
          }
        }
      }
    }

    if (this.mochi) {
      const m = this.mochi;
      if (m.activity === 'walking' && m.path.length > 0) {
        const nextTile = m.path[0];
        const dx = nextTile.col - m.x;
        const dy = nextTile.row - m.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.05) m.dir = dx >= 0 ? 'right' : 'left';
        m.walkPhase += dt;
        const step = m.speed * dt;
        if (dist <= step) {
          m.x = nextTile.col;
          m.y = nextTile.row;
          m.room = getRoomAtTile(m.x, m.y);
          m.path.shift();
          if (m.path.length === 0) {
            m.activity = m.x === 22 && m.y === 17 ? 'napping' : 'visiting';
            m.stateTimer = 9 + Math.random() * 10;
          }
        } else {
          m.x += (dx / dist) * step;
          m.y += (dy / dist) * step;
        }
      } else {
        m.stateTimer -= dt;
        if (m.stateTimer <= 0) this.petCat();
      }
    }
  }

  _render3d() {
    this.renderer3d.render({
      t: this.clock,
      actors: [...this.actors.values()],
      mochi: this.mochi,
      clickMarker: this.clickMarker,
      selectedEmployeeId: this.selectedEmployeeId
    });
  }

  getAuditState() {
    const actors = [...this.actors.values()].map((a) => ({
      id: a.id,
      x: Number(a.x.toFixed(2)),
      y: Number(a.y.toFixed(2)),
      tileWalkable: Boolean(this.walkable[Math.round(a.y)]?.[Math.round(a.x)]),
      activity: a.activity,
      onSofa: a.onSofa,
      working: a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work',
      spot: a.currentSpot
    }));
    const posKeys = actors.map((a) => `${Math.round(a.x)},${Math.round(a.y)}`);
    return {
      engine: 'threejs-3d-pbr',
      count: actors.length,
      uniqueTiles: new Set(posKeys).size,
      duplicates: actors.length - new Set(posKeys).size,
      clippingCount: actors.filter((a) => !a.tileWalkable).length,
      walkingCount: actors.filter((a) => a.activity === 'walking').length,
      workingCount: actors.filter((a) => a.working).length,
      sofaCount: actors.filter((a) => a.onSofa).length,
      actors
    };
  }

  getActorSnapshot(empId) {
    const a = this.actors.get(empId);
    if (!a) return null;
    const isWorking = a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work';
    const labelMap = {
      hook_work: a.liveJob ? `LIVE JOB (${a.liveJob.job_id.slice(0, 10)})` : 'LIVE Antigravity di Meja',
      auto_work: 'SIMULATION — Meja Kerja',
      walking: 'Berjalan 3D via A*',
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
if (typeof window !== 'undefined') window.__officeEngine = officeEngine;
