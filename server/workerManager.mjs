import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { EMPLOYEES, TEMP_ROOT, findEmployeeBySlugOrPath } from './catalog.mjs';
import { store } from './store.mjs';

const AGY_CANDIDATES = [
  'C:\\Users\\Rifqy\\AppData\\Local\\agy\\bin\\agy.exe',
  'agy.exe',
  'agy'
];

function resolveAgyBinary() {
  for (const c of AGY_CANDIDATES) {
    if (c.includes('\\') && fs.existsSync(c)) return c;
  }
  return 'agy';
}

export class WorkerManager {
  constructor(broadcastFn) {
    this.broadcast = broadcastFn;
    this.employeeStates = new Map();
    this.activeWorkers = new Map();
    this.idleTimers = new Map();

    for (const emp of EMPLOYEES) {
      this.employeeStates.set(emp.id, {
        employeeId: emp.id,
        status: 'idle', // 'idle' | 'working'
        taskLabel: '',
        toolName: '',
        source: 'lounge', // 'lounge' | 'hook' | 'worker' | 'simulation'
        workerId: null,
        since: new Date().toISOString(),
        bubble: emp.idleBubbles[Math.floor(Math.random() * emp.idleBubbles.length)]
      });
    }
  }

  getEmployeeStates() {
    return Object.fromEntries(this.employeeStates.entries());
  }

  getActiveWorkersList() {
    return Array.from(this.activeWorkers.values()).map((w) => ({
      workerId: w.workerId,
      employeeId: w.employeeId,
      agentSlug: w.agentSlug,
      prompt: w.prompt,
      cwd: w.cwd,
      status: w.status,
      startedAt: w.startedAt,
      finishedAt: w.finishedAt || null,
      exitCode: w.exitCode ?? null,
      logs: w.logs.slice(-80)
    }));
  }

  setEmployeeWorking(employeeId, { taskLabel, toolName = '', source = 'worker', workerId = null, autoIdleMs = 0 }) {
    const emp = EMPLOYEES.find((e) => e.id === employeeId);
    if (!emp) return;

    if (this.idleTimers.has(employeeId)) {
      clearTimeout(this.idleTimers.get(employeeId));
      this.idleTimers.delete(employeeId);
    }

    const next = {
      employeeId,
      status: 'working',
      taskLabel: taskLabel || emp.defaultWorkTask,
      toolName,
      source,
      workerId,
      since: new Date().toISOString(),
      bubble: ''
    };
    this.employeeStates.set(employeeId, next);
    this.broadcast({ type: 'employee_state', payload: next });

    if (autoIdleMs > 0) {
      const t = setTimeout(() => {
        // Keep working if a real worker is still running for this employee
        const stillRunning = Array.from(this.activeWorkers.values()).some(
          (w) => w.employeeId === employeeId && w.status === 'running'
        );
        if (!stillRunning) {
          this.setEmployeeIdle(employeeId);
        }
      }, autoIdleMs);
      this.idleTimers.set(employeeId, t);
    }
  }

  setEmployeeIdle(employeeId) {
    const emp = EMPLOYEES.find((e) => e.id === employeeId);
    if (!emp) return;

    if (this.idleTimers.has(employeeId)) {
      clearTimeout(this.idleTimers.get(employeeId));
      this.idleTimers.delete(employeeId);
    }

    const next = {
      employeeId,
      status: 'idle',
      taskLabel: '',
      toolName: '',
      source: 'lounge',
      workerId: null,
      since: new Date().toISOString(),
      bubble: emp.idleBubbles[Math.floor(Math.random() * emp.idleBubbles.length)]
    };
    this.employeeStates.set(employeeId, next);
    this.broadcast({ type: 'employee_state', payload: next });
  }

