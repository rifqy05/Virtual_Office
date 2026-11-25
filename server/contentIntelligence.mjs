import { CONTENT_PILLARS, computeTopicHash, normalizeTopicKey } from './creativeBrief.mjs';

export const DEFAULT_SCORING_CONFIG = {
  weights: {
    sourceReliability: 20,
    factualVerification: 20,
    topicRelevance: 15,
    originality: 15,
    educationalValue: 10,
    audienceInterest: 10,
    productionFeasibility: 10
  },
  thresholds: {
    autoProduceMin: 80,
    reviewMin: 60
  },
  trustedDomains: [
    'wikipedia.org',
    'nature.com',
    'science.org',
    'mit.edu',
    'harvard.edu',
    'stanford.edu',
    'nasa.gov',
    'noaa.gov',
    'unesco.org',
    'who.int',
    'nist.gov',
    'owasp.org',
    'cisa.gov',
    'nvd.nist.gov',
    'arxiv.org',
    'openalex.org',
    'bbc.com',
    'reuters.com',
    'smithsonianmag.com',
    'nationalgeographic.com',
    'kemdikbud.go.id',
    'brin.go.id'
  ]
};

function extractDomain(urlStr) {
  try {
    return new URL(String(urlStr || '').trim()).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function isIsoDateValid(s) {
  return Boolean(s && /^\d{4}-\d{2}-\d{2}/.test(String(s).trim()) && !Number.isNaN(Date.parse(String(s))));
}

/**
 * Deterministic Content Intelligence Evaluator (0-100).
 * CRITICAL RULE (Charter V2 §4):
 *   A high numerical score MUST NEVER override failed source verification or active duplication!
 */
export function evaluateContentIntelligence(candidate, { existingTopics = [], config = DEFAULT_SCORING_CONFIG } = {}) {
  const cfg = {
    weights: { ...DEFAULT_SCORING_CONFIG.weights, ...(config?.weights || {}) },
    thresholds: { ...DEFAULT_SCORING_CONFIG.thresholds, ...(config?.thresholds || {}) },
    trustedDomains: config?.trustedDomains || DEFAULT_SCORING_CONFIG.trustedDomains
  };

  const sources = Array.isArray(candidate?.sources) ? candidate.sources : [];
  const validSources = sources.filter((s) => {
    const d = extractDomain(s?.url);
    return Boolean(d);
  });
  const datedSources = validSources.filter((s) => isIsoDateValid(s?.published_at || s?.date));
  const trustedSources = validSources.filter((s) => {
    const dom = extractDomain(s.url);
    return cfg.trustedDomains.some((td) => dom === td || dom.endsWith(`.${td}`));
  });

  // 1. Source Reliability (0..20)
  let sourceReliability = 0;
  if (validSources.length > 0) {
    sourceReliability += Math.min(8, validSources.length * 4);
    sourceReliability += Math.min(8, trustedSources.length * 5);
    sourceReliability += Math.min(4, datedSources.length * 2);
  }
  sourceReliability = Math.min(cfg.weights.sourceReliability, sourceReliability);

  // 2. Factual Verification (0..20)
  const claims = Array.isArray(candidate?.claims) ? candidate.claims : [];
  const unverifiedCritical = candidate?.unverifiedCriticalClaims === true ||
    claims.some((c) => c?.critical && c?.verified === false);
  const explicitFailed = candidate?.sourceVerified === false || candidate?.factualVerificationPassed === false;

  let factualVerification = 0;
  if (!explicitFailed && !unverifiedCritical && validSources.length >= 1 && datedSources.length >= 1) {
    if (claims.length > 0) {
      const verifiedRatio = claims.filter((c) => c?.verified !== false).length / claims.length;
      factualVerification = Math.round(cfg.weights.factualVerification * verifiedRatio);
    } else {
      factualVerification = validSources.length >= 2 ? cfg.weights.factualVerification : Math.round(cfg.weights.factualVerification * 0.85);
    }
  }

  // Hard verification status (non-overridable!)
  const sourceVerified = !explicitFailed && !unverifiedCritical && validSources.length >= 1 && datedSources.length >= 1;

  // 3. Topic Relevance across the 10 HQ Pillars (0..15)
  const pillarValid = CONTENT_PILLARS.includes(candidate?.content_pillar);
  const topicRelevance = pillarValid ? cfg.weights.topicRelevance : Math.round(cfg.weights.topicRelevance * 0.6);

  // 4. Originality & Anti-Duplicate Detection (0..15)
  const normTopic = normalizeTopicKey(candidate?.topic || candidate?.title || '');
  const topicHash = computeTopicHash(normTopic);
  const normTokens = new Set(normTopic.split(' ').filter((w) => w.length >= 4));

  let isDuplicate = false;
  let duplicateOf = null;
  for (const ex of existingTopics) {
    const exHash = ex?.topic_hash || computeTopicHash(ex?.topic || ex?.title || ex || '');
    if (exHash && exHash === topicHash) {
      isDuplicate = true;
      duplicateOf = ex?.topic || ex?.title || String(ex);
      break;
    }
    const exNorm = normalizeTopicKey(ex?.topic || ex?.title || ex || '');
    const exTokens = new Set(exNorm.split(' ').filter((w) => w.length >= 4));
    if (normTokens.size >= 3 && exTokens.size >= 3) {
      let overlap = 0;
      for (const tok of normTokens) if (exTokens.has(tok)) overlap++;
      const jaccard = overlap / (normTokens.size + exTokens.size - overlap);
      if (jaccard >= 0.72) {
        isDuplicate = true;
        duplicateOf = ex?.topic || ex?.title || String(ex);
        break;
      }
    }
  }
  const originality = isDuplicate ? 0 : cfg.weights.originality;

  // 5. Educational Value (0..10)
  const summaryLen = String(candidate?.summary || candidate?.body || '').trim().length;
  const hasMechanism = Array.isArray(candidate?.storyline) && candidate.storyline.length >= 3;
  const educationalValue = Math.min(
    cfg.weights.educationalValue,
    (summaryLen >= 60 ? 5 : 2) + (hasMechanism ? 5 : 2)
  );

  // 6. Audience Interest / Hook Strength (0..10)
  const hookText = String(candidate?.hook || '').trim();
  const hasNumberOrContrast = /\d|kenapa|rahasia|ternyata|tapi|tanpa|bukan|justru|fakta|paradoks/i.test(hookText);
  const hookConcise = hookText.length >= 20 && hookText.length <= 180;
  const audienceInterest = Math.min(
    cfg.weights.audienceInterest,
    (hookConcise ? 5 : 2) + (hasNumberOrContrast ? 5 : 2)
  );

  // 7. Production Feasibility (0..10)
  const scenes = Array.isArray(candidate?.script) ? candidate.script : [];
  const hasVisualStyle = Boolean(String(candidate?.visual_style || '').trim());
  const durationOk = Number(candidate?.duration || 0) >= 20 && Number(candidate?.duration || 0) <= 90;
  const productionFeasibility = Math.min(
    cfg.weights.productionFeasibility,
    (scenes.length >= 3 ? 4 : scenes.length >= 2 ? 2 : 0) + (hasVisualStyle ? 3 : 0) + (durationOk ? 3 : 1)
  );

  const totalScore = Math.max(
    0,
    Math.min(
      100,
      sourceReliability +
        factualVerification +
        topicRelevance +
        originality +
        educationalValue +
        audienceInterest +
        productionFeasibility
    )
  );

  const blockReasons = [];
  if (!sourceVerified) {
    blockReasons.push('FAILED_SOURCE_VERIFICATION: Wajib memiliki minimal 1 URL sumber primer valid dengan tanggal publikasi & nol klaim kritis tak terverifikasi.');
  }
  if (isDuplicate) {
    blockReasons.push(`DUPLICATE_TOPIC: Topik terlalu mirip atau sama dengan "${duplicateOf}".`);
  }

  let decision = 'ARCHIVED';
  if (isDuplicate) {
    decision = 'REJECTED_DUPLICATE';
  } else if (totalScore >= cfg.thresholds.autoProduceMin && sourceVerified) {
    decision = 'AUTO_PRODUCE';
  } else if (totalScore >= cfg.thresholds.reviewMin || (totalScore >= cfg.thresholds.autoProduceMin && !sourceVerified)) {
    decision = 'NEEDS_REVIEW';
  } else {
    decision = 'ARCHIVED';
  }

  return {
    score: totalScore,
    decision,
    eligibleForAutoProduction: decision === 'AUTO_PRODUCE',
    sourceVerified,
    isDuplicate,
    duplicateOf,
    topicHash,
    blockReasons,
    breakdown: {
      sourceReliability,
      factualVerification,
      topicRelevance,
      originality,
      educationalValue,
      audienceInterest,
      productionFeasibility
    },
    thresholdsUsed: cfg.thresholds,
    evaluatedAt: new Date().toISOString()
  };
}
