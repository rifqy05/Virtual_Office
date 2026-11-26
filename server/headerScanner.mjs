import { safePassiveGet } from './safeHttpClient.mjs';

export const REQUIRED_HEADERS = [
  {
    key: 'strict-transport-security',
    label: 'Strict-Transport-Security (HSTS)',
    weight: 20,
    risk: 'Koneksi pengunjung berisiko di-downgrade ke HTTP di jaringan tidak tepercaya.',
    fix: 'Strict-Transport-Security: max-age=31536000; includeSubDomains'
  },
  {
    key: 'content-security-policy',
    label: 'Content-Security-Policy (CSP)',
    weight: 25,
    risk: 'Permukaan serangan XSS dan injeksi skrip pihak ketiga jauh lebih luas.',
    fix: "Content-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'self'"
  },
  {
    key: 'x-frame-options',
    label: 'X-Frame-Options',
    weight: 15,
    risk: 'Halaman berpotensi disematkan ke iframe berbahaya (Clickjacking).',
    fix: 'X-Frame-Options: SAMEORIGIN'
  },
  {
    key: 'x-content-type-options',
    label: 'X-Content-Type-Options',
    weight: 15,
    risk: 'Browser bisa salah menafsirkan tipe MIME file yang diunggah.',
    fix: 'X-Content-Type-Options: nosniff'
  },
  {
    key: 'referrer-policy',
    label: 'Referrer-Policy',
    weight: 15,
    risk: 'URL sensitif atau parameter query dapat bocor ke situs eksternal.',
    fix: 'Referrer-Policy: strict-origin-when-cross-origin'
  },
  {
    key: 'permissions-policy',
    label: 'Permissions-Policy',
    weight: 10,
    risk: 'Akses fitur sensitif browser (kamera, mikrofon, lokasi) tidak dibatasi eksplisit.',
    fix: 'Permissions-Policy: camera=(), microphone=(), geolocation=()'
  }
];

export function computeGrade(score) {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 55) return 'C';
  if (score >= 35) return 'D';
  return 'F';
}

function getHeaderStr(headers, key) {
  const val = headers?.[key.toLowerCase()];
  if (Array.isArray(val)) return val.join(', ');
  return val ? String(val) : null;
}

/**
 * Evaluates a completed passive HTTP response (already fetched through safePassiveGet).
 * Returns "tidak dapat dinilai" (assessable: false, grade: null, score: null) on 403/429/WAF/challenge!
 */
export function evaluatePassiveHeadersResponse(httpResult) {
  const {
    initialUrl,
    finalUrl,
    hostname,
    isHttps,
    statusCode,
    headers,
    resolvedIps,
    redirectChain,
    scopeCheck,
    waf
  } = httpResult;

  if (waf?.blocked) {
    return {
      target: initialUrl,
      hostname,
      finalUrl,
      httpStatus: statusCode,
      isHttps,
      resolvedIps,
      redirectChain,
      scopeCheck,
      assessable: false,
      assessmentStatus: 'tidak dapat dinilai',
      assessmentReason: waf.reason,
      score: null,
      grade: null,
      exposedServer: getHeaderStr(headers, 'server'),
      checks: [],
      missingCount: null,
      nginxSnippet: '# Respons diblokir WAF / 403 / 429 / Challenge — header aplikasi tidak dapat dinilai secara valid.',
      scannedAt: new Date().toISOString()
    };
  }

  let score = 0;
  const checks = REQUIRED_HEADERS.map((h) => {
    const val = getHeaderStr(headers, h.key);
    const present = Boolean(val && val.trim());
    if (present) score += h.weight;
    return {
      key: h.key,
      label: h.label,
      present,
      value: present ? val.slice(0, 140) : null,
      weight: h.weight,
      risk: h.risk,
      fix: h.fix
    };
  });

  const exposedServer = getHeaderStr(headers, 'x-powered-by') || getHeaderStr(headers, 'server') || null;
  if (exposedServer && /\d/.test(exposedServer)) {
    score = Math.max(0, score - 5);
  }

  const grade = computeGrade(score);
  const missing = checks.filter((c) => !c.present);
  const nginxSnippet = missing.map((m) => `add_header ${m.fix} always;`).join('\n');

  return {
    target: initialUrl,
    hostname,
    finalUrl,
    httpStatus: statusCode,
    isHttps,
    resolvedIps,
    redirectChain,
    scopeCheck,
    assessable: true,
    assessmentStatus: 'dinilai',
    assessmentReason: null,
    score,
    grade,
    exposedServer,
    checks,
    missingCount: missing.length,
    nginxSnippet: nginxSnippet || '# Semua 6 security header utama sudah aktif.',
    scannedAt: new Date().toISOString()
  };
}

/**
 * Passive HTTP security header check routed strictly through safePassiveGet.
 * Caller MUST supply a server-side scopeValidator (no unscoped requests allowed).
 */
export async function scanPublicSecurityHeaders(
  rawInput,
  { scopeValidator, lookupFn = null, transportFn = null, maxRedirects, maxBytes, timeoutMs } = {}
) {
  const httpResult = await safePassiveGet(rawInput, {
    scopeValidator,
    lookupFn,
    transportFn,
    maxRedirects,
    maxBytes,
    timeoutMs
  });
  return {
    report: evaluatePassiveHeadersResponse(httpResult),
    httpResult
  };
}
