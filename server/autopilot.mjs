import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { APP_ROOT, HQ_ROOT, TEMP_ROOT } from './catalog.mjs';
import { store } from './store.mjs';
import { composeSosmedItem } from './sosmedStudio.mjs';
import { getLedgerSummary } from './ledgerStore.mjs';

const AUTOPILOT_CFG_FILE = path.join(APP_ROOT, 'data', 'autopilot-config.json');

export function exportWeeklyReviewMarkdown() {
  const summary = getLedgerSummary();
  const rev = summary.weeklyReview || {};
  const now = new Date();
  const weekNum = Math.ceil((((now - new Date(now.getFullYear(), 0, 1)) / 86400000) + new Date(now.getFullYear(), 0, 1).getDay() + 1) / 7);
  const stamp = `${now.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
  const outDir = path.join(HQ_ROOT, 'divisi-produk-digital', 'weekly-reviews');
  fs.mkdirSync(outDir, { recursive: true });
  const filePath = path.join(outDir, `weekly-review-${stamp}.md`);

  const md = [
    `# Review Mingguan AI Studio HQ (${stamp})`,
    '',
    `- **Dibuat otomatis:** ${now.toISOString()}`,
    `- **Pemasukan:** Rp ${Number(summary.metrics?.totalIncomeIdr || 0).toLocaleString('id-ID')}`,
    `- **Pengeluaran:** Rp ${Number(summary.metrics?.totalExpenseIdr || 0).toLocaleString('id-ID')}`,
    `- **Saldo Bersih:** Rp ${Number(summary.metrics?.netBalanceIdr || 0).toLocaleString('id-ID')}`,
    `- **Target Bulanan:** ${summary.metrics?.targetPct || 0}% dari Rp ${Number(summary.metrics?.monthlyTargetIdr || 0).toLocaleString('id-ID')}`,
    '',
    '## Ringkasan',
    rev.summary || 'Belum ada transaksi tercatat minggu ini.',
    '',
    '## Yang Bekerja Paling Baik',
    ...(rev.topWorking || rev.working || []).map((w) => `- **${w.title}**: ${w.reason || w.detail || ''}`),
    '',
    '## Yang Perlu Dievaluasi',
    ...(rev.underperforming || rev.needsEval || []).map((w) => `- **${w.title}**: ${w.reason || w.detail || ''}`),
    '',
    '## Aksi Konkret Minggu Depan',
    ...(rev.nextActions || rev.nextWeekActions || []).map((a, i) => `${i + 1}. ${a}`)
  ].join('\n');

  fs.writeFileSync(filePath, md, 'utf8');
  return { filePath, stamp, summary: rev.summary };
}

