/**
 * Stop-Slop Copy Linter (Fase 4).
 * Rejects telltale AI copywriting patterns and enforces crisp, concrete, mobile-scannable Indonesian copy:
 *  - Zero em dashes (—)
 *  - Zero "bukan X, tapi/melainkan Y" or "tidak hanya X, tapi Y" clichés
 *  - Zero fluffy openings ("Di era digital...", "Pernahkah kamu...", "Di dunia modern...")
 *  - Zero symmetrical 3-point boilerplate ("Pertama... Kedua... Ketiga...")
 *  - Zero motivational quote closings ("Ingatlah bahwa...", "Karena pada akhirnya...")
 *  - Hook MUST contain concrete specificity (number, metric, attack/mechanism/tool name, or concrete situation) — never just a bare rhetorical question
 *  - Max 35 words per slide (headline + body)
 */

const FLUFF_OPENINGS = [
  /^\s*di era digital\b/i,
  /^\s*di dunia modern\b/i,
  /^\s*pernahkah (kamu|anda|kalian)\b/i,
  /^\s*tidak bisa dipungkiri\b/i,
  /^\s*tak bisa dipungkiri\b/i,
  /^\s*bayangkan jika\b/i,
  /^\s*tahukah (kamu|anda)\b/i,
  /^\s*dalam dunia yang serba cepat\b/i
];

const NOT_X_BUT_Y = [
  /\bbukan\s+(?:hanya\s+|sekadar\s+|cuma\s+)?[^.!?\n]{2,55},?\s+(?:melainkan|tetapi|tapi)\b/i,
  /\btidak\s+hanya\s+[^.!?\n]{2,55},?\s+(?:melainkan|tetapi|tapi)\b/i,
  /\bnot\s+just\s+[^.!?\n]{2,55},?\s+but\b/i
];

const QUOTE_CLOSINGS = [
  /\bingatlah bahwa\b/i,
  /\bkarena pada akhirnya\b/i,
  /\bmasa depan (?:adalah )?milik\b/i,
  /\bkesuksesan dimulai dari\b/i,
  /\bkeamanan bukan tujuan,?\s*melainkan\b/i,
  /\bsatu langkah kecil hari ini\b/i,
  /\bjadilah perubahan\b/i
];

const CONCRETE_SIGNAL_REGEX =
  /(\d+[\d.,]*\s*(?:%|detik|dtk|menit|mnt|jam|hari|tahun|thn|px|mb|kb|gb|ms|nm|m|km|x|×|baris|slide|episode|lufs)?\b|\b(?:hsts|csp|xss|idor|csrf|cors|tls|ssl|http|https|cookie|httponly|samesite|session|token|header|nginx|owasp|cvss|dns|spf|dmarc|luciferin|luciferase|qanat|chinampa|antikythera|kalsit|beton|wi-fi|wifi|chrome|ekstensi|prompt|anchor|veo|kling|ffmpeg|canvas)\b)/i;

export function countWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function lintTextBlock(text, label = 'teks') {
  const raw = String(text || '').trim();
  const violations = [];
  if (!raw) return violations;

  if (raw.includes('\u2014')) {
    violations.push({
      code: 'EM_DASH',
      location: label,
      message: `Ditemukan tanda em dash (—) di ${label}. Ganti dengan titik, koma, atau titik dua.`
    });
  }

  for (const rx of NOT_X_BUT_Y) {
    const m = raw.match(rx);
    if (m) {
      violations.push({
        code: 'NOT_X_BUT_Y',
        location: label,
        snippet: m[0],
        message: `Pola klise AI "bukan X, tapi/melainkan Y" di ${label}: "${m[0]}". Langsung nyatakan fakta utamanya.`
      });
      break;
    }
  }

  for (const rx of FLUFF_OPENINGS) {
    const m = raw.match(rx);
    if (m) {
      violations.push({
        code: 'FLUFF_OPENING',
        location: label,
        snippet: m[0],
        message: `Pembukaan basa-basi "${m[0]}" di ${label}. Mulai langsung dari angka, kejadian, atau masalah konkret.`
      });
      break;
    }
  }

  for (const rx of QUOTE_CLOSINGS) {
    const m = raw.match(rx);
    if (m) {
      violations.push({
        code: 'QUOTE_CLOSING',
        location: label,
        snippet: m[0],
        message: `Kalimat penutup bergaya kutipan motivasi ("${m[0]}") di ${label}. Ganti dengan langkah konkret.`
      });
      break;
    }
  }

  // Symmetrical 3-point boilerplate detection ("Pertama... Kedua... Ketiga...")
  if (/\bpertama\b[\s\S]{3,140}\bkedua\b[\s\S]{3,140}\bketiga\b/i.test(raw)) {
    violations.push({
      code: 'SYMMETRICAL_THREE_SLOP',
      location: label,
      message: `Pola daftar tiga poin kaku ("Pertama... Kedua... Ketiga...") di ${label}. Pecah ke alur konkret tanpa daftar seimbang artifisial.`
    });
  }

  // Raw untranslated English encyclopedia sentences leaking into Indonesian slides
  if (/\b(?:is the production of|as the result of|is a type of|refers to the|in which an organism|is a chemical reaction)\b/i.test(raw)) {
    violations.push({
      code: 'RAW_ENGLISH_LEAK',
      location: label,
      message: `Kalimat definisi bahasa Inggris mentah bocor di ${label}. Tulis ulang memakai bahasa Indonesia santai yang konkret.`
    });
  }

  // Dangling truncated headline / phrase ending in preposition/conjunction (e.g. "dan Apa Yang.", "HSTS di.", "SEBELUM &.")
  if (label.includes('judul') && /(?:\b(?:dan|di|ke|dari|yang|untuk|dengan|pada|atau|sebagai|dalam|tentang|tanpa|oleh)|&)\.?$/i.test(raw)) {
    violations.push({
      code: 'TRUNCATED_HEADLINE',
      location: label,
      snippet: raw.slice(-28),
      message: `Judul di ${label} terpotong menggantung di kata hubung ("${raw.slice(-24)}"). Tulis judul utuh tanpa terpotong.`
    });
  }

  return violations;
}

