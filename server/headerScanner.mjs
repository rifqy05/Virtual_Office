import dns from 'node:dns/promises';
import net from 'node:net';

// Strict SSRF protection: reject private, loopback, link-local, and cloud metadata IPs
function isPrivateOrBlockedIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const p = ip.split('.').map(Number);
    if (p[0] === 10) return true;
    if (p[0] === 127) return true;
    if (p[0] === 0) return true;
    if (p[0] === 169 && p[1] === 254) return true; // link-local / cloud metadata
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true; // CGNAT
    if (p[0] >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === '::1' || low === '::' || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe80') || low.startsWith('::ffff:127.') || low.startsWith('::ffff:10.') || low.startsWith('::ffff:192.168.') || low.startsWith('::ffff:169.254.')) {
      return true;
    }
    return false;
  }
  return true;
}

const REQUIRED_HEADERS = [
  {
    key: 'strict-transport-security',
    label: 'Strict-Transport-Security (HSTS)',
    weight: 20,
    risk: 'Koneksi pengunjung berisiko di-downgrade ke HTTP di Wi-Fi publik.',
    fix: 'Strict-Transport-Security: max-age=31536000; includeSubDomains'
  },
  {
    key: 'content-security-policy',
    label: 'Content-Security-Policy (CSP)',
    weight: 25,
    risk: 'Permukaan serangan XSS & injeksi skrip pihak ketiga jauh lebih luas.',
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
    risk: 'URL sensitif/parameter query dapat bocor ke situs eksternal.',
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

function computeGrade(score) {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 55) return 'C';
  if (score >= 35) return 'D';
  return 'F';
}

export async function scanPublicSecurityHeaders(rawInput) {
  const cleaned = String(rawInput || '').trim();
  if (!cleaned) throw new Error('Masukkan domain atau URL HTTPS yang ingin diperiksa.');
  const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;

  let parsed;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new Error('Format URL tidak valid. Contoh: example.com atau https://example.com');
  }

  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Hanya skema http/https publik yang diizinkan.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Diblokir oleh proteksi anti-SSRF: host lokal/internal tidak boleh dipindai.');
  }

  // Resolve DNS and block private/loopback/metadata IPs before making any HTTP request
  const addresses = await dns.lookup(hostname, { all: true }).catch(() => {
    throw new Error(`Domain "${hostname}" tidak ditemukan (DNS gagal).`);
  });
  if (!addresses.length || addresses.some((a) => isPrivateOrBlockedIp(a.address))) {
    throw new Error('Diblokir oleh proteksi anti-SSRF: IP tujuan termasuk jaringan privat/internal.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  let response;
  try {
    response = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'AI-Studio-HQ-Passive-Header-Checker/1.0 (Authorized White-Hat Audit)'
      }
    });
  } catch (err) {
    clearTimeout(timeout);
    throw new Error(`Gagal menghubungi ${hostname}: ${err.message}`);
  }
  clearTimeout(timeout);

  // Inspect only public HTTP response headers (strictly non-intrusive passive read)
  let score = 0;
  const checks = REQUIRED_HEADERS.map((h) => {
    const val = response.headers.get(h.key);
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

  const exposedServer = response.headers.get('x-powered-by') || response.headers.get('server') || null;
  if (exposedServer && /\d/.test(exposedServer)) {
    score = Math.max(0, score - 5);
  }

  const grade = computeGrade(score);
  const missing = checks.filter((c) => !c.present);
  const missingNames = missing.slice(0, 3).map((m) => m.key.toUpperCase()).join(', ');

  // Auto-generate personalized ethical outreach message for Arif (Client Hunter)
  const outreachDraft =
    missing.length > 0
      ? `Halo Kak, saya Rifqy (mahasiswa Informatika fokus keamanan web). Kemarin sempat membuka ${hostname} dan melihat konfigurasi HTTP security header-nya mendapat skor ${grade} (${score}/100) karena ${missingNames} belum aktif sehingga rentan clickjacking/peringatan browser. Saya sudah siapkan ringkasan 1 halaman gratis berisi penjelasan singkat & potongan perbaikannya (pengerjaan hardening penuh hanya 3 hari kerja tanpa downtime). Boleh saya kirimkan ringkasannya ke sini?`
      : `Halo Kak, saya Rifqy — saya lihat konfigurasi HTTP security header ${hostname} sudah sangat rapi (Skor ${grade}, ${score}/100). Kalau tim sedang mencari bantuan audit OWASP berkala atau otomatisasi monitoring keamanan, senang sekali bisa berdiskusi singkat.`;

  const nginxSnippet = missing
    .map((m) => `add_header ${m.fix} always;`)
    .join('\n');

  return {
    target: parsed.toString(),
    hostname,
    finalUrl: response.url,
    httpStatus: response.status,
    isHttps: response.url.startsWith('https://'),
    score,
    grade,
    exposedServer,
    checks,
    missingCount: missing.length,
    nginxSnippet: nginxSnippet || '# Semua 6 security header utama sudah aktif!',
    outreachDraft,
    scannedAt: new Date().toISOString()
  };
}