  handleHookEvent(payload) {
    const eventName = payload?.hookEventName || payload?.event || 'PostToolUse';
    const emp = findEmployeeBySlugOrPath({
      agentSlug: payload?.hqAgentSlug || payload?.agentSlug,
      employeeId: payload?.hqEmployeeId,
      cwd: payload?.cwd,
      workspacePaths: payload?.workspacePaths
    });
    if (!emp) return null;

    const toolName = payload?.toolCall?.name || payload?.toolName || '';
    const rawUserInput = payload?.lastUserInput ? String(payload.lastUserInput).replace(/\s+/g, ' ').trim() : '';
    const isCasualChat = !rawUserInput || rawUserInput.length < 18 || /^(?:oke|ok|gas|gasin|lanjut|lanjutkan|semuanya|siap|sip|mantap|gimana|bagaimana|coba|tolong)\b/i.test(rawUserInput);
    const shortInput = isCasualChat ? '' : rawUserInput.slice(0, 56);

    if (eventName === 'Stop') {
      store.addActivity({
        source: 'hook',
        employeeId: emp.id,
        title: `Hook Stop • ${emp.name} selesai bertugas`,
        detail: `${emp.name} kembali santai ke Botanical Coffee Lounge.`
      });
      this.setEmployeeWorking(emp.id, {
        taskLabel: 'Menyelesaikan sesi Antigravity...',
        toolName: 'Stop',
        source: 'hook',
        autoIdleMs: 4500
      });
    } else if (eventName === 'PostToolUse') {
      const label = toolName ? `Menjalankan tool: ${toolName}` : emp.defaultWorkTask;
      store.addActivity({
        source: 'hook',
        employeeId: emp.id,
        title: `Hook Tool • ${emp.name} (${toolName || 'tool'})`,
        detail: shortInput || `Aktif di ${payload?.cwd || emp.workspaceDir}`
      });
      this.setEmployeeWorking(emp.id, {
        taskLabel: label,
        toolName,
        source: 'hook',
        autoIdleMs: 45000
      });
    } else {
      const label = shortInput || emp.defaultWorkTask;
      store.addActivity({
        source: 'hook',
        employeeId: emp.id,
        title: `Hook ${eventName} • ${emp.name} aktif di meja`,
        detail: label
      });
      this.setEmployeeWorking(emp.id, {
        taskLabel: label,
        toolName: eventName,
        source: 'hook',
        autoIdleMs: 60000
      });
    }

    this.broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
    return { employeeId: emp.id, eventName };
  }

  dispatchWorker({ employeeId, agentSlug, prompt, taskLabel }) {
    const emp = findEmployeeBySlugOrPath({ employeeId, agentSlug });
    if (!emp) {
      throw new Error('Karyawan / agen tidak ditemukan.');
    }

    const agyBin = resolveAgyBinary();
    const workerId = `wrk-${emp.id}-${Date.now().toString(36)}`;
    const cwd = fs.existsSync(emp.workspaceDir) ? emp.workspaceDir : 'D:\\ai-studio-hq';
    const cleanPrompt =
      String(prompt || '').trim() ||
      `Baca NEXT_JOBDESC.md dan RULES_MEMORY.md di ${cwd}, lalu buat ringkasan rencana eksekusi prioritas hari ini dan simpan pembaruan progres di folder divisi ini.`;

    const args = ['--agent', emp.agentSlug, '--mode', 'auto', '-p', cleanPrompt];

    const workerRecord = {
      workerId,
      employeeId: emp.id,
      agentSlug: emp.agentSlug,
      prompt: cleanPrompt,
      cwd,
      status: 'running',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      exitCode: null,
      logs: [`$ agy ${args.slice(0, 4).join(' ')} -p "${cleanPrompt.slice(0, 90)}${cleanPrompt.length > 90 ? '...' : ''}"`, `cwd: ${cwd}`],
      proc: null
    };

    this.activeWorkers.set(workerId, workerRecord);
    if (this.activeWorkers.size > 20) {
      const oldestKey = this.activeWorkers.keys().next().value;
      const oldest = this.activeWorkers.get(oldestKey);
      if (oldest && oldest.status !== 'running') this.activeWorkers.delete(oldestKey);
    }

    this.setEmployeeWorking(emp.id, {
      taskLabel: taskLabel || `agy --agent ${emp.agentSlug}`,
      toolName: 'agy-worker',
      source: 'worker',
      workerId
    });

    store.addActivity({
      source: 'worker',
      employeeId: emp.id,
      title: `Worker diluncurkan: agy --agent ${emp.agentSlug}`,
      detail: cleanPrompt.slice(0, 120)
    });
    this.broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
    this.broadcast({ type: 'workers_sync', payload: this.getActiveWorkersList() });

    const child = spawn(agyBin, args, {
      cwd,
      windowsHide: true,
      env: {
        ...process.env,
        TEMP: TEMP_ROOT,
        TMP: TEMP_ROOT,
        npm_config_cache: 'D:\\npm-cache',
        HQ_AGENT_SLUG: emp.agentSlug,
        HQ_EMPLOYEE_ID: emp.id,
        HQ_TASK_ID: workerId
      }
    });

    workerRecord.proc = child;

    const pushLog = (chunk) => {
      const lines = chunk.toString('utf8').split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        workerRecord.logs.push(line);
        if (workerRecord.logs.length > 200) workerRecord.logs.shift();
      }
      this.broadcast({
        type: 'worker_log',
        payload: { workerId, employeeId: emp.id, lines }
      });
    };