// Verified general-knowledge storytelling bank (NON-CYBER: science, ecology, history, engineering, culture)
// Structured on the proven 5-beat viral 9:16 explainer formula (like the Mina Padi reference video)
const KNOWLEDGE_POOL = [
  {
    slug: 'beton-romawi-self-healing',
    category: 'animasi',
    brandId: 'aicraft',
    topicArea: 'Sejarah & Rekayasa Sains',
    viralScore: 96,
    title: 'Kenapa Dermaga Romawi 2.000 Tahun Makin Keras Saat Terkena Air Laut?',
    summary: 'Fakta sains nyata (riset MIT 2023): beton modern retak dalam 50 tahun, sedangkan pelabuhan Romawi kuno justru menyembuhkan retakannya sendiri saat terkena air laut.',
    duration: '58 detik (9:16 Vertikal)',
    styleBible: 'Upgraded Stylized 3D Matte Diorama + Expressive Rounded-Head Clay Characters (clean warm Mediterranean sunlight, crisp simplified geometry like modern Blender 3D miniature explainer, zero clutter, crystal clear on mobile 9:16).',
    characters: [
      'Arka (Insinyur Muda Penasaran): Figur 3D clay baju biru-teal membawa clipboard & helm proyek kecil.',
      'Pak Mandor (Karakter Skeptis): Figur 3D clay rompi oranye berkumis tebal, awalnya meremehkan resep beton kuno.'
    ],
    script: {
      hook: 'Beton modern hancur dalam 50 tahun kena air laut. Tapi dermaga Romawi ini sudah 2.000 tahun dan justru makin keras!',
      body: 'Rahasianya bukan sihir, melainkan butiran putih kecil bernama "lime clasts" (kapur tohor) yang dulu dikira insinyur modern sebagai hasil adukan yang asal-asalan. Saat air laut merembes ke retakan mikro, kapur itu bereaksi dan menumbuhkan kristal kalsium yang menambal retakan sendiri.',
      cta: 'Kira-kira teknologi kuno mana lagi yang diam-diam lebih pintar dari zaman sekarang? Tulis di komentar!'
    },
    scenes: [
      {
        no: '01',
        time: '00:00–00:07',
        bgGradient: 'linear-gradient(160deg, #1A4E6E 0%, #3E8FB0 52%, #E6C79C 100%)',
        accent: '#F59E0B',
        shot: 'Dermaga Romawi kuno berdiri kokoh diterjang ombak biru sementara pilar beton modern di sebelahnya mulai keropos.',
        imagePrompt: 'Stylized 3D matte diorama vertical 9:16, split comparison of an ancient weathered Roman stone harbor pier standing rock-solid against turquoise waves next to a crumbling modern gray concrete pillar, cute simplified 3D clay engineer character observing in awe, warm golden sunlight, clean low-clutter composition',
        videoPrompt: 'Smooth 3D tracking dolly across gentle ocean waves hitting the solid Roman pier while tiny cracks flake off the modern pillar',
        vo: 'Beton modern hancur dalam lima puluh tahun kena air laut. Tapi dermaga Romawi ini sudah dua ribu tahun dan justru makin keras!',
        sfx: 'Deburan ombak + whoosh lembut'
      },
      {
        no: '02',
        time: '00:07–00:18',
        bgGradient: 'linear-gradient(160deg, #8C5A3C 0%, #C78A5B 55%, #F2DEC0 100%)',
        accent: '#E07A52',
        shot: 'Pak Mandor menunjuk bintik putih pada potongan beton Romawi sambil menggeleng skeptis.',
        imagePrompt: 'Stylized 3D diorama closeup vertical 9:16, expressive round-head clay foreman character with mustache pointing skeptically at tiny white chalky dots inside a cutaway chunk of ancient concrete, bright daylight workshop, clean editorial 3D clay style',
        videoPrompt: 'Foreman shakes head skeptically and taps the white lime clasts with a wooden stick, camera gently orbits 15 degrees',
        vo: 'Dulu para ahli mengira bintik putih di dalam beton Romawi itu cuma kesalahan tukang yang malas mengaduk.',
        sfx: 'Ketukan batu ringan + gumaman skeptis'
      },
      {
        no: '03',
        time: '00:18–00:31',
        bgGradient: 'linear-gradient(160deg, #1E293B 0%, #334155 50%, #0EA5E9 100%)',
        accent: '#38BDF8',
        shot: 'Kamera menyelam masuk ke celah retakan mikro: air laut menyentuh butiran putih kapur lalu kristal putih langsung tumbuh menutup celah!',
        imagePrompt: 'Stylized 3D cutaway inside microscopic concrete crack vertical 9:16, glowing translucent turquoise seawater flowing toward a bright white lime clast pebble, sparkling calcium carbonate crystals growing smoothly to seal the crack shut, clean educational 3D illustration',
        videoPrompt: 'Macro camera glides into the concrete fissure as water droplets touch the white pebble and crystalline bridges smoothly expand to seal the gap',
        vo: 'Ternyata peneliti MIT pada 2023 menemukan fakta gila. Tukang Romawi mencampur kapur tohor dalam suhu panas ekstrem. Begitu retakan muncul dan air laut masuk, kapur itu langsung larut dan menambal retakannya sendiri!',
        sfx: 'Tetesan air jernih + chime kristal tumbuh'
      },
      {
        no: '04',
        time: '00:31–00:44',
        bgGradient: 'linear-gradient(160deg, #2B4C3F 0%, #4A7C66 55%, #D9E5D6 100%)',
        accent: '#34D399',
        shot: 'Uji lab 3D: dua balok beton diretakkan — dalam 2 minggu balok resep Romawi kembali rapat menahan air, balok biasa terus bocor.',
        imagePrompt: 'Stylized 3D miniature laboratory diorama vertical 9:16, two split concrete blocks under clear water funnels, left Roman-formula block completely sealed dry underneath, right modern block dripping water steadily, clean minimal infographic aesthetic',
        videoPrompt: 'Time-lapse feel animation showing water stopped cleanly by the self-healed Roman block while the standard block keeps dripping',
        vo: 'Saat diuji ulang di laboratorium, beton resep Romawi yang sengaja diretakkan bisa pulih total hanya dalam dua minggu. Air tidak lagi menembus setetes pun.',
        sfx: 'Tick time-lapse cepat + ding sukses'
      },
      {
        no: '05',
        time: '00:44–00:58',
        bgGradient: 'linear-gradient(160deg, #9A4A2A 0%, #D47A4B 52%, #F6E6D0 100%)',
        accent: '#FBBF24',
        shot: 'Pak Mandor kini balik tersenyum kagum sambil mencatat resep kapur panas di buku catatan kecil bersama Arka.',
        imagePrompt: 'Stylized 3D diorama vertical 9:16, the formerly skeptical clay foreman now smiling brightly and taking notes next to the young engineer by a sunny ancient Mediterranean harbor, warm golden hour glow, charming architectural clay style',
        videoPrompt: 'Foreman nods enthusiastically writing in notebook as camera gently pulls back over the timeless harbor',
        vo: 'Sekarang teknologi beton penyembuh diri ini mulai dipakai lagi untuk mengurangi emisi semen dunia. Keren banget kan akal insinyur dua ribu tahun lalu?',
        sfx: 'Musik hangat penutup + loop halus'
      }
    ],
    captions: {
      igTiktok: 'Beton modern retak dalam 50 tahun kena air laut — tapi dermaga Romawi kuno sudah 2.000 tahun dan justru makin keras!\n\nTernyata "bintik putih" yang dulu dikira adukan gagal justru adalah kapur tohor (lime clasts) yang otomatis menambal retakan begitu tersentuh air laut (riset MIT 2023).\n\nMenurut kamu, teknologi kuno mana lagi yang harus kami visualisasikan di episode selanjutnya?\n\n#AICraftStudio #FaktaUnik #SainsPopuler #SejarahDunia #AnimasiEdukasi',
      xThread: '1/ Beton modern keropos kena air laut dalam 50 tahun. Dermaga Romawi kuno? Sudah 2.000 tahun dan makin keras.\n\nIni rahasia ilmiah di balik beton "self-healing" Romawi hasil riset MIT 2023 🧵'
    }
  },
  {
    slug: 'subak-bali-tanpa-komputer',
    category: 'animasi',
    brandId: 'aicraft',
    topicArea: 'Kearifan Lokal & Ekologi Nusantara',
    viralScore: 95,
    title: 'Cara Petani Bali Mengatur Air Satu Pulau 1.000 Tahun Tanpa Listrik & Tanpa Komputer',
    summary: 'Fakta UNESCO & antropolog J. Stephen Lansing: sistem Subak Bali sempat diganti jadwal kimia modern pada 1970-an dan malah bikin gagal panen — sampai akhirnya kembali ke sistem kuno.',
    duration: '55 detik (9:16 Vertikal)',
    styleBible: 'Upgraded Stylized 3D Matte Diorama + Expressive Rounded-Head Clay Characters (lush emerald Bali terraced rice fields, sparkling bamboo water channels, warm tropical morning light, clean simplified architectural diorama).',
    characters: [
      'Bli Made (Petani Subak): Figur 3D clay memakai udeng Bali & baju katun krem tenang.',
      'Konsultan Kota (Skeptis): Figur 3D clay kemeja putih & kacamata kotak membawa grafik kertas.'
    ],
    script: {
      hook: 'Tanpa komputer, tanpa bendungan raksasa — petani Bali sudah mengatur air ribuan sawah selama seribu tahun tanpa berebut!',
      body: 'Namanya Subak. Saat program modern tahun 1970-an menyuruh petani menanam terus tanpa jeda, hama tikus dan wereng malah meledak. Ternyata jadwal serentak lewat pura air secara alami memutus rantai makanan hama sekaligus menjaga debit air merata dari hulu ke hilir.',
      cta: 'Bangga banget sama kecerdasan ekologi Nusantara! Mau bahas sistem pintar tradisional daerah mana lagi?'
    },
    scenes: [
      {
        no: '01',
        time: '00:00–00:09',
        bgGradient: 'linear-gradient(160deg, #1B4D3E 0%, #3E8E63 52%, #CDE6B5 100%)',
        accent: '#34D399',
        shot: 'Terasering sawah Bali bertingkat hijau berkilau dengan saluran air jernih mengalir teratur dari puncak ke lembah.',
        imagePrompt: 'Stylized 3D matte diorama vertical 9:16, cascading emerald Bali terraced rice paddies with crystal-clear water channels distributing evenly across levels, tiny traditional water temple at top, warm morning sunlight, clean modern architectural clay style',
        videoPrompt: 'Gentle aerial 3D crane gliding smoothly down the glowing green rice terraces following sparkling water streams',
        vo: 'Tanpa komputer, tanpa aplikasi — petani Bali sudah membagi air ke ribuan sawah selama seribu tahun tanpa saling berebut!',
        sfx: 'Gemericik air tenang + gamelan lembut tipis'
      },
      {
        no: '02',
        time: '00:09–00:22',
        bgGradient: 'linear-gradient(160deg, #7C3F28 0%, #B8613B 55%, #F2D7B6 100%)',
        accent: '#F59E0B',
        shot: 'Konsultan kota menunjukkan grafik target panen cepat, lalu sawah berubah kecokelatan diserang gerombolan hama kecil.',
        imagePrompt: 'Stylized 3D diorama vertical 9:16, round-head clay city consultant pointing at a clipboard chart while nearby uncoordinated rice plots turn patchy with tiny stylized pest bugs popping up, warm editorial clay aesthetic',
        videoPrompt: 'Split field shifts from synchronized green to scattered yellow patches as tiny pest icons hop between non-stop planted fields',
        vo: 'Pada tahun tujuh puluhan, sistem modern menyuruh petani menanam terus-menerus biar cepat panen. Hasilnya? Air malah kacau dan hama meledak parah!',
        sfx: 'Suara pop hama + nada tegang ringan'
      },
      {
        no: '03',
        time: '00:22–00:39',
        bgGradient: 'linear-gradient(160deg, #1E4E5F 0%, #2F8F9D 55%, #B3E8E5 100%)',
        accent: '#2DD4BF',
        shot: 'Visual top-down 3D: satu wilayah besar serentak panen dan mengeringkan sawah bersamaan sehingga hama kehilangan makanan dan lenyap alami.',
        imagePrompt: 'Stylized 3D top-down cutaway diorama vertical 9:16, large valley of Balinese rice fields shifting in synchronized waves from golden harvest to clean fallow water rest simultaneously, clean glowing blue flow arrows, minimal educational 3D style',
        videoPrompt: 'Smooth synchronized wave sweeping across all terraced fields simultaneously as water gates open in harmony',
        vo: 'Saat diteliti antropolog Stephen Lansing pakai simulasi komputer, barulah terungkap: jadwal tanam serentak lewat Subak memutus siklus hama secara alami sekaligus menjaga air dari hulu sampai hilir.',
        sfx: 'Aliran air harmonis + chime pencerahan'
      },
      {
        no: '04',
        time: '00:39–00:55',
        bgGradient: 'linear-gradient(160deg, #275340 0%, #4E8C65 52%, #F5E6C4 100%)',
        accent: '#FBBF24',
        shot: 'Konsultan kota mengangguk kagum bersama Bli Made; lencana UNESCO muncul lembut di atas lanskap sawah emas siap panen.',
        imagePrompt: 'Stylized 3D diorama vertical 9:16, Balinese farmer and city consultant standing side by side smiling at lush golden rice terraces glowing at sunset, warm cinematic matte clay lighting',
        videoPrompt: 'Slow warm pull-back revealing the entire golden terraced valley gleaming under sunset light',
        vo: 'Simulasi komputer membuktikan sistem kuno petani Bali nyaris mustahil dikalahkan. Pantas saja Subak resmi diakui UNESCO sebagai warisan dunia!',
        sfx: 'Harmoni hangat penutup'
      }
    ],
    captions: {
      igTiktok: 'Pernah gagal total saat diganti cara modern — ternyata sistem Subak Bali selama 1.000 tahun justru nyaris optimal bahkan saat diuji pakai simulasi komputer!\n\nJadwal tanam serentak bukan cuma soal pembagian air adil dari hulu ke hilir, tapi juga cara cerdas memutus siklus hama tanpa ketergantungan bahan kimia.\n\nKearifan lokal Indonesia mana lagi yang pengen kita bedah sains-nya di episode berikutnya?\n\n#AICraftStudio #SubakBali #KearifanLokal #FaktaSains #AnimasiAI',
      xThread: '1/ Pada 1970-an, jadwal tanam modern menggantikan sistem Subak Bali. Hasilnya malah gagal panen & hama meledak.\n\nKenapa sistem berusia 1.000 tahun tanpa komputer bisa mengalahkan perencanaan modern? Ini sains di baliknya 🧵'
    }
  },
  {
    slug: 'kota-bawah-tanah-derinkuyu',
    category: 'animasi',
    brandId: 'aicraft',
    topicArea: 'Sejarah & Arsitektur Misterius',
    viralScore: 94,
    title: 'Renovasi Dinding Rumah, Pria Ini Malah Menemukan Kota Bawah Tanah Untuk 20.000 Orang!',
    summary: 'Fakta sejarah nyata (Turki, 1963): seorang warga Cappadocia menjebol dinding ruang bawah tanahnya dan menemukan Derinkuyu — kota 18 lantai sedalam 85 meter.',
    duration: '56 detik (9:16 Vertikal)',
    styleBible: 'Upgraded Stylized 3D Architectural Cutaway Diorama + Expressive Clay Characters (warm sandstone Cappadocia rock cross-section, cozy lantern glow underground, crisp educational 3D layers).',
    characters: [
      'Demir (Pemilik Rumah): Figur 3D clay memegang palu kecil dan senter hangat.',
      'Tetangga Penasaran: Figur 3D clay yang awalnya mengira cuma gudang tua biasa.'
    ],
    script: {
      hook: 'Niatnya cuma renovasi ruang bawah tanah rumah. Sekali ketok dinding, dia malah menemukan kota raksasa sedalam 85 meter!',
      body: 'Kejadian nyata di Turki tahun 1963. Di balik dinding itu tersembunyi Derinkuyu: 18 lantai bawah tanah yang muat 20.000 orang, lengkap dengan sekolah, kandang ternak, sumur rahasia, 50 lebih lubang ventilasi udara, dan pintu batu bundar setengah ton yang hanya bisa digeser dari dalam.',
      cta: 'Bayangin kalau ruang bawah tanah rumahmu nyambung ke kota ribuan tahun! Simpan video ini biar nggak lupa.'
    },
    scenes: [
      {
        no: '01',
        time: '00:00–00:10',
        bgGradient: 'linear-gradient(160deg, #5C3D2E 0%, #9E6B4B 55%, #E8C59E 100%)',
        accent: '#F59E0B',
        shot: 'Seorang pria mengetok dinding batu basement rumahnya; batu runtuh memperlihatkan lorong gelap panjang menyala samar.',
        imagePrompt: 'Stylized 3D cutaway diorama vertical 9:16, cozy Cappadocia stone house basement where a round-head clay homeowner breaks a small sandstone wall opening revealing a mysterious glowing ancient tunnel descending underground, warm lantern light',
        videoPrompt: 'Stones tumble smoothly revealing a deep carved sandstone corridor as the character shines a warm flashlight inside',
        vo: 'Tahun 1963 di Turki, seorang pria cuma ingin merenovasi dinding rumahnya. Begitu dijebol, dia malah menemukan kota bawah tanah untuk dua puluh ribu orang!',
        sfx: 'Ketokan batu + gema lorong dalam'
      },
      {
        no: '02',
        time: '00:10–00:26',
        bgGradient: 'linear-gradient(160deg, #3D281E 0%, #7A4E38 55%, #C9956A 100%)',
        accent: '#FB923C',
        shot: 'Potongan penampang 3D (ant-farm cutaway) 18 lantai Derinkuyu: lantai atas kandang hewan, tengah ruang tinggal & sekolah, bawah sumur air.',
        imagePrompt: 'Stylized 3D vertical cross-section cutaway diorama 9:16 of Derinkuyu underground city, 6 visible carved warm-sandstone levels connected by tunnels, tiny glowing warm lanterns showing stables near top, living quarters and arched hall in middle, deep water well below, architectural clay model',
        videoPrompt: 'Smooth vertical camera pan descending floor by floor through the illuminated underground sandstone chambers',
        vo: 'Kota ini bernama Derinkuyu, sedalam delapan puluh lima meter dengan delapan belas lantai! Ada kandang ternak di atas agar baunya mudah keluar, ruang keluarga di tengah, sampai sekolah dan gudang makanan.',
        sfx: 'Ambience hangat + whoosh vertikal'
      },
      {
        no: '03',
        time: '00:26–00:42',
        bgGradient: 'linear-gradient(160deg, #1F2937 0%, #4B5563 55%, #D97706 100%)',
        accent: '#FBBF24',
        shot: 'Pintu batu bundar besar seberat 500 kg digelindingkan menutup lorong dari dalam, sementara pipa udara vertikal mengalirkan angin segar.',
        imagePrompt: 'Stylized 3D cutaway closeup vertical 9:16, giant circular carved millstone door rolling across an underground sandstone corridor from the inside, subtle bright blue airflow arrows descending through a deep vertical ventilation shaft, clean clay diorama',
        videoPrompt: 'Heavy circular stone wheel rolls firmly into place sealing the tunnel while smooth blue air streams flow down the vertical shaft',
        vo: 'Biar tidak kehabisan oksigen, mereka menggali lebih dari lima puluh saluran ventilasi udara. Kalau bahaya datang, pintu batu setengah ton tinggal digelindingkan — dan hanya bisa dibuka dari dalam!',
        sfx: 'Suara batu bergulir berat + desiran angin'
      },
      {
        no: '04',
        time: '00:42–00:56',
        bgGradient: 'linear-gradient(160deg, #6B4423 0%, #B87D4B 52%, #F3DEC0 100%)',
        accent: '#F59E0B',
        shot: 'Kamera naik kembali ke permukaan desa Cappadocia yang tenang di bawah langit biru cerah.',
        imagePrompt: 'Stylized 3D diorama vertical 9:16 ascending smoothly from glowing underground sandstone chambers back up to a peaceful sunny Cappadocia village surface with blue sky, clean miniature architectural aesthetic',
        videoPrompt: 'Smooth upward crane shot emerging from the underground city back to the quiet village above',
        vo: 'Bayangkan, ribuan orang pernah bertahan hidup berbulan-bulan tepat di bawah desa yang terlihat biasa saja. Luar biasa kan?',
        sfx: 'Nada takjub penutup'
      }
    ],
    captions: {
      igTiktok: 'Niat renovasi dinding ruang bawah tanah, malah nemu kota kuno 18 lantai untuk 20.000 orang!\n\nItulah kisah nyata ditemukannya Derinkuyu di Turki tahun 1963 — lengkap dengan 50+ lubang ventilasi oksigen, sumur rahasia, dan pintu batu 500 kg yang cuma bisa dibuka dari dalam.\n\nSimpan video ini & tulis fakta sejarah unik apa lagi yang mau kita animasikan!\n\n#AICraftStudio #Derinkuyu #SejarahUnik #ArsitekturKuno #EdukasiVisual',
      xThread: '1/ Tahun 1963 di Turki, seorang warga merenovasi basement rumahnya — dan menemukan kota bawah tanah 18 lantai untuk 20.000 orang (Derinkuyu). Ini cara kota itu bisa dihuni tanpa kehabisan oksigen 🧵'
    }
  },
  {
    slug: 'jembatan-akar-hidup-meghalaya',
    category: 'animasi',
    brandId: 'aicraft',
    topicArea: 'Rekayasa Alam & Budaya Dunia',
    viralScore: 93,
    title: 'Jembatan Ini Tidak Dibangun Pakai Semen — Tapi Ditanam, dan Makin Kuat Tiap Tahun!',
    summary: 'Fakta nyata di Meghalaya, India (tempat terbasah di bumi): jembatan besi berkarat dan kayu cepat lapuk, sehingga suku Khasi menumbuhkan jembatan dari akar pohon hidup.',
    duration: '52 detik (9:16 Vertikal)',
    styleBible: 'Upgraded Stylized 3D Matte Diorama + Expressive Clay Characters (misty emerald rainforest river canyon, braided glowing brown-green living tree roots, gentle rainfall droplets, clean 3D diorama).',
    characters: [
      'Nila (Penjelajah): Figur 3D clay jaket hujan kuning hangat.',
      'Tetua Desa: Figur 3D clay ramah memandu akar muda melewati batang pinang.'
    ],
    script: {
      hook: 'Jembatan baja berkarat, jembatan kayu lapuk. Tapi jembatan ini justru makin kuat setiap tahun — karena ia masih hidup!',
      body: 'Di Meghalaya, India, curah hujannya tertinggi di dunia sehingga jembatan biasa hancur tersapu banjir. Suku Khasi mengarahkan akar udara pohon karet (Ficus elastica) melewati batang pinang berlubang selama 15 sampai 30 tahun sampai menyatu di seberang sungai. Hasilnya? Mampu menahan 50 orang dan bertahan ratusan tahun!',
      cta: 'Kadang teknologi paling tahan lama justru bekerja sama dengan alam. Setuju?'
    },
    scenes: [
      {
        no: '01',
        time: '00:00–00:10',
        bgGradient: 'linear-gradient(160deg, #134E4A 0%, #2D7A6E 55%, #A7F3D0 100%)',
        accent: '#34D399',
        shot: 'Jembatan akar pohon raksasa melengkung kokoh menyeberangi sungai jernih di tengah hutan hujan berkabut.',
        imagePrompt: 'Stylized 3D matte diorama vertical 9:16, magnificent living woven tree-root bridge spanning a clear emerald rainforest river in Meghalaya, cute clay traveler in yellow raincoat walking across safely, gentle rain mist and sunbeams',
        videoPrompt: 'Smooth camera glide across the braided living tree-root bridge as sparkling river water rushes below',
        vo: 'Jembatan besi bisa berkarat, jembatan kayu cepat lapuk. Tapi jembatan ini justru makin kuat setiap tahun — karena ia masih hidup!',
        sfx: 'Hujan rintik + aliran sungai deras'
      },
      {
        no: '02',
        time: '00:10–00:26',
        bgGradient: 'linear-gradient(160deg, #365314 0%, #65A30D 55%, #ECFCCB 100%)',
        accent: '#A3E635',
        shot: 'Time-lapse 3D: akar lentur pohon Ficus diarahkan lewat batang pohon pinang berlubang lalu menganyam kuat ke sisi seberang.',
        imagePrompt: 'Stylized 3D diorama closeup vertical 9:16, flexible brown tree roots guided smoothly through a hollow betel-nut palm trunk spanning a small stream, roots weaving organically into a sturdy natural bridge, bright clean educational clay style',
        videoPrompt: 'Smooth botanical growth time-lapse showing supple roots threading through the hollow trunk and thickening into a woven bridge',
        vo: 'Di Meghalaya India, salah satu tempat terbasah di bumi, suku Khasi mengarahkan akar pohon karet lewat batang pinang berlubang sampai menancap ke seberang sungai.',
        sfx: 'Suara kayu tumbuh lembut + tetesan air'
      },
      {
        no: '03',
        time: '00:26–00:41',
        bgGradient: 'linear-gradient(160deg, #1E3A5F 0%, #3B82F6 55%, #DBEAFE 100%)',
        accent: '#60A5FA',
        shot: 'Banjir muson datang deras, tapi jembatan akar yang menancap dalam di tanah tetap kokoh menampung banyak pejalan.',
        imagePrompt: 'Stylized 3D diorama vertical 9:16, rushing monsoon river flowing harmlessly beneath a thick living root bridge as multiple miniature clay villagers walk calmly across with umbrellas, resilient warm atmosphere',
        videoPrompt: 'River surges dynamically underneath while the living root bridge holds completely steady',
        vo: 'Butuh lima belas sampai tiga puluh tahun untuk tumbuh. Tapi begitu matang, jembatan ini bisa menahan lima puluh orang sekaligus dan bertahan ratusan tahun!',
        sfx: 'Gemuruh air + chord optimis'
      },
      {
        no: '04',
        time: '00:41–00:52',
        bgGradient: 'linear-gradient(160deg, #14532D 0%, #15803D 55%, #FEF08A 100%)',
        accent: '#FACC15',
        shot: 'Cahaya matahari menembus kanopi hutan menerangi jembatan akar hijau yang damai.',
        imagePrompt: 'Stylized 3D diorama vertical 9:16, warm golden sunbeams piercing rainforest canopy onto the living root bridge with lush ferns and calm river, peaceful ending frame',
        videoPrompt: 'Gentle pull-back as mist lifts and golden sunlight illuminates the canopy',
        vo: 'Bukan melawan alam, tapi tumbuh bersama alam. Menurut kamu jembatan ini lebih keren dari jembatan modern?',
        sfx: 'Musik akustik hangat penutup'
      }
    ],
    captions: {
      igTiktok: 'Di tempat terbasah di bumi (Meghalaya, India), jembatan baja berkarat dan kayu lapuk — jadi warga lokal MENANAM jembatan dari akar pohon hidup!\n\nButuh 15–30 tahun diarahkan, tapi hasilnya mampu menahan 50 orang sekaligus dan makin kokoh seiring waktu.\n\nSimpan video ini & komen pengetahuan unik apa lagi yang seru dianimasikan!\n\n#AICraftStudio #FaktaDunia #RekayasaAlam #EdukasiSeru',
      xThread: '1/ Di salah satu tempat terbasah di bumi (Meghalaya, India), jembatan baja berkarat & kayu cepat lapuk.\n\nSolusi suku Khasi? Menumbuhkan jembatan dari akar pohon hidup yang justru makin kuat tiap tahun 🧵'
    }
  }
];

