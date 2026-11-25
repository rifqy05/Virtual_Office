import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { APP_ROOT } from './catalog.mjs';
import { resourceGuard as defaultGuard } from './resourceGuard.mjs';
import { computeTopicHash, validateCreativeBrief } from './creativeBrief.mjs';

export const JOB_STATUSES = [
  'PENDING',
  'ASSIGNED',
  'RUNNING',
  'VALIDATING',
  'COMPLETED',
  'WAITING_APPROVAL',
  'FAILED',
  'RETRYING',
  'CANCELLED'
];

const DEFAULT_DB_PATH = path.join(APP_ROOT, 'data', 'hq-runtime.sqlite');

export class PersistentJobQueue {
  constructor({ dbPath = DEFAULT_DB_PATH, guard = defaultGuard, onEvent = null } = {}) {
    this.dbPath = dbPath;
    this.guard = guard;
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};
    this.handlers = new Map();
    this.dispatcherTimer = null;
    this.ticking = false;

    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this._initSchema();
  }

  _initSchema() {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA synchronous = NORMAL;

      CREATE TABLE IF NOT EXISTS jobs (
        job_id TEXT PRIMARY KEY,
        idempotency_key TEXT UNIQUE,
        job_type TEXT NOT NULL,
        resource_class TEXT NOT NULL DEFAULT 'light',
        department_id TEXT NOT NULL,
        employee_id TEXT NOT NULL,
        stage TEXT DEFAULT '',
        description TEXT NOT NULL,
        input_ref TEXT DEFAULT '',
        output_ref TEXT DEFAULT '',
        priority INTEGER NOT NULL DEFAULT 50,
        status TEXT NOT NULL DEFAULT 'PENDING',
        payload_json TEXT DEFAULT '{}',
        result_json TEXT DEFAULT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        max_retries INTEGER NOT NULL DEFAULT 2,
        timeout_ms INTEGER NOT NULL DEFAULT 120000,
        error_detail TEXT DEFAULT NULL,
        defer_reason TEXT DEFAULT NULL,
        next_run_at TEXT DEFAULT NULL,
        started_at TEXT DEFAULT NULL,
        completed_at TEXT DEFAULT NULL,
        duration_ms INTEGER DEFAULT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_jobs_status_prio ON jobs(status, priority DESC, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_jobs_emp ON jobs(employee_id, status);

      CREATE TABLE IF NOT EXISTS job_events (
        event_id INTEGER PRIMARY KEY AUTOINCREMENT,
        job_id TEXT NOT NULL,
        from_status TEXT,
        to_status TEXT NOT NULL,
        message TEXT NOT NULL,
        meta_json TEXT DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_job_events_job ON job_events(job_id, event_id DESC);

      CREATE TABLE IF NOT EXISTS creative_briefs (
        brief_id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL,
        schema_version TEXT NOT NULL,
        topic TEXT NOT NULL,
        topic_hash TEXT NOT NULL,
        content_pillar TEXT NOT NULL,
        title TEXT NOT NULL,
        research_score INTEGER NOT NULL DEFAULT 0,
        source_verified INTEGER NOT NULL DEFAULT 0,
        validation_status TEXT NOT NULL DEFAULT 'PENDING',
        decision TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
        brief_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_briefs_hash ON creative_briefs(topic_hash);

      CREATE TABLE IF NOT EXISTS knowledge_entries (
        kb_id TEXT PRIMARY KEY,
        topic TEXT NOT NULL,
        topic_hash TEXT UNIQUE NOT NULL,
        content_pillar TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        claims_json TEXT NOT NULL DEFAULT '[]',
        sources_json TEXT NOT NULL DEFAULT '[]',
        reliability_score INTEGER NOT NULL DEFAULT 0,
        source_verified INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'APPROVED',
        created_by TEXT NOT NULL DEFAULT 'raka',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_kb_pillar ON knowledge_entries(content_pillar, status);

      CREATE TABLE IF NOT EXISTS handoffs (
        handoff_id TEXT PRIMARY KEY,
        from_department TEXT NOT NULL,
        to_department TEXT NOT NULL,
        from_employee TEXT NOT NULL,
        to_employee TEXT NOT NULL,
        brief_id TEXT DEFAULT NULL,
        source_job_id TEXT DEFAULT NULL,
        target_job_id TEXT DEFAULT NULL,
        packet_label TEXT NOT NULL DEFAULT 'Brief Handoff',
        status TEXT NOT NULL DEFAULT 'DISPATCHED',
        meta_json TEXT DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_handoffs_created ON handoffs(created_at DESC);
    `);
  }

  close() {
    this.stopDispatcher();
    try { this.db.close(); } catch {}
  }

  _hydrateJob(row) {
    if (!row) return null;
    return {
      job_id: row.job_id,
      idempotency_key: row.idempotency_key,
      job_type: row.job_type,
      resource_class: row.resource_class,
      department_id: row.department_id,
      employee_id: row.employee_id,
      stage: row.stage,
      description: row.description,
      input_ref: row.input_ref,
      output_ref: row.output_ref,
      priority: row.priority,
      status: row.status,
      payload: safeJsonParse(row.payload_json, {}),
      result: safeJsonParse(row.result_json, null),
      retry_count: row.retry_count,
      max_retries: row.max_retries,
      timeout_ms: row.timeout_ms,
      error_detail: row.error_detail,
      defer_reason: row.defer_reason,
      next_run_at: row.next_run_at,
      started_at: row.started_at,
      completed_at: row.completed_at,
      duration_ms: row.duration_ms,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }

  _logEvent(jobId, fromStatus, toStatus, message, meta = {}) {
    this.db.prepare(`
      INSERT INTO job_events (job_id, from_status, to_status, message, meta_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(jobId, fromStatus || null, toStatus, String(message || ''), JSON.stringify(meta || {}), new Date().toISOString());
  }

  /**
   * Recover in-flight jobs safely when the Node process restarts after a crash or shutdown.
   */
  recoverOnBoot() {
    const stuck = this.db.prepare(`
      SELECT * FROM jobs WHERE status IN ('ASSIGNED', 'RUNNING', 'VALIDATING')
    `).all();
    const recovered = [];
    const now = new Date().toISOString();

    for (const row of stuck) {
      const canRetry = row.retry_count < row.max_retries;
      const nextStatus = canRetry ? 'PENDING' : 'FAILED';
      const nextRetry = canRetry ? row.retry_count + 1 : row.retry_count;
      const errMsg = canRetry
        ? `Recovered after process restart (attempt ${nextRetry}/${row.max_retries}).`
        : 'Job interrupted by restart and retry limit reached.';

      this.db.exec('BEGIN');
      try {
        this.db.prepare(`
          UPDATE jobs
          SET status = ?, retry_count = ?, error_detail = ?, defer_reason = NULL, next_run_at = ?, updated_at = ?
          WHERE job_id = ?
        `).run(nextStatus, nextRetry, errMsg, now, now, row.job_id);
        this._logEvent(row.job_id, row.status, nextStatus, errMsg, { recovery: true });
        this.db.exec('COMMIT');
        recovered.push({ job_id: row.job_id, from: row.status, to: nextStatus });
      } catch (e) {
        this.db.exec('ROLLBACK');
        throw e;
      }
    }
    return recovered;
  }

  enqueueJob({
    jobId,
    idempotencyKey = null,
    jobType,
    resourceClass = 'light',
    departmentId,
    employeeId,
    stage = '',
    description,
    inputRef = '',
    priority = 50,
    payload = {},
    maxRetries = 2,
    timeoutMs = null
  }) {
    if (!jobType || !departmentId || !employeeId || !description) {
      throw new Error('jobType, departmentId, employeeId, dan description wajib diisi.');
    }

    // Enforce bounded pending queue limit
    const pendingCount = this.db.prepare(`SELECT COUNT(*) AS cnt FROM jobs WHERE status IN ('PENDING','RETRYING')`).get().cnt;
    if (pendingCount >= this.guard.config.maxPendingQueue) {
      throw new Error(`Antrean job penuh (${pendingCount}/${this.guard.config.maxPendingQueue}). Tunggu job aktif selesai.`);
    }

    if (idempotencyKey) {
      const existing = this.db.prepare(`SELECT * FROM jobs WHERE idempotency_key = ?`).get(idempotencyKey);
      if (existing) {
        return { created: false, duplicate: true, job: this._hydrateJob(existing) };
      }
    }

    const id = jobId || `job-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    const cls = resourceClass === 'heavy' ? 'heavy' : 'light';
    const effTimeout = Number(timeoutMs) || this.guard.getTimeoutMs(cls);
    const now = new Date().toISOString();

    this.db.exec('BEGIN');
    try {
      this.db.prepare(`
        INSERT INTO jobs (
          job_id, idempotency_key, job_type, resource_class, department_id, employee_id, stage,
          description, input_ref, priority, status, payload_json, retry_count, max_retries,
          timeout_ms, next_run_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, 0, ?, ?, ?, ?, ?)
      `).run(
        id,
        idempotencyKey || null,
        jobType,
        cls,
        departmentId,
        employeeId,
        stage,
        description,
        inputRef,
        Number(priority) || 50,
        JSON.stringify(payload || {}),
        Number(maxRetries ?? 2),
        effTimeout,
        now,
        now,
        now
      );
      this._logEvent(id, null, 'PENDING', `Enqueued ${jobType} (${cls}) for ${employeeId}`, { departmentId, idempotencyKey });
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      // Handle race on UNIQUE idempotency_key cleanly
      if (idempotencyKey && /UNIQUE/i.test(String(e.message))) {
        const existing = this.db.prepare(`SELECT * FROM jobs WHERE idempotency_key = ?`).get(idempotencyKey);
        if (existing) return { created: false, duplicate: true, job: this._hydrateJob(existing) };
      }
      throw e;
    }

    const job = this.getJob(id);
    this.onEvent({ type: 'job_updated', payload: job });
    return { created: true, duplicate: false, job };
  }

  getJob(jobId) {
    const row = this.db.prepare(`SELECT * FROM jobs WHERE job_id = ?`).get(jobId);
    return this._hydrateJob(row);
  }

  listJobs({ status = null, departmentId = null, employeeId = null, limit = 50 } = {}) {
    const where = [];
    const params = [];
    if (status) { where.push('status = ?'); params.push(status); }
    if (departmentId) { where.push('department_id = ?'); params.push(departmentId); }
    if (employeeId) { where.push('employee_id = ?'); params.push(employeeId); }
    const sql = `SELECT * FROM jobs ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT ?`;
    params.push(Math.min(200, Math.max(1, Number(limit) || 50)));
    return this.db.prepare(sql).all(...params).map((r) => this._hydrateJob(r));
  }

  getJobEvents(jobId, limit = 40) {
    return this.db.prepare(`SELECT * FROM job_events WHERE job_id = ? ORDER BY event_id DESC LIMIT ?`).all(jobId, limit).map((r) => ({
      event_id: r.event_id,
      job_id: r.job_id,
      from_status: r.from_status,
      to_status: r.to_status,
      message: r.message,
      meta: safeJsonParse(r.meta_json, {}),
      created_at: r.created_at
    }));
  }

  transitionJob(jobId, toStatus, { stage, outputRef, result, errorDetail, deferReason, retryIncrement = false, nextRunAt, message } = {}) {
    if (!JOB_STATUSES.includes(toStatus)) {
      throw new Error(`Status job tidak valid: ${toStatus}`);
    }
    const cur = this.getJob(jobId);
    if (!cur) return null;

    const now = new Date().toISOString();
    const nextRetry = retryIncrement ? cur.retry_count + 1 : cur.retry_count;
    const nextStarted = toStatus === 'RUNNING' && !cur.started_at ? now : cur.started_at;
    const isTerminal = ['COMPLETED', 'FAILED', 'CANCELLED', 'WAITING_APPROVAL'].includes(toStatus);
    const nextCompleted = isTerminal ? now : cur.completed_at;
    const durationMs = isTerminal && nextStarted
      ? Math.max(0, Date.parse(now) - Date.parse(nextStarted))
      : cur.duration_ms;

    this.db.exec('BEGIN');
    try {
      this.db.prepare(`
        UPDATE jobs
        SET status = ?,
            stage = ?,
            output_ref = ?,
            result_json = ?,
            error_detail = ?,
            defer_reason = ?,
            retry_count = ?,
            next_run_at = ?,
            started_at = ?,
            completed_at = ?,
            duration_ms = ?,
            updated_at = ?
        WHERE job_id = ?
      `).run(
        toStatus,
        stage !== undefined ? stage : cur.stage,
        outputRef !== undefined ? outputRef : cur.output_ref,
        result !== undefined ? JSON.stringify(result) : (cur.result !== null ? JSON.stringify(cur.result) : null),
        errorDetail !== undefined ? errorDetail : cur.error_detail,
        deferReason !== undefined ? deferReason : (toStatus === 'RUNNING' ? null : cur.defer_reason),
        nextRetry,
        nextRunAt !== undefined ? nextRunAt : cur.next_run_at,
        nextStarted,
        nextCompleted,
        durationMs,
        now,
        jobId
      );
      this._logEvent(jobId, cur.status, toStatus, message || `${cur.status} → ${toStatus}`, {
        stage: stage ?? cur.stage,
        deferReason: deferReason ?? null,
        errorDetail: errorDetail ?? null
      });
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }

    const updated = this.getJob(jobId);
    this.onEvent({ type: 'job_updated', payload: updated });
    return updated;
  }

  /**
   * Defer a PENDING job when RAM < threshold or heavy slot is busy — NEVER consumes retry_count!
   */
  deferJob(jobId, reason, delayMs = 30_000) {
    const cur = this.getJob(jobId);
    if (!cur || cur.status !== 'PENDING') return cur;
    const nextRun = new Date(Date.now() + delayMs).toISOString();
    const now = new Date().toISOString();
    this.db.prepare(`
      UPDATE jobs SET defer_reason = ?, next_run_at = ?, updated_at = ? WHERE job_id = ?
    `).run(reason, nextRun, now, jobId);
    if (cur.defer_reason !== reason) {
      this._logEvent(jobId, 'PENDING', 'PENDING', `Deferred safely (${reason}); retry_count preserved at ${cur.retry_count}.`, { nextRun });
    }
    const updated = this.getJob(jobId);
    this.onEvent({ type: 'job_updated', payload: updated });
    return updated;
  }

  cancelJob(jobId, reason = 'Cancelled by operator') {
    const cur = this.getJob(jobId);
    if (!cur) return null;
    if (['COMPLETED', 'CANCELLED'].includes(cur.status)) return cur;
    this.guard.release(jobId);
    return this.transitionJob(jobId, 'CANCELLED', { errorDetail: reason, message: reason });
  }

  retryJobManually(jobId) {
    const cur = this.getJob(jobId);
    if (!cur) return null;
    return this.transitionJob(jobId, 'PENDING', {
      errorDetail: null,
      deferReason: null,
      nextRunAt: new Date().toISOString(),
      message: 'Manual retry queued by operator'
    });
  }

  getQueueSummary() {
    const rows = this.db.prepare(`SELECT status, COUNT(*) AS cnt FROM jobs GROUP BY status`).all();
    const counts = Object.fromEntries(JOB_STATUSES.map((s) => [s, 0]));
    for (const r of rows) counts[r.status] = r.cnt;
    return {
      counts,
      activeJobs: this.listJobs({ status: 'RUNNING', limit: 10 }).concat(this.listJobs({ status: 'VALIDATING', limit: 10 })),
      waitingApproval: this.listJobs({ status: 'WAITING_APPROVAL', limit: 20 }),
      recentJobs: this.listJobs({ limit: 25 }),
      resources: this.guard.getSnapshot()
    };
  }

  // === Creative Brief Persistence ===
  saveCreativeBrief(brief, { briefId, decision = 'NEEDS_REVIEW', sourceVerified = false } = {}) {
    const check = validateCreativeBrief(brief);
    if (!check.valid) {
      throw new Error(`Creative Brief invalid: ${check.errors.join(' | ')}`);
    }
    const norm = check.normalized;
    const id = briefId || `brief-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();

    this.db.prepare(`
      INSERT INTO creative_briefs (
        brief_id, job_id, schema_version, topic, topic_hash, content_pillar, title,
        research_score, source_verified, validation_status, decision, brief_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      norm.job_id,
      norm.schema_version,
      norm.topic,
      check.topicHash,
      norm.content_pillar,
      norm.title,
      Math.round(norm.research_score),
      sourceVerified && check.sourceCheck.verified ? 1 : 0,
      norm.validation_status,
      decision,
      JSON.stringify(norm),
      now,
      now
    );

    const saved = this.getCreativeBrief(id);
    this.onEvent({ type: 'brief_saved', payload: saved });
    return saved;
  }

  getCreativeBrief(briefId) {
    const r = this.db.prepare(`SELECT * FROM creative_briefs WHERE brief_id = ?`).get(briefId);
    if (!r) return null;
    return {
      brief_id: r.brief_id,
      job_id: r.job_id,
      schema_version: r.schema_version,
      topic: r.topic,
      topic_hash: r.topic_hash,
      content_pillar: r.content_pillar,
      title: r.title,
      research_score: r.research_score,
      source_verified: Boolean(r.source_verified),
      validation_status: r.validation_status,
      decision: r.decision,
      brief: safeJsonParse(r.brief_json, {}),
      created_at: r.created_at,
      updated_at: r.updated_at
    };
  }

  listCreativeBriefs(limit = 30) {
    return this.db.prepare(`SELECT * FROM creative_briefs ORDER BY created_at DESC LIMIT ?`).all(limit).map((r) => ({
      brief_id: r.brief_id,
      job_id: r.job_id,
      schema_version: r.schema_version,
      topic: r.topic,
      topic_hash: r.topic_hash,
      content_pillar: r.content_pillar,
      title: r.title,
      research_score: r.research_score,
      source_verified: Boolean(r.source_verified),
      validation_status: r.validation_status,
      decision: r.decision,
      brief: safeJsonParse(r.brief_json, {}),
      created_at: r.created_at
    }));
  }

  // === Shared Research Knowledge Base ===
  saveKnowledgeEntry({
    kbId,
    topic,
    contentPillar = 'General Knowledge & Curiosity',
    title,
    summary,
    claims = [],
    sources = [],
    reliabilityScore = 0,
    sourceVerified = false,
    status = 'APPROVED',
    createdBy = 'raka'
  }) {
    const hash = computeTopicHash(topic || title);
    const now = new Date().toISOString();
    const existing = this.db.prepare(`SELECT kb_id FROM knowledge_entries WHERE topic_hash = ?`).get(hash);
    if (existing) {
      this.db.prepare(`
        UPDATE knowledge_entries
        SET title = ?, summary = ?, claims_json = ?, sources_json = ?, reliability_score = ?, source_verified = ?, status = ?, updated_at = ?
        WHERE kb_id = ?
      `).run(title, summary, JSON.stringify(claims), JSON.stringify(sources), Math.round(reliabilityScore), sourceVerified ? 1 : 0, status, now, existing.kb_id);
      return this.getKnowledgeEntry(existing.kb_id);
    }
    const id = kbId || `kb-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    this.db.prepare(`
      INSERT INTO knowledge_entries (
        kb_id, topic, topic_hash, content_pillar, title, summary, claims_json, sources_json,
        reliability_score, source_verified, status, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, topic, hash, contentPillar, title, summary,
      JSON.stringify(claims), JSON.stringify(sources),
      Math.round(reliabilityScore), sourceVerified ? 1 : 0, status, createdBy, now, now
    );
    return this.getKnowledgeEntry(id);
  }

  getKnowledgeEntry(kbId) {
    const r = this.db.prepare(`SELECT * FROM knowledge_entries WHERE kb_id = ?`).get(kbId);
    if (!r) return null;
    return {
      kb_id: r.kb_id,
      topic: r.topic,
      topic_hash: r.topic_hash,
      content_pillar: r.content_pillar,
      title: r.title,
      summary: r.summary,
      claims: safeJsonParse(r.claims_json, []),
      sources: safeJsonParse(r.sources_json, []),
      reliability_score: r.reliability_score,
      source_verified: Boolean(r.source_verified),
      status: r.status,
      created_by: r.created_by,
      created_at: r.created_at,
      updated_at: r.updated_at
    };
  }

  queryKnowledge({ pillar = null, search = '', status = null, limit = 50 } = {}) {
    const where = [];
    const params = [];
    if (pillar) { where.push('content_pillar = ?'); params.push(pillar); }
    if (status) { where.push('status = ?'); params.push(status); }
    if (search && search.trim()) {
      where.push('(LOWER(topic) LIKE ? OR LOWER(title) LIKE ? OR LOWER(summary) LIKE ?)');
      const pat = `%${search.trim().toLowerCase()}%`;
      params.push(pat, pat, pat);
    }
    const sql = `SELECT * FROM knowledge_entries ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY updated_at DESC LIMIT ?`;
    params.push(Math.min(100, Number(limit) || 50));
    return this.db.prepare(sql).all(...params).map((r) => ({
      kb_id: r.kb_id,
      topic: r.topic,
      topic_hash: r.topic_hash,
      content_pillar: r.content_pillar,
      title: r.title,
      summary: r.summary,
      claims: safeJsonParse(r.claims_json, []),
      sources: safeJsonParse(r.sources_json, []),
      reliability_score: r.reliability_score,
      source_verified: Boolean(r.source_verified),
      status: r.status,
      created_by: r.created_by,
      created_at: r.created_at,
      updated_at: r.updated_at
    }));
  }

  // === Structured Inter-Department Handoff Ledger ===
  recordHandoff({
    fromDepartment,
    toDepartment,
    fromEmployee,
    toEmployee,
    briefId = null,
    sourceJobId = null,
    targetJobId = null,
    packetLabel = 'Creative Brief',
    status = 'DISPATCHED',
    meta = {}
  }) {
    const id = `ho-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO handoffs (
        handoff_id, from_department, to_department, from_employee, to_employee,
        brief_id, source_job_id, target_job_id, packet_label, status, meta_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, fromDepartment, toDepartment, fromEmployee, toEmployee,
      briefId, sourceJobId, targetJobId, packetLabel, status, JSON.stringify(meta || {}), now
    );
    const rec = {
      handoff_id: id,
      from_department: fromDepartment,
      to_department: toDepartment,
      from_employee: fromEmployee,
      to_employee: toEmployee,
      brief_id: briefId,
      source_job_id: sourceJobId,
      target_job_id: targetJobId,
      packet_label: packetLabel,
      status,
      meta,
      created_at: now
    };
    this.onEvent({ type: 'handoff_created', payload: rec });
    return rec;
  }

  listHandoffs(limit = 30) {
    return this.db.prepare(`SELECT * FROM handoffs ORDER BY created_at DESC LIMIT ?`).all(limit).map((r) => ({
      handoff_id: r.handoff_id,
      from_department: r.from_department,
      to_department: r.to_department,
      from_employee: r.from_employee,
      to_employee: r.to_employee,
      brief_id: r.brief_id,
      source_job_id: r.source_job_id,
      target_job_id: r.target_job_id,
      packet_label: r.packet_label,
      status: r.status,
      meta: safeJsonParse(r.meta_json, {}),
      created_at: r.created_at
    }));
  }

  // === Deterministic Queue Dispatcher ===
  registerHandler(jobType, handlerFn) {
    this.handlers.set(jobType, handlerFn);
  }

  startDispatcher(intervalMs = 2500) {
    if (this.dispatcherTimer) return;
    this.dispatcherTimer = setInterval(() => {
      this.tick().catch(() => {});
    }, intervalMs);
    this.dispatcherTimer.unref?.();
  }

  stopDispatcher() {
    if (this.dispatcherTimer) {
      clearInterval(this.dispatcherTimer);
      this.dispatcherTimer = null;
    }
  }

  async tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const nowIso = new Date().toISOString();
      const candidates = this.db.prepare(`
        SELECT * FROM jobs
        WHERE status IN ('PENDING', 'RETRYING')
          AND (next_run_at IS NULL OR next_run_at <= ?)
        ORDER BY priority DESC, created_at ASC
        LIMIT 10
      `).all(nowIso).map((r) => this._hydrateJob(r));

      for (const job of candidates) {
        const handler = this.handlers.get(job.job_type);
        if (!handler) continue;

        const acq = this.guard.acquire(job.job_id, job.resource_class, `${job.employee_id}:${job.job_type}`);
        if (!acq.acquired) {
          if (job.status === 'PENDING' && acq.reason === 'LOW_RAM') {
            this.deferJob(job.job_id, acq.detail, 30_000);
          }
          continue;
        }

        // Launch asynchronously without blocking other light jobs
        this._executeJob(job, handler).catch(() => {});
      }
    } finally {
      this.ticking = false;
    }
  }

  async _executeJob(job, handler) {
    let timer = null;
    try {
      this.transitionJob(job.job_id, 'ASSIGNED', { message: `Assigned to ${job.employee_id} (${job.department_id})` });
      this.transitionJob(job.job_id, 'RUNNING', { message: `Running ${job.job_type}` });

      const ctxHelpers = {
        setStage: (stage, message) => this.transitionJob(job.job_id, 'RUNNING', { stage, message: message || `Stage: ${stage}` }),
        setValidating: (stage, message) => this.transitionJob(job.job_id, 'VALIDATING', { stage, message: message || 'Validating output...' }),
        queue: this
      };

      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Job timeout after ${job.timeout_ms}ms`)), job.timeout_ms);
      });

      const outcome = await Promise.race([handler(job, ctxHelpers), timeoutPromise]);
      clearTimeout(timer);

      const finalStatus = outcome?.waitingApproval ? 'WAITING_APPROVAL' : 'COMPLETED';
      this.transitionJob(job.job_id, finalStatus, {
        stage: outcome?.stage || (finalStatus === 'WAITING_APPROVAL' ? 'Menunggu Approval Rifqy' : 'Selesai'),
        outputRef: outcome?.outputRef || '',
        result: outcome?.result ?? outcome ?? null,
        message: outcome?.message || (finalStatus === 'WAITING_APPROVAL' ? 'Awaiting human approval in Butuh Lu' : 'Completed successfully')
      });
    } catch (err) {
      if (timer) clearTimeout(timer);
      const latest = this.getJob(job.job_id);
      if (latest && latest.status === 'CANCELLED') return;

      const retriesUsed = latest ? latest.retry_count : job.retry_count;
      const maxRetries = latest ? latest.max_retries : job.max_retries;
      if (retriesUsed < maxRetries) {
        const backoffMs = Math.min(60_000, 4000 * Math.pow(2, retriesUsed));
        const nextRunAt = new Date(Date.now() + backoffMs).toISOString();
        this.transitionJob(job.job_id, 'RETRYING', {
          retryIncrement: true,
          errorDetail: err.message,
          nextRunAt,
          message: `Transient failure (retry ${retriesUsed + 1}/${maxRetries} in ${Math.round(backoffMs / 1000)}s): ${err.message}`
        });
      } else {
        this.transitionJob(job.job_id, 'FAILED', {
          errorDetail: err.message,
          message: `Failed after ${retriesUsed} retries: ${err.message}`
        });
      }
    } finally {
      this.guard.release(job.job_id);
    }
  }
}

function safeJsonParse(str, fallback) {
  if (!str) return fallback;
  try { return JSON.parse(str); } catch { return fallback; }
}
