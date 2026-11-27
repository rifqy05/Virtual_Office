/**
 * Deterministic Virtual-Time Motion Engine (Fase 3).
 * Generates self-contained 1080x1920 24fps HTML5 Canvas + SVG-path-grammar films
 * driven strictly by `window.render(t)` (zero real-time requestAnimationFrame dependence).
 *
 * Implements:
 *  - Spring physics & cubic-bezier easing (anticipation, overshoot, follow-through, squash & stretch)
 *  - 2.5D Camera Rig (pan, zoom, dolly, subtle roll, multi-layer parallax)
 *  - World-space camera-locked mechanism overlays (Addendum §5)
 *  - Path drawing, shape morphing, deterministic PRNG particles (mulberry32)
 *  - Kinetic typography (strictly max 6 words per caption), animated counters
 *  - Match-cut, directional wipe, cutaway-wipe, and zoom-through transitions
 *  - Selective 3-subframe motion blur on fast transitions/beats (RAM-safe)
 *  - Seamless final-to-first-frame loop + rhythmic cuts every 2.5-3.8s accelerating to finale
 */

import { PRIORITY_STYLE_PRESETS, resolveMotionPreset, clampCaptionSixWords } from './motionPresets.mjs';

/**
 * Expands short 20-25s voiceover scenes into a natural 4-act Indonesian storytelling arc (~150-165 words, ~55-65s)
 * when targetDurationSec >= 50 (e.g. 60s TikTok/Shorts format). Keeps original scenes for 30s mode or already-long scripts.
 */
export function expandScenesForTargetDuration(item, targetDurationSec = 30) {
  const baseScenes = Array.isArray(item?.animationPack?.scenes) ? item.animationPack.scenes : [];
  const target = Number(targetDurationSec || 30);
  const currentWords = baseScenes
    .map((s) => String(s.vo || ''))
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  if (target < 50 || currentWords >= 142) {
    return baseScenes;
  }

  const domain = detectMechanismDomain(item);
  const longScripts = {
    bioluminescence: [
      { no: '01', time: '00:00-00:08', shot: 'Ikan anglerfish di laut gelap 4.000 meter', vo: 'Di kedalaman empat ribu meter tanpa setetes pun cahaya matahari, lebih dari tujuh puluh persen makhluk laut dalam menyalakan lampunya sendiri.' },
      { no: '02', time: '00:08-00:16', shot: 'Perbandingan bohlam panas vs cahaya dingin', vo: 'Lampu pijar biasa membuang sembilan puluh persen energinya jadi panas terbuang. Kalau ikan laut memakai cara itu, tubuhnya pasti sudah matang.' },
      { no: '03', time: '00:16-00:25', shot: 'Zoom makro masuk ke organ fotopor', vo: 'Rahasianya tersembunyi di dalam organ mikroskopis bernama fotopor. Di sini tersimpan dua bahan utama: molekul luciferin dan enzim luciferase.' },
      { no: '04', time: '00:25-00:34', shot: 'Luciferin dijepit enzim luciferase', vo: 'Saat sinyal saraf dikirim, enzim luciferase langsung menjepit molekul luciferin pada sudut yang presisi dan membuka ruang bagi molekul oksigen.' },
      { no: '05', time: '00:34-00:43', shot: 'Oksigen bereaksi memancarkan foton biru', vo: 'Begitu oksigen masuk, reaksi oksidasi terjadi dalam sepersekian detik. Energi kimia berubah langsung menjadi foton cahaya biru empat ratus tujuh puluh nanometer.' },
      { no: '06', time: '00:43-00:52', shot: 'Grafik efisiensi 98 persen cahaya dingin', vo: 'Efisiensi reaksi bioluminesensi ini mencapai sembilan puluh delapan persen. Nyaris nol panas keluar, membuat warna birunya menembus air paling jauh.' },
      { no: '07', time: '00:52-01:00', shot: 'Aplikasi bio-lighting dan loop laut dalam', vo: 'Kini ilmuwan meniru reaksi dingin ini untuk pelacak sel medis dan penerangan kota hemat energi. Semua bermula dari mekanisme kecil di gelapnya samudra.' }
    ],
    antikythera: [
      { no: '01', time: '00:00-00:08', shot: 'Penemuan bangkai kapal Yunani 1901', vo: 'Tahun seribu sembilan ratus satu, penyelam spons di lepas pantai Yunani mengangkat bongkahan perunggu berkarat yang mengubah sejarah teknologi dunia.' },
      { no: '02', time: '00:08-00:16', shot: 'Pemindaian X-ray lapisan dalam', vo: 'Awalnya dikira patung rusak biasa. Tapi setelah dipindai sinar X, terlihat lebih dari tiga puluh roda gigi perunggu yang saling mengunci rapat.' },
      { no: '03', time: '00:16-00:25', shot: 'Engkol tangan memutar roda kalender utama', vo: 'Alat ini adalah Mekanisme Antikythera dari abad kedua sebelum Masehi. Satu putaran engkol tangan menggerakkan roda kalender tiga ratus enam puluh lima hari.' },
      { no: '04', time: '00:25-00:34', shot: 'Rasio gigi 223 dan 19 saling mengait', vo: 'Di lapisan tengah, rasio roda gigi dua ratus dua puluh tiga banding sembilan belas menerjemahkan putaran matahari dan fase bulan dengan presisi matematis.' },
      { no: '05', time: '00:34-00:43', shot: 'Mekanisme pin dan slot orbit elips bulan', vo: 'Bagian paling jenius ada pada pin eksentrik dalam celah geser. Mekanisme ini mempercepat dan memperlambat jarum untuk meniru orbit elips bulan.' },
      { no: '06', time: '00:43-00:52', shot: 'Prediksi gerhana siklus Saros 223 bulan', vo: 'Dengan memutar engkol ke tanggal masa depan, operator bisa memprediksi gerhana matahari, posisi planet, bahkan jadwal Olimpiade kuno secara akurat.' },
      { no: '07', time: '00:52-01:00', shot: 'Perbandingan 1.400 tahun lebih awal', vo: 'Teknologi roda gigi serumit ini baru muncul kembali di Eropa seribu empat ratus tahun kemudian. Satu bukti luar biasa kecerdasan rekayasa zaman kuno.' }
    ],
    'cyber-protocol': [
      { no: '01', time: '00:00-00:08', shot: 'Celah 0,1 detik saat buka web di Wi-Fi publik', vo: 'Password dua puluh karakter dan verifikasi dua langkah tetap bisa ditembus dalam nol koma satu detik saat kamu membuka website lewat Wi-Fi publik.' },
      { no: '02', time: '00:08-00:16', shot: 'Request pertama masih lewat HTTP polos', vo: 'Banyak orang mengira ikon gembok HTTPS otomatis aman sejak awal. Padahal saat kamu mengetik alamat domain, permintaan pertama browser sering keluar lewat HTTP biasa.' },
      { no: '03', time: '00:16-00:25', shot: 'Penyerang mencegat paket di jalur router', vo: 'Di jeda singkat sebelum server mengalihkan ke HTTPS, penyerang di jaringan yang sama bisa mencegat lalu lintas dan menjalankan serangan SSL downgrade.' },
      { no: '04', time: '00:25-00:34', shot: 'Session cookie disalin penyerang', vo: 'Begitu koneksi dipaksa tetap terbuka atau cookie sesi lupa diberi tanda HttpOnly dan Secure, token login aktif kamu langsung terbaca tanpa perlu tahu password.' },
      { no: '05', time: '00:34-00:43', shot: 'Memasang 1 baris header HSTS di server', vo: 'Solusinya terukur dan sangat rapi: pasang satu baris header Strict Transport Security dengan durasi satu tahun penuh di konfigurasi server kamu.' },
      { no: '06', time: '00:43-00:52', shot: 'Browser otomatis memaksa jalur TLS', vo: 'Setelah browser mencatat header HSTS itu, setiap permintaan berikutnya otomatis diubah menjadi HTTPS dari dalam browser bahkan sebelum paket keluar ke jaringan.' },
      { no: '07', time: '00:52-01:00', shot: 'Kombinasi HSTS dan HttpOnly menutup celah', vo: 'Gabungkan HSTS dengan flag cookie HttpOnly, Secure, dan SameSite. Satu konfigurasi disiplin sudah menutup celah pembajakan sesi yang paling sering dipakai di lapangan.' }
    ],
    qanat: [
      { no: '01', time: '00:00-00:08', shot: 'Gurun kering Persia dengan oasis hijau subur', vo: 'Di tengah gurun Persia yang panasnya menembus lima puluh derajat, desa kuno bisa mengalirkan air dingin sepanjang tahun tanpa satu pun pompa listrik.' },
      { no: '02', time: '00:08-00:16', shot: 'Penguapan kanal terbuka vs saluran bawah tanah', vo: 'Kalau air dialirkan lewat parit terbuka di permukaan pasir, lebih dari separuhnya langsung menguap habis sebelum sempat mencapai kebun warga.' },
      { no: '03', time: '00:16-00:25', shot: 'Sumur induk menggali akuifer kaki gunung', vo: 'Insinyur Persia tiga ribu tahun lalu menggali sumur induk di kaki pegunungan sampai menyentuh lapisan akuifer tempat air hujan tersimpan alami.' },
      { no: '04', time: '00:25-00:34', shot: 'Terowongan miring landai mengandalkan gravitasi', vo: 'Dari dasar sumur induk, mereka memahat terowongan bawah tanah dengan kemiringan sangat landai. Gravitasi menarik air mengalir stabil sejauh puluhan kilometer.' },
      { no: '05', time: '00:34-00:43', shot: 'Deretan sumur ventilasi vertikal di gurun', vo: 'Setiap beberapa puluh meter dibuat poros vertikal ke permukaan. Lubang ini mengeluarkan tanah galian, menjaga sirkulasi udara, dan mempermudah perawatan terowongan.' },
      { no: '06', time: '00:43-00:52', shot: '95 persen air tiba utuh di oasis desa', vo: 'Karena terlindung batuan dingin di bawah tanah, sembilan puluh lima persen volume air tiba utuh di oasis tanpa menguras cadangan air tanah berlebihan.' },
      { no: '07', time: '00:52-01:00', shot: 'Warisan 3.000 tahun yang masih mengalir', vo: 'Sistem bernama Qanat ini masih aktif mengairi ribuan hektar kebun di Iran hingga hari ini. Contoh rekayasa hidrolik hemat energi yang bertahan tiga milenium.' }
    ],
    chinampa: [
      { no: '01', time: '00:00-00:08', shot: 'Kebun terapung subur di danau dangkal Aztec', vo: 'Di atas danau dangkal Meksiko abad keempat belas, peradaban Aztec membangun pulau kebun buatan yang mampu panen sampai tujuh kali dalam satu tahun.' },
      { no: '02', time: '00:08-00:16', shot: 'Keterbatasan lahan rawa tanpa tanah kering', vo: 'Saat penduduk kota Tenochtitlan melonjak hingga ratusan ribu jiwa, mereka kekurangan lahan kering. Solusinya adalah memanfaatkan danau itu sendiri sebagai mesin pertanian.' },
      { no: '03', time: '00:16-00:25', shot: 'Anyaman kayu dan pancang membatasi petak danau', vo: 'Petani menancapkan tiang kayu mengelilingi petak danau dangkal, lalu menganyam dinding ranting rapat sebelum menumpuk lapisan rumput air dan lumpur dasar danau.' },
      { no: '04', time: '00:25-00:34', shot: 'Pohon willow ditanam mengunci tepian pulau', vo: 'Di seluruh pinggiran petak, mereka menanam pohon willow lokal. Akar pohon yang tumbuh rapat langsung mengikat anyaman kayu menjadi dinding penahan erosi alami.' },
      { no: '05', time: '00:34-00:43', shot: 'Air kanal merembes membawa nutrisi organik', vo: 'Kanal air di sekeliling kebun bekerja sebagai irigasi kapiler otomatis. Air kaya unsur hara merembes dari bawah sehingga tanaman tak pernah kekeringan.' },
      { no: '06', time: '00:43-00:52', shot: 'Perbandingan 7x panen vs 2x lahan biasa', vo: 'Lumpur danau yang dikeruk rutin menjadi pupuk organik gratis. Hasilnya, satu kebun Chinampa bisa panen tiga hingga tujuh kali setahun dibanding dua kali di lahan biasa.' },
      { no: '07', time: '00:52-01:00', shot: 'Ekosistem hidup Xochimilco hari ini', vo: 'Sampai hari ini, jaringan kanal Chinampa di Xochimilco masih dipakai petani modern sekaligus jadi habitat amfibi langka. Bukti teknologi ekologi bisa bertahan berabad-abad.' }
    ]
  };

  if (longScripts[domain]) return longScripts[domain];

  // Adaptive 4-act expansion for any newly researched autopilot topic
  const title = String(item?.title || 'Mekanisme Unik').replace(/[?!]+$/g, '');
  const hook = String(item?.script?.hook || baseScenes[0]?.vo || `Fakta mengejutkan di balik ${title} jarang disadari banyak orang.`).trim();
  const body = String(item?.script?.body || item?.summary || 'Sistem ini bekerja lewat urutan mekanisme fisik yang saling mengunci secara presisi.').trim();
  const midVo1 = baseScenes[1]?.vo || `Pada tahap pertama, pemicu utama mengubah keseimbangan kondisi awal sehingga energi mulai mengalir ke inti sistem.`;
  const midVo2 = baseScenes[2]?.vo || `Di tahap kedua, struktur internal mengarahkan reaksi secara terukur tanpa membuang energi ke luar jalur.`;
  const midVo3 = baseScenes[3]?.vo || `Hasilnya langsung terlihat nyata di lapangan: efisiensi meningkat tajam dan sistem tetap stabil meski kondisi lingkungan berubah ekstrem.`;
  const cta = String(item?.script?.cta || 'Simpan penjelasan ini dan tulis mekanisme sains atau teknologi berikutnya yang ingin dibedah di komentar.').trim();

  return [
    { no: '01', time: '00:00-00:09', shot: `Hook pembuka ${title}`, vo: hook },
    { no: '02', time: '00:09-00:18', shot: 'Konteks masalah umum', vo: `Kebanyakan orang hanya melihat hasilnya dari luar, padahal ada rancangan terukur di balik ${title.toLowerCase()} yang bekerja diam-diam.` },
    { no: '03', time: '00:18-00:27', shot: 'Mekanisme tahap pertama', vo: midVo1 },
    { no: '04', time: '00:27-00:36', shot: 'Mekanisme tahap inti', vo: body.length > 40 ? body : midVo2 },
    { no: '05', time: '00:36-00:45', shot: 'Dampak dan hasil langsung', vo: midVo3 },
    { no: '06', time: '00:45-00:53', shot: 'Perbandingan bukti data', vo: `Saat dibandingkan dengan pendekatan standar, mekanisme ini jauh lebih hemat sumber daya dan terbukti bertahan dalam jangka panjang.` },
    { no: '07', time: '00:53-01:00', shot: 'Penutup dan ajakan simpan', vo: cta }
  ];
}