const SOSMED_AUTO_IDEAS = [
  {
    slug: 'sosmed-auto-aturan-3-detik',
    brandId: 'aicraft',
    viralScore: 93,
    title: 'Kenapa Video Edukasi 3D Sederhana (Seperti Mina Padi) Bisa Tembus Jutaan Views?',
    summary: 'Bedah formula 5 ketukan di balik video edukasi pendek Indonesia yang bikin penonton betah sampai detik terakhir tanpa perlu CGI mahal.',
    platform: 'Instagram + TikTok + X',
    format: 'Carousel 7 Slide (1080×1350)',
    script: {
      hook: 'Grafis 3D sederhana kok bisa tembus jutaan views ngalahin video CGI mahal? Ini 5 rahasianya.',
      body: 'Penonton scrolling cepat tidak mencari detail pori-pori kulit, melainkan kontras hook 2 detik, konflik 2 karakter yang relatable, penjelasan visual jernih, fakta angka mengejutkan, dan subtitle karaoke mudah dibaca.',
      cta: 'Simpan checklist 5 ketukan ini sebelum bikin naskah video pendek minggu ini!',
      slides: [
        { tag: 'BEDAH VIRAL', headline: 'Kenapa Animasi 3D Sederhana Bisa Tembus Jutaan Views?', body: 'Bukan soal render paling mahal — tapi struktur cerita yang membuat jari berhenti scroll.', highlight: 'Ini 5 formula yang selalu bekerja' },
        { tag: 'FORMULA #1', headline: 'Hook 2 Detik Langsung Hasil Aneh', body: 'Jangan buka dengan "Halo guys hari ini kita bahas...". Langsung tunjukkan aksi mengejutkan di detik pertama!', highlight: 'Contoh: "Dia memanen ikan dari tengah sawahnya."' },
        { tag: 'FORMULA #2', headline: 'Hadirkan 1 Karakter Skeptis', body: 'Konflik ringan antara praktisi tenang vs tetangga yang meragukan bikin penonton penasaran siapa yang benar.', highlight: 'Cerita berkonflik = retensi 2x lebih tinggi' },
        { tag: 'FORMULA #3', headline: 'Visual "Di Balik Layar" Sederhana', body: 'Kamera cukup menyelam melihat sebab-akibat secara bersih. Visual terlalu ramai justru bikin mata lelah di HP.', highlight: 'Kejelasan selalu menang atas kerumitan' },
        { tag: 'FORMULA #4', headline: 'Sisipkan 1 Fakta Angka Nyata', body: 'Data nyata (misal "dipakai 1.000 tahun, pestisida turun 2/3") langsung mengangkat video dari hiburan jadi ilmu bernilai.', highlight: 'Memicu tombol Save & Share otomatis' },
        { tag: 'FORMULA #5', headline: 'Subtitle Karaoke Putih-Kuning Tengah Bawah', body: 'Potongan 2–4 kata per ketukan memudahkan penonton menyimak meski sedang tanpa suara di tempat umum.', highlight: 'Pacing cepat tapi tetap nyaman diikuti' },
        { tag: 'SIAP PRAKTIK?', headline: 'Mau Template Naskah & Storyboard 5 Ketukan Ini?', body: 'Semua struktur produksi ini sudah terpasang di workflow AI Craft Studio & Kit Prompt Lynk.id kami.', highlight: 'Simpan post ini & follow @aicraft.studio' }
      ]
    },
    captions: {
      igTiktok: 'Pernah lihat animasi edukasi 3D sederhana yang justru tembus jutaan views dan ribuan komentar?\n\nRahasianya bukan di render hiper-realistis, tapi di 5 ketukan storytelling: Hook kontras → Karakter skeptis → Visual sebab-akibat → Bukti angka nyata → Ending memuaskan.\n\nSimpan carousel ini buat panduan konten kamu minggu ini!\n\n#AICraftStudio #ContentStrategy #AnimasiAI #Storytelling',
      xThread: '1/ Kenapa video animasi edukasi 3D sederhana sering mengalahkan CGI super mahal di Reels/TikTok/Shorts?\n\nIni 5 formula retensinya yang bisa langsung kamu tiru 🧵'
    }
  },
  {
    slug: 'sosmed-auto-fakta-sains-harian',
    brandId: 'personal',
    viralScore: 91,
    title: 'Cara Gue Bikin Tim Riset AI Otomatis Cari Ide Pengetahuan Unik Tiap Hari',
    summary: 'Behind-the-scenes sistem Autopilot AI Studio HQ: Raka riset fakta sains & sejarah, Tiara ubah jadi storyboard 9:16, lalu masuk antrean "Butuh Lu" buat Rifqy pilih.',
    platform: 'X + Instagram + LinkedIn',
    format: 'Carousel 7 Slide (1080×1350)',
    script: {
      hook: 'Daripada pusing cari ide konten tiap malam, gue bikin sistem Autopilot: agen AI riset ide duluan, gue tinggal pilih mana yang layak tayang.',
      body: 'Kunci produktivitas kreator solo bukan membiarkan AI posting sembarangan, melainkan memisahkan kerja riset otomatis (24/7) dari keputusan kurasi akhir oleh manusia (Human-in-the-Loop).',
      cta: 'Ikuti @rifqy.builds buat lihat eksperimen sistem AI Studio HQ lainnya!'
    },
    captions: {
      igTiktok: 'Banyak orang salah kaprah soal automasi konten: mereka biarkan AI auto-post tanpa filter sampai kualitasnya hancur.\n\nDi AI Studio HQ, gue balik alurnya: Raka (Riset) & Tiara (Animasi) kerja otomatis mencari ide pengetahuan unik + nyiapin storyboard, lalu semua usulan bagus masuk antrean "Butuh Lu" buat gue Approve dulu.\n\nMenurut kamu, mana yang lebih penting: kecepatan riset atau kurasi rasa manusia?\n\n#BuildInPublic #AIStudioHQ #PersonalRifqy #CreatorSystem',
      xThread: '1/ Automasi konten yang benar bukan auto-post sampah, tapi auto-research + Human-in-the-Loop curation.\n\nIni alur Autopilot yang baru gue pasang di AI Studio HQ lokal Drive D: 🧵'
    }
  }
];

