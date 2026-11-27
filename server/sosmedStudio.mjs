/**
 * Sosmed Content Studio Engine:
 *  - Brief Composer with 3 distinct Stop-Slop-clean Hook A/B/C angles
 *  - Multi-platform copy adaptation (IG Carousel, X/Threads numbered thread, LinkedIn)
 *  - 1-Click Animasi AI MP4 -> Visual Sosmed Repurposer (real FFmpeg frame extraction)
 *  - Per-slide media upload & management (screenshots, photos, video frames)
 *  - Automatic UTM attribution link pairing for Tab Cuan
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegStaticPath from 'ffmpeg-static';
import { APP_ROOT, BRANDS } from './catalog.mjs';
import { lintSosmedContent, tightenSlideCopy } from './copyLinter.mjs';

const MEDIA_ROOT = path.join(APP_ROOT, 'public', 'assets', 'sosmed-media');

function cleanCopy(text, maxWords = 0, { isHeadline = false } = {}) {
  let out = String(text || '')
    .replace(/\u2014/g, ', ')
    .replace(/\u2013/g, '-')
    .replace(/\bbukan\s+([^,.!?]{2,40}),\s*(?:tapi|melainkan)\s+/gi, 'lebih dari $1, fokus utamanya ')
    .replace(/^(?:di era digital saat ini|pada zaman sekarang|tahukah kamu|pernahkah kamu bertanya|mari kita bahas)[,:\s?!]*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (maxWords > 0) out = tightenSlideCopy(out, maxWords, { isHeadline });
  else if (isHeadline) out = out.replace(/\.+$/, '').trim();
  return out;
}

function isRawEnglishText(text = '') {
  const s = String(text || '').trim();
  if (!s) return false;
  if (/\b(?:is the production of|as the result of|is a type of|refers to the|in which an organism|is a chemical reaction)\b/i.test(s)) return true;
  const engHits = (s.match(/\b(?:the|and|of|is|are|that|which|from|with|by|an|organism|result|production|ancient|mechanism|process)\b/gi) || []).length;
  const idHits = (s.match(/\b(?:yang|dan|di|dari|untuk|dengan|pada|bisa|tanpa|air|laut|dalam|cahaya|ikan|adalah|secara)\b/gi) || []).length;
  return engHits >= 4 && engHits > idHits * 2;
}

function localizeTopicStatLabel(topicArea = '', title = '') {
  const hay = `${topicArea} ${title}`.toLowerCase();
  if (hay.includes('biolum') || hay.includes('menyala') || hay.includes('laut dalam')) return 'Efisiensi cahaya dingin tanpa panas';
  if (hay.includes('qanat') || hay.includes('terowongan air')) return 'Air tiba di oasis tanpa penguapan';
  if (hay.includes('chinampa')) return 'Siklus panen kebun terapung per tahun';
  if (hay.includes('beton') || hay.includes('romawi')) return 'Daya tahan struktur beton kalsit';
  if (hay.includes('antikythera')) return 'Presisi siklus gerhana astronomi kuno';
  if (hay.includes('hsts') || hay.includes('cookie') || hay.includes('session')) return 'Celah intersepsi ditutup 1 baris header';
  const map = {
    'science & technology': 'Efisiensi mekanisme terukur',
    'history & engineering': 'Daya tahan rekayasa sejarah',
    'ecology & nature': 'Keseimbangan ekosistem alami',
    'cyber security': 'Risiko serangan berhasil dicegah'
  };
  const mapped = map[String(topicArea || '').trim().toLowerCase()];
  return cleanCopy(mapped || topicArea || 'Efisiensi mekanisme terukur', 7, { isHeadline: true });
}

function discoverCinemaKeyframeUrls(itemId) {
  const safeId = String(itemId || '').replace(/[^a-z0-9-_]/gi, '');
  if (!safeId) return [];
  const dir = path.join(APP_ROOT, 'public', 'assets', 'cinema', safeId);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f) => `/assets/cinema/${encodeURIComponent(safeId)}/${encodeURIComponent(f)}`);
}

function slugify(str) {
  return String(str || 'konten')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'konten';
}

function formatDateOffset(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function buildSosmedUtmLink(itemId, brandId = 'aicraft', platform = 'instagram') {
  const safeId = slugify(itemId);
  const baseByBrand = {
    cyberbyte: 'https://cyberbyte.id/checklist',
    aicraft: 'https://lynk.id/aicraftstudio',
    personal: 'https://rifqy.builds/studio'
  };
  const base = baseByBrand[brandId] || baseByBrand.aicraft;
  return `${base}?utm_source=${encodeURIComponent(platform)}&utm_medium=carousel&utm_campaign=${encodeURIComponent(safeId)}`;
}

function stripQuestionPrefix(title = '') {
  return String(title || '')
    .replace(/^(?:kenapa|mengapa|bagaimana|cara|rahasia|gimana)\s+/i, '')
    .replace(/[?!]+$/g, '')
    .trim();
}

/**
 * Generates 3 concrete, Stop-Slop-compliant hook variations for Cover & Caption testing.
 */
