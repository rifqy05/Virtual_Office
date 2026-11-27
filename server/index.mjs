import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import express from 'express';
import { WebSocketServer } from 'ws';
import { APP_ROOT, BRANDS, DIVISIONS, EMPLOYEES, ROOMS, STUDIO_CAT } from './catalog.mjs';
import { store } from './store.mjs';
import { WorkerManager } from './workerManager.mjs';
import { renderCarouselForItem, SERIES_THEMES, SOSMED_FORMATS } from './carouselRenderer.mjs';
import { lintSosmedContent } from './copyLinter.mjs';
import {
  composeSosmedItem,
  repurposeAnimasiToSosmed,
  saveSlideMediaUpload,
  buildMultiPlatformCopy,
  generateHookOptions
} from './sosmedStudio.mjs';
import { AutopilotManager, exportAnimationProductionPack, exportWeeklyReviewMarkdown } from './autopilot.mjs';
import { scanPublicSecurityHeaders } from './headerScanner.mjs';
import { generateVoiceoverPack, renderAiCinemaMp4, muxCgiWebmWithAudio } from './videoStudio.mjs';
import { OPUSCAR_LIB, getOpuscarCatalog, getOpuscarStyleSpec, renderOpuscarFilmForItem, listItemCinemaKeyframes } from './opuscarEngine.mjs';
import { getCrmSummary, addCrmLead, updateCrmLead, deleteCrmLead, updateDigitalProduct } from './crmStore.mjs';
import {
  getLedgerSummary,
  addLedgerEntry,
  deleteLedgerEntry,
  setMonthlyTarget,
  upsertAttribution,
  importAttributionCsv,
  importDigitalSalesCsv,
  updateProductFunnel,
  addPermissionLead,
  updatePermissionLead,
  deletePermissionLead,
  enableDemoMode,
  clearDemoData
} from './ledgerStore.mjs';
import { resourceGuard } from './resourceGuard.mjs';
import { PersistentJobQueue } from './jobQueue.mjs';
import { CONTENT_PILLARS, validateCreativeBrief } from './creativeBrief.mjs';
import { evaluateContentIntelligence, DEFAULT_SCORING_CONFIG } from './contentIntelligence.mjs';
import {
  registerProductionHandlers,
  exportItemToReadyUploadDir,
  listReadyUploadPacks,
  READY_UPLOAD_ROOT
} from './productionOrchestrator.mjs';
import { listCuratedSkills, loadSkillContent, classifySecurityOperation } from './skillRegistry.mjs';
import { buildReadyPackForItem } from './exportPackager.mjs';
import {
  loadBugBountyWorkspace,
  upsertProgram,
  addAuthorizedPermission,
  deleteAuthorizedPermission,
  toggleChecklistItem,
  checkScopeCompliance,
  calculateCvss31,
  runPassiveBugBountyInspect,
  capturePassiveHttpEvidence,
  readSocAuditLog,
  generateSecurityAuditPdf
} from './bugBountyToolkit.mjs';
import {
  loadNotebookWorkspace,
  addSocAsset,
  deleteSocAsset,
  upsertSocFinding,
  deleteSocFinding,
  addReconNote,
  deleteReconNote,
  addLabLog,
  deleteLabLog,
  toggleWstgItem,
  getSocNotebookMetrics,
  buildPlatformReportMarkdown,
  buildSanitizedSosmedDraftFromFinding
} from './socNotebook.mjs';
import { runRealDomainCleanupMigration } from './migrations/cleanupRealDomains.mjs';

// One-shot startup migration: purge any legacy leaked real domains (e.g. webdev.dana.id) from sample/audit stores
runRealDomainCleanupMigration();

const PORT = Number(process.env.HQ_PORT || 4173);
const HOST = '127.0.0.1';

const app = express();
app.use(express.json({ limit: '25mb' }));

// Static assets & rendered 1080x1350 carousel PNGs (all on Drive D:; no-store for renders/videos so browser always shows newest output!)
app.use('/renders', express.static(path.join(APP_ROOT, 'public', 'renders'), {
  etag: false,
  maxAge: 0,
  setHeaders: (res) => res.setHeader('Cache-Control', 'no-store')
}));
app.use('/videos', express.static(path.join(APP_ROOT, 'public', 'videos'), {
  etag: false,
  maxAge: 0,
  setHeaders: (res) => res.setHeader('Cache-Control', 'no-store')
}));
app.use(express.static(path.join(APP_ROOT, 'public')));

// Serve official Lemo-Opuscar style posters directly from Drive D:\ai-studio-hq\skills\lemo-opuscar\styles\<slug>\poster.jpg
app.get('/opuscar-posters/:slug.jpg', (req, res) => {
  const safeSlug = String(req.params.slug || '').replace(/[^a-z0-9-_]/gi, '');
  const posterPath = path.join(OPUSCAR_LIB, 'styles', safeSlug, 'poster.jpg');
  res.sendFile(posterPath, (err) => {
    if (err && !res.headersSent) res.status(404).end();
  });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(msg) {
  const str = JSON.stringify(msg);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(str);
    }
  }
}

const workers = new WorkerManager(broadcast);
const jobQueue = new PersistentJobQueue({
  guard: resourceGuard,
  onEvent: (ev) => {
    broadcast(ev);
    if (ev.type === 'job_updated' || ev.type === 'handoff_created') {
      broadcast({ type: 'jobs_summary', payload: jobQueue.getQueueSummary() });
    }
  }
});
const recoveredOnBoot = jobQueue.recoverOnBoot();
if (recoveredOnBoot.length) {
  console.log(`[jobQueue] Recovered ${recoveredOnBoot.length} interrupted job(s) on boot.`);
}
registerProductionHandlers({ jobQueue, workers, broadcast });
jobQueue.startDispatcher(2000);
const autopilot = new AutopilotManager(workers, broadcast, jobQueue);

const OFFICE_LAYOUT_FILE = path.join(APP_ROOT, 'data', 'office-layout.json');

function loadOfficeLayout() {
  const defaults = {
    activeTheme: 'pixel-villa',
    customProps: [],
    seatOverrides: {}
  };
  try {
    if (fs.existsSync(OFFICE_LAYOUT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OFFICE_LAYOUT_FILE, 'utf8'));
      return {
        activeTheme: parsed.activeTheme === 'clay-loft' ? 'clay-loft' : 'pixel-villa',
        customProps: Array.isArray(parsed.customProps) ? parsed.customProps : [],
        seatOverrides: parsed.seatOverrides && typeof parsed.seatOverrides === 'object' ? parsed.seatOverrides : {}
      };
    }
  } catch {}
  return defaults;
}

