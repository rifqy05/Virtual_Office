export const HQ_ROOT = 'D:\\ai-studio-hq';
export const APP_ROOT = 'D:\\ai-studio-hq-app';
export const TEMP_ROOT = 'D:\\temp';

export const BRANDS = {
  cyberbyte: {
    id: 'cyberbyte',
    name: 'CyberByte ID',
    handle: '@cyberbyte.id',
    tagline: 'Edukasi Cyber Security & OWASP Praktis',
    platforms: ['Instagram', 'TikTok', 'X'],
    theme: {
      bg: '#101820',
      surface: '#17222D',
      surfaceSoft: '#1E2C3A',
      ink: '#F4F7F6',
      muted: '#9FB3C0',
      accent: '#28C78E',
      accentSoft: 'rgba(40, 199, 142, 0.14)',
      border: 'rgba(159, 179, 192, 0.2)',
      badgeBg: '#28C78E',
      badgeInk: '#091410'
    }
  },
  aicraft: {
    id: 'aicraft',
    name: 'AI Craft Studio',
    handle: '@aicraft.studio',
    tagline: 'Animasi AI Sinematik & Workflow Kreatif',
    platforms: ['Instagram', 'TikTok', 'YouTube Shorts'],
    theme: {
      bg: '#F6F1EA',
      surface: '#FFFDF9',
      surfaceSoft: '#EFE7DC',
      ink: '#1E1A17',
      muted: '#695D53',
      accent: '#C85A32',
      accentSoft: 'rgba(200, 90, 50, 0.12)',
      border: '#DED4C7',
      badgeBg: '#C85A32',
      badgeInk: '#FFFDF9'
    }
  },
  personal: {
    id: 'personal',
    name: 'Personal Rifqy',
    handle: '@rifqy.builds',
    tagline: 'Build-in-Public Informatika & Sistem Agency AI',
    platforms: ['X', 'Instagram', 'LinkedIn'],
    theme: {
      bg: '#F3F4EE',
      surface: '#FCFDF9',
      surfaceSoft: '#E7EBE0',
      ink: '#1B241E',
      muted: '#57665B',
      accent: '#2F6B55',
      accentSoft: 'rgba(47, 107, 85, 0.12)',
      border: '#D4DDD1',
      badgeBg: '#2F6B55',
      badgeInk: '#FCFDF9'
    }
  }
};

export const ROOMS = [
  { id: 'all', label: 'Semua Ruangan', zoneLabel: 'Seluruh Loft HQ' },
  { id: 'strategy', label: 'Strategy & Bisnis Loft', zoneLabel: 'Light-Oak & Terracotta Loft', focusBox: { x: 29, y: 31, scale: 1.38 } },
  { id: 'soc', label: 'Cyber SOC Pod', zoneLabel: 'Dark Glass Cyber Security Pod', focusBox: { x: 73, y: 30, scale: 1.42 } },
  { id: 'creative', label: 'Creative & Engineering', zoneLabel: 'Animasi AI, Sosmed & Web Studio', focusBox: { x: 30, y: 69, scale: 1.38 } },
  { id: 'lounge', label: 'Botanical Coffee Lounge', zoneLabel: 'Atrium Kopi & Santai', focusBox: { x: 72, y: 71, scale: 1.4 } }
];

