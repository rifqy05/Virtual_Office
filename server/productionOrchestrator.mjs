import fs from 'node:fs';
import path from 'node:path';
import { HQ_ROOT } from './catalog.mjs';
import { store } from './store.mjs';
import { renderOpuscarFilmForItem } from './opuscarEngine.mjs';
import { exportAnimationProductionPack } from './autopilot.mjs';
import { runRakaThreeStageResearch } from './researchPipeline.mjs';
import { computeTopicHash } from './creativeBrief.mjs';

const ASPECT_DIMENSIONS = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
  '1:1': { width: 1080, height: 1080 }
};

function formatDateOffset(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Salsa (qa-verifier) Real Video Quality Check Gate:
 * Validates actual rendered MP4 file on disk, non-trivial size, frame count, and EBU R128 loudness bounds.
 */
export function runSalsaVideoQualityCheck(rendered) {
  const checks = [];
  const exists = Boolean(rendered?.filePath && fs.existsSync(rendered.filePath));
  const sizeBytes = exists ? fs.statSync(rendered.filePath).size : 0;
  checks.push({ check: 'file_exists', passed: exists, detail: exists ? `${(sizeBytes / 1024 / 1024).toFixed(2)} MB` : 'File MP4 tidak ditemukan' });
  checks.push({ check: 'min_size_100kb', passed: sizeBytes >= 100 * 1024, detail: `${Math.round(sizeBytes / 1024)} KB` });
  checks.push({ check: 'duration_valid', passed: Number(rendered?.durationSec || 0) >= 5, detail: `${rendered?.durationSec || 0}s` });
  checks.push({ check: 'frames_nonzero', passed: Number(rendered?.totalFrames || 0) >= 100, detail: `${rendered?.totalFrames || 0} frame` });

  const lufs = Number(rendered?.loudness?.integratedLUFS);
  const peak = Number(rendered?.loudness?.truePeakDB);
  const lufsOk = Number.isFinite(lufs) && lufs >= -16.0 && lufs <= -12.0;
  const peakOk = Number.isFinite(peak) && peak <= -1.0;
  checks.push({ check: 'ebu_r128_loudness', passed: lufsOk, detail: `${lufs} LUFS (target -14 ± 2)` });
  checks.push({ check: 'true_peak_safe', passed: peakOk, detail: `${peak} dBFS (target <= -1.0)` });

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const passed = checks.every((c) => c.passed);

  return {
    reviewer: 'Salsa (QA & Video Quality Validator)',
    passed,
    score,
    verdict: passed ? 'LULUS QC PRODUKSI — Siap Handoff ke Bima (Sosmed)' : 'GAGAL QC — Perlu Re-Render',
    checks,
    checkedAt: new Date().toISOString()
  };
}

/**
 * Bima (content-growth) Modular Social Media Preparation (Planner + Caption + Hashtag + Schedule).
 * NEVER auto-publishes; prepares full multi-platform draft and stops in WAITING_APPROVAL (Butuh Lu)!
 */
export function buildBimaSocialMediaPackage(brief, renderedVideo, qcReport) {
  const isCyber = brief.content_pillar === 'Cybersecurity and Digital Safety';
  const brandHandle = isCyber ? '@cyberbyte.id' : '@aicraft.studio';
  const pillarTag = '#' + String(brief.content_pillar || 'Edukasi').replace(/[^a-zA-Z0-9]+/g, '');
  const baseTags = isCyber
    ? ['#CyberByteID', '#CyberSecurityIndonesia', '#OWASP', '#WebSecurity', '#InfoTech']
    : ['#AICraftStudio', '#FaktaUnik', '#SainsPopuler', '#AnimasiEdukasi', pillarTag];

  const primarySource = (brief.sources || [])[0];
  const sourceCredit = primarySource ? `\n\nSumber terverifikasi: ${primarySource.title} (${primarySource.published_at})` : '';

  const igTiktok = [
    brief.hook,
    '',
    (brief.storyline || []).slice(1, 3).join('. ') + '.',
    sourceCredit,
    '',
    `Simpan video ini & follow ${brandHandle} buat fakta visual keren berikutnya!`,
    '',
    baseTags.join(' ')
  ].join('\n').trim();

  const xThread = [
    `1/ ${brief.hook}`,
    '',
    `2/ ${(brief.storyline || []).join(' → ')}`,
    primarySource ? `\n3/ Referensi primer: ${primarySource.url} (${primarySource.published_at})` : '',
    `\n4/ Video pendek 9:16 (${renderedVideo?.durationSec || brief.duration}s, style ${brief.visual_style}) siap tayang setelah approval Rifqy.`
  ].join('\n').trim();

  const youtubeShortsDesc = `${brief.title}\n\n${brief.hook}${sourceCredit}\n\nStyle: Lemo-Opuscar (${brief.visual_style}) | Loudness: ${renderedVideo?.loudness?.integratedLUFS ?? -14} LUFS | QC: ${qcReport?.score ?? 100}/100\n${baseTags.join(' ')}`;

  const proposedSlot = {
    date: formatDateOffset(1),
    time: isCyber ? '19:00 WIB' : '18:30 WIB',
    platforms: ['TikTok', 'Instagram Reels', 'YouTube Shorts'],
    publishStatus: 'WAITING_HUMAN_APPROVAL',
    autoPublishAllowed: false
  };

  // Persist preparation pack into D:\ai-studio-hq\divisi-content-growth\packages\
  const pkgDir = path.join(HQ_ROOT, 'divisi-content-growth', 'packages');
  fs.mkdirSync(pkgDir, { recursive: true });
  const slug = computeTopicHash(brief.topic || brief.title);
  const pkgFile = path.join(pkgDir, `social-prep-${slug}.json`);
  const pkg = {
    preparedBy: 'bima',
    briefId: brief.brief_id || null,
    title: brief.title,
    brandId: isCyber ? 'cyberbyte' : 'aicraft',
    videoPath: renderedVideo?.filePath || null,
    posterUrl: renderedVideo?.posterUrl || null,
    srtUrl: renderedVideo?.srtUrl || null,
    hashtags: baseTags,
    captions: { igTiktok, xThread, youtubeShortsDesc },
    proposedSlot,
    qcSummary: qcReport?.verdict || 'Verified',
    preparedAt: new Date().toISOString()
  };
  fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2), 'utf8');
  return { ...pkg, packageFile: pkgFile };
}