export function lintHookSpecificity(hookText) {
  const raw = String(hookText || '').trim();
  const violations = lintTextBlock(raw, 'hook');
  if (!raw) {
    violations.push({
      code: 'EMPTY_HOOK',
      location: 'hook',
      message: 'Hook kosong. Tulis detail konkret (angka, nama serangan, atau situasi nyata).'
    });
    return violations;
  }

  const hasConcrete = CONCRETE_SIGNAL_REGEX.test(raw);
  const endsWithQuestion = raw.endsWith('?');
  if (!hasConcrete && (endsWithQuestion || countWords(raw) < 12)) {
    violations.push({
      code: 'WEAK_HOOK',
      location: 'hook',
      message: 'Hook terlalu generik tanpa detail konkret (angka, nama mekanisme/serangan, atau situasi nyata).'
    });
  }
  return violations;
}

export function lintSosmedContent({ hook = '', body = '', cta = '', slides = [], maxWordsPerSlide = 35 } = {}) {
  const violations = [];
  if (hook) violations.push(...lintHookSpecificity(hook));
  if (body) violations.push(...lintTextBlock(body, 'inti pesan'));
  if (cta) violations.push(...lintTextBlock(cta, 'CTA'));

  (slides || []).forEach((sl, idx) => {
    const loc = `Slide 0${idx + 1}`;
    const combined = `${sl.headline || ''} ${sl.body || ''}`.trim();
    const wc = countWords(combined);
    if (wc > maxWordsPerSlide) {
      violations.push({
        code: 'TOO_MANY_WORDS',
        location: loc,
        words: wc,
        limit: maxWordsPerSlide,
        message: `${loc} memiliki ${wc} kata (batas maksimal ${maxWordsPerSlide} kata agar terbaca di layar ponsel).`
      });
    }
    violations.push(...lintTextBlock(sl.headline || '', `${loc} judul`));
    violations.push(...lintTextBlock(sl.body || '', `${loc} isi`));
    if (sl.highlight) violations.push(...lintTextBlock(sl.highlight, `${loc} catatan`));
  });

  // Deduplicate identical violations
  const seen = new Set();
  const unique = [];
  for (const v of violations) {
    const k = `${v.code}:${v.location}:${v.snippet || ''}`;
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(v);
    }
  }

  const penalty = unique.reduce((acc, v) => acc + (v.code === 'TOO_MANY_WORDS' ? 8 : 12), 0);
  const score = Math.max(0, 100 - penalty);
  return {
    pass: unique.length === 0,
    score,
    violationCount: unique.length,
    violations: unique
  };
}

const DANGLING_END_WORDS = new Set([
  'dan', 'di', 'ke', 'dari', 'yang', 'untuk', 'dengan', 'pada', 'atau',
  'sebagai', 'dalam', 'karena', 'agar', 'supaya', 'tanpa', 'oleh', 'tentang',
  'akan', 'bisa', 'dapat', 'tidak', 'bukan', 'jika', 'bila', 'saat', 'ketika',
  'lebih', 'paling', 'sangat', 'bahwa', 'antara', 'secara', 'terhadap', 'hingga',
  'sampai', 'serta', 'maupun', 'seperti', 'bagi', 'buat', 'dari', 'atas', 'bawah',
  '&', '/', '-', ':', '+', 'vs'
]);

/**
 * Cleanly tightens copy and strips em dashes so slides obey <= 35 words
 * WITHOUT truncating mid-clause or ending on dangling prepositions/conjunctions.
 */
export function tightenSlideCopy(text, maxWords = 24, { isHeadline = false } = {}) {
  const original = String(text || '')
    .replace(/\u2014/g, ', ')
    .replace(/\u2013/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  if (!original) return '';

  const hadQuestion = original.endsWith('?');
  const words = original.split(' ').filter(Boolean);
  if (words.length <= maxWords) {
    return isHeadline ? original.replace(/\.+$/, '') : original;
  }

  // Prefer natural sentence/clause boundary inside maxWords if it keeps >= 55% of target budget
  const slicedWords = words.slice(0, maxWords);
  let cutIdx = slicedWords.length;
  for (let i = slicedWords.length - 1; i >= Math.max(3, Math.floor(maxWords * 0.55)); i--) {
    if (/[.!?;:]$/.test(slicedWords[i])) {
      cutIdx = i + 1;
      break;
    }
  }
  const kept = slicedWords.slice(0, cutIdx);

  // Strip dangling prepositions/conjunctions/ampersands from the tail
  while (kept.length > 2) {
    const lastBare = kept[kept.length - 1].replace(/^[(["']+|[,;:\-.!?)"']+$/g, '').toLowerCase();
    if (DANGLING_END_WORDS.has(lastBare) || !lastBare) {
      kept.pop();
    } else {
      break;
    }
  }

  let out = kept.join(' ').replace(/[,;:\-/&+]+$/, '').trim();
  if (isHeadline) {
    out = out.replace(/\.+$/, '').trim();
    if (hadQuestion && !out.endsWith('?') && /^(?:kenapa|mengapa|bagaimana|apa|siapa|kapan|gimana)\b/i.test(out)) {
      out = `${out}?`;
    }
    return out;
  }
  return /[.!?]$/.test(out) ? out : `${out}.`;
}
