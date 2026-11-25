import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ResourceGuard } from '../server/resourceGuard.mjs';
import { PersistentJobQueue } from '../server/jobQueue.mjs';
import { registerProductionHandlers, runSalsaVideoQualityCheck } from '../server/productionOrchestrator.mjs';

const TEST_DIR = 'D:\\temp\\hq-tests';
fs.mkdirSync(TEST_DIR, { recursive: true });

function makeStubWorkers() {
  const states = new Map();
  return {
    setEmployeeWorking(id, info) { states.set(id, { status: 'working', ...info }); },
    setEmployeeIdle(id) { states.set(id, { status: 'idle' }); },
    getStates() { return states; }
  };
}

function makeStubStore() {
  const st = { items: [], activityLog: [], calendar: [] };
  return {
    getState: () => st,
    getItem: (id) => st.items.find((i) => i.id === id) || null,
    updateItem: (id, patch) => { const it = st.items.find((i) => i.id === id); if (it) Object.assign(it, patch); return it; },
    addActivity: (a) => st.activityLog.unshift(a),
    _save: () => {}
  };
}

test('Gate 2 Full Handoff Chain: Research -> Nadia Score -> Animation -> Salsa QC -> Bima -> WAITING_APPROVAL (no auto-publish)', async () => {
  const dbPath = path.join(TEST_DIR, `gate2-e2e-${Date.now()}.sqlite`);
  const fakeMp4 = path.join(TEST_DIR, `dummy-qc-${Date.now()}.mp4`);
  fs.writeFileSync(fakeMp4, Buffer.alloc(220 * 1024, 0x41)); // 220 KB real file on disk for QC validator

  const guard = new ResourceGuard({ minHeavyFreeRamMB: 900, getFreeRamMB: () => 2400 });
  const events = [];
  const queue = new PersistentJobQueue({ dbPath, guard, onEvent: (e) => events.push(e) });
  const workers = makeStubWorkers();
  const mockStore = makeStubStore();

  registerProductionHandlers({
    jobQueue: queue,
    workers,
    broadcast: () => {},
    store: mockStore,
    researchSourceFetcher: async () => ({
      sources: [
        { title: 'UNESCO — Xochimilco Chinampa', url: 'https://whc.unesco.org/en/list/412', published_at: '2024-03-10', source_type: 'primary' },
        { title: 'Wikipedia — Chinampa', url: 'https://en.wikipedia.org/wiki/Chinampa', published_at: '2025-01-20', source_type: 'reference' }
      ],
      extracts: ['Chinampa adalah sistem pertanian Mesoamerika kuno menggunakan pulau kecil buatan di danau dangkal dengan akar pohon willow untuk menghasilkan banyak panen per tahun secara berkelanjutan.']
    }),
    animationRenderer: async (item, opts) => ({
      engine: 'lemo-opuscar',
      styleSlug: opts.styleSlug,
      filePath: fakeMp4,
      videoUrl: '/videos/test-chinampa.mp4',
      posterUrl: '/videos/test-chinampa.jpg',
      srtUrl: '/videos/test-chinampa.srt',
      sizeMB: 0.22,
      durationSec: 34.5,
      totalFrames: 828,
      loudness: { integratedLUFS: -14.0, lraLU: 2.5, truePeakDB: -4.2 }
    })
  });

  // Step 1: Enqueue Research Pipeline job
  const rEnq = queue.enqueueJob({
    idempotencyKey: `gate2:test:${Date.now()}`,
    jobType: 'research.pipeline',
    resourceClass: 'light',
    departmentId: 'hq-strategy',
    employeeId: 'raka',
    description: 'Gate 2 E2E test research',
    payload: { customTopic: 'Chinampa Test Unique ' + Date.now(), pillar: 'Agriculture & Innovation', visualStyle: 'iso-infographic', autoRender: true }
  });

  // Tick 1 -> runs Research (Raka -> Nadia -> enqueues Animation)
  await queue.tick();
  await new Promise((r) => setTimeout(r, 120));
  const rDone = queue.getJob(rEnq.job.job_id);
  assert.equal(rDone.status, 'COMPLETED');
  assert.equal(rDone.result.sourceVerified, true);
  assert.ok(rDone.result.score >= 80, `Expected score >= 80, got ${rDone.result.score}`);
  assert.ok(rDone.result.animationJobId, 'Should auto-enqueue Animation job!');

  // Tick 2 -> runs Animation (Tiara -> Salsa QC -> enqueues Social Prep)
  await queue.tick();
  await new Promise((r) => setTimeout(r, 120));
  const aDone = queue.getJob(rDone.result.animationJobId);
  assert.equal(aDone.status, 'COMPLETED');
  assert.equal(aDone.result.qcReport.passed, true);
  assert.ok(aDone.result.socialJobId, 'Should auto-enqueue Social Media prep job!');

  // Tick 3 -> runs Social Media Prep (Bima -> stops at WAITING_APPROVAL!)
  await queue.tick();
  await new Promise((r) => setTimeout(r, 120));
  const sDone = queue.getJob(aDone.result.socialJobId);
  assert.equal(sDone.status, 'WAITING_APPROVAL');
  assert.equal(sDone.result.proposedSlot.autoPublishAllowed, false);
  assert.equal(sDone.result.proposedSlot.publishStatus, 'WAITING_HUMAN_APPROVAL');

  // Verify 2 structured handoffs were persisted in SQLite
  const handoffs = queue.listHandoffs(10);
  assert.equal(handoffs.length, 2);
  assert.equal(handoffs[0].from_employee, 'tiara');
  assert.equal(handoffs[0].to_employee, 'bima');
  assert.equal(handoffs[1].from_employee, 'nadia');
  assert.equal(handoffs[1].to_employee, 'tiara');

  queue.close();
  try {
    fs.rmSync(fakeMp4, { force: true });
    fs.rmSync(dbPath, { force: true });
    fs.rmSync(`${dbPath}-wal`, { force: true });
    fs.rmSync(`${dbPath}-shm`, { force: true });
  } catch {}
});