/**
 * Slices VO timeline into brisk 2.5-3.8s visual beats accelerating toward the finale.
 * Supports both 25-30s short films (7-9 beats) and 60s 4-act films (18-22 beats).
 */
export function buildRhythmicBeats(timeline, preset, stageHeadlines = []) {
  const totalDur = Math.max(8, Number(timeline?.totalDuration || 22));
  const voScenes = Array.isArray(timeline?.scenes) && timeline.scenes.length ? timeline.scenes : [];
  const targetMin = preset.rhythm?.cutSecMin || 2.5;
  const targetMax = preset.rhythm?.cutSecMax || 3.8;

  // Build beat boundaries with accelerating cadence (longer setup ~3.5s, tighter climax ~2.5s)
  const beats = [];
  let cursor = 0;
  let idx = 0;
  while (cursor < totalDur - 0.1) {
    const progress = cursor / totalDur;
    let dur = targetMax - progress * (targetMax - targetMin);
    const remaining = totalDur - cursor;
    if (remaining <= targetMax + 0.5) {
      dur = remaining;
    } else if (remaining - dur < targetMin) {
      dur = remaining / 2;
    }
    const start = Number(cursor.toFixed(3));
    const end = Number(Math.min(totalDur, cursor + dur).toFixed(3));
    const mid = (start + end) * 0.5;
    const voMatch = voScenes.find((s) => mid >= s.start && mid <= (s.slotEnd || s.end + 0.5)) || voScenes[Math.min(idx, Math.max(0, voScenes.length - 1))];
    const captionFromList = stageHeadlines.length ? stageHeadlines[idx % stageHeadlines.length] : null;
    const rawCaption = idx < stageHeadlines.length ? stageHeadlines[idx] : (voMatch?.shot || captionFromList || voMatch?.vo || `MEKANISME ${String(idx + 1).padStart(2, '0')}`);
    const act = progress < 0.16 ? 1 : progress < 0.36 ? 2 : progress < 0.78 ? 3 : 4;
    beats.push({
      beatIdx: idx,
      act,
      start,
      end,
      dur: Number((end - start).toFixed(3)),
      phase: idx === 0 ? 'hook' : (end >= totalDur - 0.2 ? 'finale' : 'mechanism'),
      caption: clampCaptionSixWords(rawCaption, `TAHAP ${String(idx + 1).padStart(2, '0')}`),
      transition: idx === 0 ? 'none' : preset.transition
    });
    cursor = end;
    idx++;
    if (idx >= 28) break;
  }
  return beats;
}

export function detectMechanismDomain(item) {
  const hay = `${item?.id || ''} ${item?.title || ''} ${item?.summary || ''}`.toLowerCase();
  if (hay.includes('biolum') || hay.includes('luciferin') || hay.includes('laut dalam') || hay.includes('menyala')) return 'bioluminescence';
  if (hay.includes('antikythera') || hay.includes('perunggu') || hay.includes('gerhana') || hay.includes('roda gigi')) return 'antikythera';
  if (item?.brandId === 'cyberbyte' || hay.includes('hsts') || hay.includes('session') || hay.includes('wi-fi') || hay.includes('cyber') || hay.includes('owasp')) return 'cyber-protocol';
  if (hay.includes('qanat') || hay.includes('persia') || hay.includes('terowongan air') || hay.includes('aqueduct')) return 'qanat';
  if (hay.includes('chinampa') || hay.includes('aztec') || hay.includes('terapung') || hay.includes('xochimilco')) return 'chinampa';
  if (hay.includes('romawi') || hay.includes('beton')) return 'roman-concrete';
  if (hay.includes('wood-wide') || hay.includes('mikoriza') || hay.includes('jamur')) return 'wood-wide';
  return 'adaptive';
}

function getDomainCaptionsAndStat(domain, item) {
  if (domain === 'bioluminescence') {
    return {
      captions: [
        'CAHAYA DINGIN 4.000 METER',
        'MASUK KE ORGAN FOTOPOR',
        'LUCIFERIN BERTEMU ENZIM LUCIFERASE',
        'OKSIGEN MASUK REAKSI MENYALA',
        'FOTON BIRU 470 NANOMETER',
        '98% EFISIEN TANPA PANAS',
        'LAMPU BIO MASA DEPAN'
      ],
      heroCounter: { value: 98, suffix: '%', label: 'CAHAYA DINGIN', compareValue: 10, compareLabel: 'BOHLAM PIJAR' }
    };
  }
  if (domain === 'antikythera') {
    return {
      captions: [
        'KOMPUTER PERUNGGU 100 SM',
        'ENGKOL MEMUTAR RODA UTAMA',
        'GIGI EPISIKLIK SALING MENGAIT',
        'PIN SLOT MENGHITUNG ORBIT',
        'SIKLUS GERHANA 223 BULAN',
        '1.400 TAHUN LEBIH AWAL',
        'PRESISI ASTRONOMI YUNANI KUNO'
      ],
      heroCounter: { value: 223, suffix: ' BLN', label: 'SIKLUS SAROS', compareValue: 30, compareLabel: 'GIGI PERUNGGU' }
    };
  }
  if (domain === 'cyber-protocol') {
    return {
      captions: [
        'DIBAJAK DALAM 0,1 DETIK',
        'KONEKSI AWAL MASIH HTTP',
        'PENYERANG CEGAT DI WI-FI',
        'COOKIE SESI BISA DICURI',
        'PASANG 1 BARIS HSTS',
        'BROWSER KUNCI HTTPS OTOMATIS',
        'TUNNEL TLS TERKUNCI RAPAT'
      ],
      heroCounter: { value: 1, suffix: ' BARIS', label: 'HEADER HSTS AKTIF', compareValue: 0.1, compareLabel: 'CELAH DOWNGRADE' }
    };
  }
  if (domain === 'qanat') {
    return {
      captions: [
        'AIR GURUN TANPA POMPA',
        'SUMUR INDUK DI KAKI GUNUNG',
        'GRAVITASI ALIRKAN AIR BAWAH TANAH',
        'CEROBONG UDARA CEGAH PENGUAPAN',
        '95% AIR TIBA DI OASIS',
        'BERTAHAN 3.000 TAHUN KERING',
        'REKAYASA HIDROLIK PERSIA KUNO'
      ],
      heroCounter: { value: 3000, suffix: ' THN', label: 'TANPA POMPA LISTRIK', compareValue: 95, compareLabel: 'AIR TERJAGA' }
    };
  }
  if (domain === 'chinampa') {
    return {
      captions: [
        'KEBUN TERAPUNG DI DANAU',
        'ANYAMAN KAYU PENAHAN LUMPUR',
        'AKAR WILLOW KUNCI TEPIAN',
        'KANAL AIR NUTRISI OTOMATIS',
        'PANEN 3 HINGGA 7 KALI',
        'EKOSISTEM SUBUR ABAD KE-14',
        'WARISAN HIDUP XOCHIMILCO'
      ],
      heroCounter: { value: 7, suffix: '×/THN', label: 'PANEN CHINAMPA', compareValue: 2, compareLabel: 'LAHAN BIASA' }
    };
  }
  if (domain === 'roman-concrete') {
    return {
      captions: [
        'DERMAGA 2.000 TAHUN UTUH',
        'BUTIRAN KAPUR AKTIF TERSEMBUNYI',
        'AIR LAUT MASUK RETAKAN',
        'KRISTAL KALSIT MENUTUP CELAH',
        'BETON MENAMBAL DIRI SENDIRI',
        '40× LEBIH AWET MODERN'
      ],
      heroCounter: { value: 2000, suffix: ' THN', label: 'BETON ROMAWI', compareValue: 50, compareLabel: 'BETON MODERN' }
    };
  }
  return {
    captions: [
      clampCaptionSixWords(item?.title || 'CARA KERJA MEKANISME'),
      'TAHAP PEMICU AWAL BERGERAK',
      'INTERAKSI INTI DI DALAM SISTEM',
      'ENERGI BERPINDAH TERUKUR',
      'HASIL TERVERIFIKASI SUMBER PRIMER',
      'SIKLUS BERULANG SECARA ALAMI'
    ],
    heroCounter: { value: 94, suffix: '%', label: 'EFISIENSI MEKANISME', compareValue: 24, compareLabel: 'PEMBANDING' }
  };
}

/**
 * Generates deterministic 9:16 HTML5 Canvas film using the Fase 3 Motion Engine.
 */