function saveOfficeLayout(patch = {}) {
  const cur = loadOfficeLayout();
  const next = {
    activeTheme: patch.activeTheme === 'clay-loft' ? 'clay-loft' : patch.activeTheme === 'pixel-villa' ? 'pixel-villa' : cur.activeTheme,
    customProps: Array.isArray(patch.customProps) ? patch.customProps.slice(0, 60) : cur.customProps,
    seatOverrides: patch.seatOverrides && typeof patch.seatOverrides === 'object' ? patch.seatOverrides : cur.seatOverrides,
    updatedAt: new Date().toISOString()
  };
  fs.mkdirSync(path.dirname(OFFICE_LAYOUT_FILE), { recursive: true });
  const tmp = `${OFFICE_LAYOUT_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmp, OFFICE_LAYOUT_FILE);
  return next;
}

function getSystemTelemetry() {
  const freeBytes = os.freemem();
  const totalBytes = os.totalmem();
  const usedBytes = totalBytes - freeBytes;
  return {
    freeGB: Number((freeBytes / 1024 ** 3).toFixed(2)),
    totalGB: Number((totalBytes / 1024 ** 3).toFixed(2)),
    usedPct: Math.round((usedBytes / totalBytes) * 100),
    activeWorkers: workers.getActiveWorkersList().filter((w) => w.status === 'running').length,
    workingEmployees: Object.values(workers.getEmployeeStates()).filter((s) => s.status === 'working').length,
    uptimeSec: Math.round(process.uptime()),
    ts: new Date().toISOString()
  };
}

// Broadcast live RAM & studio cat patrol / idle bubble refresh
setInterval(() => {
  broadcast({ type: 'telemetry', payload: getSystemTelemetry() });
}, 3000);

setInterval(() => {
  // Rotate a fresh casual coffee/idle speech bubble for 2 random idle employees
  const idleList = EMPLOYEES.filter((e) => workers.employeeStates.get(e.id)?.status === 'idle');
  if (idleList.length > 0) {
    const pick = idleList[Math.floor(Math.random() * idleList.length)];
    const state = workers.employeeStates.get(pick.id);
    if (state) {
      const nextBubble = pick.idleBubbles[Math.floor(Math.random() * pick.idleBubbles.length)];
      state.bubble = nextBubble;
      broadcast({ type: 'employee_state', payload: state });
    }
  }
}, 7500);

wss.on('connection', (ws) => {
  ws.send(
    JSON.stringify({
      type: 'bootstrap',
      payload: {
        brands: BRANDS,
        rooms: ROOMS,
        divisions: DIVISIONS,
        employees: EMPLOYEES,
        studioCat: STUDIO_CAT,
        employeeStates: workers.getEmployeeStates(),
        state: store.getState(),
        memories: store.getDivisionMemories(),
        workers: workers.getActiveWorkersList(),
        autopilot: autopilot.getStatus(),
        opuscar: getOpuscarCatalog(),
        curatedSkills: listCuratedSkills(),
        jobSummary: jobQueue.getQueueSummary(),
        handoffs: jobQueue.listHandoffs(20),
        knowledgeCount: jobQueue.queryKnowledge({ limit: 200 }).length,
        officeLayout: loadOfficeLayout(),
        bugBountyWorkspace: loadNotebookWorkspace(),
        socAuditLog: readSocAuditLog(25),
        crm: getCrmSummary(),
        ledger: getLedgerSummary(),
        readyUploadPacks: listReadyUploadPacks(12),
        telemetry: getSystemTelemetry()
      }
    })
  );
});

// === REST API ===
app.get('/api/bootstrap', (_req, res) => {
  res.json({
    brands: BRANDS,
    rooms: ROOMS,
    divisions: DIVISIONS,
    employees: EMPLOYEES,
    studioCat: STUDIO_CAT,
    employeeStates: workers.getEmployeeStates(),
    state: store.getState(),
    memories: store.getDivisionMemories(),
    workers: workers.getActiveWorkersList(),
    autopilot: autopilot.getStatus(),
    opuscar: getOpuscarCatalog(),
    curatedSkills: listCuratedSkills(),
    jobSummary: jobQueue.getQueueSummary(),
    handoffs: jobQueue.listHandoffs(20),
    knowledgeCount: jobQueue.queryKnowledge({ limit: 200 }).length,
    officeLayout: loadOfficeLayout(),
    bugBountyWorkspace: loadNotebookWorkspace(),
    socAuditLog: readSocAuditLog(25),
    crm: getCrmSummary(),
    ledger: getLedgerSummary(),
    telemetry: getSystemTelemetry()
  });
});

app.get('/api/office/layout', (_req, res) => {
  res.json({ ok: true, layout: loadOfficeLayout() });
});

app.post('/api/office/layout', (req, res) => {
  try {
    const layout = saveOfficeLayout(req.body || {});
    broadcast({ type: 'office_layout', payload: layout });
    res.json({ ok: true, layout });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// === GATE 3 MODULAR LAZY SKILLS & SECURITY RISK GATE ===
app.get('/api/skills', (_req, res) => {
  res.json({ ok: true, ...listCuratedSkills() });
});

app.get('/api/skills/:domain/:slug', (req, res) => {
  const loaded = loadSkillContent(req.params.domain, req.params.slug);
  if (!loaded) return res.status(404).json({ ok: false, error: 'Skill tidak ditemukan' });
  res.json({ ok: true, skill: loaded });
});

app.post('/api/security/classify', (req, res) => {
  const verdict = classifySecurityOperation(req.body || {});
  res.json({ ok: true, verdict });
});

// === GATE 1 FOUNDATION APIs: Persistent Job Queue, Resource Guard, Creative Briefs, Knowledge Base ===
app.get('/api/system/resources', (_req, res) => {
  res.json({ ok: true, resources: resourceGuard.getSnapshot() });
});

app.post('/api/system/resources', (req, res) => {
  const snapshot = resourceGuard.configure(req.body || {});
  broadcast({ type: 'jobs_summary', payload: jobQueue.getQueueSummary() });
  res.json({ ok: true, resources: snapshot });
});

app.get('/api/jobs', (req, res) => {
  const { status, departmentId, employeeId, limit } = req.query;
  res.json({
    ok: true,
    jobs: jobQueue.listJobs({ status, departmentId, employeeId, limit }),
    summary: jobQueue.getQueueSummary()
  });
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobQueue.getJob(req.params.id);
  if (!job) return res.status(404).json({ ok: false, error: 'Job tidak ditemukan' });
  res.json({ ok: true, job, events: jobQueue.getJobEvents(job.job_id, 50) });
});

app.post('/api/jobs', (req, res) => {
  try {
    const out = jobQueue.enqueueJob(req.body || {});
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/jobs/:id/retry', (req, res) => {
  const job = jobQueue.retryJobManually(req.params.id);
  if (!job) return res.status(404).json({ ok: false, error: 'Job tidak ditemukan' });
  res.json({ ok: true, job });
});

app.post('/api/jobs/:id/cancel', (req, res) => {
  const job = jobQueue.cancelJob(req.params.id, req.body?.reason || 'Cancelled via dashboard');
  if (!job) return res.status(404).json({ ok: false, error: 'Job tidak ditemukan' });
  res.json({ ok: true, job });
});

app.get('/api/briefs', (req, res) => {
  res.json({ ok: true, pillars: CONTENT_PILLARS, scoringConfig: DEFAULT_SCORING_CONFIG, briefs: jobQueue.listCreativeBriefs(Number(req.query.limit) || 30) });
});

app.post('/api/briefs/validate', (req, res) => {
  const result = validateCreativeBrief(req.body);
  res.status(result.valid ? 200 : 422).json({ ok: result.valid, ...result });
});

app.post('/api/briefs/score', (req, res) => {
  const existingTopics = [
    ...jobQueue.queryKnowledge({ limit: 100 }),
    ...(store.getState().items || []).map((i) => ({ topic: i.title }))
  ];
  const evaluation = evaluateContentIntelligence(req.body, { existingTopics });
  res.json({ ok: true, evaluation });
});

app.get('/api/knowledge', (req, res) => {
  res.json({
    ok: true,
    pillars: CONTENT_PILLARS,
    entries: jobQueue.queryKnowledge({
      pillar: req.query.pillar || null,
      search: req.query.search || '',
      status: req.query.status || null,
      limit: Number(req.query.limit) || 50
    })
  });
});

app.post('/api/knowledge', (req, res) => {
  try {
    const entry = jobQueue.saveKnowledgeEntry(req.body || {});
    res.json({ ok: true, entry });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.get('/api/handoffs', (req, res) => {
  res.json({ ok: true, handoffs: jobQueue.listHandoffs(Number(req.query.limit) || 30) });
});

// === GATE 2 AUTONOMOUS PIPELINE ENDPOINT (Research -> Content Intelligence -> Animation -> Social Prep -> WAITING_APPROVAL) ===
app.post('/api/pipeline/run', (req, res) => {
  try {
    const customTopic = String(req.body?.topic || req.body?.customTopic || '').trim();
    const pillar = req.body?.pillar || null;
    const visualStyle = req.body?.visualStyle || null;
    const aspectRatio = req.body?.aspectRatio || '9:16';
    const targetDurationSec = Number(req.body?.targetDurationSec || autopilot.targetDurationSec || 60) >= 50 ? 60 : 30;
    const autoRender = req.body?.autoRender !== false;
    const hourKey = new Date().toISOString().slice(0, 13);
    const idemp = customTopic
      ? `research:custom:${customTopic.toLowerCase().slice(0, 40)}:${hourKey}:${targetDurationSec}`
      : `research:auto:${pillar || 'any'}:${hourKey}:${targetDurationSec}:${req.body?.forceNonce || '0'}`;

    const enq = jobQueue.enqueueJob({
      idempotencyKey: idemp,
      jobType: 'research.pipeline',
      resourceClass: 'light',
      departmentId: 'hq-strategy',
      employeeId: 'raka',
      stage: `Queued for Stage 1 Scout (${targetDurationSec}s)`,
      description: customTopic
        ? `Pipeline Riset → Produksi (${targetDurationSec}d): "${customTopic}"`
        : `Pipeline Riset Otomatis (${targetDurationSec}d • ${pillar || '10 Pilar Pengetahuan'})`,
      priority: 80,
      payload: { customTopic, pillar, visualStyle, aspectRatio, targetDurationSec, autoRender }
    });
    jobQueue.tick().catch(() => {});
    res.json({ ok: true, ...enq });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// Lemo-Opuscar 99-Style Catalog & STYLE.md Spec Reader
app.get('/api/opuscar/styles', (_req, res) => {
  res.json({ ok: true, ...getOpuscarCatalog() });
});

app.get('/api/opuscar/styles/:slug', (req, res) => {
  const spec = getOpuscarStyleSpec(req.params.slug);
  if (!spec) return res.status(404).json({ ok: false, error: 'Style tidak ditemukan' });
  res.json({ ok: true, spec });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, telemetry: getSystemTelemetry() });
});

app.post('/api/office/mode', (req, res) => {
  const mode = store.setOfficeMode(req.body?.mode);
  broadcast({ type: 'office_mode', payload: { mode } });
  res.json({ ok: true, mode });
});

// Real-time Antigravity hook endpoint
app.post('/api/hook-event', (req, res) => {
  const result = workers.handleHookEvent(req.body || {});
  res.json({ ok: true, result });
});

// Simulate activity burst (or toggle single employee) for instant visual testing
app.post('/api/office/simulate', (req, res) => {
  const ids = Array.isArray(req.body?.employeeIds) && req.body.employeeIds.length
    ? req.body.employeeIds
    : ['tiara', 'fajar', 'ayu', 'kirana'];
  workers.simulateBurst(ids);
  res.json({ ok: true, employeeIds: ids });
});

app.post('/api/office/employee/:id/toggle', (req, res) => {
  const empId = req.params.id;
  const current = workers.employeeStates.get(empId);
  if (!current) return res.status(404).json({ error: 'Karyawan tidak ditemukan' });
  if (current.status === 'working') {
    workers.setEmployeeIdle(empId);
  } else {
    workers.setEmployeeWorking(empId, {
      taskLabel: req.body?.taskLabel || 'Sedang fokus mengerjakan tugas prioritas',
      toolName: 'manual-focus',
      source: 'simulation',
      autoIdleMs: 30000
    });
  }
  res.json({ ok: true, state: workers.employeeStates.get(empId) });
});

// Dispatch REAL `agy --agent <slug>` worker
app.post('/api/workers/dispatch', (req, res) => {
  try {
    const result = workers.dispatchWorker({
      employeeId: req.body?.employeeId,
      agentSlug: req.body?.agentSlug,
      prompt: req.body?.prompt,
      taskLabel: req.body?.taskLabel
    });
    res.json({ ok: true, worker: result });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/workers/:workerId/stop', (req, res) => {
  const stopped = workers.stopWorker(req.params.workerId);
  res.json({ ok: stopped });
});

// HITL Item Status transition
app.patch('/api/items/:id/status', (req, res) => {
  const valid = ['butuh-lu', 'jalan', 'antrean', 'selesai', 'parkir'];
  const status = req.body?.status;
  if (!valid.includes(status)) {
    return res.status(400).json({ error: 'Status antrean tidak valid' });
  }
  const item = store.updateItem(req.params.id, { status });
  if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, item });
});

// Stop-Slop Copy Linter live check endpoint (Fase 4)
app.post('/api/sosmed/lint', (req, res) => {
  const result = lintSosmedContent(req.body || {});
  res.json({ ok: true, result });
});

// Sosmed Content Studio: Create fresh brief + 3 Hook A/B/C + multi-platform copy
app.post('/api/sosmed/compose', (req, res) => {
  try {
    const item = composeSosmedItem(req.body || {});
    const saved = store.upsertItem(item);
    workers.setEmployeeWorking('bima', {
      taskLabel: `Menyusun brief: ${saved.title.slice(0, 24)}`,
      toolName: 'sosmed-studio',
      source: 'worker',
      autoIdleMs: 9000
    });
    store.addActivity({
      source: 'sosmed',
      employeeId: 'bima',
      title: `Konten Sosmed baru dibuat: ${saved.title.slice(0, 44)}`,
      detail: `3 variasi Hook A/B/C + IG/X/LinkedIn siap ditinjau di antrean Butuh Lu.`
    });
    broadcast({ type: 'state_sync', payload: store.getState() });
    res.json({ ok: true, item: saved });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// 1-Click Repurpose from Animasi AI MP4 -> Media-Rich Sosmed Carousel + Thread + LinkedIn
app.post('/api/sosmed/repurpose/:animId', (req, res) => {
  const animItem = store.getItem(req.params.animId);
  if (!animItem) return res.status(404).json({ ok: false, error: 'Item Animasi AI tidak ditemukan.' });
  try {
    workers.setEmployeeWorking('bima', {
      taskLabel: `Repurpose video: ${animItem.title.slice(0, 22)}`,
      toolName: 'ffmpeg-repurpose',
      source: 'worker',
      autoIdleMs: 14000
    });
    const created = repurposeAnimasiToSosmed(animItem, {
      series: req.body?.series || null,
      format: req.body?.format || 'carousel-7'
    });
    const saved = store.upsertItem(created);
    store.addActivity({
      source: 'sosmed',
      employeeId: 'bima',
      title: `Repurpose Animasi AI -> Sosmed (${created.repurposedFrom?.extractedFrames || 0} frame asli)`,
      detail: `${saved.title} masuk antrean Butuh Lu siap render & pilih Hook A/B/C.`
    });
    setTimeout(() => workers.setEmployeeIdle('bima'), 4000);
    broadcast({ type: 'state_sync', payload: store.getState() });
    res.json({ ok: true, item: saved });
  } catch (err) {
    workers.setEmployeeIdle('bima');
    res.status(400).json({ ok: false, error: err.message });
  }
});

// Apply 1 of 3 Hook A/B/C variations onto an item's Cover, Hook, and Multi-Platform Copy
app.post('/api/items/:id/select-hook', (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: 'Item tidak ditemukan.' });
  const options =
    Array.isArray(item.hookOptions) && item.hookOptions.length
      ? item.hookOptions
      : generateHookOptions({ title: item.title, summary: item.summary, brandId: item.brandId });
  const idx = Math.max(0, Math.min(options.length - 1, Number(req.body?.hookIndex ?? 0)));
  const chosen = options[idx];
  const nextScript = {
    ...(item.script || {}),
    hook: chosen.hookText,
    slides: Array.isArray(item.script?.slides)
      ? item.script.slides.map((sl, i) =>
          i === 0
            ? { ...sl, headline: chosen.coverHeadline, body: chosen.hookText }
            : sl
        )
      : []
  };
  const copyPack = buildMultiPlatformCopy({
    itemId: item.id,
    title: item.title,
    hook: nextScript.hook,
    body: nextScript.body || item.summary,
    cta: nextScript.cta,
    slides: nextScript.slides,
    brandId: item.brandId
  });
  const updated = store.updateItem(item.id, {
    hookOptions: options,
    selectedHookIndex: idx,
    utmUrl: item.utmUrl || copyPack.utmUrl,
    script: nextScript,
    captions: {
      ...(item.captions || {}),
      igTiktok: copyPack.igTiktok,
      xThread: copyPack.xThread,
      linkedin: copyPack.linkedin
    },
    carousel: {
      ...(item.carousel || {}),
      threadPosts: copyPack.threadPosts
    }
  });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, item: updated, chosen });
});

// Upload per-slide real image/screenshot (PNG/JPG/WEBP) for Sosmed slides
app.post('/api/items/:id/slide-media/:slideIndex', (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: 'Item tidak ditemukan.' });
  const slideIndex = Number(req.params.slideIndex);
  if (!Number.isInteger(slideIndex) || slideIndex < 0 || slideIndex > 12) {
    return res.status(400).json({ ok: false, error: 'Indeks slide tidak valid.' });
  }
  try {
    const savedMedia = saveSlideMediaUpload(item.id, slideIndex, req.body?.dataUrl);
    const slides = Array.isArray(item.script?.slides) ? [...item.script.slides] : [];
    while (slides.length <= slideIndex) {
      slides.push({ tag: `SLIDE 0${slides.length + 1}`, headline: item.title, body: item.summary || '' });
    }
    slides[slideIndex] = { ...slides[slideIndex], imageUrl: savedMedia.url };
    const updated = store.updateItem(item.id, {
      script: { ...(item.script || {}), slides }
    });
    broadcast({ type: 'state_sync', payload: store.getState() });
    res.json({ ok: true, item: updated, media: savedMedia });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/items/:id/slide-media/:slideIndex', (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: 'Item tidak ditemukan.' });
  const slideIndex = Number(req.params.slideIndex);
  const slides = Array.isArray(item.script?.slides) ? [...item.script.slides] : [];
  if (slides[slideIndex]) {
    slides[slideIndex] = { ...slides[slideIndex], imageUrl: null };
  }
  const updated = store.updateItem(item.id, {
    script: { ...(item.script || {}), slides }
  });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, item: updated });
});

// REAL 1080x1350 PNG Carousel / Mini-Carousel / Single Image / Text Thread Renderer + Automated Design Critic
app.post('/api/items/:id/render-carousel', async (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
  const series = req.body?.series && SERIES_THEMES[req.body.series] ? req.body.series : item.sosmedSeries || null;
  const format = SOSMED_FORMATS.some((f) => f.id === req.body?.format) ? req.body.format : 'carousel-7';

  workers.setEmployeeWorking(item.ownerId || 'bima', {
    taskLabel: `Merender ${format} (${series || 'auto'})...`,
    toolName: 'chrome-headless',
    source: 'worker',
    autoIdleMs: 25000
  });
  workers.setEmployeeWorking('salsa', {
    taskLabel: 'Audit Kritikus Desain & Stop-Slop Linter...',
    toolName: 'design-critic',
    source: 'worker',
    autoIdleMs: 25000
  });

  try {
    const manifest = await renderCarouselForItem(item, { series, format });
    item.sosmedSeries = manifest.series;
    item.carousel = {
      rendered: true,
      renderedAt: manifest.renderedAt,
      outputDir: manifest.outputDir || null,
      series: manifest.series,
      seriesName: manifest.seriesName || manifest.series,
      format: manifest.format,
      threadPosts: manifest.threadPosts || null,
      slides: manifest.slides,
      designCritique: manifest.designCritique
    };
    store.updateItem(item.id, { sosmedSeries: item.sosmedSeries, carousel: item.carousel });
    store.addActivity({
      source: 'carousel',
      employeeId: 'salsa',
      title: `${manifest.slides.length || 'Thread'} selesai (${manifest.series} • Skor ${manifest.designCritique.score}/100)`,
      detail: `${manifest.designCritique.verdict} • ${manifest.outputDir || 'Format Thread'}`
    });

    // Return Bima & Salsa gently after 4 seconds
    setTimeout(() => {
      workers.setEmployeeIdle(item.ownerId || 'bima');
      workers.setEmployeeIdle('salsa');
    }, 4000);

    broadcast({ type: 'state_sync', payload: store.getState() });
    res.json({ ok: true, item, manifest });
  } catch (err) {
    workers.setEmployeeIdle(item.ownerId || 'bima');
    workers.setEmployeeIdle('salsa');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Approve & jadwalin tayang (+ auto-UTM to Tab Cuan + auto-export ready .ZIP to D:\ai-studio-hq\siap-upload\)
app.post('/api/items/:id/schedule', async (req, res) => {
  const result = store.scheduleItem(req.params.id, req.body || {});
  if (!result) return res.status(404).json({ error: 'Item tidak ditemukan' });
  let readyPack = null;
  let ledgerSummary = null;
  try {
    const attrOut = upsertAttribution({
      itemId: result.item.id,
      title: result.item.title,
      brandId: result.item.brandId || 'aicraft',
      category: result.item.category || 'sosmed'
    });
    ledgerSummary = attrOut.summary;
    broadcast({ type: 'ledger_sync', payload: ledgerSummary });
  } catch {}
  try {
    if (result.item.opuscarFilm?.videoUrl || result.item.carousel?.slides?.length) {
      readyPack = await exportItemToReadyUploadDir(result.item);
      if (readyPack) store.updateItem(result.item.id, { readyPackExport: readyPack });
    }
  } catch {}
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, ...result, readyPack, ledger: ledgerSummary });
});

// Minta Revisi → automatically writes into division RULES_MEMORY.md on Drive D:
app.post('/api/items/:id/revise', (req, res) => {
  const note = req.body?.note;
  const dispatchAgent = Boolean(req.body?.dispatchAgent);
  const result = store.recordRevision(req.params.id, note);
  if (!result) return res.status(400).json({ error: 'Catatan revisi wajib diisi.' });

  let worker = null;
  if (dispatchAgent) {
    try {
      worker = workers.dispatchWorker({
        employeeId: result.item.ownerId,
        taskLabel: `Merevisi: ${result.item.title.slice(0, 40)}`,
        prompt: `Rifqy meminta revisi pada deliverable "${result.item.title}": "${note}". Aturan ini sudah dicatat di RULES_MEMORY.md. Segera perbarui draf sesuai arahan revisi tersebut.`
      });
    } catch {
      worker = null;
    }
  } else {
    workers.setEmployeeWorking(result.item.ownerId, {
      taskLabel: `Mencatat revisi ke RULES_MEMORY.md`,
      toolName: 'memory-update',
      source: 'hook',
      autoIdleMs: 9000
    });
  }

  broadcast({ type: 'state_sync', payload: store.getState() });
  broadcast({ type: 'memories_sync', payload: store.getDivisionMemories() });
  res.json({ ok: true, ...result, worker, memories: store.getDivisionMemories() });
});

// Cross-division handoff Cyber SOC -> Animasi AI
app.post('/api/items/:id/handoff-animasi', (req, res) => {
  const created = store.handoffCyberToAnimasi(req.params.id);
  if (!created) return res.status(404).json({ error: 'Item sumber tidak ditemukan' });
  workers.setEmployeeWorking('tiara', {
    taskLabel: 'Menerima handoff cerita dari Cyber SOC',
    toolName: 'handoff',
    source: 'hook',
    autoIdleMs: 12000
  });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, item: created });
});

// Autopilot Background Research -> Animation -> Sosmed Pipeline
app.get('/api/autopilot/status', (_req, res) => {
  res.json({ ok: true, autopilot: autopilot.getStatus() });
});

app.post('/api/autopilot/config', (req, res) => {
  const status = autopilot.configure(req.body || {});
  res.json({ ok: true, autopilot: status });
});

app.post('/api/autopilot/daily-now', (req, res) => {
  const out = autopilot.enqueueFullDailyPackage({
    customTopic: String(req.body?.customTopic || req.body?.topic || '').trim(),
    targetDurationSec: req.body?.targetDurationSec,
    bypassQuota: true
  });
  res.status(out.ok ? 200 : 400).json(out);
});

app.get('/api/automation/ready-packs', (_req, res) => {
  res.json({
    ok: true,
    rootDir: READY_UPLOAD_ROOT,
    packs: listReadyUploadPacks(24)
  });
});

app.post('/api/ledger/weekly-review/export', (_req, res) => {
  try {
    const exported = exportWeeklyReviewMarkdown();
    store.addActivity({
      source: 'business',
      employeeId: 'ayu',
      title: `Review Mingguan Cuan diekspor (${exported.stamp})`,
      detail: exported.filePath
    });
    broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
    res.json({ ok: true, ...exported });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/autopilot/run', async (req, res) => {
  const mode = req.body?.mode === 'live-agy' ? 'live-agy' : 'smart';
  const customTopic = String(req.body?.customTopic || '').trim();
  const result = await autopilot.runCycle({ mode, customTopic });
  res.json(result);
});

// Export ready-to-produce Animation Pack (VO script + Karaoke SRT + Veo/Kling/Flux Prompts) to Drive D:
app.post('/api/items/:id/export-production', (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
  const exported = exportAnimationProductionPack(item);
  item.productionExport = exported;
  store.updateItem(item.id, { productionExport: exported });
  store.addActivity({
    source: 'approval',
    employeeId: 'tiara',
    title: `Paket Produksi Animasi 9:16 diekspor: ${item.title.slice(0, 42)}`,
    detail: `VO + Subtitle Karaoke .SRT + Prompt tersimpan di ${exported.outputDir}`
  });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, item, exported });
});

// Guarded Passive Security Header Checker (Server-Side Scope Guard ALWAYS ON + Anti-SSRF + Audit Log)
app.post('/api/tools/check-headers', async (req, res) => {
  const target = req.body?.url || req.body?.domain || '';
  const programId = req.body?.programId || null;
  workers.setEmployeeWorking('fajar', {
    taskLabel: `Passive Header Check: ${String(target).slice(0, 22)}`,
    toolName: 'header-checker',
    source: 'worker',
    autoIdleMs: 12000
  });
  try {
    const report = await runPassiveBugBountyInspect(target, {
      programId,
      endpoint: '/api/tools/check-headers',
      skipDnsTxt: true
    });
    const summaryLabel = report.assessable
      ? `Skor ${report.grade} (${report.score}/100)`
      : `Tidak dapat dinilai (${report.httpStatus})`;
    store.addActivity({
      source: 'tool',
      employeeId: 'fajar',
      title: `Header Check ${report.hostname}: ${summaryLabel}`,
      detail: `Scope: ${report.scopeCheck?.status || 'AUTHORIZED'} • ${report.assessable ? `${report.missingCount} header belum aktif.` : report.assessmentReason}`
    });
    workers.setEmployeeIdle('fajar');
    broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
    res.json({ ok: true, report });
  } catch (err) {
    workers.setEmployeeIdle('fajar');
    res.status(err.statusCode || 400).json({ ok: false, error: err.message, code: err.code || 'GUARDRAIL_BLOCKED' });
  }
});

// === 3D KEYFRAME UPLOAD / MANAGEMENT (BEBAS KUOTA — DROP GAMBAR 3D DARI WHISK/IMAGEFX/GEMINI!) ===
app.get('/api/items/:id/keyframes', (req, res) => {
  res.json({ ok: true, keyframes: listItemCinemaKeyframes(req.params.id) });
});

app.post('/api/items/:id/keyframes', async (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: 'Item tidak ditemukan' });
  const files = Array.isArray(req.body?.files) ? req.body.files : [];
  if (!files.length) return res.status(400).json({ ok: false, error: 'Pilih minimal 1 gambar PNG/JPG/WEBP.' });
  const fsMod = await import('node:fs');
  const safeId = String(item.id).replace(/[^a-z0-9-_]/gi, '');
  const dir = path.join(APP_ROOT, 'public', 'assets', 'cinema', safeId);
  fsMod.mkdirSync(dir, { recursive: true });
  const existing = fsMod.readdirSync(dir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
  let idx = existing.length + 1;
  const saved = [];
  for (const f of files.slice(0, 6)) {
    const m = String(f.dataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!m) continue;
    const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
    const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
    if (buf.length > 15 * 1024 * 1024) continue;
    const fname = `scene-${String(idx++).padStart(2, '0')}-${Date.now().toString(36)}.${ext}`;
    fsMod.writeFileSync(path.join(dir, fname), buf);
    saved.push(fname);
  }
  if (!saved.length) return res.status(400).json({ ok: false, error: 'Format gambar tidak valid (gunakan PNG/JPG/WEBP < 15 MB).' });
  const keyframes = listItemCinemaKeyframes(item.id);
  store.addActivity({
    source: 'video',
    employeeId: 'tiara',
    title: `${saved.length} Keyframe 3D Diorama diunggah untuk ${item.title.slice(0, 34)}`,
    detail: `Tersimpan di ${dir} — siap render gaya Hybrid 3D Cutaway (hardcore-info)!`
  });
  broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
  res.json({ ok: true, saved, keyframes });
});

app.delete('/api/items/:id/keyframes/:filename', async (req, res) => {
  const fsMod = await import('node:fs');
  const safeId = String(req.params.id || '').replace(/[^a-z0-9-_]/gi, '');
  const safeFile = path.basename(String(req.params.filename || ''));
  const targetPath = path.join(APP_ROOT, 'public', 'assets', 'cinema', safeId, safeFile);
  if (fsMod.existsSync(targetPath)) fsMod.unlinkSync(targetPath);
  res.json({ ok: true, keyframes: listItemCinemaKeyframes(safeId) });
});

// === INLINE QUICK EDITOR FOR TITLE, HOOK/BODY/CTA, 7 SLIDES & CAPTIONS ===
app.patch('/api/items/:id/content', (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: 'Item tidak ditemukan' });
  const body = req.body || {};
  const patch = {};
  if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim();
  if (body.script && typeof body.script === 'object') {
    patch.script = { ...(item.script || {}) };
    if (typeof body.script.hook === 'string') patch.script.hook = body.script.hook.trim();
    if (typeof body.script.body === 'string') patch.script.body = body.script.body.trim();
    if (typeof body.script.cta === 'string') patch.script.cta = body.script.cta.trim();
    if (Array.isArray(body.script.slides)) {
      patch.script.slides = body.script.slides.map((sl, i) => {
        const prev = item.script?.slides?.[i] || {};
        const nextSlide = {
          ...prev,
          tag: String(sl.tag ?? prev.tag ?? `POIN 0${i + 1}`).trim(),
          headline: String(sl.headline ?? prev.headline ?? '').trim(),
          body: String(sl.body ?? prev.body ?? '').trim()
        };
        if (sl.archetype !== undefined) nextSlide.archetype = sl.archetype || undefined;
        if (sl.statValue !== undefined) nextSlide.statValue = String(sl.statValue || '').trim() || undefined;
        if (sl.statLabel !== undefined) nextSlide.statLabel = String(sl.statLabel || '').trim() || undefined;
        if (sl.beforeText !== undefined) nextSlide.beforeText = String(sl.beforeText || '').trim() || undefined;
        if (sl.afterText !== undefined) nextSlide.afterText = String(sl.afterText || '').trim() || undefined;
        if (sl.codeTitle !== undefined) nextSlide.codeTitle = String(sl.codeTitle || '').trim() || undefined;
        if (Array.isArray(sl.codeLines)) nextSlide.codeLines = sl.codeLines;
        if (Array.isArray(sl.flowSteps)) nextSlide.flowSteps = sl.flowSteps;
        if (Array.isArray(sl.checklistItems)) nextSlide.checklistItems = sl.checklistItems;
        if (sl.quoteSource !== undefined) nextSlide.quoteSource = String(sl.quoteSource || '').trim() || undefined;
        if (sl.imageUrl !== undefined) nextSlide.imageUrl = sl.imageUrl || null;
        return nextSlide;
      });
    }
  }
  if (body.captions && typeof body.captions === 'object') {
    patch.captions = { ...(item.captions || {}) };
    if (typeof body.captions.igTiktok === 'string') patch.captions.igTiktok = body.captions.igTiktok.trim();
    if (typeof body.captions.xThread === 'string') patch.captions.xThread = body.captions.xThread.trim();
    if (typeof body.captions.linkedin === 'string') patch.captions.linkedin = body.captions.linkedin.trim();
  }
  const updated = store.updateItem(item.id, patch);
  store.addActivity({
    source: 'approval',
    employeeId: item.ownerId || 'bima',
    title: `Naskah diperbarui cepat (Inline Editor): ${updated.title.slice(0, 38)}`,
    detail: 'Siap langsung Render Ulang carousel/video sesuai revisi kamu.'
  });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, item: updated });
});

// === MINI CRM PIPELINE KLIEN (ARIF) & PRODUK DIGITAL (AYU) ===
app.get('/api/crm', (_req, res) => {
  res.json({ ok: true, crm: getCrmSummary() });
});

app.post('/api/crm/leads', (req, res) => {
  try {
    const out = addCrmLead(req.body || {});
    store.addActivity({
      source: 'business',
      employeeId: 'arif',
      title: `${out.updated ? 'Prospek diperbarui' : 'Prospek baru disimpan'} di CRM: ${out.lead.company}`,
      detail: `${out.lead.domain} • Skor ${out.lead.grade} (${out.lead.score}/100) • Est. Rp${out.lead.valueIdr.toLocaleString('id-ID')}`
    });
    broadcast({ type: 'crm_sync', payload: out.crm });
    broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.patch('/api/crm/leads/:id', (req, res) => {
  try {
    const out = updateCrmLead(req.params.id, req.body || {});
    broadcast({ type: 'crm_sync', payload: out.crm });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/crm/leads/:id', (req, res) => {
  try {
    const out = deleteCrmLead(req.params.id);
    broadcast({ type: 'crm_sync', payload: out.crm });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.patch('/api/crm/products/:id', (req, res) => {
  try {
    const out = updateDigitalProduct(req.params.id, req.body || {});
    broadcast({ type: 'crm_sync', payload: out.crm });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// === HONEST ACCOUNTING LEDGER, UTM ATTRIBUTION, CSV IMPORTERS & PERMISSION LEADS (Fase 6) ===
app.get('/api/ledger', (_req, res) => {
  res.json({ ok: true, summary: getLedgerSummary() });
});

app.post('/api/ledger/entries', (req, res) => {
  try {
    const out = addLedgerEntry(req.body || {});
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.delete('/api/ledger/entries/:id', (req, res) => {
  try {
    const out = deleteLedgerEntry(req.params.id);
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.post('/api/ledger/target', (req, res) => {
  try {
    const out = setMonthlyTarget(req.body?.targetIdr);
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.post('/api/ledger/demo/enable', (_req, res) => {
  const out = enableDemoMode();
  broadcast({ type: 'ledger_sync', payload: out.summary });
  res.json({ ok: true, ...out });
});

app.post('/api/ledger/demo/clear', (_req, res) => {
  const out = clearDemoData();
  broadcast({ type: 'ledger_sync', payload: out.summary });
  res.json({ ok: true, ...out });
});

app.post('/api/ledger/attributions', (req, res) => {
  try {
    const out = upsertAttribution(req.body || {});
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.post('/api/ledger/attributions/import-csv', (req, res) => {
  try {
    const out = importAttributionCsv(req.body?.csv || '');
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.post('/api/ledger/products/import-csv', (req, res) => {
  try {
    const out = importDigitalSalesCsv(req.body?.csv || '', req.body?.platform || 'lynk');
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.patch('/api/ledger/products/:id', (req, res) => {
  try {
    const out = updateProductFunnel(req.params.id, req.body || {});
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.post('/api/ledger/leads', (req, res) => {
  try {
    const out = addPermissionLead(req.body || {});
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.patch('/api/ledger/leads/:id', (req, res) => {
  try {
    const out = updatePermissionLead(req.params.id, req.body || {});
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.delete('/api/ledger/leads/:id', (req, res) => {
  try {
    const out = deletePermissionLead(req.params.id);
    broadcast({ type: 'ledger_sync', payload: out.summary });
    res.json({ ok: true, ...out });
  } catch (err) { res.status(400).json({ ok: false, error: err.message }); }
});

app.delete('/api/items/:id', (req, res) => {
  const removed = store.deleteItem(req.params.id);
  if (!removed) return res.status(404).json({ ok: false, error: 'Item tidak ditemukan' });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, id: req.params.id });
});

// === 1-CLICK READY-TO-UPLOAD / READY-TO-SELL ZIP EXPORT PACK ===
app.get('/api/export/pack/:id', async (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ ok: false, error: 'Item tidak ditemukan' });
  const ownerEmp = item.category === 'cuan' ? 'ayu' : item.category === 'sosmed' ? 'bima' : 'tiara';
  workers.setEmployeeWorking(ownerEmp, {
    taskLabel: `Membungkus paket ZIP: ${item.title.slice(0, 22)}`,
    toolName: 'export-pack',
    source: 'worker',
    autoIdleMs: 12000
  });
  try {
    const pack = await buildReadyPackForItem(item);
    store.addActivity({
      source: 'export',
      employeeId: ownerEmp,
      title: `Paket Siap Upload/Jual (${pack.fileCount} file) diunduh`,
      detail: `${pack.filename}${pack.savedDir ? ` • tersimpan di ${pack.savedDir}` : ''}`
    });
    workers.setEmployeeIdle(ownerEmp);
    broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${pack.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(pack.buffer);
  } catch (err) {
    workers.setEmployeeIdle(ownerEmp);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// === AUTHORIZED BUG BOUNTY (YESWEHACK) & LAB NOTEBOOK WORKBENCH (Fase 0.5 + Fase 5) ===
app.get('/api/soc/workspace', (_req, res) => {
  const workspace = loadNotebookWorkspace();
  res.json({ ok: true, workspace, metrics: getSocNotebookMetrics(workspace), auditLog: readSocAuditLog(25) });
});

app.post('/api/soc/assets', (req, res) => {
  try {
    const out = addSocAsset(req.body || {});
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/soc/assets/:id', (req, res) => {
  try {
    const out = deleteSocAsset(req.params.id);
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/soc/findings', (req, res) => {
  try {
    const out = upsertSocFinding(req.body || {});
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.patch('/api/soc/findings/:id', (req, res) => {
  try {
    const ws = loadNotebookWorkspace();
    const existing = (ws.findings || []).find((f) => f.id === req.params.id);
    if (!existing) return res.status(404).json({ ok: false, error: 'Temuan tidak ditemukan.' });
    const out = upsertSocFinding({ ...existing, ...(req.body || {}), id: req.params.id });
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/soc/findings/:id', (req, res) => {
  try {
    const out = deleteSocFinding(req.params.id);
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/soc/findings/:id/report', (req, res) => {
  const ws = loadNotebookWorkspace();
  const finding = (ws.findings || []).find((f) => f.id === req.params.id);
  if (!finding) return res.status(404).json({ ok: false, error: 'Temuan tidak ditemukan.' });
  const program = (ws.programs || []).find((p) => p.id === finding.programId) || null;
  const platform = String(req.body?.platform || program?.platform || 'YesWeHack');
  const markdown = buildPlatformReportMarkdown(finding, program, platform);
  res.json({ ok: true, platform, markdown });
});

app.post('/api/soc/findings/:id/to-content', async (req, res) => {
  const ws = loadNotebookWorkspace();
  const finding = (ws.findings || []).find((f) => f.id === req.params.id);
  if (!finding) return res.status(404).json({ ok: false, error: 'Temuan tidak ditemukan.' });
  const program = (ws.programs || []).find((p) => p.id === finding.programId) || null;
  const draft = buildSanitizedSosmedDraftFromFinding(finding, program);
  // Enrich with 3 Hook A/B/C variations, LinkedIn copy & UTM link cleanly
  draft.hookOptions = generateHookOptions({ title: draft.title, summary: draft.summary, brandId: 'cyberbyte' });
  draft.selectedHookIndex = 0;
  const multi = buildMultiPlatformCopy({
    itemId: draft.id,
    title: draft.title,
    hook: draft.script?.hook || draft.title,
    body: draft.script?.body || draft.summary,
    cta: draft.script?.cta || '',
    slides: draft.script?.slides || [],
    brandId: 'cyberbyte'
  });
  draft.utmUrl = multi.utmUrl;
  draft.captions = { ...(draft.captions || {}), linkedin: multi.linkedin };
  draft.carousel = { ...(draft.carousel || {}), threadPosts: multi.threadPosts };

  if (req.body?.autoRender === true) {
    try {
      const manifest = await renderCarouselForItem(draft, { series: 'lab-notes-tech', format: 'carousel-7' });
      draft.carousel = {
        rendered: true,
        renderedAt: manifest.renderedAt,
        outputDir: manifest.outputDir || null,
        series: manifest.series,
        seriesName: manifest.seriesName,
        format: manifest.format,
        threadPosts: manifest.threadPosts,
        slides: manifest.slides,
        designCritique: manifest.designCritique
      };
    } catch {}
  }

  const saved = store.upsertItem(draft);
  store.addActivity({
    source: 'soc',
    employeeId: 'fajar',
    title: `Draft konten Sosmed dibuat dari temuan SOC (${draft.sanitized ? 'Tersanitasi' : 'Public Disclosed'})`,
    detail: `${saved.title} -> masuk antrean Butuh Lu (tidak pernah auto-publish).`
  });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, item: saved, sanitized: draft.sanitized, disclosureMode: draft.disclosureMode });
});

app.post('/api/soc/recon-notes', (req, res) => {
  try {
    const out = addReconNote(req.body || {});
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/soc/recon-notes/:id', (req, res) => {
  try {
    const out = deleteReconNote(req.params.id);
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/soc/lab-logs', (req, res) => {
  try {
    const out = addLabLog(req.body || {});
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/soc/lab-logs/:id', (req, res) => {
  try {
    const out = deleteLabLog(req.params.id);
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/soc/wstg/toggle', (req, res) => {
  try {
    const out = toggleWstgItem(req.body?.programId, req.body?.wstgId, req.body?.status);
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/soc/programs', (req, res) => {
  try {
    const out = upsertProgram(req.body || {});
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/soc/checklist/:id', (req, res) => {
  try {
    const workspace = toggleChecklistItem(req.params.id, req.body?.status);
    broadcast({ type: 'soc_workspace_sync', payload: workspace });
    res.json({ ok: true, workspace });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/soc/verify-evidence', async (req, res) => {
  const domain = String(req.body?.domain || '').trim();
  const programId = req.body?.programId || null;
  const findingId = req.body?.findingId || null;
  if (!domain) return res.status(400).json({ ok: false, error: 'Masukkan host In-Scope atau URL target berizin.' });
  workers.setEmployeeWorking('fajar', {
    taskLabel: `Verifikasi bukti HTTP pasif: ${domain.slice(0, 26)}`,
    toolName: 'soc-verify-evidence',
    source: 'worker',
    autoIdleMs: 12000
  });
  try {
    const out = await capturePassiveHttpEvidence(domain, { programId });
    let updatedWorkspace = null;
    if (findingId) {
      const ws = loadNotebookWorkspace();
      const existing = (ws.findings || []).find((f) => f.id === findingId);
      if (existing) {
        const mergedNotes = [existing.evidenceNotes, out.evidence.evidenceMarkdown].filter(Boolean).join('\n\n');
        updatedWorkspace = upsertSocFinding({ ...existing, evidenceNotes: mergedNotes, id: findingId }).workspace;
        broadcast({ type: 'soc_workspace_sync', payload: updatedWorkspace });
      }
    }
    workers.setEmployeeIdle('fajar');
    broadcast({ type: 'soc_audit_sync', payload: readSocAuditLog(25) });
    res.json({ ok: true, report: out.report, evidence: out.evidence, workspace: updatedWorkspace, auditLog: readSocAuditLog(25) });
  } catch (err) {
    workers.setEmployeeIdle('fajar');
    broadcast({ type: 'soc_audit_sync', payload: readSocAuditLog(25) });
    const status = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 400;
    res.status(status).json({ ok: false, error: err.message, code: err.code || 'BLOCKED', auditLog: readSocAuditLog(25) });
  }
});

app.post('/api/system/open-ready-folder', (req, res) => {
  const dateFolder = String(req.body?.date || '').replace(/[^0-9-]/g, '');
  const baseRoot = path.resolve(READY_UPLOAD_ROOT);
  const candidate = dateFolder ? path.resolve(baseRoot, dateFolder) : baseRoot;
  if (!candidate.startsWith(baseRoot)) {
    return res.status(400).json({ ok: false, error: 'Path folder tidak valid.' });
  }
  fs.mkdirSync(candidate, { recursive: true });
  if (process.platform === 'win32') {
    execFile('explorer.exe', [candidate], () => {});
  }
  res.json({ ok: true, path: candidate });
});

app.post('/api/soc/scope-check', (req, res) => {
  const ws = loadBugBountyWorkspace();
  const program = ws.programs.find((p) => p.id === req.body?.programId) || ws.programs[0] || null;
  const raw = String(req.body?.domain || '').trim();
  const hostname = raw.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
  res.json({ ok: true, hostname, result: checkScopeCompliance(hostname, program, ws.authorizedPermissions) });
});

app.post('/api/soc/permissions', (req, res) => {
  try {
    const out = addAuthorizedPermission(req.body || {});
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/soc/permissions/:id', (req, res) => {
  try {
    const out = deleteAuthorizedPermission(req.params.id);
    broadcast({ type: 'soc_workspace_sync', payload: out.workspace });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.get('/api/soc/audit-log', (req, res) => {
  const limit = Number(req.query?.limit || 50);
  res.json({ ok: true, entries: readSocAuditLog(limit) });
});

app.post('/api/soc/cvss', (req, res) => {
  res.json({ ok: true, cvss: calculateCvss31(req.body || {}) });
});

app.post('/api/soc/passive-inspect', async (req, res) => {
  const target = req.body?.url || req.body?.domain || '';
  const programId = req.body?.programId || null;
  // NOTE: Scope Guard is ALWAYS enforced server-side; any client enforceScope flag is ignored!
  workers.setEmployeeWorking('fajar', {
    taskLabel: `Passive SOC Audit: ${String(target).slice(0, 20)}`,
    toolName: 'passive-soc-inspector',
    source: 'worker',
    autoIdleMs: 14000
  });
  workers.setEmployeeWorking('dimas', {
    taskLabel: 'Review CSP, Cookie & DMARC',
    toolName: 'posture-review',
    source: 'worker',
    autoIdleMs: 14000
  });
  try {
    const report = await runPassiveBugBountyInspect(target, { programId, endpoint: '/api/soc/passive-inspect' });
    const titleScore = report.assessable ? `${report.grade} (${report.score}/100)` : `Tidak dapat dinilai (${report.httpStatus})`;
    store.addActivity({
      source: 'soc',
      employeeId: 'fajar',
      title: `Passive SOC Audit ${report.hostname}: ${titleScore}`,
      detail: `Scope: ${report.scopeCheck.status} • CSP: ${report.cspAudit.grade}${report.dnsHygiene ? ` • DMARC: ${report.dnsHygiene.dmarcPolicy}` : ''}`
    });
    workers.setEmployeeIdle('fajar');
    workers.setEmployeeIdle('dimas');
    broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
    res.json({ ok: true, report });
  } catch (err) {
    workers.setEmployeeIdle('fajar');
    workers.setEmployeeIdle('dimas');
    res.status(err.statusCode || 400).json({ ok: false, error: err.message, code: err.code || 'GUARDRAIL_BLOCKED' });
  }
});

app.post('/api/soc/export-pdf', async (req, res) => {
  workers.setEmployeeWorking('fajar', {
    taskLabel: 'Mencetak Laporan Audit PDF...',
    toolName: 'soc-pdf-export',
    source: 'worker',
    autoIdleMs: 18000
  });
  try {
    const pdfBuf = await generateSecurityAuditPdf(req.body || {});
    const host = String(req.body?.report?.hostname || 'authorized-target').replace(/[^a-z0-9.-]/gi, '_');
    const filename = `CyberByte-Audit-${host}-${new Date().toISOString().slice(0, 10)}.pdf`;
    const outDir = path.join('D:\\ai-studio-hq', 'divisi-cyber-soc', 'reports');
    const fsMod = await import('node:fs');
    fsMod.mkdirSync(outDir, { recursive: true });
    fsMod.writeFileSync(path.join(outDir, filename), pdfBuf);

    store.addActivity({
      source: 'soc',
      employeeId: 'fajar',
      title: `Laporan Audit PDF selesai: ${filename}`,
      detail: `Tersimpan di ${outDir}\\${filename}`
    });
    workers.setEmployeeIdle('fajar');
    broadcast({ type: 'activity_sync', payload: store.getState().activityLog.slice(0, 25) });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdfBuf);
  } catch (err) {
    workers.setEmployeeIdle('fajar');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Export Digital Product Sales Page (Ayu) directly to D:\ai-studio-hq\divisi-produk-digital\products\
app.post('/api/items/:id/export-sales', async (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
  const fsMod = await import('node:fs');
  const outDir = path.join('D:\\ai-studio-hq', 'divisi-produk-digital', 'products');
  fsMod.mkdirSync(outDir, { recursive: true });
  const filePath = path.join(outDir, `${item.id}-sales-page.md`);
  const b = item.businessSpec || {};
  const sc = b.salesCopy || {};
  const md = [
    `# ${sc.headline || item.title}`,
    '',
    `**Channel:** ${b.channel || 'Lynk.id & Gumroad'}`,
    `**Harga:** ${b.pricing || 'Rp59.000 / $9'}`,
    '',
    '## Kenapa Kamu Butuh Paket Ini',
    ...(sc.painPoints || [item.summary]).map((p) => `- ${p}`),
    '',
    '## Yang Langsung Kamu Dapatkan',
    ...(sc.deliverables || [item.script?.body || '']).map((d) => `- ${d}`),
    '',
    '## Call to Action',
    item.script?.cta || 'Checkout instan sekarang — akses selamanya.'
  ].join('\n');
  fsMod.writeFileSync(filePath, md, 'utf8');
  store.addActivity({
    source: 'approval',
    employeeId: 'ayu',
    title: `Sales Page Lynk.id/Gumroad diekspor: ${item.title.slice(0, 42)}`,
    detail: `Siap tempel di ${filePath}`
  });
  broadcast({ type: 'state_sync', payload: store.getState() });
  res.json({ ok: true, filePath });
});

