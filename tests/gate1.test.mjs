import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ResourceGuard } from '../server/resourceGuard.mjs';
import { validateCreativeBrief, buildCreativeBriefTemplate } from '../server/creativeBrief.mjs';
import { evaluateContentIntelligence } from '../server/contentIntelligence.mjs';
import { PersistentJobQueue } from '../server/jobQueue.mjs';

const TEST_DB_DIR = 'D:\\temp\\hq-tests';
fs.mkdirSync(TEST_DB_DIR, { recursive: true });

function makeValidBrief(overrides = {}) {
  return buildCreativeBriefTemplate({
    job_id: 'job-res-test-01',
    topic: 'Chinampa Aztec Floating Gardens',
    content_pillar: 'Agriculture & Innovation',
    title: 'Bagaimana Kebun Terapung Chinampa Aztec Menghasilkan 7 Panen Setahun?',
    hook: 'Bukan ladang biasa — petani Aztec membangun kebun terapung yang panen 7 kali setahun tanpa pupuk kimia!',
    storyline: [
      'Hook kontras kebun terapung di tengah danau',
      'Struktur lapisan lumpur subur dan akar pohon willow',
      'Bukti arkeologi & produktivitas 7x panen per tahun',
      'Relevansi pertanian modern di Xochimilco'
    ],
    script: [
      { no: '01', time: '00:00-00:10', shot: 'Aerial chinampa islands', vo: 'Di tengah danau Meksiko, petani Aztec menumbuhkan kebun terapung yang panen tujuh kali setahun.', sfx: 'water ripple' },
      { no: '02', time: '00:10-00:25', shot: 'Cutaway willow roots & canal mud', vo: 'Akar pohon willow mengunci tepian pulau sementara kanal air mengairi akar otomatis.', sfx: 'cut' },
      { no: '03', time: '00:25-00:40', shot: 'Isotype 7x harvest comparison', vo: 'Hingga kini sistem Chinampa di Xochimilco diakui UNESCO sebagai warisan pertanian dunia.', sfx: 'ding' }
    ],
    visual_style: 'iso-infographic',
    aspect_ratio: '9:16',
    duration: 42,
    sources: [
      { title: 'UNESCO World Heritage — Historic Centre of Mexico City and Xochimilco', url: 'https://whc.unesco.org/en/list/412', published_at: '2024-03-10', source_type: 'primary' },
      { title: 'Wikipedia — Chinampa', url: 'https://en.wikipedia.org/wiki/Chinampa', published_at: '2025-01-15', source_type: 'reference' }
    ],
    research_score: 91,
    validation_status: 'PASSED',
    ...overrides
  });
}

test('ResourceGuard enforces heavy=1, light=2, and defers heavy below 900 MB RAM', () => {
  let fakeFreeRam = 1800;
  const guard = new ResourceGuard({
    heavyMax: 1,
    lightMax: 2,
    minHeavyFreeRamMB: 900,
    getFreeRamMB: () => fakeFreeRam
  });

  assert.equal(guard.acquire('h1', 'heavy').acquired, true);
  const h2 = guard.acquire('h2', 'heavy');
  assert.equal(h2.acquired, false);
  assert.equal(h2.reason, 'HEAVY_SLOT_BUSY');

  assert.equal(guard.acquire('l1', 'light').acquired, true);
  assert.equal(guard.acquire('l2', 'light').acquired, true);
  assert.equal(guard.acquire('l3', 'light').acquired, false);

  guard.release('h1');
  fakeFreeRam = 720; // below 900 MB floor
  const lowRam = guard.acquire('h2', 'heavy');
  assert.equal(lowRam.acquired, false);
  assert.equal(lowRam.reason, 'LOW_RAM');
});

test('Creative Brief v1.0.0 validates required fields, URLs, and aspect ratio', () => {
  const ok = validateCreativeBrief(makeValidBrief());
  assert.equal(ok.valid, true);
  assert.equal(ok.sourceCheck.verified, true);
  assert.ok(ok.topicHash && ok.topicHash.length === 16);

  const bad = validateCreativeBrief({ schema_version: '2.0.0', aspect_ratio: '4:3', sources: [{ url: 'not-a-url' }] });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 5);
});

test('Content Intelligence Scorer enforces hard source-verification gate & duplicate rejection', () => {
  const verifiedBrief = makeValidBrief({ summary: 'Sistem pertanian terapung Chinampa menggunakan akar pohon willow dan endapan kanal untuk menghasilkan hingga tujuh panen per tahun secara alami.' });
  const good = evaluateContentIntelligence(verifiedBrief, { existingTopics: [] });
  assert.ok(good.score >= 80, `Expected >= 80, got ${good.score}`);
  assert.equal(good.decision, 'AUTO_PRODUCE');
  assert.equal(good.eligibleForAutoProduction, true);

  // CRITICAL RULE: High-quality hook & script MUST NOT auto-produce if sources fail verification!
  const unverified = makeValidBrief({ sources: [], sourceVerified: false });
  const blocked = evaluateContentIntelligence(unverified, { existingTopics: [] });
  assert.equal(blocked.sourceVerified, false);
  assert.equal(blocked.eligibleForAutoProduction, false);
  assert.notEqual(blocked.decision, 'AUTO_PRODUCE');

  // Even if sources exist, unverified critical claims block automatic production!
  const badClaims = makeValidBrief({
    claims: [{ text: 'Klaim belum dicek', critical: true, verified: false }]
  });
  const blockedClaims = evaluateContentIntelligence(badClaims, { existingTopics: [] });
  assert.equal(blockedClaims.eligibleForAutoProduction, false);

  // Duplicate topic is strictly rejected
  const dup = evaluateContentIntelligence(verifiedBrief, {
    existingTopics: [{ topic: 'Chinampa Aztec Floating Gardens' }]
  });
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.decision, 'REJECTED_DUPLICATE');
  assert.equal(dup.eligibleForAutoProduction, false);
});