function formatDateOffset(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function secondsToSrtTime(sec) {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);
  const ms = Math.round((sec - Math.floor(sec)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function exportAnimationProductionPack(item) {
  const slug = item.id.replace(/[^a-z0-9-_]/gi, '-');
  const outDir = path.join(HQ_ROOT, 'divisi-animasi-ai', 'projects', slug);
  fs.mkdirSync(outDir, { recursive: true });

  const scenes = item.animationPack?.scenes || [];
  const voLines = scenes.map((sc) => `[Scene ${sc.no} | ${sc.time}]\n${sc.vo}\n(SFX: ${sc.sfx})`).join('\n\n');
  fs.writeFileSync(path.join(outDir, '01-script-vo.txt'), `# Naskah VO — ${item.title}\n\n${voLines}\n`, 'utf8');

  // Build real karaoke-style chunked SRT subtitles (3-4 words per beat like the Mina Padi reference video!)
  let srtIdx = 1;
  const srtBlocks = [];
  let cursor = 0;
  for (const sc of scenes) {
    const words = String(sc.vo || '').replace(/^["“]|["”]$/g, '').trim().split(/\s+/).filter(Boolean);
    const sceneDuration = 10;
    const chunkSize = 3;
    const chunks = [];
    for (let i = 0; i < words.length; i += chunkSize) {
      chunks.push(words.slice(i, i + chunkSize).join(' '));
    }
    const step = chunks.length ? sceneDuration / chunks.length : sceneDuration;
    for (const ch of chunks) {
      const start = cursor;
      const end = cursor + step - 0.06;
      srtBlocks.push(`${srtIdx}\n${secondsToSrtTime(start)} --> ${secondsToSrtTime(Math.max(start + 0.3, end))}\n${ch}\n`);
      srtIdx++;
      cursor += step;
    }
  }
  fs.writeFileSync(path.join(outDir, '02-subtitles-karaoke.srt'), srtBlocks.join('\n'), 'utf8');

  const promptsMd = [
    `# Paket Produksi Animasi AI 9:16 — ${item.title}`,
    '',
    `**Durasi:** ${item.animationPack?.duration || '55 detik (9:16)'}`,
    `**Style Anchor:** ${item.animationPack?.styleBible || ''}`,
    '',
    '## Karakter Konsisten',
    ...(item.animationPack?.characters || []).map((c) => `- ${c}`),
    '',
    '## Storyboard & Prompt Siap-Render (Flux/Imagen + Veo/Kling)',
    ...scenes.map(
      (sc) =>
        `### Scene ${sc.no} (${sc.time})\n- **Visual:** ${sc.shot}\n- **Image Prompt:** \`${sc.imagePrompt}\`\n- **Video Motion Prompt:** \`${sc.videoPrompt}\`\n- **VO:** ${sc.vo}\n- **SFX:** ${sc.sfx}\n`
    )
  ].join('\n');
  fs.writeFileSync(path.join(outDir, '03-storyboard-prompts.md'), promptsMd, 'utf8');

  return {
    outputDir: outDir,
    files: ['01-script-vo.txt', '02-subtitles-karaoke.srt', '03-storyboard-prompts.md']
  };
}

export class AutopilotManager {
  constructor(workerManager, broadcast, jobQueue = null) {
    this.workers = workerManager;
    this.broadcast = broadcast;
    this.jobQueue = jobQueue;
    this.timer = null;
    this.running = false;
    this.lastRunAt = null;
    this.nextRunAt = null;
    this.runCount = 0;

    const saved = this._loadConfig();
    this.enabled = saved.enabled;
    this.dailyQuota = saved.dailyQuota;
    this.maxQueueCap = saved.maxQueueCap;
    this.scheduleHour = saved.scheduleHour;
    this.targetDurationSec = saved.targetDurationSec;
    this.minRamMB = saved.minRamMB;
    this.completedToday = saved.completedToday;
    this.lastRunDate = saved.lastRunDate;
    this.lastWeeklyExport = saved.lastWeeklyExport;
    this.intervalMinutes = 15; // Lightweight scheduler check every 15m (only triggers when daily quota & guards pass!)
    this.lastSummary = `Autopilot Harian aktif (kuota ${this.dailyQuota} paket/hari, durasi ${this.targetDurationSec}d, jeda jika antrean >= ${this.maxQueueCap} atau RAM < ${this.minRamMB} MB).`;

    this._scheduleNext();
  }

  _todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  _loadConfig() {
    const defaults = {
      enabled: true,
      dailyQuota: 1,
      maxQueueCap: 6,
      scheduleHour: '08:00',
      targetDurationSec: 60,
      minRamMB: 1100,
      completedToday: 0,
      lastRunDate: '',
      lastWeeklyExport: ''
    };
    try {
      if (fs.existsSync(AUTOPILOT_CFG_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(AUTOPILOT_CFG_FILE, 'utf8'));
        return { ...defaults, ...parsed };
      }
    } catch {}
    return defaults;
  }

  _saveConfig() {
    try {
      fs.mkdirSync(path.dirname(AUTOPILOT_CFG_FILE), { recursive: true });
      const data = {
        enabled: this.enabled,
        dailyQuota: this.dailyQuota,
        maxQueueCap: this.maxQueueCap,
        scheduleHour: this.scheduleHour,
        targetDurationSec: this.targetDurationSec,
        minRamMB: this.minRamMB,
        completedToday: this.completedToday,
        lastRunDate: this.lastRunDate,
        lastWeeklyExport: this.lastWeeklyExport
      };
      fs.writeFileSync(AUTOPILOT_CFG_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch {}
  }

  _syncDayCounter() {
    const today = this._todayStr();
    if (this.lastRunDate !== today) {
      this.completedToday = 0;
      this.lastRunDate = today;
    }
  }

  evaluateAutoGuards() {
    this._syncDayCounter();
    const pendingQueue = (store.getState().items || []).filter((i) => i.status === 'butuh-lu').length;
    const freeRamMB = Math.round(os.freemem() / (1024 * 1024));
    const reasons = [];
    if (!this.enabled) reasons.push('Jadwal harian nonaktif');
    if (this.completedToday >= this.dailyQuota) reasons.push(`Kuota hari ini terpenuhi (${this.completedToday}/${this.dailyQuota})`);
    if (pendingQueue >= this.maxQueueCap) reasons.push(`Antrean Butuh Lu penuh (${pendingQueue}/${this.maxQueueCap})`);
    if (freeRamMB < this.minRamMB) reasons.push(`RAM bebas rendah (${freeRamMB} MB < ${this.minRamMB} MB)`);
    return {
      canRun: reasons.length === 0,
      pendingQueue,
      freeRamMB,
      reasons
    };
  }

  getStatus() {
    const guards = this.evaluateAutoGuards();
    return {
      enabled: this.enabled,
      mode: 'daily-quota',
      dailyQuota: this.dailyQuota,
      completedToday: this.completedToday,
      maxQueueCap: this.maxQueueCap,
      scheduleHour: this.scheduleHour,
      targetDurationSec: this.targetDurationSec,
      minRamMB: this.minRamMB,
      pendingQueue: guards.pendingQueue,
      guardStatus: guards.canRun ? 'SIAP JALAN' : guards.reasons[0],
      readyUploadDir: path.join(HQ_ROOT, 'siap-upload'),
      intervalMinutes: this.intervalMinutes,
      running: this.running,
      lastRunAt: this.lastRunAt,
      nextRunAt: this.nextRunAt,
      lastSummary: this.lastSummary,
      runCount: this.runCount
    };
  }

  configure(patch = {}) {
    if (typeof patch.enabled === 'boolean') this.enabled = patch.enabled;
    if (patch.dailyQuota !== undefined) {
      const q = Number(patch.dailyQuota);
      if (q >= 1 && q <= 5) this.dailyQuota = Math.round(q);
    }
    if (patch.maxQueueCap !== undefined) {
      const c = Number(patch.maxQueueCap);
      if (c >= 2 && c <= 20) this.maxQueueCap = Math.round(c);
    }
    if (typeof patch.scheduleHour === 'string' && /^\d{2}:\d{2}$/.test(patch.scheduleHour.trim())) {
      this.scheduleHour = patch.scheduleHour.trim();
    }
    if (patch.targetDurationSec !== undefined) {
      this.targetDurationSec = Number(patch.targetDurationSec) >= 50 ? 60 : 30;
    }
    if (patch.minRamMB !== undefined) {
      const r = Number(patch.minRamMB);
      if (r >= 900 && r <= 4096) this.minRamMB = Math.round(r);
    }
    this._saveConfig();
    this._scheduleNext();
    this.lastSummary = `Konfigurasi Harian disimpan: ${this.dailyQuota} paket/hari (${this.targetDurationSec}d), jam ${this.scheduleHour} WIB, batas antrean ${this.maxQueueCap}.`;
    this.broadcast({ type: 'autopilot_status', payload: this.getStatus() });
    return this.getStatus();
  }

  enqueueFullDailyPackage({ customTopic = '', targetDurationSec = null, bypassQuota = false } = {}) {
    this._syncDayCounter();
    const dur = Number(targetDurationSec || this.targetDurationSec) >= 50 ? 60 : 30;
    if (!this.jobQueue) {
      return { ok: false, error: 'PersistentJobQueue belum aktif.' };
    }
    const today = this._todayStr();
    const slotNo = this.completedToday + 1;
    const idemp = customTopic
      ? `daily:custom:${customTopic.toLowerCase().slice(0, 32)}:${Date.now().toString(36)}`
      : `daily:${today}:slot-${slotNo}${bypassQuota ? `-${Date.now().toString(36)}` : ''}`;

    const enq = this.jobQueue.enqueueJob({
      idempotencyKey: idemp,
      jobType: 'research.pipeline',
      resourceClass: 'light',
      departmentId: 'hq-strategy',
      employeeId: 'raka',
      stage: `Daily Auto Package (${dur}s)`,
      description: customTopic
        ? `Paket Lengkap ${dur}d: "${customTopic}" -> Video + Carousel + ZIP`
        : `Paket Harian #${slotNo} (${dur}d): Riset -> Video -> Carousel -> siap-upload`,
      priority: 82,
      payload: {
        customTopic,
        autoRender: true,
        targetDurationSec: dur
      }
    });
    this.completedToday++;
    this.lastRunDate = today;
    this.lastRunAt = new Date().toISOString();
    this.runCount++;
    this.lastSummary = `Paket Harian #${slotNo} (${dur}d) masuk antrean: Riset -> Video -> QA -> Carousel 7 PNG -> siap-upload.`;
    this._saveConfig();
    this.jobQueue.tick().catch(() => {});
    this.broadcast({ type: 'autopilot_status', payload: this.getStatus() });
    return { ok: true, ...enq, status: this.getStatus() };
  }

  _scheduleNext() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (!this.enabled) {
      this.nextRunAt = null;
      return;
    }
    const checkMs = 15 * 60 * 1000;
    this.nextRunAt = new Date(Date.now() + checkMs).toISOString();
    this.timer = setInterval(() => {
      if (this.running) return;
      const now = new Date();
      // Auto-export rule-based Weekly Review every Monday morning
      if (now.getDay() === 1) {
        const weekKey = this._todayStr();
        if (this.lastWeeklyExport !== weekKey) {
          try {
            exportWeeklyReviewMarkdown();
            this.lastWeeklyExport = weekKey;
            this._saveConfig();
          } catch {}
        }
      }

      const [schedH, schedM] = String(this.scheduleHour || '08:00').split(':').map(Number);
      const afterScheduledTime = now.getHours() > schedH || (now.getHours() === schedH && now.getMinutes() >= (schedM || 0));
      if (!afterScheduledTime) return;

      const guards = this.evaluateAutoGuards();
      if (!guards.canRun) {
        this.lastSummary = `Autopilot jeda otomatis: ${guards.reasons.join(' • ')}`;
        this.broadcast({ type: 'autopilot_status', payload: this.getStatus() });
        return;
      }

      try {
        this.enqueueFullDailyPackage({ targetDurationSec: this.targetDurationSec });
      } catch {}
    }, checkMs);
  }

  async runCycle({ mode = 'smart', customTopic = '' } = {}) {
    if (this.running) {
      return { ok: false, error: 'Siklus Autopilot sedang berjalan.' };
    }
    this.running = true;
    this.lastSummary = 'Raka sedang meriset pengetahuan unik & tren sosmed...';
    this.broadcast({ type: 'autopilot_status', payload: this.getStatus() });

    // Move Raka, Tiara, and Bima sequentially onto their desks so user watches them work live!
    this.workers.setEmployeeWorking('raka', {
      taskLabel: customTopic ? `Riset: ${customTopic.slice(0, 24)}` : 'Riset pengetahuan umum & tren',
      toolName: mode === 'live-agy' ? 'agy-web-search' : 'autopilot-research',
      source: 'worker',
      autoIdleMs: 25000
    });

    try {
      let createdItems = [];

      if (mode === 'live-agy') {
        const liveItem = await this._runRealAgyResearch(customTopic);
        if (liveItem) createdItems.push(liveItem);
      }

      if (createdItems.length === 0) {
        createdItems = await this._runCuratedMultiDivisionCycle(customTopic);
      }

      this.runCount++;
      this.lastRunAt = new Date().toISOString();
      this.nextRunAt = this.enabled ? new Date(Date.now() + this.intervalMinutes * 60 * 1000).toISOString() : null;
      this.lastSummary = `${createdItems.length} usulan proyek baru berhasil disiapkan ke antrean "Butuh Lu" menunggu persetujuan Rifqy.`;

      this.broadcast({ type: 'state_sync', payload: store.getState() });
      this.broadcast({ type: 'autopilot_status', payload: this.getStatus() });
      return { ok: true, createdItems, status: this.getStatus() };
    } finally {
      this.running = false;
      this.broadcast({ type: 'autopilot_status', payload: this.getStatus() });
    }
  }

  async _runCuratedMultiDivisionCycle(customTopic) {
    const existingIds = new Set(store.getState().items.map((i) => i.id));
    const created = [];

    // 1. Pick an unseen general-knowledge topic for Raka -> Tiara (Animasi AI)
    let tpl = KNOWLEDGE_POOL.find((k) => !existingIds.has(`anim-auto-${k.slug}`));
    if (!tpl) {
      tpl = KNOWLEDGE_POOL[this.runCount % KNOWLEDGE_POOL.length];
    }

    const animId = existingIds.has(`anim-auto-${tpl.slug}`)
      ? `anim-auto-${tpl.slug}-${Date.now().toString(36)}`
      : `anim-auto-${tpl.slug}`;

    const finalTitle = customTopic ? `Pengetahuan Unik: ${customTopic}` : tpl.title;

    // Brief realistic multi-stage handoff timing (Raka -> Tiara -> Bima)
    await new Promise((r) => setTimeout(r, 1100));
    this.workers.setEmployeeWorking('tiara', {
      taskLabel: `Olahan 9:16: ${tpl.topicArea.slice(0, 20)}`,
      toolName: 'storyboard-9x16',
      source: 'worker',
      autoIdleMs: 18000
    });

    const animItem = {
      id: animId,
      title: finalTitle,
      category: 'animasi',
      divisionId: 'divisi-animasi-ai',
      ownerId: 'tiara',
      brandId: tpl.brandId || 'aicraft',
      platform: 'YouTube Shorts + Reels + TikTok',
      format: `Animasi Pengetahuan 9:16 (${tpl.topicArea})`,
      status: 'butuh-lu',
      priority: 'P1',
      fromAutopilot: true,
      viralScore: tpl.viralScore,
      topicArea: tpl.topicArea,
      scheduledDate: formatDateOffset(2),
      scheduledTime: '19:00 WIB',
      summary: tpl.summary,
      animationPack: {
        duration: tpl.duration,
        aspectRatio: '9:16',
        styleBible: tpl.styleBible,
        characters: tpl.characters,
        scenes: tpl.scenes
      },
      script: tpl.script,
      captions: tpl.captions,
      carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
      revisions: []
    };

    // Export actual production pack files immediately into D:\ai-studio-hq\divisi-animasi-ai\projects\<slug>\
    const exported = exportAnimationProductionPack(animItem);
    animItem.productionExport = exported;

    store.getState().items.unshift(animItem);
    created.push(animItem);

    // 2. Bima (Sosmed) simultaneously drafts a fresh social media proposal if not yet in queue
    await new Promise((r) => setTimeout(r, 900));
    this.workers.setEmployeeWorking('bima', {
      taskLabel: 'Riset & draf sosmed 3 brand',
      toolName: 'social-radar',
      source: 'worker',
      autoIdleMs: 14000
    });

    const socTpl = SOSMED_AUTO_IDEAS.find((s) => !existingIds.has(s.slug));
    if (socTpl) {
      const socItem = composeSosmedItem({
        title: socTpl.title,
        notes: [socTpl.summary, socTpl.script?.body, ...(socTpl.script?.slides || []).map((x) => `${x.headline}: ${x.body}`)].filter(Boolean).join('\n'),
        brandId: socTpl.brandId,
        format: 'carousel-7',
        sourceRef: 'Riset Autopilot Bima'
      });
      socItem.id = socTpl.slug;
      socItem.fromAutopilot = true;
      socItem.viralScore = socTpl.viralScore;
      store.getState().items.unshift(socItem);
      created.push(socItem);
    } else {
      // Dynamic fresh Sosmed angle paired with the newly researched topic so Bima never stalls at 2 ideas
      const dynamicSoc = composeSosmedItem({
        title: `Bedah Cepat: ${finalTitle}`,
        notes: [animItem.summary, animItem.script?.body, ...(animItem.animationPack?.scenes || []).map((s) => s.vo)].filter(Boolean).join('\n'),
        brandId: animItem.brandId || 'aicraft',
        format: 'carousel-7',
        sourceRef: `Sinergi Riset Raka & Bima (${animItem.topicArea || 'Pengetahuan'})`
      });
      dynamicSoc.fromAutopilot = true;
      store.getState().items.unshift(dynamicSoc);
      created.push(dynamicSoc);
    }

    store.addActivity({
      source: 'autopilot',
      employeeId: 'raka',
      title: `Autopilot Riset → Animasi: "${animItem.title.slice(0, 52)}"`,
      detail: `Raka & Tiara menyiapkan ${created.length} proyek baru (Skor ${animItem.viralScore}/100) ke antrean "Butuh Lu" menunggu approval Rifqy.`
    });
    store._save();

    setTimeout(() => {
      this.workers.setEmployeeIdle('raka');
      this.workers.setEmployeeIdle('tiara');
      this.workers.setEmployeeIdle('bima');
    }, 6500);

    return created;
  }

  async _runRealAgyResearch(customTopic) {
    const agyBin = fs.existsSync('C:\\Users\\Rifqy\\AppData\\Local\\agy\\bin\\agy.exe')
      ? 'C:\\Users\\Rifqy\\AppData\\Local\\agy\\bin\\agy.exe'
      : 'agy';

    const topicHint = customTopic
      ? `Topik permintaan Rifqy: "${customTopic}".`
      : 'Pilih 1 topik pengetahuan umum paling menarik, unik, dan terbukti nyata (sains, alam, ekologi, sejarah, arsitektur, atau rekayasa — BUKAN cyber security).';

    const prompt = `${topicHint}
Susun 1 paket ide Animasi Pengetahuan 9:16 bergaya storytelling visual (hook 0-3 detik kontras, konflik 2 karakter, mekanisme visual, bukti angka nyata, ending memuaskan) untuk Tiara (ai-animator).
KELUARKAN HANYA JSON valid di antara tag <HQ_JSON> dan </HQ_JSON> dengan skema:
{
  "title": "Judul pendek menarik",
  "topicArea": "Sains / Sejarah / Ekologi / Rekayasa",
  "viralScore": 94,
  "summary": "Ringkasan 1-2 kalimat fakta terverifikasi",
  "hook": "Hook 0-3 detik",
  "body": "Penjelasan inti",
  "cta": "Ajakan komentar/simpan",
  "characters": ["Karakter 1", "Karakter 2 (skeptis)"],
  "scenes": [
    {"no":"01","time":"00:00-00:12","shot":"Deskripsi adegan","imagePrompt":"Stylized 3D matte diorama vertical 9:16, ...","videoPrompt":"Smooth 3D tracking ...","vo":"Kalimat VO Bahasa Indonesia singkat","sfx":"SFX singkat"}
  ],
  "captionIg": "Caption IG/TikTok"
}`;

    return new Promise((resolve) => {
      const proc = spawn(agyBin, ['--agent', 'trend-researcher', '--mode', 'auto', '-p', prompt], {
        cwd: path.join(HQ_ROOT, 'hq-strategy'),
        windowsHide: true,
        env: {
          ...process.env,
          TEMP: TEMP_ROOT,
          TMP: TEMP_ROOT,
          npm_config_cache: 'D:\\npm-cache',
          HQ_AGENT_SLUG: 'trend-researcher',
          HQ_EMPLOYEE_ID: 'raka'
        }
      });

      let buf = '';
      const timeout = setTimeout(() => {
        try { proc.kill('SIGTERM'); } catch {}
        resolve(null);
      }, 75000);

      proc.stdout?.on('data', (d) => { buf += d.toString('utf8'); });
      proc.stderr?.on('data', (d) => { buf += d.toString('utf8'); });

      proc.on('close', () => {
        clearTimeout(timeout);
        const m = buf.match(/<HQ_JSON>([\s\S]*?)<\/HQ_JSON>/);
        if (!m) return resolve(null);
        try {
          const parsed = JSON.parse(m[1].trim());
          const id = `anim-live-${Date.now().toString(36)}`;
          const palette = [
            'linear-gradient(160deg, #1E4E5F 0%, #3E8E7E 55%, #D9F2EC 100%)',
            'linear-gradient(160deg, #7C3F28 0%, #C4683B 55%, #F5DFC6 100%)',
            'linear-gradient(160deg, #1E293B 0%, #3B556E 55%, #BAE6FD 100%)',
            'linear-gradient(160deg, #275340 0%, #4E8C65 55%, #F3E8C8 100%)'
          ];
          const item = {
            id,
            title: parsed.title || 'Ide Pengetahuan Live dari Raka',
            category: 'animasi',
            divisionId: 'divisi-animasi-ai',
            ownerId: 'tiara',
            brandId: 'aicraft',
            platform: 'YouTube Shorts + Reels + TikTok',
            format: `Animasi Pengetahuan 9:16 (${parsed.topicArea || 'Pengetahuan Umum'})`,
            status: 'butuh-lu',
            priority: 'P1',
            fromAutopilot: true,
            liveWebResearched: true,
            viralScore: Number(parsed.viralScore) || 93,
            topicArea: parsed.topicArea || 'Pengetahuan Umum',
            scheduledDate: formatDateOffset(2),
            scheduledTime: '19:00 WIB',
            summary: parsed.summary || '',
            animationPack: {
              duration: '55 detik (9:16 Vertikal)',
              aspectRatio: '9:16',
              styleBible: 'Upgraded Stylized 3D Matte Diorama + Expressive Clay Characters (clean warm lighting, high mobile readability).',
              characters: parsed.characters || ['Protagonis Penasaran', 'Karakter Skeptis'],
              scenes: (parsed.scenes || []).map((sc, idx) => ({
                ...sc,
                no: sc.no || String(idx + 1).padStart(2, '0'),
                bgGradient: palette[idx % palette.length],
                accent: '#F59E0B'
              }))
            },
            script: {
              hook: parsed.hook || '',
              body: parsed.body || parsed.summary || '',
              cta: parsed.cta || 'Simpan video ini & komen topik unik berikutnya!'
            },
            captions: {
              igTiktok: parsed.captionIg || parsed.summary || '',
              xThread: `1/ ${parsed.title}\n\n${parsed.hook}`
            },
            carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
            revisions: []
          };
          item.productionExport = exportAnimationProductionPack(item);
          store.getState().items.unshift(item);
          store.addActivity({
            source: 'autopilot',
            employeeId: 'raka',
            title: `Live Web Research (agy) → Butuh Lu: ${item.title.slice(0, 48)}`,
            detail: 'Raka menyelesaikan riset web nyata & Tiara mengekspor paket 9:16 ke Drive D:.'
          });
          store._save();
          resolve(item);
        } catch {
          resolve(null);
        }
      });
    });
  }
}