export const DIVISIONS = [
  {
    id: 'hq-strategy',
    name: 'Riset & Strategi HQ',
    shortName: 'Strategi HQ',
    tab: 'ringkasan',
    room: 'strategy',
    folder: 'hq-strategy',
    accent: '#C85A32',
    revenueRole: 'Radar tren 3-18 bulan & prioritas cuan mingguan',
    members: ['raka', 'nadia']
  },
  {
    id: 'divisi-animasi-ai',
    name: 'Animasi AI Studio',
    shortName: 'Animasi AI',
    tab: 'animasi',
    room: 'creative',
    folder: 'divisi-animasi-ai',
    accent: '#D46B3E',
    revenueRole: 'Episode animasi AI viral 9:16 & video explainer klien',
    members: ['tiara']
  },
  {
    id: 'divisi-content-growth',
    name: 'Sosmed & Content Growth',
    shortName: 'Sosmed',
    tab: 'sosmed',
    room: 'creative',
    folder: 'divisi-content-growth',
    accent: '#B85C38',
    revenueRole: 'Distribusi 3 brand, carousel 1080x1350 & funnel audiens',
    members: ['bima']
  },
  {
    id: 'divisi-engineering',
    name: 'Web & Micro-SaaS Engineering',
    shortName: 'Engineering',
    tab: 'cuan',
    room: 'creative',
    folder: 'divisi-engineering',
    accent: '#3B6E8C',
    revenueRole: 'Micro-tools lead magnet, SaaS ringan & QC kritikus desain',
    members: ['kirana', 'salsa']
  },
  {
    id: 'divisi-cyber-security',
    name: 'Cyber Security SOC',
    shortName: 'Cyber SOC',
    tab: 'cyber',
    room: 'soc',
    folder: 'divisi-cyber-security',
    accent: '#1E8E68',
    revenueRole: 'Audit AppSec OWASP berizin, hardening web & digest CVE',
    members: ['fajar', 'dimas']
  },
  {
    id: 'divisi-produk-digital',
    name: 'Produk Digital (Lynk.id/Gumroad)',
    shortName: 'Produk Digital',
    tab: 'cuan',
    room: 'strategy',
    folder: 'divisi-produk-digital',
    accent: '#A95D3A',
    revenueRole: 'Prompt pack, template hardening & cashflow pasif Lynk.id/Gumroad',
    members: ['ayu']
  },
  {
    id: 'divisi-freelance-outreach',
    name: 'Freelance & Client Outreach',
    shortName: 'Freelance',
    tab: 'cuan',
    room: 'strategy',
    folder: 'divisi-freelance-outreach',
    accent: '#3E6B58',
    revenueRole: 'Outreach personal UMKM/startup & proposal jasa high-ticket',
    members: ['arif']
  }
];