export function generateMotionFilmHtml({
  item,
  timeline,
  styleSlug,
  sourceCitation,
  hybridLayers = null
}) {
  const preset = resolveMotionPreset(styleSlug);
  const domain = detectMechanismDomain(item);
  const { captions, heroCounter } = getDomainCaptionsAndStat(domain, item);
  const beats = buildRhythmicBeats(timeline, preset, captions);
  const totalDur = Number((timeline?.totalDuration || 22).toFixed(3));

  // Build synchronized window.EV foley timeline strictly from beat cuts & mechanism actions!
  const events = [
    { t: 0.05, type: 'thump', v: 0.9, freq: 68 },
    { t: 0.25, type: 'whoosh', v: 0.85, dur: 0.42 }
  ];
  beats.forEach((b, i) => {
    if (i > 0) {
      const evType =
        b.transition === 'cutaway-wipe'
          ? 'cut'
          : b.transition === 'match-cut'
          ? 'snap'
          : b.transition === 'zoom-through'
          ? 'whoosh'
          : 'wipe' === b.transition
          ? 'click'
          : 'whoosh';
      events.push({ t: Number(Math.max(0.1, b.start - 0.06).toFixed(3)), type: evType, v: 0.9 });
      // Mid-beat mechanism accent sound (dock/clamp/crystal/pop)
      const midT = Number((b.start + b.dur * 0.44).toFixed(3));
      const midEv =
        domain === 'bioluminescence'
          ? 'crystal'
          : domain === 'antikythera'
          ? 'click'
          : domain === 'cyber-protocol'
          ? 'snap'
          : domain === 'qanat' || domain === 'chinampa'
          ? 'splash'
          : 'pop';
      events.push({ t: midT, type: midEv, v: 0.72, pan: i % 2 === 0 ? -0.25 : 0.25 });
    }
    if (i === beats.length - 2) {
      events.push({ t: Number(Math.max(0.2, b.start - 0.34).toFixed(3)), type: 'silence', dur: 0.32 });
      events.push({ t: Number((b.start + 0.15).toFixed(3)), type: 'ding', v: 0.8 });
    }
  });
  if (beats.length >= 3) {
    events.push({ t: Number(Math.max(0.2, beats[1].start - 0.3).toFixed(3)), type: 'silence', dur: 0.28 });
  }

  const config = {
    dur: totalDur,
    domain,
    preset,
    beats,
    heroCounter,
    sourceCitation: String(sourceCitation || 'Sumber Terverifikasi • AI Studio HQ').replace(/[—–]/g, '-'),
    words: timeline?.words || [],
    subtitleChunks: timeline?.subtitleChunks || [],
    events,
    hybridLayers: preset.isHybrid3d ? hybridLayers : null
  };

  const safeJson = JSON.stringify(config).replace(/<\/script/gi, '<\\/script');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>${String(item?.title || 'AI Studio HQ Film').replace(/</g, '&lt;')}</title>
<style>
@font-face {
  font-family: 'Bricolage Grotesque';
  src: url('/@fonts/bricolage-grotesque-latin-700-normal.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
}
@font-face {
  font-family: 'Fraunces';
  src: url('/@fonts/fraunces-latin-700-normal.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
}
@font-face {
  font-family: 'IBM Plex Sans';
  src: url('/@fonts/ibm-plex-sans-latin-400-normal.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
}
@font-face {
  font-family: 'IBM Plex Sans';
  src: url('/@fonts/ibm-plex-sans-latin-700-normal.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
}
@font-face {
  font-family: 'IBM Plex Mono';
  src: url('/@fonts/ibm-plex-mono-latin-600-normal.woff2') format('woff2');
  font-weight: 600;
  font-style: normal;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1080px; height: 1920px; overflow: hidden; background: ${preset.palette.bg}; }
canvas { display: block; width: 1080px; height: 1920px; }
</style>
</head>
<body>
<canvas id="stage" width="1080" height="1920"></canvas>
<script>
const CFG = ${safeJson};
const W = 1080, H = 1920;
const DUR = CFG.dur;
const P = CFG.preset.palette;
const F = CFG.preset.fonts;
const ST = CFG.preset.stroke;
const CAM_CFG = CFG.preset.camera;

window.DUR = DUR;
window.EV = CFG.events || [];
window.READY = false;

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d', { alpha: false });
const blurBuf = document.createElement('canvas');
blurBuf.width = W;
blurBuf.height = H;
const bctx = blurBuf.getContext('2d', { alpha: false });

// === 1. DETERMINISTIC MATH, PRNG & PHYSICS EASING LIBRARY ===
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Genuine damped harmonic spring (overshoot + follow-through)
function springVal(t, stiffness = 200, damping = 16) {
  if (t <= 0) return 0;
  if (t > 2.2) return 1;
  const w0 = Math.sqrt(stiffness);
  const zeta = damping / (2 * w0);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

// Exact cubic-bezier evaluator
function cubicBezier(x1, y1, x2, y2, u) {
  const x = clamp(u, 0, 1);
  let t = x;
  for (let i = 0; i < 6; i++) {
    const mt = 1 - t;
    const cx = 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t;
    const dx = 3 * mt * mt * x1 + 6 * mt * t * (x2 - x1) + 3 * t * t * (1 - x2);
    if (Math.abs(dx) < 1e-5) break;
    t = clamp(t - (cx - x) / dx, 0, 1);
  }
  const mt = 1 - t;
  return 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t;
}

const easeOut = (u) => cubicBezier(0.16, 1.0, 0.3, 1.0, u);
const easeInOut = (u) => cubicBezier(0.45, 0.0, 0.55, 1.0, u);
const easeAntic = (u) => cubicBezier(0.36, -0.35, 0.32, 1.18, u);

// Volume-preserving squash & stretch
function squashStretch(impulse, amp = 0.22) {
  const s = Math.sin(clamp(impulse, 0, 1) * Math.PI);
  const sx = 1 + s * amp;
  return { sx, sy: 1 / sx };
}

function quadArc(p0, pc, p1, u) {
  const m = 1 - u;
  return {
    x: m * m * p0.x + 2 * m * u * pc.x + u * u * p1.x,
    y: m * m * p0.y + 2 * m * u * pc.y + u * u * p1.y
  };
}

// Shape morphing between two equal-count vertex arrays
function morphPoints(a, b, u) {
  const n = Math.min(a.length, b.length);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push([lerp(a[i][0], b[i][0], u), lerp(a[i][1], b[i][1], u)]);
  }
  return out;
}

// Progressive path drawing along polyline
function drawAnimatedPath(c, pts, progress, closed = false) {
  if (!pts.length || progress <= 0.001) return;
  const full = closed ? [...pts, pts[0]] : pts;
  const segs = [];
  let total = 0;
  for (let i = 1; i < full.length; i++) {
    const d = Math.hypot(full[i][0] - full[i - 1][0], full[i][1] - full[i - 1][1]);
    segs.push(d);
    total += d;
  }
  let remain = total * clamp(progress, 0, 1);
  c.beginPath();
  c.moveTo(full[0][0], full[0][1]);
  for (let i = 1; i < full.length; i++) {
    if (remain <= 0) break;
    const len = segs[i - 1];
    if (remain >= len) {
      c.lineTo(full[i][0], full[i][1]);
      remain -= len;
    } else {
      const f = remain / Math.max(1e-4, len);
      c.lineTo(lerp(full[i - 1][0], full[i][0], f), lerp(full[i - 1][1], full[i][1], f));
      remain = 0;
    }
  }
  c.stroke();
}

function strokeStyle(c, color, width = ST.width) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = ST.join;
  c.lineCap = ST.cap;
}

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// === 2. 2.5D CAMERA RIG (WITH SEAMLESS LOOP BACK TO t=0) ===
function computeCamera(t, beat, u) {
  // Periodic seamless loop phase: smoothly returns toward t=0 in the last 0.65s!
  const loopBlend = t > DUR - 0.65 ? easeInOut((t - (DUR - 0.65)) / 0.65) : 0;
  const tauPhase = (t / DUR) * TAU;
  const beatDir = (beat.beatIdx % 2 === 0) ? 1 : -1;

  // Continuous camera drift + per-beat framing motion (never static for >0.6s!)
  const driftX = Math.sin(tauPhase * 2) * CAM_CFG.driftAmpX + Math.cos(t * 1.15) * (CAM_CFG.driftAmpX * 0.7) + (u - 0.5) * 95 * beatDir;
  const driftY = Math.cos(tauPhase * 2) * CAM_CFG.driftAmpY + Math.sin(t * 0.95) * (CAM_CFG.driftAmpY * 0.65) - (u - 0.5) * 65;
  const punch = springVal(u * beat.dur, CFG.preset.easing.stiffness, CFG.preset.easing.damping);
  const zoom = CAM_CFG.zoomBase + (beat.beatIdx % 2 === 0 ? u * CAM_CFG.zoomPunch : (1 - u) * CAM_CFG.zoomPunch) + (1 - punch) * 0.06;
  const roll = Math.sin(t * 0.85) * (CAM_CFG.rollAmpDeg * Math.PI / 180);

  // At t=0 base pose
  const base0 = { x: CAM_CFG.driftAmpX * 0.7 - 47.5, y: CAM_CFG.driftAmpY + 32.5, zoom: CAM_CFG.zoomBase + 0.06, roll: 0 };

  // Strict Addendum §5: if hybrid 3D plate cannot split into 3 layers, restrict to slow zoom only!
  if (CFG.preset.isHybrid3d && CFG.hybridLayers && !CFG.hybridLayers.parallaxSupported) {
    const slowZ = lerp(1.0 + u * 0.06, 1.0, loopBlend);
    return { x: 0, y: 0, zoom: slowZ, roll: 0, parallaxEnabled: false };
  }

  return {
    x: lerp(driftX, base0.x, loopBlend),
    y: lerp(driftY, base0.y, loopBlend),
    zoom: lerp(zoom, base0.zoom, loopBlend),
    roll: lerp(roll, base0.roll, loopBlend),
    parallaxEnabled: true
  };
}

function applyCameraLayer(c, cam, depth = 1.0) {
  c.translate(W / 2, H / 2);
  const z = 1 + (cam.zoom - 1) * (0.45 + 0.55 * depth);
  c.scale(z, z);
  c.rotate(cam.roll * depth);
  c.translate(-W / 2 + cam.x * depth, -H / 2 + cam.y * depth);
}

// Pre-seeded deterministic particles
const PARTICLES = (() => {
  const rng = mulberry32(202603);
  const arr = [];
  for (let i = 0; i < 64; i++) {
    arr.push({
      x: rng() * W,
      y: rng() * H,
      r: 3 + rng() * 9,
      vx: (rng() - 0.5) * 90 + 35,
      vy: -(25 + rng() * 75),
      depth: 0.35 + rng() * 0.95,
      phase: rng() * TAU
    });
  }
  return arr;
})();

function drawParallaxGridBg(c, cam, t, variant = 'drafting') {
  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);

  c.save();
  applyCameraLayer(c, cam, 0.38);
  const step = variant === 'cyber' ? 96 : 110;
  const scrollX = ((t * 42) % step);
  const scrollY = ((t * 28) % step);

  // Bold architectural parallax strata / bands so background motion is unmistakable yet clean (ZERO AI neon glow)
  c.fillStyle = P.surface;
  if (variant === 'abyss') {
    for (let i = -2; i < 12; i++) {
      const yy = i * 210 + ((t * 58) % 210);
      c.globalAlpha = 0.38;
      c.beginPath();
      c.moveTo(-200, yy);
      for (let xx = -200; xx <= W + 240; xx += 180) {
        c.quadraticCurveTo(xx + 90, yy - 38 * Math.sin(t * 1.4 + xx * 0.01 + i), xx + 180, yy);
      }
      c.lineTo(W + 240, yy + 75);
      c.lineTo(-200, yy + 75);
      c.closePath();
      c.fill();
    }
    c.globalAlpha = 1;
  } else if (variant === 'iso') {
    // 30-degree diagonal geological drafting lines moving steadily
    strokeStyle(c, P.surface, 3);
    c.globalAlpha = 0.85;
    const sp = 120;
    const off = (t * 68) % sp;
    for (let k = -16; k < 28; k++) {
      c.beginPath();
      c.moveTo(-240, k * sp + off);
      c.lineTo(W + 240, k * sp + off - 620);
      c.stroke();
    }
    c.globalAlpha = 1;
  } else {
    strokeStyle(c, P.surface, variant === 'cyber' ? 2.5 : 3);
    c.globalAlpha = variant === 'cyber' ? 0.9 : 0.85;
    for (let x = -step * 2; x <= W + step * 2; x += step) {
      c.beginPath();
      c.moveTo(x + scrollX, -200);
      c.lineTo(x + scrollX, H + 200);
      c.stroke();
    }
    for (let y = -step * 2; y <= H + step * 2; y += step) {
      c.beginPath();
      c.moveTo(-200, y + scrollY);
      c.lineTo(W + 200, y + scrollY);
      c.stroke();
    }
    // Moving structural accent markers at grid intersections
    c.fillStyle = P.accent;
    c.globalAlpha = 0.32;
    for (let x = -step; x <= W + step; x += step * 2) {
      for (let y = -step; y <= H + step; y += step * 2) {
        c.fillRect(x + scrollX - 6, y + scrollY - 6, 12, 12);
      }
    }
    c.globalAlpha = 1;
  }
  c.restore();
}

function drawDeterministicParticles(c, cam, t, color) {
  c.save();
  for (const pt of PARTICLES) {
    const px = ((pt.x + t * pt.vx + cam.x * pt.depth) % (W + 120) + (W + 120)) % (W + 120) - 60;
    const py = ((pt.y + t * pt.vy + cam.y * pt.depth) % (H + 120) + (H + 120)) % (H + 120) - 60;
    const pulse = 0.65 + 0.35 * Math.sin(t * 3.5 + pt.phase);
    c.fillStyle = color;
    c.globalAlpha = 0.28 * pulse;
    c.beginPath();
    c.arc(px, py, pt.r * pulse, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  c.restore();
}

// Helper: toothed vector gear (consistent stroke language)
function drawGear(c, cx, cy, rOut, rIn, teeth, angle, fillCol, strokeCol) {
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);
  c.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * TAU;
    const a1 = ((i + 0.65) / (teeth * 2)) * TAU;
    const r = i % 2 === 0 ? rOut : rIn;
    if (i === 0) c.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
    else c.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    c.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
  }
  c.closePath();
  c.fillStyle = fillCol;
  c.fill();
  strokeStyle(c, strokeCol, ST.width);
  c.stroke();

  // Inner cutout spokes (makes rotation unmistakably visible!)
  c.fillStyle = P.bg;
  c.beginPath();
  c.arc(0, 0, rIn * 0.68, 0, TAU);
  c.fill();
  c.stroke();

  strokeStyle(c, strokeCol, ST.width * 2.2);
  for (let s = 0; s < 4; s++) {
    const sa = s * (Math.PI / 2);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(sa) * rIn * 0.68, Math.sin(sa) * rIn * 0.68);
    c.stroke();
  }
  c.fillStyle = fillCol;
  c.beginPath();
  c.arc(0, 0, rIn * 0.24, 0, TAU);
  c.fill();
  strokeStyle(c, strokeCol, ST.width);
  c.stroke();
  c.restore();
}

// Maps any beat count (7 beats for 23s OR 19-22 beats for 60s) cleanly onto 7 narrative visual stages (0..6)
function normalizedStage6(idx) {
  const total = Math.max(1, CFG.beats.length);
  if (idx <= 0) return 0;
  if (idx >= total - 1) return 6;
  return Math.max(1, Math.min(5, Math.floor((idx / (total - 1)) * 6)));
}

// === 3. FIVE BESPOKE MECHANISM CHOREOGRAPHIES ===

// 3A. FLAT-SPACE-EXPLAINER: Bioluminescence (5 Distinct Illustrated Stages: 4.000m Dive -> Heat Waste -> Photophore Cell -> Molecular Catalysis -> 98% & Bio-Lamp!)
function drawBioluminescenceMechanism(c, t, beat, u, cam) {
  drawParallaxGridBg(c, cam, t, 'abyss');
  c.save();
  applyCameraLayer(c, cam, 1.0);

  const bIdx = normalizedStage6(beat.beatIdx);

  if (bIdx === 0) {
    // STAGE 0: 4.000m ABYSSAL BATHYMETRY DIVE + ANATOMICALLY SCULPTED ANGLERFISH (Layered Shading + Volumetric Esca Cone)
    // Vertical oceanographic depth ruler scrolling upward to show descent into 4.000m trench
    const depthMarks = ['200 M  SENJA', '1.000 M  TENGAH MALAM', '2.500 M  ABISAL', '4.000 M  PALUNG GELAP'];
    c.save();
    strokeStyle(c, P.accent, 2.5);
    c.globalAlpha = 0.55;
    c.beginPath(); c.moveTo(98, 410); c.lineTo(98, 1390); c.stroke();
    const scrollD = (t * 95) % 240;
    c.font = '600 22px ' + F.mono;
    c.textAlign = 'left';
    for (let i = 0; i < 5; i++) {
      const yy = 450 + i * 240 - scrollD;
      if (yy < 410 || yy > 1380) continue;
      c.fillStyle = P.accent;
      c.fillRect(90, yy, 24, 3);
      c.fillStyle = P.ink;
      c.fillText(depthMarks[i % depthMarks.length], 126, yy + 8);
    }
    c.restore();

    const swimX = W * 0.52 + Math.sin(t * 1.35) * 145;
    const swimY = H * 0.49 + Math.cos(t * 1.8) * 78;
    const tailWag = Math.sin(t * 7.2) * 38;
    const finFlutter = Math.sin(t * 6.0) * 16;

    const lureX = swimX + 205 + Math.sin(t * 3.6) * 26;
    const lureY = swimY - 135 + Math.cos(t * 3.6) * 20;

    // Volumetric underwater light cone + expanding 470nm cold photon rings
    const halo = c.createRadialGradient(lureX, lureY, 12, lureX, lureY, 340);
    halo.addColorStop(0, 'rgba(62, 224, 240, 0.42)');
    halo.addColorStop(0.45, 'rgba(62, 224, 240, 0.12)');
    halo.addColorStop(1, 'rgba(62, 224, 240, 0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(lureX, lureY, 340, 0, TAU); c.fill();

    for (let r = 0; r < 3; r++) {
      const rp = ((t * 0.85 + r * 0.33) % 1);
      c.save();
      strokeStyle(c, P.accent, 4 * (1 - rp));
      c.globalAlpha = (1 - rp) * 0.8;
      c.beginPath(); c.arc(lureX, lureY, 32 + rp * 310, 0, TAU); c.stroke();
      c.restore();
    }

    // Sculpted Deep-Sea Anglerfish (organic Bezier profile + layered gradient shading + translucent fins)
    c.save();
    c.translate(swimX, swimY);
    c.rotate(Math.sin(t * 1.35) * 0.07);

    // Caudal tail fin (translucent webbed rays)
    c.fillStyle = 'rgba(29, 78, 104, 0.65)';
    strokeStyle(c, P.accent, 3);
    c.beginPath();
    c.moveTo(-165, 0);
    c.bezierCurveTo(-225, -55 + tailWag * 0.6, -275, -105 + tailWag, -315, -92 + tailWag);
    c.quadraticCurveTo(-278, tailWag * 0.4, -315, 92 + tailWag);
    c.bezierCurveTo(-270, 98 + tailWag, -220, 50 + tailWag * 0.6, -165, 0);
    c.closePath();
    c.fill(); c.stroke();

    // Dorsal fin spines
    c.fillStyle = 'rgba(18, 43, 62, 0.9)';
    c.beginPath();
    c.moveTo(-125, -95);
    c.quadraticCurveTo(-75, -185 + finFlutter, -15, -135);
    c.quadraticCurveTo(-55, -110, -125, -95);
    c.fill(); c.stroke();

    // Sculpted body silhouette with volumetric rim-lit gradient (top lit by esca, dark abyssal belly)
    const bodyGrad = c.createLinearGradient(120, -155, -120, 155);
    bodyGrad.addColorStop(0, '#234C66');
    bodyGrad.addColorStop(0.45, '#122A3C');
    bodyGrad.addColorStop(1, '#07131D');
    c.fillStyle = bodyGrad;
    strokeStyle(c, P.ink, 4.5);
    c.beginPath();
    c.moveTo(190, 22);
    c.bezierCurveTo(195, -98, 95, -158, -32, -138);
    c.bezierCurveTo(-135, -122, -188, -42, -188, 12);
    c.bezierCurveTo(-185, 86, -110, 148, 22, 148);
    c.bezierCurveTo(118, 148, 178, 108, 196, 62);
    c.quadraticCurveTo(132, 68, 98, 34);
    c.quadraticCurveTo(142, 26, 190, 22);
    c.closePath();
    c.fill(); c.stroke();

    // Subtle lateral-line bioluminescent sensory dots
    c.fillStyle = P.accent;
    for (let d = 0; d < 6; d++) {
      c.globalAlpha = 0.45 + 0.35 * Math.sin(t * 4 + d);
      c.beginPath(); c.arc(-115 + d * 36, -18 + Math.sin(d * 0.7) * 16, 4.5, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;

    // Translucent fluttering pectoral fin
    c.fillStyle = 'rgba(62, 224, 240, 0.22)';
    strokeStyle(c, P.accent, 2.5);
    c.beginPath();
    c.ellipse(-18, 48 + finFlutter * 0.4, 52, 26, 0.35 + finFlutter * 0.015, 0, TAU);
    c.fill(); c.stroke();

    // Curved illicium stalk to esca lantern
    strokeStyle(c, P.ink, 5);
    c.beginPath();
    c.moveTo(64, -126);
    c.bezierCurveTo(115, -245, 195, -245, lureX - swimX, lureY - swimY);
    c.stroke();

    // Expressive glowing deep-sea eye + curved translucent fang teeth
    c.fillStyle = P.secondary;
    c.beginPath(); c.arc(98, -46, 22, 0, TAU); c.fill();
    c.fillStyle = '#07131D';
    c.beginPath(); c.arc(104, -46, 11, 0, TAU); c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath(); c.arc(108, -51, 4.5, 0, TAU); c.fill();

    // Lower hinged jaw & curved fangs
    const jawOpen = 10 + Math.sin(t * 3.8) * 10;
    strokeStyle(c, P.ink, 3.5);
    for (let k = 0; k < 5; k++) {
      const tx = 112 + k * 17;
      const ty = 46 + k * 2 + jawOpen * 0.5;
      c.beginPath();
      c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + 4, ty - 22, tx - 3, ty - 34);
      c.stroke();
    }
    c.restore();

    // Esca photophore bulb with pulsing luminous core
    const sq = squashStretch((t * 1.6) % 1, 0.14);
    c.save();
    c.translate(lureX, lureY);
    c.scale(sq.sx, sq.sy);
    const bulbGrad = c.createRadialGradient(-8, -8, 4, 0, 0, 36);
    bulbGrad.addColorStop(0, '#FFFFFF');
    bulbGrad.addColorStop(0.45, P.accent);
    bulbGrad.addColorStop(1, '#0F6A82');
    c.fillStyle = bulbGrad;
    c.beginPath(); c.arc(0, 0, 34, 0, TAU); c.fill();
    strokeStyle(c, P.ink, 3.5); c.stroke();
    c.restore();
  } else if (bIdx === 1) {
    // STAGE 1: THERMAL CONFLICT: INCANDESCENT BULB (90% HEAT WASTE) VS COLD PHOTOPHORE (98% LIGHT)
    const lx = 305, rx = 775, cy = 890;
    // Center divider rail
    strokeStyle(c, P.surface, 4);
    c.beginPath(); c.moveTo(W * 0.5, 470); c.lineTo(W * 0.5, 1340); c.stroke();

    // LEFT: Incandescent Bulb radiating rising wavy heat loss
    const heatHalo = c.createRadialGradient(lx, cy - 40, 20, lx, cy - 40, 230);
    heatHalo.addColorStop(0, 'rgba(244, 169, 66, 0.36)');
    heatHalo.addColorStop(1, 'rgba(244, 169, 66, 0)');
    c.fillStyle = heatHalo;
    c.beginPath(); c.arc(lx, cy - 40, 230, 0, TAU); c.fill();

    // Rising orange thermal waste waves
    strokeStyle(c, P.secondary, 5);
    for (let k = -2; k <= 2; k++) {
      c.beginPath();
      for (let yy = 0; yy < 210; yy += 14) {
        const xx = lx + k * 44 + Math.sin(yy * 0.08 - t * 11 + k) * 14;
        if (yy === 0) c.moveTo(xx, cy - 165 - yy);
        else c.lineTo(xx, cy - 165 - yy);
      }
      c.stroke();
    }
    // Glass bulb silhouette + glowing coil
    c.fillStyle = 'rgba(244, 169, 66, 0.16)';
    strokeStyle(c, P.secondary, 5);
    c.beginPath(); c.arc(lx, cy - 35, 118, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = P.surface;
    roundRectPath(c, lx - 54, cy + 72, 108, 72, 10); c.fill(); c.stroke();
    // Glowing filament coil
    strokeStyle(c, '#FFF3D1', 5);
    c.beginPath();
    for (let fx = -48; fx <= 48; fx += 12) {
      const fy = cy - 42 + (fx % 24 === 0 ? -18 : 18);
      if (fx === -48) c.moveTo(lx + fx, fy);
      else c.lineTo(lx + fx, fy);
    }
    c.stroke();

    // RIGHT: Cold Bioluminescent Photophore Orb (0% heat waves, crisp radial 470nm rings)
    const coldHalo = c.createRadialGradient(rx, cy - 40, 15, rx, cy - 40, 240);
    coldHalo.addColorStop(0, 'rgba(62, 224, 240, 0.45)');
    coldHalo.addColorStop(1, 'rgba(62, 224, 240, 0)');
    c.fillStyle = coldHalo;
    c.beginPath(); c.arc(rx, cy - 40, 240, 0, TAU); c.fill();

    for (let r = 0; r < 3; r++) {
      const rp = (t * 0.9 + r * 0.33) % 1;
      c.save();
      strokeStyle(c, P.accent, 4 * (1 - rp));
      c.globalAlpha = 1 - rp;
      c.beginPath(); c.arc(rx, cy - 40, 75 + rp * 175, 0, TAU); c.stroke();
      c.restore();
    }
    const orbG = c.createRadialGradient(rx - 22, cy - 64, 14, rx, cy - 40, 110);
    orbG.addColorStop(0, '#FFFFFF');
    orbG.addColorStop(0.5, P.accent);
    orbG.addColorStop(1, '#124D64');
    c.fillStyle = orbG;
    strokeStyle(c, P.ink, 4.5);
    c.beginPath(); c.arc(rx, cy - 40, 108, 0, TAU); c.fill(); c.stroke();

    // Readouts
    c.textAlign = 'center';
    c.font = '700 68px ' + F.mono;
    c.fillStyle = P.secondary; c.fillText('90% PANAS', lx, cy + 255);
    c.fillStyle = P.accent; c.fillText('98% CAHAYA', rx, cy + 255);
    c.font = '700 26px ' + F.body;
    c.fillStyle = P.ink;
    c.fillText('BOHLAM PIJAR', lx, cy + 302);
    c.fillText('FOTOPOR DINGIN', rx, cy + 302);
  } else if (bIdx === 2) {
    // STAGE 2: MICROSCOPIC PHOTOPHORE ORGAN CROSS-SECTION (Capillaries + Photocyte Chambers + Reflector Plate)
    const cx = W * 0.5, cy = H * 0.49;

    // Parabolic biological reflector bowl behind photocytes
    const refGrad = c.createLinearGradient(cx - 340, cy - 260, cx + 340, cy + 260);
    refGrad.addColorStop(0, '#1B3A4E');
    refGrad.addColorStop(0.5, '#0F2536');
    refGrad.addColorStop(1, '#1B3A4E');
    c.fillStyle = refGrad;
    strokeStyle(c, P.accent, 5);
    c.beginPath();
    c.ellipse(cx, cy, 385, 295, 0, 0, TAU);
    c.fill(); c.stroke();

    // Stacked guanine crystal reflector arc inside organ
    strokeStyle(c, P.ink, 6);
    c.setLineDash([28, 16]);
    c.lineDashOffset = -t * 90;
    c.beginPath(); c.arc(cx, cy, 315, Math.PI * 0.65, Math.PI * 2.35); c.stroke();
    c.setLineDash([]);

    // 6 Pulsing Photocyte Cells arranged symmetrically inside organ
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * TAU + t * 0.35;
      const px = cx + Math.cos(ang) * 165;
      const py = cy + Math.sin(ang) * 130;
      const pulse = 1 + 0.14 * Math.sin(t * 4.5 + k);
      const cellG = c.createRadialGradient(px - 10, py - 10, 6, px, py, 64 * pulse);
      cellG.addColorStop(0, '#E8FCFF');
      cellG.addColorStop(0.45, P.accent);
      cellG.addColorStop(1, '#123A4E');
      c.fillStyle = cellG;
      strokeStyle(c, P.ink, 3.5);
      c.beginPath(); c.arc(px, py, 56 * pulse, 0, TAU); c.fill(); c.stroke();
    }

    // Oxygen capillary vessels feeding O2 particles from left & right into center chamber
    strokeStyle(c, P.secondary, 8);
    c.beginPath(); c.moveTo(80, cy - 175); c.quadraticCurveTo(280, cy - 80, cx, cy); c.stroke();
    c.beginPath(); c.moveTo(W - 80, cy + 175); c.quadraticCurveTo(W - 280, cy + 80, cx, cy); c.stroke();

    for (let d = 0; d < 8; d++) {
      const fu = (t * 0.65 + d * 0.125) % 1;
      const pL = quadArc({ x: 80, y: cy - 175 }, { x: 280, y: cy - 80 }, { x: cx, y: cy }, fu);
      const pR = quadArc({ x: W - 80, y: cy + 175 }, { x: W - 280, y: cy + 80 }, { x: cx, y: cy }, fu);
      c.fillStyle = P.secondary;
      c.beginPath(); c.arc(pL.x, pL.y, 14, 0, TAU); c.fill();
      c.beginPath(); c.arc(pR.x, pR.y, 14, 0, TAU); c.fill();
    }

    c.textAlign = 'center';
    c.font = '700 30px ' + F.mono;
    c.fillStyle = P.ink;
    c.fillText('ORGAN FOTOPOR MIKROSKOPIS', cx, cy + 365);
    c.fillStyle = P.secondary;
    c.font = '600 24px ' + F.mono;
    c.fillText('KAPILER OKSIGEN -> SEL FOTOSIT', cx, cy + 408);
  } else if (bIdx === 3 || bIdx === 4) {
    // STAGE 3 & 4: MOLECULAR CATALYSIS (3D-Shaded Luciferase Enzyme + UPRIGHT LH2 Luciferin + O2 -> 470nm Photons!)
    const cycle = (u * 1.15) % 1;
    const dockU = clamp(cycle / 0.42, 0, 1);
    const clampU = clamp((cycle - 0.38) / 0.24, 0, 1);
    const burstU = clamp((cycle - 0.56) / 0.44, 0, 1);

    const cx = W * 0.5;
    const cy = H * 0.48;

    // 1. Sculpted 3D-Shaded Luciferase Enzyme Pocket (layered volumetric radial gradient, NOT flat Pac-Man!)
    const jawAngle = lerp(0.54, 0.10, easeAntic(clampU)) + Math.sin(t * 3.0) * 0.035;
    const sq = squashStretch(clampU, 0.20);
    c.save();
    c.translate(cx + 45, cy);
    c.scale(sq.sx, sq.sy);
    const enzGrad = c.createRadialGradient(-55, -65, 25, 0, 0, 225);
    enzGrad.addColorStop(0, '#275975');
    enzGrad.addColorStop(0.55, '#133146');
    enzGrad.addColorStop(1, '#091A27');
    c.fillStyle = enzGrad;
    strokeStyle(c, P.accent, 6);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 215, jawAngle, TAU - jawAngle);
    c.closePath();
    c.fill(); c.stroke();

    // Inner catalytic binding pocket & specular rim highlight
    strokeStyle(c, 'rgba(232, 248, 255, 0.72)', 4);
    c.beginPath();
    c.arc(0, 0, 142, jawAngle + 0.22, TAU - jawAngle - 0.22);
    c.stroke();
    strokeStyle(c, P.secondary, 3);
    c.setLineDash([14, 12]);
    c.beginPath();
    c.arc(0, 0, 96, jawAngle + 0.35, TAU - jawAngle - 0.35);
    c.stroke();
    c.setLineDash([]);
    c.restore();

    // 2. Luciferin Hexagon Molecule traveling along curved arc: HEXAGON rotates, LABEL "LH2" STAYS 100% UPRIGHT!
    const startP = { x: 150, y: cy + 245 };
    const ctrlP = { x: 260, y: cy - 255 };
    const endP = { x: cx + 25, y: cy };
    const molPos = quadArc(startP, ctrlP, endP, easeOut(dockU));
    const molRot = t * 1.9 * (1 - clampU);

    c.save();
    c.translate(molPos.x, molPos.y);
    c.save();
    c.rotate(molRot);
    const molG = c.createRadialGradient(-14, -14, 6, 0, 0, 64);
    molG.addColorStop(0, '#FFF5D6');
    molG.addColorStop(0.55, burstU > 0.05 ? P.accent : P.secondary);
    molG.addColorStop(1, burstU > 0.05 ? '#0F748A' : '#B86910');
    c.fillStyle = molG;
    strokeStyle(c, P.ink, 4.5);
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      const rx = Math.cos(a) * 62;
      const ry = Math.sin(a) * 62;
      if (k === 0) c.moveTo(rx, ry);
      else c.lineTo(rx, ry);
    }
    c.closePath();
    c.fill(); c.stroke();
    c.restore();

    // Upright crisp text (ZERO upside-down rotation!)
    c.fillStyle = P.bg;
    c.font = '700 28px ' + F.mono;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('LH2', 0, 2);
    c.restore();

    // 3. O2 Doublet Molecules swooping in from upper right (with upright "O2" label)
    const o2Pos = quadArc({ x: W - 120, y: cy - 335 }, { x: W - 200, y: cy - 40 }, { x: cx + 108, y: cy - 22 }, easeOut(clamp(cycle / 0.5, 0, 1)));
    c.save();
    c.translate(o2Pos.x, o2Pos.y);
    c.save();
    c.rotate(-t * 2.4);
    c.fillStyle = P.ink;
    strokeStyle(c, P.accent, 4);
    c.beginPath(); c.arc(-22, 0, 24, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.arc(22, 0, 24, 0, TAU); c.fill(); c.stroke();
    c.restore();
    c.fillStyle = P.bg;
    c.font = '700 20px ' + F.mono;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('O2', 0, 1);
    c.restore();

    // 4. Expanding 470nm Photon Waves shooting out in 8 coherent directions!
    if (burstU > 0.01) {
      for (let ray = 0; ray < 8; ray++) {
        const ang = (ray / 8) * TAU + t * 0.4;
        const dist = lerp(70, 440, easeOut(burstU));
        c.save();
        c.translate(cx + 20, cy);
        c.rotate(ang);
        strokeStyle(c, ray % 2 === 0 ? P.accent : P.secondary, 5.5);
        c.globalAlpha = 1 - burstU * 0.68;
        c.beginPath();
        for (let px = 60; px <= dist; px += 14) {
          const py = Math.sin((px - t * 320) * 0.08) * 18;
          if (px === 60) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.stroke();
        c.fillStyle = P.accent;
        c.beginPath(); c.arc(dist, 0, 11, 0, TAU); c.fill();
        c.restore();
      }
    }

    c.fillStyle = P.ink;
    c.font = '700 28px ' + F.mono;
    c.textAlign = 'center';
    c.fillText('LUCIFERIN + O2', molPos.x, molPos.y + 92);
    c.fillStyle = P.accent;
    c.fillText('ENZIM LUCIFERASE', cx + 45, cy + 258);
  } else if (bIdx === 5) {
    // STAGE 5: 98% Cold Light vs 10% Incandescent Bulb kinetic bar readout
    const sp = springVal(u * beat.dur, 180, 14);
    const val98 = Math.round(98 * clamp(sp, 0, 1));
    const val10 = Math.round(10 * clamp(sp, 0, 1));

    const lx = 290, by = 1040;
    const h10 = lerp(0, 140, clamp(sp, 0, 1));
    c.fillStyle = P.surface;
    roundRectPath(c, lx - 95, by - 460, 190, 460, 14); c.fill();
    c.fillStyle = P.secondary;
    roundRectPath(c, lx - 95, by - h10, 190, h10, 14); c.fill();
    strokeStyle(c, P.secondary, 5);
    for (let k = -1; k <= 1; k++) {
      c.beginPath();
      for (let yy = 0; yy < 210; yy += 16) {
        const xx = lx + k * 46 + Math.sin(yy * 0.08 - t * 11 + k) * 14;
        if (yy === 0) c.moveTo(xx, by - h10 - 20 - yy);
        else c.lineTo(xx, by - h10 - 20 - yy);
      }
      c.stroke();
    }

    const rx = 770;
    const h98 = lerp(0, 450, clamp(sp, 0, 1));
    c.fillStyle = P.surface;
    roundRectPath(c, rx - 95, by - 460, 190, 460, 14); c.fill();
    c.fillStyle = P.accent;
    roundRectPath(c, rx - 95, by - h98, 190, h98, 14); c.fill();

    c.textAlign = 'center';
    c.font = '700 84px ' + F.mono;
    c.fillStyle = P.secondary; c.fillText(val10 + '%', lx, by + 95);
    c.fillStyle = P.accent; c.fillText(val98 + '%', rx, by + 95);
    c.font = '700 28px ' + F.body;
    c.fillStyle = P.ink;
    c.fillText('BOHLAM PIJAR', lx, by + 142);
    c.fillText('BIOLUMINESENSI', rx, by + 142);
  } else {
    // STAGE 6 (FINALE): FUTURE BIO-LIGHT ARCHITECTURE (Zero-Electricity Bioluminescent Street Lamps & Living Photophores)
    const groundY = 1235;
    c.fillStyle = P.surface;
    c.fillRect(-100, groundY, W + 200, 320);
    strokeStyle(c, P.accent, 4);
    c.beginPath(); c.moveTo(-100, groundY); c.lineTo(W + 200, groundY); c.stroke();

    const lampXs = [235, 540, 845];
    lampXs.forEach((lx, li) => {
      const h = li === 1 ? 520 : 420;
      const topY = groundY - h;
      // Sleek architectural bio-lamp pole
      strokeStyle(c, P.ink, 9);
      c.beginPath(); c.moveTo(lx, groundY); c.lineTo(lx, topY + 60); c.stroke();

      // Volumetric downward cold-cyan light cone illuminating walkway
      const cone = c.createLinearGradient(lx, topY + 30, lx, groundY);
      cone.addColorStop(0, 'rgba(62, 224, 240, 0.38)');
      cone.addColorStop(1, 'rgba(62, 224, 240, 0.02)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(lx - 42, topY + 45);
      c.lineTo(lx + 42, topY + 45);
      c.lineTo(lx + 155, groundY);
      c.lineTo(lx - 155, groundY);
      c.closePath();
      c.fill();

      // Glass bio-capsule pulsing with living cyan photophores
      const pulse = 1 + 0.08 * Math.sin(t * 3.4 + li * 1.4);
      const capG = c.createRadialGradient(lx, topY + 12, 8, lx, topY + 12, 68 * pulse);
      capG.addColorStop(0, '#FFFFFF');
      capG.addColorStop(0.55, P.accent);
      capG.addColorStop(1, '#10495C');
      c.fillStyle = capG;
      strokeStyle(c, P.ink, 4);
      roundRectPath(c, lx - 48, topY - 45, 96, 118, 48); c.fill(); c.stroke();
    });

    c.textAlign = 'center';
    c.font = '700 54px ' + F.mono;
    c.fillStyle = P.accent;
    c.fillText('470 NM • 0% PANAS', W * 0.5, groundY + 95);
    c.font = '700 26px ' + F.body;
    c.fillStyle = P.ink;
    c.fillText('INSPIRASI LAMPU BIO TANPA LISTRIK', W * 0.5, groundY + 142);
  }
  c.restore();
  drawDeterministicParticles(c, cam, t, P.accent);
}

// 3B. PRECISE-MECHANISM: Antikythera Clockwork (Coupled Gears + Blueprint Path Draw + Rotating Saros Zodiac Ring)
function drawAntikytheraMechanism(c, t, beat, u, cam) {
  drawParallaxGridBg(c, cam, t, 'drafting');

  // Continuous horological vernier caliper rails moving steadily across top & bottom technical margins
  c.save();
  applyCameraLayer(c, cam, 0.85);
  const railOff = (t * 155) % 90;
  strokeStyle(c, P.ink, 3.5);
  c.fillStyle = P.surface;
  c.fillRect(-120, 428, W + 240, 42);
  c.strokeRect(-120, 428, W + 240, 42);
  c.fillRect(-120, 1364, W + 240, 42);
  c.strokeRect(-120, 1364, W + 240, 42);
  for (let rx = -180; rx <= W + 180; rx += 45) {
    const x1 = rx + railOff;
    const x2 = rx - railOff;
    c.beginPath(); c.moveTo(x1, 428); c.lineTo(x1, rx % 90 === 0 ? 464 : 450); c.stroke();
    c.beginPath(); c.moveTo(x2, 1406); c.lineTo(x2, rx % 90 === 0 ? 1370 : 1384); c.stroke();
  }
  // Opposing brass & blueprint index carriages gliding continuously across top & bottom tracks
  const topCarX = W - 160 - ((t * 210) % (W - 320));
  const botCarX = 160 + ((t * 210) % (W - 320));
  c.fillStyle = P.secondary;
  roundRectPath(c, topCarX - 44, 420, 88, 56, 6); c.fill(); c.stroke();
  c.fillStyle = P.accent;
  roundRectPath(c, botCarX - 44, 1356, 88, 56, 6); c.fill(); c.stroke();
  c.restore();

  c.save();
  applyCameraLayer(c, cam, 1.0);

  const cx = W * 0.5;
  const cy = H * 0.47;
  const bIdx = normalizedStage6(beat.beatIdx);
  const omega = t * 1.65;

  if (bIdx === 0 || bIdx >= 6) {
    // Full-frame coupled 5-gear bronze train + reciprocating connecting rod
    drawGear(c, cx - 125, cy - 85, 245, 208, 22, omega, P.accent, P.ink);
    drawGear(c, cx + 225, cy - 235, 168, 136, 16, -omega * (22 / 16) + 0.22, P.secondary, P.ink);
    drawGear(c, cx + 205, cy + 185, 195, 160, 18, -omega * (22 / 18) + 0.12, P.surface, P.ink);
    drawGear(c, cx - 255, cy + 255, 142, 112, 12, -omega * (22 / 12) + 0.35, P.secondary, P.ink);
    drawGear(c, cx - 310, cy - 310, 118, 92, 10, -omega * (22 / 10), P.surface, P.ink);

    // Animated hand-crank arm orbiting on lower gear + sweeping brass counterweight bar
    const crX = cx - 255 + Math.cos(-omega * (22 / 12)) * 185;
    const crY = cy + 255 + Math.sin(-omega * (22 / 12)) * 185;
    strokeStyle(c, P.ink, 16);
    c.beginPath(); c.moveTo(cx - 255, cy + 255); c.lineTo(crX, crY); c.stroke();
    c.fillStyle = P.accent;
    c.beginPath(); c.arc(crX, crY, 32, 0, TAU); c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();
  } else if (bIdx === 1) {
    // BEAT 1: Crank-Driven Reciprocating Torque Linkage & Assembling Bronze Gear Shafts!
    const asm = easeInOut(u);
    const shiftX = lerp(-150, 140, asm);
    const shiftY = lerp(85, -75, asm);
    drawGear(c, cx - 140 + shiftX * 0.7, cy - 60 + shiftY * 0.6, 255, 214, 20, omega * 1.1, P.accent, P.ink);
    drawGear(c, cx + 215 - shiftX * 0.65, cy - 220 + shiftY * 0.8, 172, 138, 14, -omega * 1.55, P.secondary, P.ink);
    drawGear(c, cx + 190 - shiftX * 0.5, cy + 195 - shiftY * 0.7, 192, 156, 16, -omega * 1.35, P.secondary, P.ink);
    drawGear(c, cx - 260 + shiftX * 0.8, cy + 240 - shiftY * 0.5, 138, 108, 12, omega * 1.8, P.accent, P.ink);

    // Heavy horizontal reciprocating brass drive rod spanning across center cells
    const crankA = omega * 2.1;
    const pin1X = cx - 140 + shiftX * 0.7 + Math.cos(crankA) * 145;
    const pin1Y = cy - 60 + shiftY * 0.6 + Math.sin(crankA) * 145;
    const pistonX = cx + 235 + Math.cos(crankA) * 155;
    const pistonY = cy - 60 + shiftY * 0.6;
    strokeStyle(c, P.ink, 22);
    c.beginPath(); c.moveTo(pin1X, pin1Y); c.lineTo(pistonX, pistonY); c.stroke();
    strokeStyle(c, P.accent, 10);
    c.beginPath(); c.moveTo(pin1X, pin1Y); c.lineTo(pistonX, pistonY); c.stroke();
    c.fillStyle = P.secondary;
    roundRectPath(c, pistonX - 42, pistonY - 48, 84, 96, 8); c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();
    c.fillStyle = P.accent;
    c.beginPath(); c.arc(pin1X, pin1Y, 24, 0, TAU); c.fill(); c.stroke();
  } else if (bIdx === 2 || bIdx === 3) {
    // Epicyclic Pin-and-Slot Differential Arm + Meshing Side Pinions + Blueprint Path Drawing
    drawGear(c, cx - 320, cy - 295, 135, 106, 12, omega * 1.4, P.secondary, P.ink);
    drawGear(c, cx + 320, cy + 295, 135, 106, 12, -omega * 1.4, P.secondary, P.ink);
    drawGear(c, cx, cy, 315, 272, 26, omega * 1.0, P.surface, P.ink);
    drawGear(c, cx, cy, 195, 162, 16, -omega * 1.55, P.accent, P.ink);

    // Eccentric pin driving oscillating slotted follower arm
    const pinX = cx + Math.cos(omega * 2.4) * 135;
    const pinY = cy + Math.sin(omega * 2.4) * 135;
    const pivotX = cx + 305;
    const pivotY = cy + 205;
    const armAng = Math.atan2(pinY - pivotY, pinX - pivotX);

    c.save();
    c.translate(pivotX, pivotY);
    c.rotate(armAng);
    c.fillStyle = P.secondary;
    roundRectPath(c, -30, -28, 520, 56, 26); c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();
    c.fillStyle = P.bg;
    roundRectPath(c, 125, -12, 310, 24, 12); c.fill();
    c.restore();

    c.fillStyle = P.accent;
    c.beginPath(); c.arc(pinX, pinY, 22, 0, TAU); c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();

    // Animated Blueprint Dimension Path Drawing
    const pathPts = [
      [110, cy - 360], [cx, cy - 360], [cx, cy - 315],
      [W - 120, cy - 360], [W - 120, cy + 360], [110, cy + 360]
    ];
    strokeStyle(c, P.secondary, 5);
    drawAnimatedPath(c, pathPts, easeOut(clamp(u * 1.35, 0, 1)), false);
  } else {
    // Rotating Outer Bronze Zodiac / Saros Bezel Ring + Sweeping Planetary Discs + Kinetic Counter
    const sp = springVal(u * beat.dur, 240, 20);
    // High-contrast rotating engraved bezel ring + bronze counter-rotating inner gear!
    drawGear(c, cx, cy - 35, 375, 326, 28, omega * 0.72, P.secondary, P.ink);
    drawGear(c, cx, cy - 35, 242, 208, 20, -omega * 1.15, P.accent, P.ink);
    c.fillStyle = P.bg;
    c.beginPath(); c.arc(cx, cy - 35, 165, 0, TAU); c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();

    // Engraved spiral drawn progressively & rotating with calendar ring
    c.save();
    c.translate(cx, cy - 35);
    c.rotate(omega * 0.55);
    const dialPts = [];
    for (let a = 0; a <= 72; a++) {
      const ang = (a / 72) * TAU * 2.5;
      const rad = 32 + a * 1.8;
      dialPts.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
    }
    strokeStyle(c, P.ink, 6);
    drawAnimatedPath(c, dialPts, clamp(0.45 + u * 0.55, 0, 1), false);
    c.restore();

    // Orbiting Sun & Moon Pointer Arms with bold planetary discs
    const sunA = t * 1.55;
    const moonA = -t * 2.65;
    strokeStyle(c, P.accent, 12);
    c.beginPath(); c.moveTo(cx, cy - 35); c.lineTo(cx + Math.cos(sunA) * 335, cy - 35 + Math.sin(sunA) * 335); c.stroke();
    c.fillStyle = P.accent;
    c.beginPath(); c.arc(cx + Math.cos(sunA) * 335, cy - 35 + Math.sin(sunA) * 335, 42, 0, TAU); c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();

    strokeStyle(c, P.ink, 10);
    c.beginPath(); c.moveTo(cx, cy - 35); c.lineTo(cx + Math.cos(moonA) * 245, cy - 35 + Math.sin(moonA) * 245); c.stroke();
    c.fillStyle = P.surface;
    c.beginPath(); c.arc(cx + Math.cos(moonA) * 245, cy - 35 + Math.sin(moonA) * 245, 34, 0, TAU); c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();

    // Counter readout
    const cnt = Math.round(223 * clamp(sp, 0, 1));
    c.fillStyle = P.ink;
    c.font = '700 84px ' + F.mono;
    c.textAlign = 'center';
    c.fillText(cnt + ' BLN', cx, cy + 402);
    c.fillStyle = P.accent;
    c.font = '700 26px ' + F.body;
    c.fillText('SIKLUS GERHANA SAROS', cx, cy + 438);
  }
  c.restore();
}

// 3C. DARK-KEYNOTE: CyberByte ID Protocol & Packet Kinematics (HTTP Intercept -> HSTS Shield + Live Waterfall!)
function drawCyberProtocolMechanism(c, t, beat, u, cam) {
  drawParallaxGridBg(c, cam, t, 'cyber');
  c.save();
  applyCameraLayer(c, cam, 1.0);

  const bIdx = normalizedStage6(beat.beatIdx);
  const protectedMode = bIdx >= 4;
  const busY = H * 0.45;
  const leftX = 185, rightX = W - 185, midX = W * 0.5;

  // Upper moving Protocol Signal Trace (clean oscilloscope / network throughput pulse across upper cells!)
  c.save();
  strokeStyle(c, protectedMode ? P.accent : P.secondary, 5);
  c.globalAlpha = 0.72;
  c.beginPath();
  for (let wx = 72; wx <= W - 72; wx += 18) {
    const wy = 455 + Math.sin(wx * 0.025 - t * 8.5) * (protectedMode ? 18 : 34) * (0.6 + 0.4 * Math.cos(wx * 0.012 + t * 3));
    if (wx === 72) c.moveTo(wx, wy);
    else c.lineTo(wx, wy);
  }
  c.stroke();
  c.restore();

  // Network Bus Track (animated marching dashes!)
  strokeStyle(c, protectedMode ? P.accent : P.secondary, 8);
  c.setLineDash([34, 20]);
  c.lineDashOffset = -t * 240;
  c.beginPath();
  c.moveTo(leftX, busY);
  c.lineTo(rightX, busY);
  c.stroke();
  c.setLineDash([]);

  // Left Node: Browser / Client
  c.fillStyle = P.surface;
  strokeStyle(c, P.ink, 4);
  roundRectPath(c, leftX - 88, busY - 74, 176, 148, 12); c.fill(); c.stroke();
  c.fillStyle = P.ink;
  c.font = '700 26px ' + F.mono;
  c.textAlign = 'center';
  c.fillText('BROWSER', leftX, busY + 8);

  // Right Node: Server API
  c.fillStyle = P.surface;
  strokeStyle(c, protectedMode ? P.accent : P.ink, 4);
  roundRectPath(c, rightX - 88, busY - 74, 176, 148, 12); c.fill(); c.stroke();
  c.fillStyle = protectedMode ? P.accent : P.ink;
  c.fillText('SERVER', rightX, busY + 8);

  if (!protectedMode) {
    // ATTACK MECHANISM: Rogue MITM Node drops down & intercepts HTTP packet, siphoning session cookie!
    const dropY = lerp(busY - 330, busY - 205, springVal(u * beat.dur + (bIdx > 0 ? 1 : 0), 280, 20));
    c.fillStyle = P.surface;
    strokeStyle(c, P.secondary, 5);
    roundRectPath(c, midX - 135, dropY - 56, 270, 112, 10); c.fill(); c.stroke();
    c.fillStyle = P.secondary;
    c.font = '700 28px ' + F.mono;
    c.fillText('ROGUE WI-FI', midX, dropY + 10);

    // Flying Packets getting hooked upward to Rogue MITM
    for (let k = 0; k < 3; k++) {
      const pU = (t * 0.78 + k * 0.333) % 1;
      let px, py, stolen = false;
      if (pU < 0.5) {
        px = lerp(leftX + 95, midX, pU * 2);
        py = busY;
      } else {
        stolen = true;
        const q = (pU - 0.5) * 2;
        const pt = quadArc({ x: midX, y: busY }, { x: midX - 70, y: busY - 95 }, { x: midX, y: dropY + 58 }, easeOut(q));
        px = pt.x; py = pt.y;
      }
      c.fillStyle = stolen ? P.secondary : P.ink;
      roundRectPath(c, px - 62, py - 26, 124, 52, 8); c.fill();
      c.fillStyle = P.bg;
      c.font = '700 21px ' + F.mono;
      c.fillText(stolen ? 'COOKIE!' : 'HTTP://', px, py + 8);
    }

    // Big kinetic timing readout below bus
    c.fillStyle = P.secondary;
    c.font = '700 96px ' + F.mono;
    c.fillText('0,1 DETIK', midX, busY + 210);
    c.fillStyle = P.ink;
    c.font = '700 26px ' + F.body;
    c.fillText('SSL DOWNGRADE TANPA HSTS', midX, busY + 252);
  } else {
    // DEFENSE MECHANISM: HSTS Header Bar slams in -> Morphing Geometric Shield deflects attacks!
    const sp = springVal(u * beat.dur, 300, 22);
    const barY = lerp(busY - 320, busY - 210, clamp(sp, 0, 1.15));
    c.fillStyle = P.accent;
    roundRectPath(c, 130, barY - 40, W - 260, 80, 10); c.fill();
    c.fillStyle = P.bg;
    c.font = '700 27px ' + F.mono;
    c.fillText('Strict-Transport-Security: max-age=31536000', midX, barY + 10);

    // Shape-morphing emerald shield at center
    const sqPts = [[-75,-75],[75,-75],[75,75],[-75,75],[-75,0],[75,0]];
    const shPts = [[0,-118],[108,-68],[95,48],[0,124],[-95,48],[-108,-68]];
    const mPts = morphPoints(sqPts, shPts, clamp(sp, 0, 1));
    c.save();
    c.translate(midX, busY);
    c.fillStyle = P.surface;
    strokeStyle(c, P.accent, 6);
    c.beginPath();
    mPts.forEach((p, idx) => idx === 0 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]));
    c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = P.accent;
    c.font = '700 32px ' + F.mono;
    c.fillText('TLS', 0, 12);
    c.restore();

    // Encrypted emerald packets flying unbroken left->right
    for (let k = 0; k < 3; k++) {
      const pU = (t * 0.88 + k * 0.333) % 1;
      const px = lerp(leftX + 100, rightX - 100, pU);
      const py = busY + (k % 2 === 0 ? -155 : 155) * Math.sin(pU * Math.PI) * 0.25;
      c.fillStyle = P.accent;
      roundRectPath(c, px - 58, py - 24, 116, 48, 8); c.fill();
      c.fillStyle = P.bg;
      c.font = '700 21px ' + F.mono;
      c.fillText('HTTPS', px, py + 7);
    }

    // Rejected red MITM spark bouncing off shield
    const atkU = (t * 1.15) % 1;
    const bouncePos = atkU < 0.5
      ? { x: midX, y: lerp(busY + 260, busY + 135, atkU * 2) }
      : { x: lerp(midX, midX + 280, (atkU - 0.5) * 2), y: lerp(busY + 135, busY + 280, (atkU - 0.5) * 2) };
    c.fillStyle = P.secondary;
    c.beginPath(); c.arc(bouncePos.x, bouncePos.y, 20, 0, TAU); c.fill();

    c.fillStyle = P.accent;
    c.font = '700 92px ' + F.mono;
    c.fillText('1 BARIS', midX, busY + 230);
  }

  // Lower Live HTTP/TLS Packet Waterfall Bars (moving horizontally across lower 4 grid cells!)
  c.save();
  const wfY = busY + 315;
  c.fillStyle = P.surface;
  strokeStyle(c, protectedMode ? P.accent : P.secondary, 3);
  roundRectPath(c, 84, wfY, W - 168, 225, 10); c.fill(); c.stroke();
  for (let row = 0; row < 4; row++) {
    const ry = wfY + 34 + row * 48;
    const barW = 240 + (row % 2) * 110;
    const barX = 112 + (((t * (220 + row * 38) + row * 185) % (W - 224 - barW)));
    c.fillStyle = protectedMode ? P.accent : (row % 2 === 0 ? P.secondary : P.ink);
    c.globalAlpha = 0.85;
    roundRectPath(c, barX, ry, barW, 26, 5); c.fill();
  }
  c.globalAlpha = 1;
  c.restore();

  c.restore();
}

// 3D. ISO-INFOGRAPHIC: Persian Qanat Isometric Gravity Flow & Cutaway
function drawQanatIsoMechanism(c, t, beat, u, cam) {
  drawParallaxGridBg(c, cam, t, 'iso');
  c.save();
  applyCameraLayer(c, cam, 1.0);

  const bIdx = normalizedStage6(beat.beatIdx);

  if (bIdx === 4 || bIdx === 5) {
    // Evaporation Comparison: Surface Canal (20%) vs Underground Qanat (95%)
    const sp = springVal(u * beat.dur, 200, 17);
    const by = 1120;
    // Left surface canal shrinking under blazing desert sun
    c.fillStyle = P.surface; roundRectPath(c, 150, by - 440, 320, 440, 12); c.fill();
    c.fillStyle = P.secondary; roundRectPath(c, 150, by - 95 * sp, 320, 95 * sp, 12); c.fill();
    // Rising evaporation steam ribbons
    strokeStyle(c, P.secondary, 6);
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      for (let yy = 0; yy < 240; yy += 18) {
        const xx = 205 + k * 70 + Math.sin(yy * 0.06 - t * 10 + k) * 16;
        if (yy === 0) c.moveTo(xx, by - 120 - yy);
        else c.lineTo(xx, by - 120 - yy);
      }
      c.stroke();
    }
    // Right underground qanat preserving 95% cool aquifer flow
    c.fillStyle = P.surface; roundRectPath(c, 610, by - 440, 320, 440, 12); c.fill();
    c.fillStyle = P.accent; roundRectPath(c, 610, by - 418 * sp, 320, 418 * sp, 12); c.fill();

    c.textAlign = 'center';
    c.font = '700 84px ' + F.mono;
    c.fillStyle = P.secondary; c.fillText(Math.round(20 * sp) + '%', 310, by + 95);
    c.fillStyle = P.accent; c.fillText(Math.round(95 * sp) + '%', 770, by + 95);
    c.font = '700 28px ' + F.body;
    c.fillStyle = P.ink;
    c.fillText('KANAL TERBUKA', 310, by + 140);
    c.fillText('TEROWONGAN QANAT', 770, by + 140);
  } else {
    // Isometric Cross-Section: Mountain Aquifer -> Sloped Underground Tunnel -> Air Shafts -> Oasis Bloom!
    // Geological mountain slope polygon
    c.fillStyle = P.surface;
    strokeStyle(c, P.ink, 4);
    c.beginPath();
    c.moveTo(40, 620);
    c.lineTo(310, 480);
    c.lineTo(660, 740);
    c.lineTo(1040, 860);
    c.lineTo(1040, 1340);
    c.lineTo(40, 1340);
    c.closePath();
    c.fill();
    c.stroke();

    // Animated rain droplets feeding the mountain aquifer
    strokeStyle(c, P.accent, 5);
    for (let r = 0; r < 10; r++) {
      const rx = 100 + r * 36;
      const ry = 320 + ((t * 280 + r * 53) % 240);
      c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 10, ry + 34); c.stroke();
    }

    // Mother Well Aquifer Reservoir (pulsing water level)
    c.fillStyle = P.accent;
    const aqTop = 760 + Math.sin(t * 3.2) * 14;
    c.beginPath();
    c.ellipse(230, aqTop + 140, 145, 110, -0.15, 0, TAU);
    c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();

    // Gently sloped Underground Qanat Tunnel (gravity 1:1000 slope!)
    c.fillStyle = P.bg;
    c.beginPath();
    c.moveTo(230, 920);
    c.lineTo(950, 1045);
    c.lineTo(950, 1110);
    c.lineTo(230, 985);
    c.closePath();
    c.fill();
    strokeStyle(c, P.ink, 4); c.stroke();

    // Flowing Turquoise Gravity Stream inside Tunnel (continuous coherent directional flow!)
    strokeStyle(c, P.accent, 22);
    c.setLineDash([56, 26]);
    c.lineDashOffset = -t * 260;
    c.beginPath();
    c.moveTo(230, 962);
    c.lineTo(960, 1086);
    c.stroke();
    c.setLineDash([]);

    // 4 Vertical Ventilation Shafts with animated rising cooling convection chevrons
    const shafts = [340, 515, 690, 845];
    shafts.forEach((sx, si) => {
      const topY = lerp(555, 815, si / 3);
      const botY = lerp(938, 1030, si / 3);
      c.fillStyle = P.bg;
      c.fillRect(sx - 18, topY, 36, botY - topY);
      strokeStyle(c, P.ink, 3.5);
      c.strokeRect(sx - 18, topY, 36, botY - topY);
      // Rising air arrows
      const ay = botY - 25 - ((t * 140 + si * 48) % Math.max(40, botY - topY - 40));
      strokeStyle(c, P.secondary, 4);
      c.beginPath();
      c.moveTo(sx - 10, ay + 12); c.lineTo(sx, ay); c.lineTo(sx + 10, ay + 12);
      c.stroke();
    });

    // Desert Oasis Palms & Crops at outlet with squash-and-stretch sprouting!
    const sprout = squashStretch((t * 1.4) % 1, 0.14);
    for (let p = 0; p < 3; p++) {
      const ox = 865 + p * 58;
      const oy = 845 + p * 12;
      c.save();
      c.translate(ox, oy);
      c.scale(sprout.sx, sprout.sy);
      strokeStyle(c, P.ink, 6);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, -55, 4, -95); c.stroke();
      c.fillStyle = P.accent;
      for (let lf = -2; lf <= 2; lf++) {
        c.beginPath();
        c.ellipse(4 + lf * 16, -98 + Math.abs(lf) * 6, 26, 9, lf * 0.35, 0, TAU);
        c.fill();
      }
      c.restore();
    }

    // Counter readout (cleanly above subtitle safe zone)
    c.fillStyle = P.ink;
    c.font = '700 78px ' + F.mono;
    c.textAlign = 'center';
    c.fillText('3.000 THN', W * 0.5, 1365);
  }
  c.restore();
}