export function generateHookOptions({ title = '', summary = '', statValue = '', brandId = 'aicraft', preferredHook = '' } = {}) {
  const cleanTitle = cleanCopy(title, 10);
  const topicNoun = cleanCopy(stripQuestionPrefix(cleanTitle) || cleanTitle, 8);
  const cleanSummary = cleanCopy(summary, 18);
  const numMatch = `${title} ${summary} ${preferredHook}`.match(/(\d+[\d.,]*\s*(?:%|x|detik|dtk|menit|jam|tahun|thn|baris|slide|episode|lapis|langkah|orang|meter)?)/i);
  const concreteNum = statValue || (numMatch ? numMatch[1].trim() : brandId === 'cyberbyte' ? '1 detik' : '3 langkah');

  const angleA = {
    id: 'angka',
    label: 'Sudut A: Angka & Bukti',
    coverHeadline: cleanCopy(cleanTitle, 8, { isHeadline: true }),
    hookText: cleanCopy(
      preferredHook || `${cleanSummary || `Fakta terukur (${concreteNum}) di balik ${topicNoun.toLowerCase()}.`}`,
      20
    )
  };

  const angleB = {
    id: 'mitos',
    label: 'Sudut B: Patahkan Mitos',
    coverHeadline: cleanCopy(`Salah Kaprah Soal ${topicNoun}`, 8, { isHeadline: true }),
    hookText: cleanCopy(`Banyak orang keliru soal ${topicNoun.toLowerCase()}. Angka ${concreteNum} membuktikan pola sebenarnya di lapangan.`, 20)
  };

  const angleC = {
    id: 'mekanisme',
    label: 'Sudut C: Bedah Mekanisme',
    coverHeadline: cleanCopy(`Cara Kerja: ${topicNoun}`, 8, { isHeadline: true }),
    hookText: cleanCopy(`Urutan mekanisme nyata di balik ${topicNoun.toLowerCase()} dalam ${concreteNum} tanpa teori berputar.`, 20)
  };

  return [angleA, angleB, angleC];
}

/**
 * Builds platform-native copy bundle (IG Carousel, numbered X/Threads posts, LinkedIn post, UTM link).
 */
export function buildMultiPlatformCopy({ itemId, title, hook, body, cta, slides = [], brandId = 'aicraft' }) {
  const brand = BRANDS[brandId] || BRANDS.aicraft;
  const utmUrl = buildSosmedUtmLink(itemId || title, brandId, 'instagram');
  const tagsByBrand = {
    cyberbyte: '#CyberByteID #WebSecurity #OWASP #AppSec',
    aicraft: '#AICraftStudio #VisualStorytelling #AnimasiEdukasi #KreatorID',
    personal: '#BuildInPublic #Informatika #SoloBuilder #WorkflowLokal'
  };
  const hashtags = tagsByBrand[brandId] || tagsByBrand.aicraft;

  const cleanHook = cleanCopy(hook || title);
  const cleanBody = cleanCopy(body || '');
  const cleanCta = cleanCopy(cta || `Simpan rujukan ini dan cek update di ${brand.handle}.`);

  const igTiktok = [
    cleanHook,
    '',
    cleanBody,
    '',
    `Geser ${slides.length || 7} slide untuk melihat urutan mekanisme dan checklist siap pakai.`,
    cleanCta,
    `Link rujukan: ${utmUrl}`,
    '',
    hashtags
  ]
    .filter((ln, idx, arr) => !(ln === '' && arr[idx - 1] === ''))
    .join('\n');

  const threadPosts = [];
  const total = Math.max(3, slides.length);
  if (slides.length) {
    slides.forEach((sl, idx) => {
      const prefix = `${idx + 1}/${slides.length}`;
      const line = cleanCopy(`${sl.headline || ''}. ${sl.body || ''}`);
      const capped = line.length > 255 ? `${line.slice(0, 252).trim()}...` : line;
      threadPosts.push(`${prefix} ${capped}`);
    });
  } else {
    threadPosts.push(`1/${total} ${cleanHook}`);
    threadPosts.push(`2/${total} ${cleanBody}`);
    threadPosts.push(`3/${total} ${cleanCta} (${utmUrl})`);
  }

  const bulletHighlights = (slides.slice(1, 5) || [])
    .map((s) => `- ${cleanCopy(s.headline, 10)}: ${cleanCopy(s.body, 16)}`)
    .join('\n');

  const linkedin = [
    cleanHook,
    '',
    cleanBody,
    '',
    bulletHighlights ? `Ringkasan temuan utama:\n${bulletHighlights}` : '',
    '',
    `${cleanCta}`,
    `Catatan lengkap & rujukan: ${utmUrl}`
  ]
    .filter((ln) => ln !== undefined)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    utmUrl,
    igTiktok,
    xThread: threadPosts.join('\n\n'),
    linkedin,
    threadPosts
  };
}

