import crypto from 'node:crypto';

export const CREATIVE_BRIEF_SCHEMA_VERSION = '1.0.0';

export const CONTENT_PILLARS = [
  'General Knowledge & Curiosity',
  'Science & Technology',
  'Artificial Intelligence',
  'History & Civilization',
  'Ecology & Environment',
  'Agriculture & Innovation',
  'Architecture & Engineering',
  'Culture & Society',
  'Educational Discoveries',
  'Cybersecurity and Digital Safety'
];

export const ALLOWED_ASPECT_RATIOS = ['9:16', '16:9', '1:1'];

export const REQUIRED_BRIEF_FIELDS = [
  'schema_version',
  'job_id',
  'source_department',
  'target_department',
  'topic',
  'content_pillar',
  'title',
  'content_type',
  'target_audience',
  'platform',
  'language',
  'duration',
  'hook',
  'storyline',
  'script',
  'visual_style',
  'aspect_ratio',
  'voiceover',
  'subtitles',
  'sources',
  'research_score',
  'validation_status',
  'created_at'
];

export function normalizeTopicKey(topic) {
  return String(topic || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeTopicHash(topic) {
  const norm = normalizeTopicKey(topic);
  return crypto.createHash('sha256').update(norm || 'empty').digest('hex').slice(0, 16);
}

function isValidHttpUrl(str) {
  try {
    const u = new URL(String(str || '').trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidIsoDateLike(str) {
  if (!str) return false;
  const s = String(str).trim();
  return /^\d{4}-\d{2}-\d{2}/.test(s) && !Number.isNaN(Date.parse(s));
}

/**
 * Strictly validates a versioned Creative Brief JSON contract before inter-department handoff.
 */
export function validateCreativeBrief(raw) {
  const errors = [];
  const warnings = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Creative Brief harus berupa objek JSON valid.'], warnings, normalized: null, topicHash: null, sourceCheck: { verified: false, validSourceCount: 0, datedSourceCount: 0 } };
  }

  for (const field of REQUIRED_BRIEF_FIELDS) {
    const v = raw[field];
    if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) {
      errors.push(`Field wajib "${field}" kosong atau tidak ditemukan.`);
    }
  }

  if (raw.schema_version && String(raw.schema_version) !== CREATIVE_BRIEF_SCHEMA_VERSION) {
    errors.push(`schema_version "${raw.schema_version}" tidak didukung (harus "${CREATIVE_BRIEF_SCHEMA_VERSION}").`);
  }

  if (raw.content_pillar && !CONTENT_PILLARS.includes(raw.content_pillar)) {
    warnings.push(`content_pillar "${raw.content_pillar}" di luar 10 pilar standar; disarankan pakai daftar pilar resmi.`);
  }

  if (raw.aspect_ratio && !ALLOWED_ASPECT_RATIOS.includes(raw.aspect_ratio)) {
    errors.push(`aspect_ratio "${raw.aspect_ratio}" tidak valid (pilih: ${ALLOWED_ASPECT_RATIOS.join(', ')}).`);
  }

  const durNum = typeof raw.duration === 'number' ? raw.duration : Number(String(raw.duration || '').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(durNum) || durNum < 10 || durNum > 300) {
    errors.push(`duration harus bernilai 10–300 detik (terbaca: ${raw.duration}).`);
  }

  if (!Array.isArray(raw.storyline) || raw.storyline.length < 2) {
    errors.push('storyline harus berupa array minimal 2 ketukan alur cerita.');
  }

  const scriptArr = Array.isArray(raw.script) ? raw.script : (Array.isArray(raw.script?.scenes) ? raw.script.scenes : null);
  if (!scriptArr || scriptArr.length < 2) {
    errors.push('script harus berisi minimal 2 adegan terstruktur (masing-masing dengan vo & shot).');
  } else {
    scriptArr.forEach((sc, idx) => {
      if (!sc || typeof sc !== 'object' || !String(sc.vo || '').trim()) {
        errors.push(`script[${idx}] wajib memiliki teks narasi "vo".`);
      }
    });
  }

  if (typeof raw.research_score !== 'number' || raw.research_score < 0 || raw.research_score > 100) {
    errors.push('research_score harus angka 0–100.');
  }

  // Strict source inspection
  let validSourceCount = 0;
  let datedSourceCount = 0;
  if (!Array.isArray(raw.sources) || raw.sources.length === 0) {
    errors.push('sources wajib berupa array minimal 1 sumber primer ber-URL valid.');
  } else {
    raw.sources.forEach((src, i) => {
      if (!src || typeof src !== 'object') {
        errors.push(`sources[${i}] harus berupa objek { title, url, published_at }.`);
        return;
      }
      if (!isValidHttpUrl(src.url)) {
        errors.push(`sources[${i}].url bukan URL HTTP(S) valid: "${src.url || ''}".`);
      } else {
        validSourceCount++;
      }
      if (isValidIsoDateLike(src.published_at || src.date)) {
        datedSourceCount++;
      } else {
        warnings.push(`sources[${i}] tidak memiliki tanggal publikasi ISO (YYYY-MM-DD).`);
      }
    });
  }

  const sourceVerified = validSourceCount >= 1 && datedSourceCount >= 1;
  const topicHash = computeTopicHash(raw.topic || raw.title || '');

  const normalized = errors.length === 0
    ? {
        ...raw,
        schema_version: CREATIVE_BRIEF_SCHEMA_VERSION,
        duration: durNum,
        script: scriptArr,
        topic_hash: topicHash,
        validation_status: sourceVerified ? (raw.validation_status || 'PASSED') : 'NEEDS_SOURCE_VERIFICATION',
        created_at: isValidIsoDateLike(raw.created_at) ? raw.created_at : new Date().toISOString()
      }
    : null;

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    normalized,
    topicHash,
    sourceCheck: {
      verified: sourceVerified,
      validSourceCount,
      datedSourceCount
    }
  };
}

export function buildCreativeBriefTemplate(fields = {}) {
  return {
    schema_version: CREATIVE_BRIEF_SCHEMA_VERSION,
    job_id: fields.job_id || `job-brief-${Date.now().toString(36)}`,
    source_department: fields.source_department || 'hq-strategy',
    target_department: fields.target_department || 'divisi-animasi-ai',
    topic: fields.topic || '',
    content_pillar: fields.content_pillar || 'General Knowledge & Curiosity',
    title: fields.title || '',
    content_type: fields.content_type || 'short_explainer_video',
    target_audience: fields.target_audience || 'Audiens umum Indonesia (16–35) penyuka fakta pengetahuan & sains visual',
    platform: fields.platform || 'TikTok + Instagram Reels + YouTube Shorts',
    language: fields.language || 'id',
    duration: fields.duration || 45,
    hook: fields.hook || '',
    storyline: fields.storyline || [],
    script: fields.script || [],
    visual_style: fields.visual_style || 'iso-infographic',
    aspect_ratio: fields.aspect_ratio || '9:16',
    voiceover: fields.voiceover || { voice: 'id-ID-ArdiNeural', rate: '+6%', required: true },
    subtitles: fields.subtitles || { enabled: true, safe_zone: true, format: 'srt+karaoke' },
    sources: fields.sources || [],
    research_score: typeof fields.research_score === 'number' ? fields.research_score : 0,
    validation_status: fields.validation_status || 'PENDING',
    created_at: fields.created_at || new Date().toISOString(),
    ...(fields.summary ? { summary: fields.summary } : {}),
    ...(Array.isArray(fields.claims) ? { claims: fields.claims } : {})
  };
}