// 3E. HARDCORE-INFO: Hybrid 3D Cutaway (MAX 1 of 5 Presets: Multi-Plate 3D Cinema + 3-Layer Parallax + World-Space Overlays!)
const LAYER_IMGS = { bg: null, mid: null, fg: null, single: null };
const PLATE_IMGS = [];

function drawHybrid3dCutawayMechanism(c, t, beat, u, cam) {
  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);

  const hl = CFG.hybridLayers || {};
  const plateCount = PLATE_IMGS.length;
  const activePlateIdx = plateCount > 1
    ? Math.min(plateCount - 1, Math.floor((beat.beatIdx / Math.max(1, CFG.beats.length)) * plateCount))
    : 0;
  const activePlate = plateCount > 0 ? PLATE_IMGS[activePlateIdx] : {
    parallaxSupported: hl.parallaxSupported,
    bg: LAYER_IMGS.bg,
    mid: LAYER_IMGS.mid,
    fg: LAYER_IMGS.fg,
    single: LAYER_IMGS.single
  };
  const canParallax = Boolean(activePlate?.parallaxSupported && activePlate.bg && activePlate.mid && activePlate.fg && cam.parallaxEnabled);

  if (canParallax) {
    // 1. Background depth layer (0.35x camera parallax)
    c.save();
    applyCameraLayer(c, cam, 0.35);
    c.drawImage(activePlate.bg, -60, -90, W + 120, H + 180);
    c.restore();

    // 2. Midground Hero Cutaway + WORLD-SPACE CAMERA-LOCKED MECHANISM OVERLAYS (depth 1.0x!)
    c.save();
    applyCameraLayer(c, cam, 1.0);
    c.drawImage(activePlate.mid, -30, -50, W + 60, H + 100);

    // World-space flowing lake canal ribbons (move WITH camera, NEVER screen-locked!)
    strokeStyle(c, P.accent, 10);
    c.globalAlpha = 0.85;
    c.setLineDash([48, 28]);
    c.lineDashOffset = -t * 210;
    for (let row = 0; row < 4; row++) {
      const wy = 920 + row * 125;
      c.beginPath();
      c.moveTo(80, wy);
      c.bezierCurveTo(360, wy - 32 * Math.sin(t * 2 + row), 720, wy + 32 * Math.cos(t * 2 + row), W - 80, wy);
      c.stroke();
    }
    c.setLineDash([]);

    // World-space nutrient ions climbing willow roots into fertile mud bed
    for (let n = 0; n < 16; n++) {
      const rx = 210 + (n % 8) * 92 + Math.sin(t * 2.5 + n) * 14;
      const ry = 1360 - ((t * 165 + n * 65) % 440);
      c.fillStyle = n % 2 === 0 ? P.secondary : P.accent;
      c.beginPath();
      c.arc(rx, ry, 10, 0, TAU);
      c.fill();
      strokeStyle(c, P.ink, 2.5);
      c.stroke();
    }

    // World-space cutaway scan ring gliding vertically across soil strata
    const scanY = 660 + ((t * 190) % 680);
    strokeStyle(c, P.secondary, 5);
    c.globalAlpha = 0.72;
    c.beginPath(); c.moveTo(110, scanY); c.lineTo(W - 110, scanY); c.stroke();
    c.globalAlpha = 1;
    c.restore();

    // 3. Foreground framing rim (1.32x camera parallax)
    c.save();
    applyCameraLayer(c, cam, 1.32);
    c.drawImage(activePlate.fg, -20, -35, W + 40, H + 70);
    c.restore();
  } else if (activePlate?.single) {
    // Honest fallback (Addendum §5): slow zoom ONLY, never claim fake parallax!
    c.save();
    applyCameraLayer(c, { x: 0, y: 0, zoom: cam.zoom, roll: 0 }, 1.0);
    c.drawImage(activePlate.single, 0, 0, W, H);
    // Still render world-space flowing mechanism overlay locked to the same zoom transform!
    strokeStyle(c, P.accent, 10);
    c.setLineDash([46, 26]);
    c.lineDashOffset = -t * 200;
    for (let row = 0; row < 3; row++) {
      c.beginPath(); c.moveTo(90, 960 + row * 140); c.lineTo(W - 90, 960 + row * 140); c.stroke();
    }
    c.setLineDash([]);
    c.restore();
  } else {
    // Pure vector Chinampa cutaway fallback if no image uploaded
    drawQanatIsoMechanism(c, t, beat, u, cam);
  }

  // Beat 4/5: World-integrated productivity bar compare (3-7x harvest!)
  if (beat.beatIdx === CFG.beats.length - 2) {
    const sp = springVal(u * beat.dur, 180, 16);
    c.save();
    c.fillStyle = 'rgba(11, 20, 24, 0.88)';
    strokeStyle(c, P.accent, 3);
    roundRectPath(c, 92, 1110, W - 184, 240, 12); c.fill(); c.stroke();
    c.fillStyle = P.ink;
    c.font = '700 26px ' + F.mono;
    c.textAlign = 'left';
    c.fillText('LAHAN BIASA (1-2x)', 130, 1175);
    c.fillStyle = P.surface; roundRectPath(c, 130, 1192, 780, 26, 6); c.fill();
    c.fillStyle = P.secondary; roundRectPath(c, 130, 1192, 220 * sp, 26, 6); c.fill();

    c.fillStyle = P.ink;
    c.fillText('CHINAMPA AZTEC (3-7x PANEN)', 130, 1265);
    c.fillStyle = P.surface; roundRectPath(c, 130, 1282, 780, 32, 6); c.fill();
    c.fillStyle = P.accent; roundRectPath(c, 130, 1282, 740 * sp, 32, 6); c.fill();
    c.restore();
  }
}

