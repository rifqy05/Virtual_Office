import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

export const MAX_REDIRECT_HOPS = 3;
export const MAX_RESPONSE_BYTES = 512 * 1024; // 512 KB hard cap
export const DEFAULT_TIMEOUT_MS = 8000;

/**
 * Strict Anti-SSRF IPv4 / IPv6 classifier.
 * Blocks loopback, RFC1918 private, CGNAT, link-local, cloud metadata, multicast, ULA, and IPv4-mapped IPv6.
 */
export function isPrivateOrBlockedIp(rawIp) {
  const ip = String(rawIp || '').trim().toLowerCase();
  if (!ip) return true;

  // Strip IPv6 zone index if present (e.g., fe80::1%eth0)
  const cleanIp = ip.split('%')[0];

  if (net.isIPv4(cleanIp)) {
    const p = cleanIp.split('.').map(Number);
    if (p.length !== 4 || p.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    if (p[0] === 0) return true; // 0.0.0.0/8
    if (p[0] === 10) return true; // 10.0.0.0/8
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true; // 100.64.0.0/10 CGNAT
    if (p[0] === 127) return true; // 127.0.0.0/8 loopback
    if (p[0] === 169 && p[1] === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true; // 172.16.0.0/12
    if (p[0] === 192 && p[1] === 0 && p[2] === 0) return true; // 192.0.0.0/24 IETF protocol
    if (p[0] === 192 && p[1] === 0 && p[2] === 2) return true; // 192.0.2.0/24 TEST-NET-1
    if (p[0] === 192 && p[1] === 168) return true; // 192.168.0.0/16
    if (p[0] === 198 && (p[1] === 18 || p[1] === 19)) return true; // 198.18.0.0/15 benchmark
    if (p[0] === 198 && p[1] === 51 && p[2] === 100) return true; // TEST-NET-2
    if (p[0] === 203 && p[1] === 0 && p[2] === 113) return true; // TEST-NET-3
    if (p[0] >= 224) return true; // multicast & reserved
    return false;
  }

  if (net.isIPv6(cleanIp)) {
    // Check IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    const v4MappedDotted = cleanIp.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (v4MappedDotted) return isPrivateOrBlockedIp(v4MappedDotted[1]);
    const v4MappedHex = cleanIp.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (v4MappedHex) {
      const hi = parseInt(v4MappedHex[1], 16);
      const lo = parseInt(v4MappedHex[2], 16);
      const dotted = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
      return isPrivateOrBlockedIp(dotted);
    }

    if (cleanIp === '::' || cleanIp === '::1') return true;
    const firstHextet = cleanIp.split(':')[0] || '0';
    const firstVal = parseInt(firstHextet, 16);
    if (!Number.isNaN(firstVal)) {
      if ((firstVal & 0xfe00) === 0xfc00) return true; // fc00::/7 Unique Local Address
      if ((firstVal & 0xffc0) === 0xfe80) return true; // fe80::/10 Link-Local
      if ((firstVal & 0xff00) === 0xff00) return true; // ff00::/8 Multicast
    }
    if (cleanIp.startsWith('2001:db8:') || cleanIp.startsWith('64:ff9b:')) return true;
    return false;
  }

  return true;
}

export function isBlockedHostname(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (net.isIP(h) && isPrivateOrBlockedIp(h)) return true;
  return false;
}

export function parseAndNormalizePublicUrl(rawInput) {
  const cleaned = String(rawInput || '').trim();
  if (!cleaned) throw new Error('Masukkan domain atau URL HTTPS target yang berizin.');
  const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  let parsed;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new Error('Format URL tidak valid. Contoh: https://example.com');
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Diblokir: hanya skema http/https publik yang diizinkan.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Diblokir: URL dengan kredensial (user:pass@host) tidak diizinkan.');
  }
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (isBlockedHostname(hostname)) {
    throw new Error(`Diblokir proteksi anti-SSRF: host "${hostname}" termasuk alamat lokal/privat.`);
  }
  return { parsed, hostname };
}

/**
 * Resolves DNS via lookupFn (default node:dns/promises.lookup) and verifies EVERY returned IP is public.
 * Prevents DNS rebinding when combined with pinned socket connection.
 */
export async function resolveAndValidateHost(hostname, { lookupFn = null } = {}) {
  const cleanHost = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (isBlockedHostname(cleanHost)) {
    throw new Error(`Diblokir proteksi anti-SSRF: "${cleanHost}" tidak diizinkan.`);
  }

  if (net.isIP(cleanHost)) {
    if (isPrivateOrBlockedIp(cleanHost)) {
      throw new Error(`Diblokir proteksi anti-SSRF: IP "${cleanHost}" termasuk jaringan privat/metadata.`);
    }
    return {
      hostname: cleanHost,
      ips: [cleanHost],
      pinnedIp: cleanHost,
      family: net.isIPv6(cleanHost) ? 6 : 4
    };
  }

  const doLookup = lookupFn || ((host) => dns.lookup(host, { all: true }));
  let records;
  try {
    records = await doLookup(cleanHost);
  } catch {
    throw new Error(`DNS gagal untuk domain "${cleanHost}".`);
  }

  const normalized = (Array.isArray(records) ? records : [records])
    .map((r) => (typeof r === 'string' ? { address: r, family: net.isIPv6(r) ? 6 : 4 } : r))
    .filter((r) => r && r.address);

  if (!normalized.length) {
    throw new Error(`Domain "${cleanHost}" tidak memiliki alamat IP publik.`);
  }

  for (const rec of normalized) {
    if (isPrivateOrBlockedIp(rec.address)) {
      throw new Error(
        `Diblokir proteksi anti-SSRF: domain "${cleanHost}" me-resolve ke IP privat/internal (${rec.address}).`
      );
    }
  }

  const preferred = normalized.find((r) => r.family === 4) || normalized[0];
  return {
    hostname: cleanHost,
    ips: normalized.map((r) => r.address),
    pinnedIp: preferred.address,
    family: preferred.family || (net.isIPv6(preferred.address) ? 6 : 4)
  };
}

/**
 * Detects 403, 429, WAF blocks, or browser/bot challenges that make passive header grading unreliable.
 */
export function detectWafOrChallenge({ statusCode, headers = {}, bodySnippet = '' }) {
  const code = Number(statusCode) || 0;
  const getH = (k) => {
    const val = headers[k.toLowerCase()];
    return Array.isArray(val) ? val.join('; ') : String(val || '');
  };
  const bodyLow = String(bodySnippet || '').toLowerCase();
  const serverLow = getH('server').toLowerCase();

  if (code === 429) {
    return { blocked: true, reason: 'HTTP 429 Too Many Requests (rate limit aktif pada target).' };
  }
  if (getH('cf-mitigated').toLowerCase().includes('challenge')) {
    return { blocked: true, reason: 'Cloudflare Challenge terdeteksi (cf-mitigated: challenge).' };
  }
  if (getH('x-datadome') || getH('x-dd-b') || bodyLow.includes('geo.captcha-delivery.com')) {
    return { blocked: true, reason: 'DataDome WAF / Bot Challenge terdeteksi.' };
  }
  if (getH('x-px') || bodyLow.includes('perimeterx') || bodyLow.includes('human challenge')) {
    return { blocked: true, reason: 'PerimeterX / HUMAN Challenge terdeteksi.' };
  }
  if (getH('x-sucuri-id') && (code === 403 || bodyLow.includes('sucuri'))) {
    return { blocked: true, reason: 'Sucuri WAF memblokir permintaan.' };
  }
  if (
    bodyLow.includes('just a moment...') ||
    bodyLow.includes('cdn-cgi/challenge-platform') ||
    bodyLow.includes('attention required! | cloudflare') ||
    bodyLow.includes('cf-browser-verification')
  ) {
    return { blocked: true, reason: 'Halaman challenge Cloudflare terdeteksi.' };
  }
  if (
    bodyLow.includes('incapsula incident') ||
    bodyLow.includes('_incapsula_resource') ||
    bodyLow.includes('request unsuccessful. incapsula')
  ) {
    return { blocked: true, reason: 'Imperva / Incapsula WAF challenge terdeteksi.' };
  }
  if (code === 403) {
    const wafHint = serverLow.includes('cloudflare')
      ? 'Cloudflare'
      : serverLow.includes('akamai')
      ? 'Akamai'
      : serverLow.includes('aws') || getH('x-amzn-errortype')
      ? 'AWS WAF'
      : 'server/WAF';
    return { blocked: true, reason: `HTTP 403 Forbidden (${wafHint} menolak permintaan; halaman error tidak merepresentasikan konfigurasi aplikasi).` };
  }
  if (
    code === 503 &&
    (bodyLow.includes('checking your browser') || bodyLow.includes('ddos protection') || bodyLow.includes('captcha') || serverLow.includes('cloudflare'))
  ) {
    return { blocked: true, reason: 'HTTP 503 Challenge / proteksi anti-bot terdeteksi.' };
  }
  return { blocked: false, reason: null };
}

function defaultPinnedTransport({ parsed, pinnedIp, family, timeoutMs, maxBytes, userAgent }) {
  return new Promise((resolve, reject) => {
    const isHttps = parsed.protocol === 'https:';
    const mod = isHttps ? https : http;
    const port = parsed.port ? Number(parsed.port) : isHttps ? 443 : 80;
    const pathWithQuery = `${parsed.pathname || '/'}${parsed.search || ''}`;

    const opts = {
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port,
      path: pathWithQuery,
      method: 'GET',
      timeout: timeoutMs,
      headers: {
        Host: parsed.host,
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
        'Accept-Encoding': 'identity'
      },
      // Pin socket connection strictly to the already-validated public IP (anti-DNS-rebinding!)
      lookup: (_host, lookupOpts, cb) => {
        const callback = typeof lookupOpts === 'function' ? lookupOpts : cb;
        if (lookupOpts && typeof lookupOpts === 'object' && lookupOpts.all) {
          callback(null, [{ address: pinnedIp, family }]);
        } else {
          callback(null, pinnedIp, family);
        }
      },
      ...(isHttps ? { servername: parsed.hostname } : {})
    };

    const req = mod.request(opts, (res) => {
      const chunks = [];
      let totalBytes = 0;
      let truncated = false;
      let settled = false;

      const finish = () => {
        if (settled) return;
        settled = true;
        const bodyBuf = Buffer.concat(chunks);
        const rawHeaders = {};
        for (const [k, v] of Object.entries(res.headers || {})) {
          rawHeaders[k.toLowerCase()] = v;
        }
        const setCookie = Array.isArray(res.headers['set-cookie'])
          ? res.headers['set-cookie']
          : res.headers['set-cookie']
          ? [res.headers['set-cookie']]
          : [];
        resolve({
          statusCode: res.statusCode || 0,
          headers: rawHeaders,
          setCookie,
          bodySnippet: bodyBuf.subarray(0, 16384).toString('utf8'),
          bytesRead: totalBytes,
          truncated
        });
      };

      res.on('data', (chunk) => {
        totalBytes += chunk.length;
        if (totalBytes > maxBytes) {
          truncated = true;
          res.destroy();
          finish();
          return;
        }
        // Only buffer up to 16 KB for passive WAF/challenge signature check
        if (chunks.reduce((acc, b) => acc + b.length, 0) < 16384) {
          chunks.push(chunk);
        }
      });
      res.on('end', finish);
      res.on('close', finish);
      res.on('error', (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error(`Timeout menghubungi ${parsed.hostname} (${timeoutMs} ms).`));
    });
    req.on('error', reject);
    req.end();
  });
}

/**
 * Single passive browser-equivalent HTTP GET with:
 * - Server-side Scope Guard on initial host AND every redirect hop
 * - DNS resolve + Anti-SSRF IP validation + pinned IP socket connect (anti-DNS-rebinding)
 * - Manual bounded redirects (max 3)
 * - Hard response size limit (512 KB) & timeout (8s)
 */
export async function safePassiveGet(
  rawUrl,
  {
    scopeValidator,
    lookupFn = null,
    transportFn = null,
    maxRedirects = MAX_REDIRECT_HOPS,
    maxBytes = MAX_RESPONSE_BYTES,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AI-Studio-HQ-Passive-Audit/2.0'
  } = {}
) {
  if (typeof scopeValidator !== 'function') {
    throw new Error('Guardrail error: scopeValidator wajib disediakan oleh server.');
  }

  let currentUrl = rawUrl;
  const redirectChain = [];
  const allResolvedIps = new Set();
  const doTransport = transportFn || defaultPinnedTransport;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const { parsed, hostname } = parseAndNormalizePublicUrl(currentUrl);

    // 1. Enforce Scope Guard on EVERY hop before touching DNS or network
    const scopeCheck = await scopeValidator(hostname, { hop, url: parsed.toString() });
    if (!scopeCheck || !scopeCheck.allowed) {
      const err = new Error(scopeCheck?.reason || `Diblokir Scope Guard: "${hostname}" di luar cakupan izin.`);
      err.code = 'SCOPE_DENIED';
      err.scopeCheck = scopeCheck || { allowed: false, status: 'DENIED' };
      err.hostname = hostname;
      throw err;
    }

    // 2. Resolve DNS & verify ALL returned IPs are public (blocks private/loopback/metadata)
    const dnsInfo = await resolveAndValidateHost(hostname, { lookupFn });
    for (const ip of dnsInfo.ips) allResolvedIps.add(ip);

    // 3. Connect pinned to validated IP (zero DNS rebinding window)
    const resp = await doTransport({
      parsed,
      pinnedIp: dnsInfo.pinnedIp,
      family: dnsInfo.family,
      timeoutMs,
      maxBytes,
      userAgent
    });

    const isRedirect = [301, 302, 303, 307, 308].includes(resp.statusCode) && resp.headers.location;
    if (isRedirect) {
      if (hop >= maxRedirects) {
        const err = new Error(`Diblokir: jumlah redirect melebihi batas maksimum (${maxRedirects} hop).`);
        err.code = 'TOO_MANY_REDIRECTS';
        throw err;
      }
      const nextUrl = new URL(String(resp.headers.location), parsed).toString();
      redirectChain.push({ from: parsed.toString(), to: nextUrl, status: resp.statusCode });
      currentUrl = nextUrl;
      continue;
    }

    const waf = detectWafOrChallenge({
      statusCode: resp.statusCode,
      headers: resp.headers,
      bodySnippet: resp.bodySnippet
    });

    return {
      initialUrl: rawUrl,
      finalUrl: parsed.toString(),
      hostname,
      isHttps: parsed.protocol === 'https:',
      resolvedIps: [...allResolvedIps],
      pinnedIp: dnsInfo.pinnedIp,
      redirectChain,
      scopeCheck,
      statusCode: resp.statusCode,
      headers: resp.headers,
      setCookie: resp.setCookie || (Array.isArray(resp.headers?.['set-cookie']) ? resp.headers['set-cookie'] : resp.headers?.['set-cookie'] ? [resp.headers['set-cookie']] : []),
      bodySnippet: resp.bodySnippet || '',
      bytesRead: resp.bytesRead || 0,
      truncated: Boolean(resp.truncated),
      waf
    };
  }

  throw new Error(`Diblokir: jumlah redirect melebihi batas maksimum (${maxRedirects} hop).`);
}