// Coordinates (x%, y%) are calibrated directly against office-loft-empty.png
// and will be fine-tuned visually after inspecting the generated illustration.
export const EMPLOYEES = [
  {
    id: 'raka',
    name: 'Raka',
    role: 'Trend Researcher',
    agentSlug: 'trend-researcher',
    divisionId: 'hq-strategy',
    divisionName: 'Riset & Strategi HQ',
    workspaceDir: `${HQ_ROOT}\\hq-strategy`,
    room: 'strategy',
    accent: '#6E7F52',
    avatar: '/assets/avatars/raka.png',
    deskPos: { x: 18.5, y: 36 },
    idlePos: { x: 56, y: 65 },
    idleBubbles: [
      'Ngopi dulu sambil mantau sinyal tren AI minggu ini...',
      'Niche cyber-storytelling 9:16 lagi naik daun nih.',
      'Habis ini cek prospek micro-tool baru buat Q4.',
      'Espresso bar-nya wangi banget hari ini.'
    ],
    defaultWorkTask: 'Memindai tren pasar & Prospect Matrix'
  },
  {
    id: 'nadia',
    name: 'Nadia',
    role: 'Studio Director',
    agentSlug: 'studio-director',
    divisionId: 'hq-strategy',
    divisionName: 'Riset & Strategi HQ',
    workspaceDir: `${HQ_ROOT}\\hq-strategy`,
    room: 'strategy',
    accent: '#C85A32',
    avatar: '/assets/avatars/nadia.png',
    deskPos: { x: 34, y: 26 },
    idlePos: { x: 64, y: 58 },
    idleBubbles: [
      'Prioritas minggu ini: 1 produk Lynk.id + 1 pilot animasi.',
      'Rehat 5 menit sebelum sinkronisasi 7 divisi.',
      'Antrean Butuh Lu udah rapi buat Rifqy review.',
      'Kopi susu oat dulu biar roadmap makin tajam.'
    ],
    defaultWorkTask: 'Menyusun roadmap & distribusi NEXT_JOBDESC'
  },
  {
    id: 'tiara',
    name: 'Tiara',
    role: 'AI Animation Director',
    agentSlug: 'ai-animator',
    divisionId: 'divisi-animasi-ai',
    divisionName: 'Animasi AI Studio',
    workspaceDir: `${HQ_ROOT}\\divisi-animasi-ai`,
    room: 'creative',
    accent: '#3E7A63',
    avatar: '/assets/avatars/tiara.png',
    deskPos: { x: 42.5, y: 76.5 },
    idlePos: { x: 81.5, y: 66 },
    idleBubbles: [
      'Lagi kebayang transisi kamera 3 detik pertama buat Ep.01.',
      'Seed karakter Kiro aman, nggak berubah wajah.',
      'Santai sebentar dekat monstera cari mood warna.',
      'Nanti sore lanjut render prompt Kling & Veo.'
    ],
    defaultWorkTask: 'Merancang storyboard & prompt Veo/Kling'
  },
  {
    id: 'bima',
    name: 'Bima',
    role: 'Content & Social Growth',
    agentSlug: 'content-growth',
    divisionId: 'divisi-content-growth',
    divisionName: 'Sosmed & Content Growth',
    workspaceDir: `${HQ_ROOT}\\divisi-content-growth`,
    room: 'creative',
    accent: '#C4532F',
    avatar: '/assets/avatars/bima.png',
    deskPos: { x: 31.5, y: 83.5 },
    idlePos: { x: 88.5, y: 73 },
    idleBubbles: [
      'Hook CyberByte ID udah siap tinggal Rifqy approve.',
      'Lagi ngulik CTA halus biar CTR link Lynk.id naik.',
      'Ngopi bentar, ide thread X Personal Rifqy baru kepikiran!',
      'Kalender 7 hari udah keisi semua brand.'
    ],
    defaultWorkTask: 'Menulis naskah carousel & kalender 3 brand'
  },
  {
    id: 'kirana',
    name: 'Kirana',
    role: 'Full-Stack & Micro-SaaS',
    agentSlug: 'coder',
    divisionId: 'divisi-engineering',
    divisionName: 'Web & Micro-SaaS Engineering',
    workspaceDir: `${HQ_ROOT}\\divisi-engineering`,
    room: 'creative',
    accent: '#3B6E8C',
    avatar: '/assets/avatars/kirana.png',
    deskPos: { x: 19.5, y: 74.5 },
    idlePos: { x: 52.5, y: 76 },
    idleBubbles: [
      'Semua cache aman di Drive D:, RAM lega banget.',
      'Header Checker MVP udah lolos validasi anti-SSRF.',
      'Istirahat mata sebentar lihat tanaman hijau.',
      'Abis ngopi siap lanjut bangun micro-tool berikutnya.'
    ],
    defaultWorkTask: 'Membangun kode MVP & automasi web'
  },
  {
    id: 'salsa',
    name: 'Salsa',
    role: 'QA & Kritikus Desain',
    agentSlug: 'qa-verifier',
    divisionId: 'divisi-engineering',
    divisionName: 'Web & Micro-SaaS Engineering',
    workspaceDir: `${HQ_ROOT}\\divisi-engineering`,
    room: 'creative',
    accent: '#B58432',
    avatar: '/assets/avatars/salsa.png',
    deskPos: { x: 29, y: 64.5 },
    idlePos: { x: 61.5, y: 85.5 },
    idleBubbles: [
      'Kontras teks carousel 1080x1350 wajib lolos WCAG AA.',
      'Belum ada regression bug, waktunya teh hangat.',
      'Siap audit slide baru begitu tombol carousel diklik.',
      'Spasi rapi bikin konten kelihatan mahal.'
    ],
    defaultWorkTask: 'Menjalankan QA test & kritik desain QC'
  },
  {
    id: 'fajar',
    name: 'Fajar',
    role: 'Cyber SOC Auditor',
    agentSlug: 'cyber-auditor',
    divisionId: 'divisi-cyber-security',
    divisionName: 'Cyber Security SOC',
    workspaceDir: `${HQ_ROOT}\\divisi-cyber-security`,
    room: 'soc',
    accent: '#1E9E72',
    avatar: '/assets/avatars/fajar.png',
    deskPos: { x: 62, y: 31 },
    idlePos: { x: 63.5, y: 74 },
    idleBubbles: [
      'SOC Pod tenang, CVE minggu ini udah dirangkum.',
      'Keluar sebentar dari ruang gelap buat hirup kopi.',
      'Ada celah session token menarik buat bahan CyberByte ID.',
      'Semua audit white-hat berizin, dokumentasi rapi.'
    ],
    defaultWorkTask: 'Audit AppSec OWASP & Threat Intel CVE'
  },
  {
    id: 'dimas',
    name: 'Dimas',
    role: 'Security Code Reviewer',
    agentSlug: 'code-reviewer',
    divisionId: 'divisi-cyber-security',
    divisionName: 'Cyber Security SOC',
    workspaceDir: `${HQ_ROOT}\\divisi-cyber-security`,
    room: 'soc',
    accent: '#2E5B75',
    avatar: '/assets/avatars/dimas.png',
    deskPos: { x: 79.5, y: 32.5 },
    idlePos: { x: 73, y: 61 },
    idleBubbles: [
      'Diff kode Kirana bersih, nggak ada leak kredensial.',
      'Americano dingin paling cocok habis baca stack trace.',
      'CSP & HSTS template siap dipakai proyek klien.',
      'Standby kalau ada PR baru butuh security review.'
    ],
    defaultWorkTask: 'Security code review & hardening diff'
  },
  {
    id: 'ayu',
    name: 'Ayu',
    role: 'Digital Monetizer',
    agentSlug: 'digital-monetizer',
    divisionId: 'divisi-produk-digital',
    divisionName: 'Produk Digital (Lynk.id/Gumroad)',
    workspaceDir: `${HQ_ROOT}\\divisi-produk-digital`,
    room: 'strategy',
    accent: '#C46E4B',
    avatar: '/assets/avatars/ayu.png',
    deskPos: { x: 31.5, y: 48 },
    idlePos: { x: 83.5, y: 81.5 },
    idleBubbles: [
      'Bundle prompt Rp59k di Lynk.id cocok buat tripwire.',
      'Lagi polish copy Gumroad biar masuk pasar global $9.',
      'Camilan sore dulu sambil cek funnel konversi.',
      'Setiap carousel harus punya jembatan ke produk digital.'
    ],
    defaultWorkTask: 'Meracik produk digital Lynk.id & Gumroad'
  },
  {
    id: 'arif',
    name: 'Arif',
    role: 'Client Hunter & Outreach',
    agentSlug: 'client-hunter',
    divisionId: 'divisi-freelance-outreach',
    divisionName: 'Freelance & Client Outreach',
    workspaceDir: `${HQ_ROOT}\\divisi-freelance-outreach`,
    room: 'strategy',
    accent: '#4F7762',
    avatar: '/assets/avatars/arif.png',
    deskPos: { x: 43.5, y: 36 },
    idlePos: { x: 74.5, y: 76 },
    idleBubbles: [
      '3 klinik lokal web-nya belum pasang HSTS, cocok buat mini-audit.',
      'Outreach santun 4 kalimat selalu menang lawan template spam.',
      'Ngopi bareng tim sebelum kirim draf proposal ke Rifqy.',
      'Lead magnet Kirana bikin percakapan klien jauh lebih hangat.'
    ],
    defaultWorkTask: 'Menyusun proposal freelance & outreach personal'
  }
];