// 3F. ADAPTIVE MECHANISM (Roman concrete crystal healing / Wood Wide Web / Any new autopilot brief)
function drawAdaptiveMechanism(c, t, beat, u, cam) {
  drawParallaxGridBg(c, cam, t, 'drafting');
  c.save();
  applyCameraLayer(c, cam, 1.0);
  const cx = W * 0.5, cy = H * 0.48;
  // Rotating linked system nodes + pulsing flow conduits
  const nodes = 5;
  const pts = [];
  for (let i = 0; i < nodes; i++) {
    const a = (i / nodes) * TAU + t * 0.75;
    const rad = 240 + Math.sin(t * 2.2 + i) * 38;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
  }
  strokeStyle(c, P.accent, 8);
  c.setLineDash([36, 20]);
  c.lineDashOffset = -t * 220;
  c.beginPath();
  pts.forEach((p, idx) => idx === 0 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]));
  c.closePath();
  c.stroke();
  c.setLineDash([]);

  drawGear(c, cx, cy, 135, 108, 14, t * 1.6, P.secondary, P.ink);
  pts.forEach((p, i) => {
    const sq = squashStretch((t * 1.3 + i * 0.2) % 1, 0.14);
    c.save();
    c.translate(p[0], p[1]);
    c.scale(sq.sx, sq.sy);
    c.fillStyle = i % 2 === 0 ? P.accent : P.surface;
    strokeStyle(c, P.ink, 4);
    c.beginPath(); c.arc(0, 0, 52, 0, TAU); c.fill(); c.stroke();
    c.restore();
  });
  c.restore();
}