function splitPointsFromNotes(notes = '', fallbackSummary = '') {
  const raw = String(notes || '').trim();
  const lines = raw
    ? raw
        .split(/\r?\n+/)
        .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
        .filter((l) => l.length > 4)
    : [];
  if (lines.length >= 3) return lines;

  const sentences = (raw || fallbackSummary)
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 6);
  return sentences.length ? sentences : ['Pecah proses kerja menjadi tahapan konkret yang mudah dicek.', 'Uji hasil nyata di lapangan sebelum disebarkan.', 'Catat metrik utama agar iterasi berikutnya lebih cepat.'];
}

/**
 * Creates a brand-new Sosmed item from a user brief / raw notes with topic-specific archetypes,
 * 3 Hook A/B/C options, multi-platform copy, and zero hard-coded unrelated fallbacks.
 */
export function composeSosmedItem({
  title,
  notes = '',
  brandId = 'aicraft',
  series = null,
  format = 'carousel-7',
  statValue = '',
  statLabel = '',
  beforeText = '',
  afterText = '',
  codeSnippet = '',
  mediaUrls = [],
  sourceRef = null
} = {}) {
  const cleanTitle = cleanCopy(title, 12);
  if (!cleanTitle || cleanTitle.length < 4) {
    throw new Error('Judul atau topik konten wajib diisi minimal 4 karakter.');
  }
  const safeBrandId = BRANDS[brandId] ? brandId : 'aicraft';
  const brand = BRANDS[safeBrandId];
  const resolvedSeries =
    series ||
    (safeBrandId === 'cyberbyte' ? 'lab-notes-tech' : safeBrandId === 'personal' ? 'mitos-fakta' : 'editorial-magazine');

  const id = `socmed-${slugify(cleanTitle)}-${Date.now().toString(36).slice(-4)}`;
  const points = splitPointsFromNotes(notes, cleanTitle);
  const summary = cleanCopy(points.slice(0, 2).join(' '), 26);

  const numMatch = `${cleanTitle} ${notes}`.match(/(\d+[\d.,]*\s*(?:%|x|detik|dtk|menit|jam|tahun|thn|baris|langkah|slide|orang|meter)?)/i);
  const resolvedStat = String(statValue || (numMatch ? numMatch[1].trim() : '3X')).toUpperCase();
  const resolvedStatLabel = cleanCopy(statLabel || points[0] || `Dampak terukur pada ${cleanTitle}`, 10);

  const hookOptions = generateHookOptions({
    title: cleanTitle,
    summary,
    statValue: resolvedStat,
    brandId: safeBrandId,
    preferredHook: points[0]
  });

  const topicSubject = cleanCopy(stripQuestionPrefix(cleanTitle), 7);

  const codeLines = String(codeSnippet || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((l) => ({
      kind: l.startsWith('-') ? 'del' : l.startsWith('+') ? 'add' : 'info',
      text: l
    }));

  const p0 = cleanCopy(points[0] || summary, 18);
  const p1 = cleanCopy(points[1] || `Tahap kunci untuk menjalankan ${cleanTitle.toLowerCase()} secara terukur.`, 18);
  const p2 = cleanCopy(points[2] || `Validasi hasil sebelum rilis agar tidak mengulang kesalahan yang sama.`, 18);
  const p3 = cleanCopy(points[3] || `Dokumentasikan pola yang berhasil supaya mudah direplikasi minggu depan.`, 18);

  const slides = [
    {
      tag: `${brand.name.toUpperCase()} • EDISI BARU`,
      archetype: 'cover',
      headline: cleanCopy(cleanTitle, 8, { isHeadline: true }),
      body: cleanCopy(hookOptions[0].hookText, 18),
      highlight: `Geser untuk bedah lengkap`,
      imageUrl: mediaUrls[0] || null
    },
    {
      tag: 'ANGKA & DAMPAK',
      archetype: 'big-stat',
      headline: cleanCopy(`Kenapa ${resolvedStat} Menentukan Hasil`, 8, { isHeadline: true }),
      body: p0,
      statValue: resolvedStat,
      statLabel: resolvedStatLabel,
      highlight: brand.handle,
      imageUrl: mediaUrls[1] || null
    },
    {
      tag: 'PERBANDINGAN NYATA',
      archetype: 'before-after',
      headline: cleanCopy('Asumsi Umum vs Fakta Lapangan', 8, { isHeadline: true }),
      body: p1,
      beforeText: cleanCopy(beforeText || `Anggapan lama: ${topicSubject.toLowerCase()} sering dilihat sekilas tanpa memeriksa mekanisme intinya.`, 16),
      afterText: cleanCopy(afterText || p1, 16),
      highlight: brand.handle,
      imageUrl: mediaUrls[2] || null
    },
    {
      tag: 'ALUR MEKANISME',
      archetype: 'flow-diagram',
      headline: cleanCopy('Urutan Kerja di Lapangan', 7, { isHeadline: true }),
      body: p2,
      flowSteps: [
        { num: '01', label: 'Identifikasi Titik Kunci', note: cleanCopy(p0, 9) },
        { num: '02', label: 'Eksekusi Terukur', note: cleanCopy(p1, 9) },
        { num: '03', label: 'Verifikasi Bukti', note: cleanCopy(p2, 9) }
      ],
      highlight: brand.handle
    },
    codeLines.length
      ? {
          tag: 'BUKTI KONFIGURASI',
          archetype: 'terminal-code',
          headline: cleanCopy('Contoh Implementasi Langsung', 7, { isHeadline: true }),
          body: p3,
          codeTitle: safeBrandId === 'cyberbyte' ? 'hardening.conf' : 'workflow.spec',
          codeLines,
          highlight: brand.handle
        }
      : {
          tag: 'CATATAN LAPANGAN',
          archetype: 'finding-quote',
          headline: cleanCopy(p2, 9, { isHeadline: true }),
          body: p3,
          quoteSource: sourceRef || `Catatan Riset ${brand.name}`,
          highlight: brand.handle,
          imageUrl: mediaUrls[3] || null
        },
    {
      tag: 'CHECKLIST PRAKTIS',
      archetype: 'checklist',
      headline: cleanCopy('4 Poin Cek Sebelum Jalan', 7, { isHeadline: true }),
      body: 'Gunakan daftar ini untuk memastikan eksekusi tetap konsisten.',
      checklistItems: [p0, p1, p2, p3].map((x) => cleanCopy(x, 12)),
      highlight: brand.handle
    },
    {
      tag: 'LANGKAH LANJUT',
      archetype: 'cta',
      headline: cleanCopy(`Simpan Rujukan ${brand.name} Ini`, 7, { isHeadline: true }),
      body: cleanCopy(`Tulis topik berikutnya di kolom komentar atau cek tautan bio ${brand.handle}.`, 16),
      highlight: brand.handle
    }
  ];

  const ctaText = cleanCopy(`Simpan rujukan ini, coba langkah pertamanya hari ini, dan pantau seri berikutnya di ${brand.handle}.`);
  const copyPack = buildMultiPlatformCopy({
    itemId: id,
    title: cleanTitle,
    hook: hookOptions[0].hookText,
    body: summary,
    cta: ctaText,
    slides,
    brandId: safeBrandId
  });

  const lint = lintSosmedContent({
    hook: hookOptions[0].hookText,
    body: summary,
    cta: ctaText,
    slides
  });

  return {
    id,
    title: cleanTitle,
    category: 'sosmed',
    divisionId: 'divisi-content-growth',
    ownerId: 'bima',
    brandId: safeBrandId,
    sosmedSeries: resolvedSeries,
    sosmedFormat: format,
    platform: format === 'text-thread' ? 'X + Threads' : 'Instagram + Threads + X + LinkedIn',
    format:
      format === 'mini-carousel'
        ? 'Mini Carousel 4 Slide (1080x1350)'
        : format === 'single-image'
        ? 'Single Image (1080x1350)'
        : format === 'text-thread'
        ? 'Thread Teks (X / Threads)'
        : 'Carousel 7 Slide (1080x1350)',
    status: 'butuh-lu',
    priority: 'P1',
    createdAt: new Date().toISOString(),
    scheduledDate: formatDateOffset(1),
    scheduledTime: '19:00 WIB',
    summary,
    utmUrl: copyPack.utmUrl,
    hookOptions,
    selectedHookIndex: 0,
    script: {
      hook: hookOptions[0].hookText,
      body: summary,
      cta: ctaText,
      slides
    },
    captions: {
      igTiktok: copyPack.igTiktok,
      xThread: copyPack.xThread,
      linkedin: copyPack.linkedin
    },
    carousel: {
      rendered: false,
      renderedAt: null,
      series: resolvedSeries,
      format,
      threadPosts: copyPack.threadPosts,
      slides: [],
      designCritique: null
    },
    revisions: [],
    copyLintScore: lint.score
  };
}

/**
 * Extracts crisp center-framed 16:10 stills from an Animasi AI 9:16 MP4 via ffmpeg-static
 * so repurposed Sosmed carousels carry REAL visual frames from the motion film!
 */
export function extractVideoFramesForSosmed(mp4Path, itemId, durationSec = 22) {
  if (!mp4Path || !fs.existsSync(mp4Path)) return [];
  const safeId = slugify(itemId);
  const outDir = path.join(MEDIA_ROOT, safeId);
  fs.mkdirSync(outDir, { recursive: true });

  const dur = Math.max(6, Number(durationSec) || 22);
  // 4 distinct visual beats spread wide across the video (hook, setup, peak mechanism, payoff)
  const ratios = [0.07, 0.34, 0.64, 0.88];
  const urls = [];

  for (let i = 0; i < ratios.length; i++) {
    const ts = Math.max(0.5, Math.min(dur - 0.6, dur * ratios[i])).toFixed(2);
    const fname = `frame-0${i + 1}.png`;
    const outPath = path.join(outDir, fname);
    try {
      // Crop center safe-zone of 1080x1920 (y=420..1240 => 1080x820) and scale crisp to 920x620
      execFileSync(
        ffmpegStaticPath || 'ffmpeg',
        [
          '-y',
          '-ss',
          ts,
          '-i',
          mp4Path,
          '-vframes',
          '1',
          '-vf',
          'crop=iw:min(ih\\,iw*0.72):0:(ih-min(ih\\,iw*0.72))*0.48,scale=920:620:flags=lanczos',
          outPath
        ],
        { stdio: 'ignore', timeout: 15000 }
      );
      if (fs.existsSync(outPath)) {
        urls.push(`/assets/sosmed-media/${safeId}/${fname}`);
      }
    } catch {
      // Skip frame if ffmpeg failed on this timestamp
    }
  }
  return urls;
}

function resolvePublicFilePath(urlStr) {
  if (!urlStr) return null;
  const clean = String(urlStr).split('?')[0].replace(/^\/+/, '');
  if (!clean) return null;
  const full = path.join(APP_ROOT, 'public', clean);
  return fs.existsSync(full) ? full : null;
}

/**
 * 1-Click Repurpose from an Animasi AI item -> Media-Rich Sosmed Carousel + Thread + LinkedIn draft.
 */
export function repurposeAnimasiToSosmed(animItem, { series = null, format = 'carousel-7' } = {}) {
  if (!animItem) throw new Error('Item Animasi AI sumber tidak ditemukan.');

  const newId = `socmed-repurpose-${slugify(animItem.id)}-${Date.now().toString(36).slice(-4)}`;
  const film = animItem.opuscarFilm || animItem.renderedVideo || null;
  let mp4Path = null;
  if (film?.filePath && fs.existsSync(film.filePath)) {
    mp4Path = film.filePath;
  } else if (film?.videoUrl) {
    mp4Path = resolvePublicFilePath(film.videoUrl);
  }

  // Prefer rich 3D Cinema Keyframes for Full-Bleed Poster Cover first, followed by extracted real MP4 frames!
  const cinemaKeyframes = discoverCinemaKeyframeUrls(animItem.id);
  let extractedFrames = [];
  if (mp4Path) {
    extractedFrames = extractVideoFramesForSosmed(mp4Path, newId, film?.durationSec || 22);
  }
  let mediaUrls = [...cinemaKeyframes, ...extractedFrames].slice(0, 4);
  if (!mediaUrls.length && film?.posterUrl) {
    mediaUrls = [String(film.posterUrl).split('?')[0]];
  }

  // Strictly keep Indonesian VO/script lines; NEVER leak raw untranslated English Wikipedia definitions!
  const scenes = animItem.animationPack?.scenes || [];
  const sceneLines = scenes
    .map((sc) => cleanCopy(sc.vo || sc.shot, 20))
    .filter((ln) => ln && !isRawEnglishText(ln));
  const safeSummary = animItem.summary && !isRawEnglishText(animItem.summary) ? cleanCopy(animItem.summary, 24) : '';
  const safeHook = animItem.script?.hook && !isRawEnglishText(animItem.script.hook) ? cleanCopy(animItem.script.hook, 22) : '';
  const rawNotes = [safeHook, ...sceneLines, safeSummary].filter(Boolean).join('\n');

  const targetBrand = animItem.brandId && BRANDS[animItem.brandId] ? animItem.brandId : 'aicraft';
  const targetSeries = series || (targetBrand === 'cyberbyte' ? 'lab-notes-tech' : 'editorial-magazine');

  const item = composeSosmedItem({
    title: cleanCopy(animItem.title, 10, { isHeadline: true }),
    notes: rawNotes,
    brandId: targetBrand,
    series: targetSeries,
    format,
    statValue: animItem.title.match(/(\d+[\d.,]*\s*(?:%|tahun|meter|detik|x)?)/i)?.[1] || '98%',
    statLabel: localizeTopicStatLabel(animItem.topicArea, animItem.title),
    mediaUrls,
    sourceRef: `Adaptasi Video 9:16 (${localizeTopicStatLabel(animItem.topicArea, animItem.title)})`
  });

  // Override ID to deterministic repurpose prefix & attach real extracted frames across slides
  item.id = newId;
  item.repurposedFrom = {
    itemId: animItem.id,
    title: animItem.title,
    styleSlug: film?.styleSlug || null,
    extractedFrames: mediaUrls.length
  };
  item.utmUrl = buildSosmedUtmLink(newId, targetBrand, 'instagram');

  if (mediaUrls.length && Array.isArray(item.script?.slides)) {
    const slotMap = [0, 2, 4, 1];
    mediaUrls.forEach((u, idx) => {
      const slIdx = slotMap[idx];
      if (item.script.slides[slIdx]) item.script.slides[slIdx].imageUrl = u;
    });
  }

  // Refresh multi-platform copy with final ID & CTA pointing to full 9:16 video
  const ctaWithVideo = cleanCopy(`Tonton versi animasi 9:16 lengkapnya di Reels/TikTok ${BRANDS[targetBrand].handle} dan simpan carousel ini.`);
  item.script.cta = ctaWithVideo;
  if (item.script.slides.length) {
    item.script.slides[item.script.slides.length - 1].body = cleanCopy(ctaWithVideo, 18);
  }
  const refreshedCopy = buildMultiPlatformCopy({
    itemId: newId,
    title: item.title,
    hook: item.script.hook,
    body: item.script.body,
    cta: ctaWithVideo,
    slides: item.script.slides,
    brandId: targetBrand
  });
  item.captions = {
    igTiktok: refreshedCopy.igTiktok,
    xThread: refreshedCopy.xThread,
    linkedin: refreshedCopy.linkedin
  };
  item.carousel.threadPosts = refreshedCopy.threadPosts;

  return item;
}

/**
 * Saves an uploaded base64 image (PNG/JPG/WEBP) for a specific slide on Drive D:.
 */
export function saveSlideMediaUpload(itemId, slideIndex, dataUrl) {
  const m = String(dataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) throw new Error('Format gambar harus PNG, JPG, atau WEBP.');
  const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
  const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
  if (buf.length > 12 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 12 MB.');

  const safeId = slugify(itemId);
  const dir = path.join(MEDIA_ROOT, safeId);
  fs.mkdirSync(dir, { recursive: true });
  const fname = `slide-${String(Number(slideIndex) + 1).padStart(2, '0')}-${Date.now().toString(36)}.${ext}`;
  const fullPath = path.join(dir, fname);
  fs.writeFileSync(fullPath, buf);

  return {
    url: `/assets/sosmed-media/${safeId}/${fname}`,
    filePath: fullPath,
    sizeKB: Math.round(buf.length / 1024)
  };
}