test('PersistentJobQueue persists across restart, prevents duplicates, recovers crashes, and defers without burning retry_count', async () => {
  const dbPath = path.join(TEST_DB_DIR, `gate1-${Date.now()}.sqlite`);
  let freeRam = 650; // Below 900 MB heavy threshold initially
  const guard = new ResourceGuard({ minHeavyFreeRamMB: 900, getFreeRamMB: () => freeRam });

  const q1 = new PersistentJobQueue({ dbPath, guard });
  const first = q1.enqueueJob({
    idempotencyKey: 'anim:chinampa:iso',
    jobType: 'test.heavy',
    resourceClass: 'heavy',
    departmentId: 'divisi-animasi-ai',
    employeeId: 'tiara',
    description: 'Render test film'
  });
  assert.equal(first.created, true);

  // Idempotency duplicate check
  const second = q1.enqueueJob({
    idempotencyKey: 'anim:chinampa:iso',
    jobType: 'test.heavy',
    resourceClass: 'heavy',
    departmentId: 'divisi-animasi-ai',
    employeeId: 'tiara',
    description: 'Duplicate render attempt'
  });
  assert.equal(second.created, false);
  assert.equal(second.duplicate, true);
  assert.equal(second.job.job_id, first.job.job_id);

  // Low RAM defer MUST NOT increment retry_count!
  let ran = false;
  q1.registerHandler('test.heavy', async () => { ran = true; return { outputRef: 'ok.mp4' }; });
  await q1.tick();
  const deferredJob = q1.getJob(first.job.job_id);
  assert.equal(ran, false);
  assert.equal(deferredJob.status, 'PENDING');
  assert.equal(deferredJob.retry_count, 0);
  assert.ok(deferredJob.defer_reason && deferredJob.defer_reason.includes('RAM'));

  // Simulate an in-flight RUNNING job interrupted by process crash
  const crashJob = q1.enqueueJob({
    jobType: 'test.crash',
    resourceClass: 'light',
    departmentId: 'hq-strategy',
    employeeId: 'raka',
    description: 'In-flight research job'
  });
  q1.transitionJob(crashJob.job.job_id, 'RUNNING', { stage: 'Analyst' });
  q1.close();

  // Reopen DB (simulates full Node server restart!)
  freeRam = 1900;
  const q2 = new PersistentJobQueue({ dbPath, guard });
  const recovered = q2.recoverOnBoot();
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].job_id, crashJob.job.job_id);
  assert.equal(recovered[0].to, 'PENDING');

  const persistedHeavy = q2.getJob(first.job.job_id);
  assert.ok(persistedHeavy);
  assert.equal(persistedHeavy.status, 'PENDING');

  // Save valid Creative Brief & Knowledge Entry + Handoff
  const savedBrief = q2.saveCreativeBrief(makeValidBrief(), { decision: 'AUTO_PRODUCE', sourceVerified: true });
  assert.ok(savedBrief.brief_id);
  const savedKb = q2.saveKnowledgeEntry({
    topic: 'Chinampa Aztec Floating Gardens',
    contentPillar: 'Agriculture & Innovation',
    title: 'Chinampa Aztec',
    summary: 'Kebun terapung UNESCO.',
    sources: [{ title: 'UNESCO', url: 'https://whc.unesco.org/en/list/412', published_at: '2024-03-10' }],
    reliabilityScore: 92,
    sourceVerified: true
  });
  assert.ok(savedKb.kb_id);
  const ho = q2.recordHandoff({
    fromDepartment: 'hq-strategy',
    toDepartment: 'divisi-animasi-ai',
    fromEmployee: 'nadia',
    toEmployee: 'tiara',
    briefId: savedBrief.brief_id,
    sourceJobId: crashJob.job.job_id,
    targetJobId: first.job.job_id
  });
  assert.ok(ho.handoff_id);

  // Execute light job end-to-end with retry recovery
  let attempts = 0;
  q2.registerHandler('test.retry', async () => {
    attempts++;
    if (attempts === 1) throw new Error('Simulated transient HTTP 503');
    return { waitingApproval: true, outputRef: 'draft-ready' };
  });
  const rJob = q2.enqueueJob({
    jobType: 'test.retry',
    resourceClass: 'light',
    departmentId: 'divisi-content-growth',
    employeeId: 'bima',
    description: 'Caption prep with retry',
    maxRetries: 2
  });
  await q2.tick();
  await new Promise((r) => setTimeout(r, 80));
  const afterFail = q2.getJob(rJob.job.job_id);
  assert.equal(afterFail.status, 'RETRYING');
  assert.equal(afterFail.retry_count, 1);

  // Fast-forward next_run_at for deterministic retry pass
  q2.transitionJob(rJob.job.job_id, 'PENDING', { nextRunAt: new Date(Date.now() - 1000).toISOString() });
  await q2.tick();
  await new Promise((r) => setTimeout(r, 80));
  const afterPass = q2.getJob(rJob.job.job_id);
  assert.equal(afterPass.status, 'WAITING_APPROVAL');
  assert.equal(afterPass.output_ref, 'draft-ready');

  q2.close();
  try { fs.rmSync(dbPath, { force: true }); fs.rmSync(`${dbPath}-wal`, { force: true }); fs.rmSync(`${dbPath}-shm`, { force: true }); } catch {}
});