function drawDomainStage(c, t, beat, u, cam) {
  if (CFG.preset.isHybrid3d) return drawHybrid3dCutawayMechanism(c, t, beat, u, cam);
  if (CFG.domain === 'bioluminescence') return drawBioluminescenceMechanism(c, t, beat, u, cam);
  if (CFG.domain === 'antikythera') return drawAntikytheraMechanism(c, t, beat, u, cam);
  if (CFG.domain === 'cyber-protocol') return drawCyberProtocolMechanism(c, t, beat, u, cam);
  if (CFG.domain === 'qanat') return drawQanatIsoMechanism(c, t, beat, u, cam);
  return drawAdaptiveMechanism(c, t, beat, u, cam);
}

// === 4. KINETIC TYPOGRAPHY (MAX 6 WORDS!), SAFE-ZONE SUBTITLES & SOURCE FOOTER ===
function drawEditorialChrome(c, t, beat, u) {
  // Subtle edge vignette for legibility (never heavy glassmorphism!)
  const topGrad = c.createLinearGradient(0, 0, 0, 440);
  topGrad.addColorStop(0, P.bg);
  topGrad.addColorStop(0.65, P.bg);
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  c.save();
  c.globalAlpha = CFG.preset.isHybrid3d ? 0.90 : 0.72;
  c.fillStyle = topGrad;
  c.fillRect(0, 0, W, 440);
  c.restore();

  // Top Safe Zone header (starts at y=225, clear of TikTok/Reels top 14% bar!)
  const words = String(beat.caption || '').split(' ').filter(Boolean).slice(0, 6);
  c.save();
  // Progress rail across top safe boundary
  c.fillStyle = P.surface;
  c.fillRect(72, 188, W - 210, 6);
  c.fillStyle = P.accent;
  c.fillRect(72, 188, (W - 210) * clamp(t / DUR, 0, 1), 6);

  // Beat index micro-label (zero-padded cleanly for 18-22 beat 60s films)
  c.fillStyle = P.accent;
  c.font = '600 24px ' + F.mono;
  c.textAlign = 'left';
  const curStr = String(beat.beatIdx + 1).padStart(2, '0');
  const totStr = String(CFG.beats.length).padStart(2, '0');
  const actTag = beat.act ? ('  BABAK 0' + beat.act) : '';
  c.fillText(curStr + ' / ' + totStr + actTag, 72, 232);

  // Kinetic word-by-word spring pop headline (strictly <= 6 words, left-aligned asymmetric editorial!)
  c.font = '700 58px ' + F.display;
  let lineX = 72;
  let lineY = 304;
  const maxRight = W - 180; // clear of TikTok right action icons!
  words.forEach((w, wi) => {
    const wt = beat.dur * u - wi * 0.055;
    const sp = springVal(Math.max(0, wt), CFG.preset.easing.stiffness, CFG.preset.easing.damping);
    const mw = c.measureText(w + ' ').width;
    if (lineX + mw > maxRight && lineX > 72) {
      lineX = 72;
      lineY += 68;
    }
    c.save();
    c.globalAlpha = clamp(sp * 1.4, 0, 1);
    c.translate(lineX, lineY + (1 - sp) * 24);
    c.fillStyle = wi === words.length - 1 ? P.accent : P.ink;
    c.fillText(w, 0, 0);
    c.restore();
    lineX += mw;
  });

  // Safe-Zone Subtitle Bar (y=1470..1570, sentence-boundary aware so two sentences NEVER mash together!)
  let phrase = '';
  if (Array.isArray(CFG.subtitleChunks) && CFG.subtitleChunks.length) {
    const activeChunk = CFG.subtitleChunks.find((ch) => t >= ch.start - 0.06 && t <= ch.end + 0.08);
    if (activeChunk) phrase = activeChunk.text;
  } else {
    const activeWords = CFG.words.filter((w) => t >= w.start - 0.08 && t <= w.end + 0.15);
    if (activeWords.length) {
      const curIdx = CFG.words.indexOf(activeWords[0]);
      // Walk backwards/forwards only within the same sentence!
      let startIdx = curIdx;
      while (startIdx > 0 && curIdx - startIdx < 3 && !CFG.words[startIdx - 1]?.sentenceEnd) {
        startIdx--;
      }
      const chunk = [];
      for (let wi = startIdx; wi < Math.min(CFG.words.length, startIdx + 4); wi++) {
        chunk.push(CFG.words[wi].word);
        if (CFG.words[wi]?.sentenceEnd) break;
      }
      phrase = chunk.join(' ');
    }
  }
  if (phrase) {
    c.font = '700 40px ' + F.body;
    const tw = Math.min(W - 220, c.measureText(phrase).width + 52);
    const sx = 72;
    const sy = 1488;
    c.fillStyle = P.bg;
    c.globalAlpha = 0.88;
    roundRectPath(c, sx, sy, tw, 76, 8); c.fill();
    c.globalAlpha = 1;
    strokeStyle(c, P.accent, 3);
    c.stroke();
    c.fillStyle = P.ink;
    c.textAlign = 'left';
    c.fillText(phrase, sx + 26, sy + 52, W - 270);
  }

  // Verified Source Citation on finale beat
  if (beat.beatIdx === CFG.beats.length - 1) {
    c.fillStyle = P.ink;
    c.globalAlpha = 0.82;
    c.font = '600 22px ' + F.mono;
    c.textAlign = 'left';
    c.fillText(CFG.sourceCitation.slice(0, 56), 72, 1608);
  }
  c.restore();
}