// Real Indonesian Neural Voiceover (edge-tts) + Master Ducked BGM + Word Timeline
app.post('/api/items/:id/generate-vo', async (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
  const voice = req.body?.voice || 'id-ID-ArdiNeural';

  workers.setEmployeeWorking('tiara', {
    taskLabel: `Meracik VO Neural (${voice.includes('Gadis') ? 'Gadis' : 'Ardi'}) + BGM`,
    toolName: 'edge-tts',
    source: 'worker',
    autoIdleMs: 25000
  });
  try {
    const voPack = await generateVoiceoverPack(item, { voice });
    item.audioPack = voPack;
    store.updateItem(item.id, { audioPack: voPack });
    store.addActivity({
      source: 'audio',
      employeeId: 'tiara',
      title: `VO Indonesia Neural + BGM Ducking siap (${voPack.totalDuration}s)`,
      detail: `${voice} • ${voPack.timeline.words.length} kata tersinkron untuk karaoke milidetik.`
    });
    workers.setEmployeeIdle('tiara');
    broadcast({ type: 'state_sync', payload: store.getState() });
    res.json({ ok: true, item, voPack });
  } catch (err) {
    workers.setEmployeeIdle('tiara');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 1-Click Render REAL 1080x1920 H.264 .MP4 (AI Cinema Pro Diorama + VO + Ducked BGM + Safe-Zone Karaoke)
app.post('/api/items/:id/render-mp4', async (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
  const voice = req.body?.voice || 'id-ID-ArdiNeural';

  workers.setEmployeeWorking('tiara', {
    taskLabel: 'Render MP4 1080×1920 + VO + BGM...',
    toolName: 'ffmpeg-cinema',
    source: 'worker',
    autoIdleMs: 60000
  });
  workers.setEmployeeWorking('salsa', {
    taskLabel: 'Cek Safe Zone TikTok/Reels (QC)',
    toolName: 'qc-video',
    source: 'worker',
    autoIdleMs: 60000
  });

  try {
    const rendered = await renderAiCinemaMp4(item, { voice });
    item.renderedVideo = rendered;
    item.audioPack = rendered.audioPack;
    store.updateItem(item.id, { renderedVideo: rendered, audioPack: rendered.audioPack });
    store.addActivity({
      source: 'video',
      employeeId: 'tiara',
      title: `Video MP4 1080×1920 Siap Upload selesai (${rendered.sizeMB} MB)`,
      detail: `${rendered.filePath} • VO ${voice} + BGM Auto-Ducking + Karaoke Safe-Zone.`
    });
    workers.setEmployeeIdle('tiara');
    workers.setEmployeeIdle('salsa');
    broadcast({ type: 'state_sync', payload: store.getState() });
    res.json({ ok: true, item, rendered });
  } catch (err) {
    workers.setEmployeeIdle('tiara');
    workers.setEmployeeIdle('salsa');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 1-Click Render REAL Lemo-Opuscar Deterministic 1080x1920 Code-Driven Film (+ Procedural Foley + Two-Pass -14 LUFS)
app.post('/api/items/:id/render-opuscar', async (req, res) => {
  const item = store.getItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
  const styleSlug = String(req.body?.styleSlug || 'iso-infographic').replace(/[^a-z0-9-_]/gi, '');
  const voice = req.body?.voice || 'id-ID-ArdiNeural';
  const targetDurationSec = Number(req.body?.targetDurationSec || 30) >= 50 ? 60 : 30;

  workers.setEmployeeWorking('tiara', {
    taskLabel: `Opuscar ${targetDurationSec}d (${styleSlug})...`,
    toolName: 'lemo-opuscar',
    source: 'worker',
    autoIdleMs: targetDurationSec >= 50 ? 300000 : 120000
  });
  workers.setEmployeeWorking('salsa', {
    taskLabel: 'Audit LUFS -14 & Motion QA',
    toolName: 'qc-opuscar',
    source: 'worker',
    autoIdleMs: targetDurationSec >= 50 ? 300000 : 120000
  });

  try {
    const rendered = await renderOpuscarFilmForItem(item, { styleSlug, voice, targetDurationSec, fps: 24 });
    const history = Array.isArray(item.renderHistory) ? item.renderHistory.slice(0, 7) : [];
    history.unshift({
      styleSlug: rendered.styleSlug,
      durationSec: rendered.durationSec,
      sizeMB: rendered.sizeMB,
      qaPass: Boolean(rendered.qa?.pass),
      motionScore: rendered.qa?.motionEnergyScore ?? 0,
      videoUrl: rendered.videoUrl,
      contactSheetUrl: rendered.contactSheetUrl,
      renderedAt: rendered.renderedAt
    });
    const nextPatch = { opuscarFilm: rendered, renderHistory: history };
    // QA Gate: videos failing anti-cheat motion/loudness QA are blocked from 'butuh-lu'!
    if (rendered.qa && !rendered.qa.pass) {
      nextPatch.status = 'perlu-render-ulang';
    }
    item.opuscarFilm = rendered;
    item.renderHistory = history;
    if (nextPatch.status) item.status = nextPatch.status;
    store.updateItem(item.id, nextPatch);
    store.addActivity({
      source: 'video',
      employeeId: 'tiara',
      title: rendered.qa?.pass
        ? `Render Motion v2 (${styleSlug}) LULUS QA (${rendered.qa.motionEnergyScore}/100 • ${rendered.loudness.integratedLUFS} LUFS)`
        : `Render Motion v2 (${styleSlug}) PERLU RENDER ULANG (QA gagal)`,
      detail: `${rendered.totalFrames} frame deterministik • ${rendered.foleyEvents} foley cues • ${rendered.filePath}`
    });
    workers.setEmployeeIdle('tiara');
    workers.setEmployeeIdle('salsa');
    broadcast({ type: 'state_sync', payload: store.getState() });
    res.json({ ok: true, item, rendered, qa: rendered.qa });
  } catch (err) {
    workers.setEmployeeIdle('tiara');
    workers.setEmployeeIdle('salsa');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Mux browser-recorded 3D CGI .webm with Indonesian Neural VO + Ducked BGM into 1080x1920 .MP4
app.post(
  '/api/items/:id/mux-cgi-mp4',
  express.raw({ type: ['video/webm', 'application/octet-stream'], limit: '80mb' }),
  async (req, res) => {
    const item = store.getItem(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
    const voice = req.query?.voice || 'id-ID-ArdiNeural';
    try {
      const rendered = await muxCgiWebmWithAudio(item, req.body, { voice });
      item.renderedVideo = rendered;
      store.updateItem(item.id, { renderedVideo: rendered });
      broadcast({ type: 'state_sync', payload: store.getState() });
      res.json({ ok: true, item, rendered });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  }
);

server.listen(PORT, HOST, () => {
  console.log(`AI Studio HQ running live at http://${HOST}:${PORT}`);
  console.log(`Workspace root: D:\\ai-studio-hq | App root: ${APP_ROOT}`);
});