test('Gate 2 Blocks Auto-Production when live primary source fetch returns empty', async () => {
  const dbPath = path.join(TEST_DIR, `gate2-block-${Date.now()}.sqlite`);
  const guard = new ResourceGuard({ minHeavyFreeRamMB: 900, getFreeRamMB: () => 2400 });
  const queue = new PersistentJobQueue({ dbPath, guard });
  const workers = makeStubWorkers();

  registerProductionHandlers({
    jobQueue: queue,
    workers,
    broadcast: () => {},
    store: makeStubStore(),
    researchSourceFetcher: async () => ({ sources: [], extracts: [] })
  });

  const rEnq = queue.enqueueJob({
    jobType: 'research.pipeline',
    resourceClass: 'light',
    departmentId: 'hq-strategy',
    employeeId: 'raka',
    description: 'Unverified topic test',
    payload: { customTopic: 'Unverifiable Myth ' + Date.now(), autoRender: true }
  });
  await queue.tick();
  await new Promise((r) => setTimeout(r, 100));
  const done = queue.getJob(rEnq.job.job_id);
  assert.equal(done.status, 'COMPLETED');
  assert.equal(done.result.sourceVerified, false);
  assert.equal(done.result.animationJobId, null);

  queue.close();
  try {
    fs.rmSync(dbPath, { force: true });
    fs.rmSync(`${dbPath}-wal`, { force: true });
    fs.rmSync(`${dbPath}-shm`, { force: true });
  } catch {}
});

test('Salsa Video Quality Check rejects clipped loudness (> -1.0 dBFS) or missing files', () => {
  const bad = runSalsaVideoQualityCheck({
    filePath: 'D:\\temp\\does-not-exist.mp4',
    durationSec: 2,
    totalFrames: 10,
    loudness: { integratedLUFS: -8.5, truePeakDB: 0.4 }
  });
  assert.equal(bad.passed, false);
  assert.ok(bad.checks.filter((c) => !c.passed).length >= 4);
});