// === 5. ACTIVE BEAT + TRANSITIONS (MATCH-CUT / WIPE / ZOOM-THROUGH) + SUB-FRAME MOTION BLUR ===
function findBeatAt(t) {
  const ct = clamp(t, 0, DUR - 0.0001);
  for (let i = 0; i < CFG.beats.length; i++) {
    const b = CFG.beats[i];
    if (ct >= b.start && ct < b.end) {
      return { beat: b, prev: i > 0 ? CFG.beats[i - 1] : null, u: clamp((ct - b.start) / Math.max(0.05, b.dur), 0, 1) };
    }
  }
  const last = CFG.beats[CFG.beats.length - 1];
  return { beat: last, prev: CFG.beats.length > 1 ? CFG.beats[CFG.beats.length - 2] : null, u: 1 };
}

function renderSingleTime(targetCtx, t) {
  const { beat, prev, u } = findBeatAt(t);
  const cam = computeCamera(t, beat, u);
  const transDur = 0.28; // crisp 0.28s transition!
  const localSec = u * beat.dur;

  if (prev && localSec < transDur) {
    const tp = easeInOut(localSec / transDur);
    const prevCam = computeCamera(Math.max(0, beat.start - 0.01), prev, 1.0);
    drawDomainStage(targetCtx, Math.max(0, beat.start - 0.01), prev, 1.0, prevCam);

    if (beat.transition === 'zoom-through') {
      targetCtx.save();
      targetCtx.globalAlpha = tp;
      targetCtx.translate(W / 2, H / 2);
      const zs = lerp(0.72, 1.0, easeOut(tp));
      targetCtx.scale(zs, zs);
      targetCtx.translate(-W / 2, -H / 2);
      drawDomainStage(targetCtx, t, beat, u, cam);
      targetCtx.restore();
    } else if (beat.transition === 'match-cut') {
      // Rotational match-cut expanding circle iris from central spindle
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.arc(W / 2, H * 0.49, tp * 1450, 0, TAU);
      targetCtx.clip();
      drawDomainStage(targetCtx, t, beat, u, cam);
      targetCtx.restore();
    } else {
      // Architectural directional wipe / cutaway-wipe
      const wx = W * tp;
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.rect(0, 0, wx, H);
      targetCtx.clip();
      drawDomainStage(targetCtx, t, beat, u, cam);
      targetCtx.restore();
      strokeStyle(targetCtx, P.accent, 8);
      targetCtx.beginPath(); targetCtx.moveTo(wx, 0); targetCtx.lineTo(wx, H); targetCtx.stroke();
    }
  } else {
    drawDomainStage(targetCtx, t, beat, u, cam);
  }

  // Subtle physical optical framing & studio lighting gradient (cinematic-camera + blender-lighting-lookdev:
  // restrained tonal depth, zero neon/cyberpunk glow, keeps hero mechanism crisp in focus)
  targetCtx.save();
  const rimGrad = targetCtx.createRadialGradient(W * 0.5, H * 0.47, W * 0.28, W * 0.5, H * 0.47, H * 0.62);
  rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
  rimGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
  targetCtx.fillStyle = rimGrad;
  targetCtx.fillRect(0, 0, W, H);
  targetCtx.restore();

  drawEditorialChrome(targetCtx, t, beat, u);
}