/**
 * Registers all Gate 2 deterministic multi-department job handlers on the PersistentJobQueue:
 *   1. `research.pipeline`  (light, Raka -> Nadia scoring -> auto-handoff to Tiara)
 *   2. `animation.produce`  (heavy, Tiara opuscarEngine -> Salsa Video QC -> auto-handoff to Bima)
 *   3. `social.prepare`     (light, Bima captions/hashtags/schedule -> WAITING_APPROVAL in Butuh Lu)
 */
export function registerProductionHandlers({ jobQueue, workers, broadcast, store: storeInst = store, researchSourceFetcher = null, animationRenderer = null }) {
  // === HANDLER 1: RESEARCH PIPELINE (Raka 3-Stage + Nadia Orchestrator) ===
  jobQueue.registerHandler('research.pipeline', async (job, { setStage, setValidating }) => {
    const p = job.payload || {};
    workers.setEmployeeWorking('raka', {
      taskLabel: p.customTopic ? `Riset: ${p.customTopic.slice(0, 26)}` : 'Scout → Analyst → Strategist',
      toolName: 'research-pipeline',
      source: 'worker',
      workerId: job.job_id,
      autoIdleMs: 90_000
    });

    try {
      const research = await runRakaThreeStageResearch({
        jobId: job.job_id,
        jobQueue,
        store: storeInst,
        customTopic: p.customTopic || '',
        pillar: p.pillar || null,
        visualStyle: p.visualStyle || null,
        aspectRatio: p.aspectRatio || '9:16',
        setStage: (st, msg) => {
          setStage(st, msg);
          if (st.startsWith('Nadia')) {
            workers.setEmployeeWorking('nadia', {
              taskLabel: `Scoring Brief (${st.slice(0, 22)})`,
              toolName: 'content-intelligence',
              source: 'worker',
              workerId: job.job_id,
              autoIdleMs: 30_000
            });
          }
        },
        ...(researchSourceFetcher ? { sourceFetcher: researchSourceFetcher } : {})
      });

      setValidating('Nadia: Validasi Creative Brief & Routing', `Skor ${research.evaluation.score}/100 (${research.evaluation.decision})`);

      // Create or update item in HQ Dashboard state so Rifqy can inspect it immediately
      const brief = research.savedBrief?.brief || null;
      const briefId = research.savedBrief?.brief_id || null;
      const itemId = `anim-brief-${research.candidate.slug}`;
      const existing = storeInst.getItem(itemId);

      if (brief && !existing) {
        const animItem = {
          id: itemId,
          briefId,
          sourceJobId: job.job_id,
          title: brief.title,
          category: 'animasi',
          divisionId: 'divisi-animasi-ai',
          ownerId: 'tiara',
          brandId: research.candidate.brandId || 'aicraft',
          platform: brief.platform,
          format: `Opuscar ${brief.aspect_ratio} (${brief.visual_style})`,
          status: research.evaluation.eligibleForAutoProduction && p.autoRender !== false ? 'jalan' : 'butuh-lu',
          priority: 'P1',
          fromAutopilot: true,
          viralScore: research.evaluation.score,
          topicArea: brief.content_pillar,
          sources: brief.sources,
          scheduledDate: formatDateOffset(1),
          scheduledTime: '19:00 WIB',
          summary: research.liveSummary || brief.hook,
          animationPack: {
            duration: `${brief.duration} detik (${brief.aspect_ratio})`,
            aspectRatio: brief.aspect_ratio,
            styleBible: `Lemo-Opuscar style "${brief.visual_style}" — deterministic render(t), foley window.EV, -14 LUFS.`,
            characters: ['Narrator Visual Guide (Lemo-Opuscar)'],
            scenes: brief.script
          },
          script: {
            hook: brief.hook,
            body: research.liveSummary || brief.storyline.join(' • '),
            cta: 'Tulis pendapat kamu di komentar & simpan untuk referensi!'
          },
          captions: { igTiktok: '', xThread: '' },
          carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
          revisions: []
        };
        animItem.productionExport = exportAnimationProductionPack(animItem);
        storeInst.getState().items.unshift(animItem);
        storeInst._save();
        broadcast({ type: 'state_sync', payload: storeInst.getState() });
      }

      // AUTOMATIC HANDOFF to Animation AI when score >= 80 AND sourceVerified === true!
      let animationJob = null;
      if (research.evaluation.eligibleForAutoProduction && briefId && p.autoRender !== false) {
        const animIdemp = `anim:${research.savedBrief.topic_hash}:${brief.visual_style}:${brief.aspect_ratio}`;
        const enq = jobQueue.enqueueJob({
          idempotencyKey: animIdemp,
          jobType: 'animation.produce',
          resourceClass: 'heavy',
          departmentId: 'divisi-animasi-ai',
          employeeId: 'tiara',
          stage: 'Queued for Lemo-Opuscar Render',
          description: `Produksi Film ${brief.aspect_ratio} (${brief.visual_style}): ${brief.title}`,
          inputRef: briefId,
          priority: 75,
          payload: {
            briefId,
            itemId,
            styleSlug: brief.visual_style,
            aspectRatio: brief.aspect_ratio,
            voice: brief.voiceover?.voice || 'id-ID-ArdiNeural',
            fps: p.fps || 24
          }
        });
        animationJob = enq.job;

        jobQueue.recordHandoff({
          fromDepartment: 'hq-strategy',
          toDepartment: 'divisi-animasi-ai',
          fromEmployee: 'nadia',
          toEmployee: 'tiara',
          briefId,
          sourceJobId: job.job_id,
          targetJobId: animationJob.job_id,
          packetLabel: `Creative Brief (${research.evaluation.score}/100)`,
          status: enq.duplicate ? 'DEDUPLICATED' : 'DISPATCHED',
          meta: { topic: brief.topic, style: brief.visual_style }
        });

        storeInst.addActivity({
          source: 'handoff',
          employeeId: 'nadia',
          title: `Auto-Handoff Riset → Animasi AI (${research.evaluation.score}/100)`,
          detail: `Nadia meloloskan "${brief.title.slice(0, 48)}" (terverifikasi ${research.sources.length} sumber) ke Tiara.`
        });
        broadcast({ type: 'activity_sync', payload: storeInst.getState().activityLog.slice(0, 25) });
      } else {
        storeInst.addActivity({
          source: 'research',
          employeeId: 'raka',
          title: `Riset selesai (${research.evaluation.score}/100 • ${research.evaluation.decision})`,
          detail: research.evaluation.blockReasons.join(' ') || `Disimpan ke Knowledge Base (${research.reportPath}).`
        });
        broadcast({ type: 'activity_sync', payload: storeInst.getState().activityLog.slice(0, 25) });
      }

      workers.setEmployeeIdle('raka');
      workers.setEmployeeIdle('nadia');

      return {
        stage: animationJob ? 'Dispatched to Tiara (Animation AI)' : research.evaluation.decision,
        outputRef: briefId || research.reportPath,
        result: {
          briefId,
          itemId,
          reportPath: research.reportPath,
          kbId: research.kbEntry?.kb_id,
          score: research.evaluation.score,
          decision: research.evaluation.decision,
          sourceVerified: research.evaluation.sourceVerified,
          sourceCount: research.sources.length,
          animationJobId: animationJob?.job_id || null
        }
      };
    } catch (err) {
      workers.setEmployeeIdle('raka');
      workers.setEmployeeIdle('nadia');
      throw err;
    }
  });

  // === HANDLER 2: ANIMATION AI PRODUCTION (Tiara -> opuscarEngine.mjs -> Salsa Video QC -> Auto-Handoff Bima) ===
  jobQueue.registerHandler('animation.produce', async (job, { setStage, setValidating }) => {
    const { briefId, itemId, styleSlug = 'iso-infographic', aspectRatio = '9:16', voice = 'id-ID-ArdiNeural', fps = 24 } = job.payload || {};
    const briefRec = briefId ? jobQueue.getCreativeBrief(briefId) : null;
    const item = storeInst.getItem(itemId);
    if (!item && !briefRec) {
      throw new Error(`Item (${itemId}) atau Creative Brief (${briefId}) tidak ditemukan.`);
    }

    const dims = ASPECT_DIMENSIONS[aspectRatio] || ASPECT_DIMENSIONS['9:16'];
    const targetItem = item || {
      id: itemId || `anim-${briefId}`,
      title: briefRec.title,
      brandId: briefRec.brief.content_pillar === 'Cybersecurity and Digital Safety' ? 'cyberbyte' : 'aicraft',
      topicArea: briefRec.content_pillar,
      animationPack: { scenes: briefRec.brief.script }
    };

    workers.setEmployeeWorking('tiara', {
      taskLabel: `Render Opuscar (${styleSlug} ${aspectRatio})`,
      toolName: 'lemo-opuscar',
      source: 'worker',
      workerId: job.job_id,
      autoIdleMs: 240_000
    });

    try {
      setStage('Storyboard & Script Validation', `Tiara memuat Creative Brief ${briefId || targetItem.id}`);
      setStage('Deterministic Rendering + Audio (-14 LUFS)', `Merender ${dims.width}×${dims.height} @ ${fps}fps (${styleSlug})`);

      const renderFn = animationRenderer || renderOpuscarFilmForItem;
      const rendered = await renderFn(targetItem, {
        styleSlug,
        voice,
        fps,
        width: dims.width,
        height: dims.height
      });

      // Salsa Video Quality Check Gate
      setValidating('Salsa: Video Quality Check', 'Memeriksa ukuran file, durasi, frame, dan loudness EBU R128...');
      workers.setEmployeeWorking('salsa', {
        taskLabel: `Video QC (${rendered.loudness?.integratedLUFS ?? -14} LUFS)`,
        toolName: 'video-qc',
        source: 'worker',
        workerId: job.job_id,
        autoIdleMs: 30_000
      });

      const qcReport = runSalsaVideoQualityCheck(rendered);
      if (!qcReport.passed) {
        const failedNames = qcReport.checks.filter((c) => !c.passed).map((c) => `${c.check}:${c.detail}`).join(', ');
        throw new Error(`Video gagal QC Salsa (${failedNames})`);
      }

      if (item) {
        storeInst.updateItem(item.id, {
          opuscarFilm: rendered,
          videoQc: qcReport,
          status: 'jalan'
        });
      }

      // AUTOMATIC HANDOFF to Social Media Division (Bima) for Caption/Hashtag/Schedule Preparation!
      const socialIdemp = `social:${briefId || targetItem.id}:${path.basename(rendered.filePath || 'v1')}`;
      const socEnq = jobQueue.enqueueJob({
        idempotencyKey: socialIdemp,
        jobType: 'social.prepare',
        resourceClass: 'light',
        departmentId: 'divisi-content-growth',
        employeeId: 'bima',
        stage: 'Menyiapkan Caption, Hashtag & Jadwal',
        description: `Siapkan Paket Sosmed (Menunggu Approval): ${targetItem.title}`,
        inputRef: rendered.filePath,
        priority: 70,
        payload: {
          briefId,
          itemId: targetItem.id,
          renderedVideo: rendered,
          qcReport
        }
      });

      jobQueue.recordHandoff({
        fromDepartment: 'divisi-animasi-ai',
        toDepartment: 'divisi-content-growth',
        fromEmployee: 'tiara',
        toEmployee: 'bima',
        briefId,
        sourceJobId: job.job_id,
        targetJobId: socEnq.job.job_id,
        packetLabel: `MP4 ${rendered.sizeMB}MB (QC ${qcReport.score}/100)`,
        status: 'DISPATCHED',
        meta: { videoPath: rendered.filePath, loudness: rendered.loudness }
      });

      storeInst.addActivity({
        source: 'video',
        employeeId: 'tiara',
        title: `Animasi Selesai & Lulus QC Salsa (${rendered.sizeMB} MB • ${rendered.loudness.integratedLUFS} LUFS)`,
        detail: `Otomatis diteruskan ke Bima (Sosmed) untuk persiapan caption & approval Rifqy.`
      });
      broadcast({ type: 'state_sync', payload: storeInst.getState() });

      workers.setEmployeeIdle('tiara');
      workers.setEmployeeIdle('salsa');

      return {
        stage: 'Production Complete → Dispatched to Bima',
        outputRef: rendered.filePath,
        result: {
          jobId: job.job_id,
          videoPath: rendered.filePath,
          videoUrl: rendered.videoUrl,
          durationSec: rendered.durationSec,
          loudness: rendered.loudness,
          qcReport,
          socialJobId: socEnq.job.job_id
        }
      };
    } catch (err) {
      workers.setEmployeeIdle('tiara');
      workers.setEmployeeIdle('salsa');
      throw err;
    }
  });

  // === HANDLER 3: SOCIAL MEDIA PREPARATION (Bima -> Stops Cleanly at WAITING_APPROVAL / Butuh Lu!) ===
  jobQueue.registerHandler('social.prepare', async (job, { setStage }) => {
    const { briefId, itemId, renderedVideo, qcReport } = job.payload || {};
    const briefRec = briefId ? jobQueue.getCreativeBrief(briefId) : null;
    const item = storeInst.getItem(itemId);

    workers.setEmployeeWorking('bima', {
      taskLabel: 'Caption, Hashtag & Jadwal (HITL)',
      toolName: 'social-media-skills',
      source: 'worker',
      workerId: job.job_id,
      autoIdleMs: 30_000
    });

    try {
      setStage('Caption, Hashtag & Schedule Prep', 'Bima menyusun caption multi-platform & rekomendasi jadwal...');
      const briefObj = briefRec?.brief || {
        brief_id: briefId,
        topic: item?.title || 'Topik Studio',
        title: item?.title || 'Konten Studio',
        content_pillar: item?.topicArea || 'General Knowledge & Curiosity',
        hook: item?.script?.hook || '',
        storyline: [item?.script?.body || ''],
        visual_style: renderedVideo?.styleSlug || 'iso-infographic',
        duration: renderedVideo?.durationSec || 40,
        sources: item?.sources || []
      };

      const socialPkg = buildBimaSocialMediaPackage(briefObj, renderedVideo, qcReport);

      if (item) {
        storeInst.updateItem(item.id, {
          status: 'butuh-lu', // Human Approval Gate! NEVER auto-publish!
          captions: {
            igTiktok: socialPkg.captions.igTiktok,
            xThread: socialPkg.captions.xThread,
            youtubeShortsDesc: socialPkg.captions.youtubeShortsDesc
          },
          socialPackage: socialPkg,
          scheduledDate: socialPkg.proposedSlot.date,
          scheduledTime: socialPkg.proposedSlot.time
        });

        // Cross-Division Handoff: Bima ALSO prepares a companion 7-Slide Sosmed Carousel in tab "Sosmed" (status: butuh-lu, ZERO auto-publish!)
        const companionId = `socmed-from-${item.id}`;
        if (item.category === 'animasi' && !storeInst.getItem(companionId)) {
          const scenes = item.animationPack?.scenes || [];
          const slides = [
            {
              tag: `${socialPkg.brandId === 'cyberbyte' ? 'CYBERBYTE' : 'AI CRAFT'} • CAROUSEL`,
              headline: item.title.slice(0, 68),
              body: briefObj.hook || item.summary,
              highlight: 'Geser 7 slide untuk ringkasan visual + fakta primer'
            },
            ...scenes.slice(0, 4).map((sc, si) => ({
              tag: `POIN 0${si + 1} • ${sc.time || 'RINGKAS'}`,
              headline: String(sc.shot || item.title).slice(0, 64),
              body: sc.vo || sc.shot,
              highlight: `Diambil dari episode 9:16 • ${(item.sources?.[0]?.title || 'Sumber Terverifikasi').slice(0, 38)}`
            })),
            {
              tag: 'INTISARI UTAMA',
              headline: 'Kenapa Fakta Ini Penting Untuk Diingat?',
              body: item.script?.body || item.summary,
              highlight: `Skor Riset Nadia: ${item.viralScore || 90}/100`
            },
            {
              tag: 'SIMPAN & TONTON VIDEO',
              headline: 'Tonton Versi Animasi 9:16 Lengkapnya!',
              body: item.script?.cta || `Follow ${socialPkg.brandId === 'cyberbyte' ? '@cyberbyte.id' : '@aicraft.studio'} buat fakta visual & animasi edukasi berikutnya.`,
              highlight: `Simpan carousel ini • Link video di Bio`
            }
          ].slice(0, 7);

          storeInst.getState().items.unshift({
            id: companionId,
            sourceAnimId: item.id,
            title: `[Carousel] ${item.title}`,
            category: 'sosmed',
            divisionId: 'divisi-content-growth',
            ownerId: 'bima',
            brandId: socialPkg.brandId,
            platform: 'Instagram + TikTok + X',
            format: 'Carousel 7 Slide (1080×1350)',
            status: 'butuh-lu',
            priority: 'P1',
            fromAutopilot: true,
            topicArea: item.topicArea,
            sources: item.sources || [],
            scheduledDate: socialPkg.proposedSlot.date,
            scheduledTime: socialPkg.proposedSlot.time,
            summary: item.summary,
            script: {
              hook: briefObj.hook || item.script?.hook || item.title,
              body: item.script?.body || item.summary,
              cta: item.script?.cta || 'Simpan carousel ini & bagikan ke teman kamu!',
              slides
            },
            captions: {
              igTiktok: socialPkg.captions.igTiktok,
              xThread: socialPkg.captions.xThread
            },
            carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
            revisions: []
          });
          storeInst._save();
        }
      }

      storeInst.addActivity({
        source: 'approval',
        employeeId: 'bima',
        title: `Siap Approval Rifqy (Butuh Lu): ${briefObj.title.slice(0, 48)}`,
        detail: `Video MP4 + Caption IG/TikTok/X/Shorts + Hashtag & Jadwal siap. Publikasi ditahan menunggu persetujuan manual.`
      });
      broadcast({ type: 'state_sync', payload: storeInst.getState() });

      workers.setEmployeeIdle('bima');

      return {
        waitingApproval: true, // Strictly stops at WAITING_APPROVAL!
        stage: 'Menunggu Approval Publish (Butuh Lu)',
        outputRef: socialPkg.packageFile,
        message: 'Social media package ready; halted cleanly at Human Approval Gate (no auto-publish).',
        result: socialPkg
      };
    } catch (err) {
      workers.setEmployeeIdle('bima');
      throw err;
    }
  });
}