    child.stdout?.on('data', pushLog);
    child.stderr?.on('data', pushLog);

    child.on('error', (err) => {
      workerRecord.status = 'error';
      workerRecord.finishedAt = new Date().toISOString();
      workerRecord.logs.push(`[ERROR] ${err.message}`);
      this.setEmployeeIdle(emp.id);
      this.broadcast({ type: 'workers_sync', payload: this.getActiveWorkersList() });
    });

    child.on('close', (code) => {
      workerRecord.status = code === 0 ? 'completed' : 'exited';
      workerRecord.exitCode = code;
      workerRecord.finishedAt = new Date().toISOString();
      workerRecord.logs.push(`[SELESAI] exit code: ${code}`);
      workerRecord.proc = null;

      store.addActivity({
        source: 'worker',
        employeeId: emp.id,
        title: `Worker selesai: ${emp.name} (exit=${code})`,
        detail: `${emp.name} merapikan hasil di ${path.basename(cwd)} lalu kembali ke Lounge.`
      });

      this.setEmployeeIdle(emp.id);
      this.broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
      this.broadcast({ type: 'workers_sync', payload: this.getActiveWorkersList() });
    });

    return {
      workerId,
      employeeId: emp.id,
      agentSlug: emp.agentSlug,
      cwd,
      status: 'running'
    };
  }

  stopWorker(workerId) {
    const w = this.activeWorkers.get(workerId);
    if (!w) return false;
    if (w.proc) {
      try {
        w.proc.kill('SIGTERM');
      } catch {
        // ignore
      }
    }
    w.status = 'stopped';
    w.finishedAt = new Date().toISOString();
    this.setEmployeeIdle(w.employeeId);
    this.broadcast({ type: 'workers_sync', payload: this.getActiveWorkersList() });
    return true;
  }

  simulateBurst(employeeIds = ['tiara', 'fajar', 'ayu']) {
    const tasks = {
      raka: 'Riset tren AI',
      nadia: 'Prioritas 7 divisi',
      tiara: 'Storyboard Veo',
      bima: 'Hook CyberByte',
      kirana: 'Header Checker',
      salsa: 'QC Desain',
      fajar: 'Audit OWASP',
      dimas: 'Security Diff',
      ayu: 'Copy Lynk.id',
      arif: 'Outreach UMKM'
    };
    for (const id of employeeIds) {
      this.setEmployeeWorking(id, {
        taskLabel: tasks[id] || 'Aktif mengerjakan tugas divisi',
        toolName: 'live-sim',
        source: 'simulation',
        autoIdleMs: 18000
      });
    }
    store.addActivity({
      source: 'simulation',
      employeeId: employeeIds[0] || 'nadia',
      title: `Simulasi sprint aktif (${employeeIds.length} karyawan di meja)`,
      detail: `${employeeIds.map((id) => EMPLOYEES.find((e) => e.id === id)?.name || id).join(', ')} berpindah dari Botanical Lounge ke meja kerja.`
    });
    this.broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
  }
}