// Master deterministic frame entrypoint with selective 3-subframe motion blur on fast transition/hook frames!
window.render = function(t) {
  const ct = clamp(t, 0, DUR);
  const { beat, u } = findBeatAt(ct);
  const localSec = u * beat.dur;
  const isFastMotion = CFG.preset.rhythm.subFrameMotionBlur && (localSec < 0.30 || ct < 0.45);

  if (isFastMotion && ct > 0.02) {
    // Accumulate 3 deterministic sub-frames (RAM-safe, zero extra Chrome captures!)
    renderSingleTime(ctx, Math.max(0, ct - 0.018));
    renderSingleTime(bctx, Math.max(0, ct - 0.009));
    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.drawImage(blurBuf, 0, 0);
    ctx.restore();
    renderSingleTime(bctx, ct);
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.drawImage(blurBuf, 0, 0);
    ctx.restore();
  } else {
    renderSingleTime(ctx, ct);
  }
};

function loadImg(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const done = () => resolve(img);
    img.onload = () => (typeof img.decode === 'function' ? img.decode().then(done).catch(done) : done());
    img.onerror = () => resolve(null);
    img.src = url;
    setTimeout(() => resolve(null), 8000);
  });
}

async function boot() {
  try { await document.fonts.ready; } catch {}
  if (CFG.preset.isHybrid3d && CFG.hybridLayers) {
    const plateList = Array.isArray(CFG.hybridLayers.plates) && CFG.hybridLayers.plates.length
      ? CFG.hybridLayers.plates
      : [CFG.hybridLayers];
    for (const pl of plateList) {
      if (pl.parallaxSupported && pl.layerUrls) {
        const [bg, mid, fg] = await Promise.all([
          loadImg(pl.layerUrls.bg),
          loadImg(pl.layerUrls.mid),
          loadImg(pl.layerUrls.fg)
        ]);
        PLATE_IMGS.push({ parallaxSupported: Boolean(bg && mid && fg), bg, mid, fg, single: null });
      } else if (pl.singleUrl) {
        const single = await loadImg(pl.singleUrl);
        PLATE_IMGS.push({ parallaxSupported: false, bg: null, mid: null, fg: null, single });
      }
    }
    if (PLATE_IMGS[0]) {
      LAYER_IMGS.bg = PLATE_IMGS[0].bg;
      LAYER_IMGS.mid = PLATE_IMGS[0].mid;
      LAYER_IMGS.fg = PLATE_IMGS[0].fg;
      LAYER_IMGS.single = PLATE_IMGS[0].single;
    }
  }
  window.render(0);
  window.READY = true;
}

boot();
</script>
</body>
</html>`;
}