export const STUDIO_CAT = {
  id: 'mochi',
  name: 'Mochi',
  role: 'Kucing Studio HQ',
  avatar: '/assets/avatars/mochi.png',
  waypoints: [
    { x: 71.5, y: 88.5, room: 'lounge', bubble: 'Mrrr... tidur siang di bantal terakota...' },
    { x: 77, y: 76, room: 'lounge', bubble: 'Meow! Nunggu remah croissant di meja oak.' },
    { x: 51, y: 55, room: 'all', bubble: 'Patroli koridor lantai oak dulu~' },
    { x: 37, y: 72, room: 'creative', bubble: 'Nemenin Tiara & Kirana kerja biar semangat!' },
    { x: 61, y: 45, room: 'soc', bubble: 'Mengintip kaca gelap Cyber SOC Pod...' }
  ]
};

export function findEmployeeBySlugOrPath({ agentSlug, employeeId, cwd, workspacePaths }) {
  if (employeeId) {
    const byId = EMPLOYEES.find((e) => e.id === employeeId);
    if (byId) return byId;
  }
  if (agentSlug) {
    const clean = String(agentSlug).trim().toLowerCase();
    const bySlug = EMPLOYEES.find((e) => e.agentSlug === clean || e.id === clean);
    if (bySlug) return bySlug;
  }
  const paths = [cwd, ...(Array.isArray(workspacePaths) ? workspacePaths : [])]
    .filter(Boolean)
    .map((p) => String(p).toLowerCase());

  for (const p of paths) {
    if (p.includes('divisi-animasi-ai')) return EMPLOYEES.find((e) => e.id === 'tiara');
    if (p.includes('divisi-content-growth')) return EMPLOYEES.find((e) => e.id === 'bima');
    if (p.includes('divisi-cyber-security')) return EMPLOYEES.find((e) => e.id === 'fajar');
    if (p.includes('divisi-produk-digital')) return EMPLOYEES.find((e) => e.id === 'ayu');
    if (p.includes('divisi-freelance-outreach')) return EMPLOYEES.find((e) => e.id === 'arif');
    if (p.includes('divisi-engineering') || p.includes('ai-studio-hq-app')) return EMPLOYEES.find((e) => e.id === 'kirana');
    if (p.includes('hq-strategy')) return EMPLOYEES.find((e) => e.id === 'raka');
  }
  return EMPLOYEES.find((e) => e.id === 'nadia');
}
