import fs from 'node:fs';
import path from 'node:path';
import { APP_ROOT, HQ_ROOT, DIVISIONS, EMPLOYEES } from './catalog.mjs';

const DATA_FILE = path.join(APP_ROOT, 'data', 'hq-state.json');

function formatDateOffset(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildSeedState() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    officeMode: 'siang',
    items: [
      {
        id: 'socmed-cyberbyte-01',
        title: '1 Detik Sebelum Akun Kena Session Hijacking (Dan 4 Cara Kunci Rapat)',
        category: 'sosmed',
        divisionId: 'divisi-content-growth',
        ownerId: 'bima',
        brandId: 'cyberbyte',
        platform: 'Instagram + TikTok + X',
        format: 'Carousel 7 Slide (1080×1350)',
        status: 'butuh-lu',
        priority: 'P1',
        scheduledDate: formatDateOffset(0),
        scheduledTime: '19:00 WIB',
        summary: 'Edukasi visual tentang pencurian cookie sesi (session hijacking) yang sering terjadi tanpa mencuri password, lengkap dengan 4 langkah hardening praktis.',
        script: {
          hook: 'Password kamu 20 karakter + 2FA aktif, tapi akun tetap bisa diambil alih dalam 1 detik. Gimana caranya?',
          body: 'Banyak serangan modern tidak lagi menebak password, melainkan mencuri Session Cookie yang sudah aktif lewat ekstensi browser palsu, Wi-Fi publik tanpa TLS ketat, atau XSS di web lawas. Begitu token sesi berpindah tangan, server mengira penyerang adalah kamu.',
          cta: 'Simpan checklist 4 pengunci sesi ini, lalu cek keamanan header web kamu gratis lewat link di bio @cyberbyte.id.',
          slides: [
            { tag: 'CYBERBYTE ALERT', headline: '1 Detik Sebelum Akun Kena Session Hijacking', body: 'Password kuat dan 2FA bukan jaminan aman kalau session cookie kamu bocor.', highlight: 'Geser untuk lihat anatomi serangannya →' },
            { tag: 'CARA KERJA', headline: 'Kenapa Penyerang Tidak Butuh Password?', body: 'Setelah login, server memberi tiket bernama Session Token agar kamu tidak login ulang terus-menerus.', highlight: 'Siapa pegang tiket = dianggap pemilik sah.' },
            { tag: 'TITIK BOCOR #1', headline: 'Ekstensi Browser & Script Bajakan', body: 'Ekstensi gratisan yang meminta izin baca semua tab bisa menyedot cookie aktif diam-diam di background.', highlight: 'Audit ekstensi browser minimal sebulan sekali.' },
            { tag: 'TITIK BOCOR #2', headline: 'Cookie Tanpa Flag HttpOnly & Secure', body: 'Website yang lupa memasang flag HttpOnly membiarkan JavaScript (XSS) membaca token sesi dalam milidetik.', highlight: 'Set-Cookie: HttpOnly; Secure; SameSite=Lax' },
            { tag: 'KUNCI RAPAT #1', headline: 'Wajibkan HTTPS + HSTS & Rotasi Sesi', body: 'Aktifkan Strict-Transport-Security dan regenerasi ID sesi setiap kali user login atau ganti hak akses.', highlight: 'Tutup celah downgrade di jaringan publik.' },
            { tag: 'KUNCI RAPAT #2', headline: 'Batasi Masa Hidup Token & Deteksi Anomali', body: 'Gunakan access token singkat (15 menit), refresh token terikat perangkat, dan logout otomatis saat IP mencurigakan.', highlight: 'Damage radius turun drastis.' },
            { tag: 'LANGKAH CEPAT', headline: 'Mau Cek Header Web Kamu Dalam 30 Detik?', body: 'Pakai Checklist Hardening Web UMKM + Quick Header Checker dari tim CyberByte ID.', highlight: 'Komen "HEADER" atau klik link bio @cyberbyte.id' }
          ]
        },
        captions: {
          igTiktok: 'Password udah 20 karakter + 2FA nyala, kok akun tetap bisa kebobolan?\n\nKenalan sama Session Hijacking: penyerang nggak nebak password kamu, tapi menyalin "tiket masuk" (session cookie) yang udah aktif di browser.\n\nGeser sampai slide 7 buat lihat 4 pengunci yang wajib dipasang developer & pemilik website UMKM.\n\nSimpan postingan ini biar nggak lupa, dan komen "HEADER" kalau mau link Web Security Header Checker gratis dari CyberByte ID.\n\n#CyberByteID #CyberSecurityIndonesia #OWASP #WebSecurity #BelajarInformatika',
          xThread: '1/ Password 20 karakter + 2FA aktif tetap bisa ditembus dalam 1 detik.\n\nNamanya Session Hijacking. Penyerang nggak butuh password — cukup curi session cookie aktif kamu.\n\nIni breakdown singkat + 4 cara kunci rapatnya 🧵👇\n\n2/ Setelah login, server ngasih "tiket" (session token). Selama tiket belum kadaluarsa, siapa pun yang memegangnya dianggap pemilik asli.\n\n3/ Titik bocor paling sering:\n- Ekstensi browser mencurigakan\n- Celah XSS pada cookie tanpa HttpOnly\n- Koneksi tanpa HSTS ketat\n\n4/ Wajib pasang di production:\n• HttpOnly; Secure; SameSite=Lax\n• Strict-Transport-Security (HSTS)\n• Rotasi session ID pasca-login\n• Access token pendek (≤15 menit)\n\n5/ Mau cek cepat security header website kamu atau klien? Link checklist + micro-tool gratis ada di reply 👇'
        },
        carousel: {
          rendered: false,
          renderedAt: null,
          slides: [],
          designCritique: {
            reviewer: 'Salsa (QA & Kritikus Desain)',
            score: 94,
            verdict: 'Siap Render — Kontras Tinggi & Hook Tajam',
            notes: [
              'Rata-rata 17 kata/slide (di bawah batas 22 kata): sangat cepat dipindai di layar ponsel 6 inci.',
              'Kontras teks putih gading (#F4F7F6) di atas latar obsidian (#101820) mencapai 16.4:1 — lulus WCAG AAA.',
              'Maskot Kiro hadir konsisten di Slide 1 (cover), Slide 3 & 5 (aksen penjelas), dan Slide 7 (CTA).'
            ]
          }
        },
        revisions: []
      },
      {
        id: 'socmed-aicraft-01',
        title: 'Rahasia Karakter Animasi AI Konsisten 10 Episode Tanpa Ganti Wajah',
        category: 'sosmed',
        divisionId: 'divisi-content-growth',
        ownerId: 'bima',
        brandId: 'aicraft',
        platform: 'Instagram + TikTok + Shorts',
        format: 'Carousel 7 Slide (1080×1350)',
        status: 'butuh-lu',
        priority: 'P1',
        scheduledDate: formatDateOffset(1),
        scheduledTime: '18:30 WIB',
        summary: 'Framework Character Bible & Style Anchor yang dipakai AI Craft Studio agar wajah, jaket, dan lighting karakter konsisten lintas scene di Flux, Kling, & Veo.',
        script: {
          hook: 'Capek bikin animasi AI tapi di scene 2 wajah karakternya berubah jadi orang lain? Ini workflow studio kami.',
          body: 'Kunci konsistensi bukan prompt panjang acak, melainkan 3 lapis kunci: Character Bible 1 paragraf baku, Reference Sheet 3 sudut (front/3-4/profile), dan Seed + Lighting Anchor yang selalu dikopi identik di tiap shot.',
          cta: 'Ambil 30 template prompt & storyboard siap pakai AI Craft Studio di Lynk.id (Rp59k) lewat link bio.',
          slides: [
            { tag: 'AI CRAFT PLAYBOOK', headline: 'Karakter Animasi AI Konsisten 10 Episode', body: 'Berhenti gacha prompt! Pakai sistem 3 lapis yang bikin wajah dan outfit karakter terkunci rapi.', highlight: 'Workflow produksi AI Craft Studio →' },
            { tag: 'MASALAH UTAMA', headline: 'Kenapa Wajah Selalu Berubah di Scene 2?', body: 'Model AI mengisi detail kosong secara acak tiap kali kita mengubah deskripsi baju, kamera, atau pencahayaan.', highlight: 'Prompt bebas = identitas ikut melayang.' },
            { tag: 'LAPIS #1', headline: 'Kunci 1 Paragraf Character Anchor Baku', body: 'Tulis usia, gaya rambut, warna hoodie, dan aksesori khas dalam blok teks tetap yang tidak pernah diubah.', highlight: 'Contoh: "terracotta hoodie, round black glasses"' },
            { tag: 'LAPIS #2', headline: 'Generate Turnaround Sheet Lebih Dulu', body: 'Buat 1 gambar referensi berisi pose depan, 3/4, dan samping di latar netral sebelum membuat scene aksi.', highlight: 'Jadikan gambar ini Image Reference di semua shot.' },
            { tag: 'LAPIS #3', headline: 'Pisahkan Prompt Aksi dari Style Anchor', body: 'Struktur baku: [CHARACTER ANCHOR] + [AKSI & KAMERA] + [LIGHTING & STYLE LOCK]. Rapi dan mudah direvisi.', highlight: 'Ganti aksi tanpa merusak estetika episode.' },
            { tag: 'BONUS MOTION', headline: 'Atur Pergerakan Kamera Pelan di Veo / Kling', body: 'Gerakan kamera ekstrem merusak morfologi wajah. Gunakan slow dolly-in atau gentle pan untuk menjaga detail.', highlight: 'Gerakan halus = hasil jauh lebih sinematik.' },
            { tag: 'TEMPLATE SIAP PAKAI', headline: 'Mau 30 Template Prompt & Storyboard Siap Render?', body: 'Sudah termasuk Character Bible, struktur 8 scene 9:16, dan cue SFX untuk YouTube Shorts & Reels.', highlight: 'Cek Kit Prompt Animasi AI di Lynk.id (@aicraft.studio)' }
          ]
        },
        captions: {
          igTiktok: 'Pernah bikin animasi AI, baru pindah ke scene 2 wajah karakternya udah berubah total?\n\nDi AI Craft Studio, kami pakai sistem 3 lapis (Character Anchor + Turnaround Reference + Lighting Lock) biar 1 karakter bisa dipakai sampai 10 episode berturut-turut.\n\nSimpan carousel ini buat panduan produksi kamu minggu ini. Mau langsung pakai 30 template prompt + storyboard siap render kami? Cek link Lynk.id di bio @aicraft.studio.\n\n#AICraftStudio #AnimasiAI #PromptEngineering #Veo #KlingAI #KreatorAI',
          xThread: '1/ Masalah terbesar bikin seri Animasi AI: scene 1 dan scene 2 wajah karakternya beda orang.\n\nIni sistem 3 lapis yang kami pakai di AI Craft Studio biar karakter konsisten sampai 10 episode 🧵\n\n2/ Kunci 1 blok teks "Character Anchor" yang tidak pernah berubah (warna jaket, kacamata, proporsi wajah).\n\n3/ Buat Turnaround Sheet (depan, 3/4, samping) di latar polos dulu, lalu jadikan image reference di setiap generasi shot.\n\n4/ Pisahkan bagian [AKSI] dan [STYLE LOCK], lalu pakai pergerakan kamera pelan di Veo/Kling.\n\n5/ 30 template storyboard & prompt lengkapnya kami kemas rapi di Lynk.id (Rp59k) 👇'
        },
        carousel: {
          rendered: false,
          renderedAt: null,
          slides: [],
          designCritique: {
            reviewer: 'Salsa (QA & Kritikus Desain)',
            score: 92,
            verdict: 'Siap Render — Estetika Nordic Terracotta Kuat',
            notes: [
              'Palet warm alabaster (#F6F1EA) + aksen terakota (#C85A32) menciptakan ciri khas kuat dibanding akun AI yang serba neon ungu.',
              'Hierarki tipografi jelas antara tag kategori, judul besar, dan kotak highlight bawah.',
              'Rekomendasi: pastikan Slide 7 menonjolkan harga tripwire Rp59k secara jujur di caption.'
            ]
          }
        },
        revisions: []
      },
      {
        id: 'socmed-personal-01',
        title: 'Gimana Gue Bangun Kantor 10 Agen AI di Laptop Sendiri Pakai Drive D:',
        category: 'sosmed',
        divisionId: 'divisi-content-growth',
        ownerId: 'bima',
        brandId: 'personal',
        platform: 'X + Instagram + LinkedIn',
        format: 'Carousel 7 Slide (1080×1350)',
        status: 'antrean',
        priority: 'P2',
        scheduledDate: formatDateOffset(2),
        scheduledTime: '20:00 WIB',
        summary: 'Cerita build-in-public Rifqy membangun sistem 7 divisi agency AI di lokal Drive D: dengan kendali Human-in-the-Loop agar tetap terukur di sela kuliah.',
        script: {
          hook: 'Mahasiswa Informatika ngurus 3 brand konten, produk digital, freelance, dan audit security sendirian? Ini arsitektur kantor AI gue.',
          body: 'Alih-alih chat satu AI generik dari nol tiap hari, gue bagi jadi 10 agen spesialis di 7 divisi dengan memori revisi terpisah dan tombol approve manual sebelum konten tayang.',
          cta: 'Follow @rifqy.builds buat ikuti seri build-in-public AI Studio HQ dan micro-tool gratis berikutnya.',
          slides: [
            { tag: 'BUILD IN PUBLIC', headline: 'Kantor 10 Agen AI di Laptop Sendiri', body: 'Bagaimana 1 mahasiswa Informatika mengelola 7 divisi kreatif & cyber security dengan ritme terukur.', highlight: 'Intip arsitektur AI Studio HQ →' },
            { tag: 'KENAPA BUKAN 1 CHAT?', headline: 'Satu Chat Umum Cepat Kehilangan Konteks', body: 'Saat riset tren, coding, dan bikin caption dicampur di 1 obrolan, kualitas output turun drastis.', highlight: 'Solusinya: pisah peran + folder kerja nyata.' },
            { tag: 'ARSITEKTUR 7 DIVISI', headline: 'Setiap Agen Punya Meja & Memori Sendiri', body: 'Raka riset tren, Tiara bikin storyboard, Bima garap sosmed, Fajar audit OWASP, Ayu & Arif fokus cuan.', highlight: '10 agen spesialis terhubung via Antigravity CLI.' },
            { tag: 'HUMAN IN THE LOOP', headline: 'AI Drafting, Manusia Pegang Kendali Akhir', body: 'Semua output masuk antrean "Butuh Lu". Tidak ada konten atau proposal yang keluar tanpa persetujuan gue.', highlight: 'Cepat tapi tetap punya standar rasa.' },
            { tag: 'MEMORI REVISI', headline: 'Sekali Minta Revisi, Seluruh Divisi Belajar', body: 'Catatan revisi otomatis tersimpan ke RULES_MEMORY.md divisi sehingga kesalahan yang sama tidak terulang.', highlight: 'Makin lama dipakai, makin mirip gaya kita.' },
            { tag: 'DISIPLIN RESOURCE', headline: 'Semua Proyek & Cache Rapi di Drive D:', body: 'Aplikasi lokal ringan, pantau RAM bebas real-time, dan render 7 slide carousel otomatis via headless Chrome.', highlight: 'Nol biaya langganan SaaS berlapis.' },
            { tag: 'IKUTI PERJALANANNYA', headline: 'Mau Breakdown Teknis atau Template Sistemnya?', body: 'Gue dokumentasikan progres micro-SaaS, audit security, dan eksperimen monetisasi secara terbuka.', highlight: 'Follow @rifqy.builds & simpan post ini!' }
          ]
        },
        captions: {
          igTiktok: 'Banyak yang nanya gimana cara bagi waktu kuliah Informatika sambil jalanin konten, riset cyber security, dan proyek freelance.\n\nJawabannya bukan kerja 18 jam sehari, tapi bangun sistem kerja terstruktur: 10 agen AI spesialis, 7 divisi jelas, dan antrean Human-in-the-Loop biar kendali kualitas tetap di tangan gue.\n\nMau gue bahas bagian mana dulu di part 2? Arsitektur hook real-time-nya atau generator carousel PNG otomatisnya? Tulis di komentar!\n\n#BuildInPublic #Informatika #AIWorkflow #SoloFounder #StudentBuilder',
          xThread: '1/ Gue baru nyelesain v1 kantor virtual 10 agen AI yang jalan lokal di Drive D: laptop sendiri.\n\nBukan gimmick visual doang — tiap karakter terhubung ke worker Antigravity nyata + sistem Human-in-the-Loop.\n\nIni alasan kenapa arsitekturnya gue rancang kayak gini 🧵'
        },
        carousel: {
          rendered: false,
          renderedAt: null,
          slides: [],
          designCritique: {
            reviewer: 'Salsa (QA & Kritikus Desain)',
            score: 91,
            verdict: 'Siap Render — Storytelling Personal Autentik',
            notes: [
              'Nada tulisan jujur dan membumi (cocok untuk brand Personal Rifqy di X & LinkedIn).',
              'Palet sage-ivory & forest green (#2F6B55) membedakan jelas dari CyberByte ID dan AI Craft Studio.'
            ]
          }
        },
        revisions: []
      },
      {
        id: 'anim-mina-padi-01',
        title: 'Mina Padi: Dia Memanen Ikan Dari Tengah Sawahnya (3D CGI 9:16)',
        category: 'animasi',
        divisionId: 'divisi-animasi-ai',
        ownerId: 'tiara',
        brandId: 'aicraft',
        platform: 'TikTok + Reels + YouTube Shorts',
        format: 'Animasi 3D CGI 9:16 (Ekologi Nusantara)',
        status: 'butuh-lu',
        priority: 'P1',
        fromAutopilot: true,
        viralScore: 98,
        topicArea: 'Ekologi & Pertanian Cerdas',
        scheduledDate: formatDateOffset(1),
        scheduledTime: '19:00 WIB',
        summary: 'Simulasi 3D CGI nyata sistem Mina Padi: ikan menyenggol batang padi agar hama jatuh lalu dimakan, mengaduk lumpur mencabut gulma, dan kotorannya menjadi pupuk alami — dipakai lebih dari 1.000 tahun.',
        animationPack: {
          duration: '60 detik (9:16 3D CGI)',
          aspectRatio: '9:16',
          styleBible: 'Upgraded 3D Matte Diorama CGI (Three.js WebGL real-time + Veo/Kling ready): pencahayaan matahari tropis hangat, padi bergoyang halus, air berkilau dengan riak nyata, karakter 3D ekspresif (Petani caping & Juragan Darto batik-peci).',
          characters: [
            'Petani Mina Padi: Figur 3D baju hijau teal + caping kuning ramah membawa ember biru.',
            'Juragan Darto: Figur 3D batik cokelat-emas + peci hitam + kumis ekspresif yang awalnya skeptis.'
          ],
          scenes: [
            { no: '01', time: '00:00-00:06', shot: 'Close-up Hook: Petani menciduk jaring penuh ikan mas segar langsung dari parit tengah sawah padi menguning.', imagePrompt: 'Stylized 3D diorama CGI 9:16 with bold outlines, sunlit golden Indonesian rice canal, farmer in conical caping scooping orange fish from trench', videoPrompt: 'Smooth dolly-in through swaying golden rice stalks toward splashing orange fish', vo: 'Dia memanen ikan langsung dari tengah sawahnya!', sfx: 'Kecipak air + jaring terangkat' },
            { no: '02', time: '00:06-00:13', shot: 'Aerial swoop ke pematang sawah hijau: Petani jongkok menuangkan ember biru berisi anak ikan ke air.', imagePrompt: 'Stylized 3D isometric rice paddy 9:16, farmer kneeling pouring blue bucket of orange baby fish into flooded green rice plot with ripples', videoPrompt: 'Aerial orbit descending toward expanding water ripples', vo: 'Jadi begini, tiga bulan lalu waktu padinya baru seminggu ditanam, dia melepas seember anak ikan ke sawah.', sfx: 'Air dituang + riak lembut' },
            { no: '03', time: '00:13-00:21', shot: 'Close-up ekspresif Juragan Darto (batik & peci) menunjuk tajam sambil geleng kepala dan bicara skeptis.', imagePrompt: 'Close-up stylized 3D cartoon character in Indonesian batik and black peci pointing accusingly with furrowed eyebrows', videoPrompt: 'Dramatic close-up lip-sync talking with head shake', vo: 'Juragan Darto langsung nyinyir: Sawah kok dijadikan kolam? Nanti padimu habis dimakan ikan!', sfx: 'Nada konflik ringan' },
            { no: '04', time: '00:21-00:29', shot: 'Kontras sawah Juragan Darto: 2 buruh bersarung menyemprot kabut obat hama dan membungkuk mencabuti rumput liar.', imagePrompt: 'Stylized 3D diorama 9:16, two workers in checkered sarung, one spraying white pesticide mist from yellow backpack tank, one bending pulling weeds', videoPrompt: 'Side action pan showing pesticide mist spraying and weeding', vo: 'Sawah Juragan Darto tanpa ikan. Tiap minggu buruhnya menyemprot obat hama dan mencabuti rumput.', sfx: 'Semprotan pestisida' },
            { no: '05', time: '00:29-00:38', shot: 'MACRO ACTION: Ikan berenang menyenggol batang padi → hama jatuh ke riak air → ikan langsung menyambar & memakannya!', imagePrompt: 'Macro 3D diorama inside green rice stalks 9:16, orange fish bumping stem causing brown bug to fall into water ripple and get eaten', videoPrompt: 'Macro underwater-level action tracking fish chomping falling insect', vo: 'Di sawah dia, ikan menyenggol batang padi. Serangga hama jatuh ke air lalu langsung dimakan ikan!', sfx: 'Plop hama jatuh + hap!' },
            { no: '06', time: '00:38-00:47', shot: 'Perbandingan simetris: 2 gunung keranjang panen emas pop-up sama melimpah, sedangkan botol pestisida berkurang 2/3!', imagePrompt: 'Symmetrical 3D split diorama 9:16, twin golden woven harvest basket pyramids side by side with pesticide bottles shrinking by two thirds', videoPrompt: 'Pop-in harvest baskets and disappearing pesticide bottles', vo: 'Hasil panen padinya sama melimpah, tapi obat hamanya berkurang dua pertiga! Sudah dipakai lebih dari seribu tahun.', sfx: 'Pop keranjang + ding!' },
            { no: '07', time: '00:47-00:54', shot: 'Musim berikutnya: Juragan Darto berjalan di pematang membawa ember merah diikuti buruhnya.', imagePrompt: 'Stylized 3D diorama 9:16, Juragan Darto walking happily along grassy bund carrying red bucket with worker behind', videoPrompt: 'Tracking side-walk shot along sunny paddy bund', vo: 'Musim berikutnya, Juragan Darto datang membawa ember merah untuk minta anak ikan.', sfx: 'Langkah santai + musik hangat' },
            { no: '08', time: '00:54-01:02', shot: 'Ending memuaskan: Petani memberi anak ikan, lalu menunjuk tangki semprot buruh Juragan Darto sambil menggeleng tegas.', imagePrompt: 'Stylized 3D diorama 9:16, farmer handing fish then pointing to yellow pesticide tank shaking head gently', videoPrompt: 'Expressive head shake warning gesture before warm loop end', vo: 'Dia memberinya, lalu menunjuk tangki semprot sambil menggeleng: Obat hama bisa membunuh ikan!', sfx: 'Chime penutup hangat' }
          ]
        },
        script: {
          hook: 'Dia memanen ikan langsung dari tengah sawahnya! Kok bisa padi nggak habis dimakan ikan?',
          body: 'Sistem Mina Padi sudah teruji lebih dari 1.000 tahun: ikan memakan serangga hama yang jatuh dari batang padi, mengaduk lumpur sehingga gulma mati, dan kotorannya menyuburkan tanah sehingga pestisida turun hingga dua pertiga.',
          cta: 'Simpan video ini & tulis teknik cerdas Nusantara atau fakta alam unik apa lagi yang mau kita buat 3D CGI-nya!'
        },
        captions: {
          igTiktok: 'Panen padi SEKALIGUS panen ikan dari satu sawah yang sama — tanpa semprot pestisida tiap minggu!\n\nItulah keajaiban ekosistem Mina Padi yang sudah teruji lebih dari 1.000 tahun dan terbukti memangkas penggunaan obat hama hingga 2/3.\n\nTulis topik pengetahuan unik apa lagi yang mau kita visualisasikan jadi animasi 3D!\n\n#AICraftStudio #MinaPadi #FaktaUnik #Animasi3D #EdukasiNusantara',
          xThread: '1/ Dia memanen ikan langsung dari tengah sawahnya — dan panen padinya justru utuh tanpa pestisida rutin.\n\nIni cara kerja ekosistem Mina Padi yang sudah teruji >1.000 tahun 🧵'
        },
        carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
        revisions: []
      },
      {
        id: 'anim-auto-beton-romawi-self-healing',
        title: 'Kenapa Dermaga Romawi 2.000 Tahun Makin Keras Saat Terkena Air Laut?',
        category: 'animasi',
        divisionId: 'divisi-animasi-ai',
        ownerId: 'tiara',
        brandId: 'aicraft',
        platform: 'YouTube Shorts + Reels + TikTok',
        format: 'Animasi 3D CGI 9:16 (Sejarah & Rekayasa Sains)',
        status: 'butuh-lu',
        priority: 'P1',
        fromAutopilot: true,
        viralScore: 96,
        topicArea: 'Sejarah & Rekayasa Sains',
        scheduledDate: formatDateOffset(2),
        scheduledTime: '19:00 WIB',
        summary: 'Fakta sains nyata (riset MIT 2023): beton modern retak dalam 50 tahun, sedangkan pelabuhan Romawi kuno justru menyembuhkan retakannya sendiri saat terkena air laut.',
        animationPack: {
          duration: '58 detik (9:16 3D CGI)',
          aspectRatio: '9:16',
          styleBible: 'Upgraded 3D Matte Diorama CGI: ombak laut Mediterania dinamis, dermaga travertine Romawi kokoh vs pilar beton modern keropos, dan simulasi makro kristal kalsit tumbuh menutup retakan.',
          characters: [
            'Arka (Insinyur Muda): Figur 3D helm proyek kuning & baju teal.',
            'Pak Mandor (Skeptis): Figur 3D rompi oranye berkumis tebal.'
          ],
          scenes: [
            { no: '01', time: '00:00-00:09', shot: 'Dermaga Romawi kuno berdiri kokoh diterjang ombak biru sementara pilar beton modern di sebelahnya mulai keropos.', imagePrompt: 'Stylized 3D diorama 9:16, solid Roman travertine harbor pier beside crumbling modern concrete pillar in turquoise waves', videoPrompt: 'Smooth tracking dolly over dynamic ocean waves', vo: 'Beton modern hancur dalam lima puluh tahun kena air laut. Tapi dermaga Romawi ini sudah dua ribu tahun dan justru makin keras!', sfx: 'Deburan ombak + whoosh lembut' },
            { no: '02', time: '00:09-00:20', shot: 'Pak Mandor menunjuk bintik putih pada potongan beton Romawi sambil menggeleng skeptis.', imagePrompt: 'Stylized 3D closeup 9:16, clay foreman inspecting white lime clasts inside ancient concrete', videoPrompt: 'Foreman shakes head skeptically', vo: 'Dulu para ahli mengira bintik putih di dalam beton Romawi itu cuma kesalahan tukang yang malas mengaduk.', sfx: 'Ketukan batu ringan' },
            { no: '03', time: '00:20-00:36', shot: 'Kamera menyelam masuk ke celah retakan mikro: air laut menyentuh kapur tohor lalu kristal kalsium langsung tumbuh menambal retakan!', imagePrompt: 'Macro 3D cutaway 9:16 inside concrete fissure, glowing seawater touching white lime clast growing cyan calcite crystals sealing the crack', videoPrompt: 'Crystals smoothly grow across fissure until sealed', vo: 'Peneliti MIT 2023 membuktikan: tukang Romawi mencampur kapur tohor panas! Begitu retakan muncul dan air laut masuk, kristal kalsium langsung tumbuh menambal retakannya sendiri!', sfx: 'Chime kristal tumbuh' },
            { no: '04', time: '00:36-00:58', shot: 'Pak Mandor tersenyum kagum sambil mencatat resep kapur panas bersama Arka di dermaga senja.', imagePrompt: 'Stylized 3D diorama 9:16, happy foreman and engineer smiling at sunny Roman harbor', videoPrompt: 'Warm golden pull-back over timeless pier', vo: 'Teknologi penyembuh diri berusia dua ribu tahun ini kini ditiru lagi untuk konstruksi masa depan. Keren banget kan?', sfx: 'Musik hangat penutup' }
          ]
        },
        script: {
          hook: 'Beton modern hancur dalam 50 tahun kena air laut. Tapi dermaga Romawi ini sudah 2.000 tahun dan justru makin keras!',
          body: 'Riset MIT 2023 menemukan butiran putih "lime clasts" (kapur tohor) yang dimasak pada suhu tinggi membuat retakan beton Romawi otomatis menambal diri saat air laut masuk.',
          cta: 'Kira-kira teknologi kuno mana lagi yang diam-diam lebih pintar dari zaman sekarang? Tulis di komentar!'
        },
        captions: {
          igTiktok: 'Beton modern retak dalam 50 tahun kena air laut — tapi dermaga Romawi kuno sudah 2.000 tahun dan justru makin keras!\n\nRahasianya ada di kapur tohor (lime clasts) yang otomatis menambal retakan begitu tersentuh air laut (riset MIT 2023).\n\n#AICraftStudio #FaktaUnik #SainsPopuler #Animasi3D',
          xThread: '1/ Beton modern keropos kena air laut dalam 50 tahun. Dermaga Romawi kuno? Sudah 2.000 tahun dan makin keras 🧵'
        },
        carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
        revisions: []
      },
      {
        id: 'anim-pilot-01',
        title: 'Pilot Ep.01 — 1 Detik Sebelum Server Diretas (Session Hijacking 3D 9:16)',
        category: 'animasi',
        divisionId: 'divisi-animasi-ai',
        ownerId: 'tiara',
        brandId: 'aicraft',
        platform: 'YouTube Shorts + Reels + TikTok',
        format: 'Animasi AI 9:16 (42 Detik, 6 Scene)',
        status: 'butuh-lu',
        priority: 'P1',
        scheduledDate: formatDateOffset(3),
        scheduledTime: '19:30 WIB',
        summary: 'Episode pilot gabungan Cyber Security + Animasi AI 3D sinematik: memvisualisasikan pencurian token sesi di dalam terowongan data sebelum firewall bereaksi.',
        animationPack: {
          duration: '42 detik (9:16 Vertikal)',
          aspectRatio: '9:16',
          styleBible: 'Stylized 3D architectural cyberpunk matte-clay meets volumetric glass refraction. Dominan obsidian slate (#0F1720), sinyal data emerald (#28C78E), alarm bahaya terracotta-crimson (#D95338). Tanpa gore, bersih & sinematik.',
          characters: [
            'Kiro (Guardian Mascot): Ceramic-ivory robotic cat bertudung terakota & kacamata bulat tipis, penjaga gerbang data.',
            'Shadow Proxy: Siluet transparan gelap berbentuk paket data retak berpendar merah muda-oranye.'
          ],
          scenes: [
            {
              no: '01',
              time: '00:00–00:04',
              shot: 'Extreme close-up mata kaca Kiro memantulkan baris kode login yang tiba-tiba berubah merah.',
              imagePrompt: 'Stylized 3D matte clay render, vertical 9:16, close-up of ceramic robotic cat Kiro wearing round black glasses and muted terracotta hoodie inside a dark glass server loft, emerald light shifting abruptly to warning orange reflection on glasses, shallow depth of field, Octane editorial lighting',
              videoPrompt: 'Slow dramatic push-in toward glowing lenses, floating light particles freeze mid-air as warning pulse sweeps across glass reflections, 24fps smooth cinematic',
              vo: '"Password kamu 20 karakter. Tapi kenapa akun ini baru saja kebobolan dalam 1 detik?"',
              sfx: 'Sub-bass drop + glass chime reverse'
            },
            {
              no: '02',
              time: '00:04–00:12',
              shot: 'Kamera menukik ke dalam pipa serat optik kaca; sebuah tiket emas bertuliskan SESSION meluncur tenang.',
              imagePrompt: 'Stylized 3D cutaway inside translucent dark glass fiber tunnel, glowing golden-emerald geometric keycard floating forward cleanly, minimalist architectural lighting, vertical 9:16, crisp matte textures',
              videoPrompt: 'Smooth tracking shot gliding alongside the glowing session keycard gliding effortlessly through emerald light rings',
              vo: '"Saat kamu login, server memberimu tiket rahasia bernama Session Cookie."',
              sfx: 'Warm crystalline hum + soft electronic whoosh'
            },
            {
              no: '03',
              time: '00:12–00:21',
              shot: 'Dari bayangan ekstensi browser retak, Shadow Proxy menyambar salinan tiket emas itu secara senyap.',
              imagePrompt: 'Stylized 3D scene, smoky obsidian translucent shadow figure reaching from a cracked browser window shard to clone a glowing golden-emerald keycard, stark terracotta rim light, dramatic tension, vertical 9:16',
              videoPrompt: 'Subtle slow-motion duplication ripple as shadow hand splits the glowing keycard into two identical copies without triggering alarms',
              vo: '"Penyerang tidak menebak password-mu. Mereka cukup menyalin tiket itu lewat ekstensi palsu atau celah XSS."',
              sfx: 'Digital glitch snap + faint heartbeat pulse'
            },
            {
              no: '04',
              time: '00:21–00:31',
              shot: 'Kiro mengaktifkan 3 perisai kaca geometris berlabel simbol kunci: HttpOnly, Secure, HSTS.',
              imagePrompt: 'Stylized 3D ceramic cat mascot Kiro in terracotta hoodie projecting three clean interlocking translucent emerald hexagonal glass shields inside obsidian SOC room, architectural clean composition, vertical 9:16',
              videoPrompt: 'Kiro raises hand smoothly, three translucent glass shields unfold sequentially with crisp geometric light refraction, blocking the red shadow ripple',
              vo: '"Solusinya? Kunci cookie dengan HttpOnly, paksa HSTS, dan rotasi token otomatis tiap sesi sensitif."',
              sfx: 'Crisp glass lock clicks x3 + reassuring warm chord'
            },
            {
              no: '05',
              time: '00:31–00:38',
              shot: 'Shadow Proxy terpental hancur menjadi piksel debu halus; layar SOC kembali hijau tenang.',
              imagePrompt: 'Dark glass Cyber SOC command desk returning to calm emerald equilibrium, dissolving red geometric shards drifting upward safely, Kiro nodding calmly, vertical 9:16',
              videoPrompt: 'Gentle pull-back shot as red interference dissolves into calm floating emerald dust, lighting settles evenly',
              vo: '"Tiket curian langsung hangus, aksesmu tetap aman."',
              sfx: 'Soft power-down shimmer'
            },
            {
              no: '06',
              time: '00:38–00:42',
              shot: 'Loop cut: Kiro menatap kamera sambil mengetuk ringan kacamata, menyambung mulus kembali ke frame 01.',
              imagePrompt: 'Stylized 3D portrait of Kiro in warm terracotta hoodie tapping round glasses knowingly inside sunlit-meets-dark-glass studio, clean negative space below for captions, vertical 9:16',
              videoPrompt: 'Gentle confident head tilt and subtle glass tap transitioning cleanly into emerald reflection loop',
              vo: '"Sudah cek security header web kamu hari ini? Karena hanya butuh..." (loop ke 00:00)',
              sfx: 'Clean minimalist tick leading seamlessly to start'
            }
          ]
        },
        script: {
          hook: 'Password kamu 20 karakter. Tapi kenapa akun ini baru saja kebobolan dalam 1 detik?',
          body: 'Visualisasi 3D sinematik perjalanan Session Cookie dari login normal hingga disalin diam-diam oleh ekstensi berbahaya, lalu ditangkal oleh Kiro dengan HttpOnly + HSTS + Rotasi Token.',
          cta: 'Cek security header website kamu gratis di link bio + ikuti episode Cyber-Story berikutnya.'
        },
        captions: {
          igTiktok: 'Pernah kepikiran kayak apa bentuk serangan Session Hijacking kalau dilihat dari dalam server?\n\nIni Episode Pilot #01 dari AI Craft Studio x CyberByte ID.\n\nTulis topik cyber security apa lagi yang pengen kami visualisasikan di Episode #02!\n\n#AnimasiAI #CyberStory #CyberByteID #AICraftStudio',
          xThread: 'Pilot Ep.01 Animasi AI (9:16, 42s): "1 Detik Sebelum Server Diretas"\n\nStoryboard 6 scene + prompt Flux/Veo/Kling konsisten sudah siap produksi.'
        },
        carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
        revisions: []
      },
      {
        id: 'biz-lynk-01',
        title: 'Kit Prompt & Storyboard Animasi AI Sinematik (30 Template — Lynk.id Rp59k / Gumroad $9)',
        category: 'cuan',
        divisionId: 'divisi-produk-digital',
        ownerId: 'ayu',
        brandId: 'aicraft',
        platform: 'Lynk.id + Gumroad',
        format: 'Produk Digital (Tripwire → Core)',
        status: 'butuh-lu',
        priority: 'P1',
        scheduledDate: formatDateOffset(4),
        scheduledTime: '12:00 WIB',
        summary: 'Paket produk digital siap jual berisi 30 template prompt karakter konsisten, lembar storyboard 9:16 (Veo/Kling/Flux), dan panduan cue SFX untuk kreator Indonesia & global.',
        businessSpec: {
          channel: 'Lynk.id (ID) & Gumroad (Global)',
          pricing: 'Rp59.000 (Promo Early Bird Rp49.000) / $9 USD',
          targetMargin: '95% bersih (digital delivery otomatis)',
          valueLadder: 'Gratis: Carousel 3 Lapis Konsistensi → Tripwire Rp59k: Kit 30 Template Prompt → Upsell Rp149k: Mini-Workshop + Notion Production OS',
          salesCopy: {
            headline: 'Bikin Animasi AI 9:16 yang Wajah Karakternya Konsisten dari Scene 1 sampai 10 — Tanpa Buang Kredit Uji Coba',
            painPoints: [
              'Kredit Veo / Kling / Runway habis duluan gara-gara prompt acak dan karakter berubah-ubah.',
              'Bingung menyusun alur 40 detik yang menahan penonton lewat 3 detik pertama.',
              'Ingin jual jasa video explainer AI ke UMKM tapi belum punya SOP storyboard yang rapi.'
            ],
            deliverables: [
              '30 Blueprint Prompt Terstruktur (Character Anchor + Scene Motion + Lighting Lock)',
              '5 Template Character Bible siap duplikasi (Tech, Edukasi, Produk UMKM, Storytelling, Maskot)',
              'Template Storyboard 9:16 (Notion & PDF Cetak) + Daftar 25 Cue SFX Gratis Bebas Royalti',
              'Bonus: Contoh Paket Produksi Lengkap Pilot Ep.01 Cyber-Story'
            ]
          }
        },
        script: {
          hook: 'Hemat puluhan ribu kredit generasi AI dengan 30 blueprint prompt karakter konsisten siap pakai.',
          body: 'Dirancang langsung dari workflow produksi harian AI Craft Studio. Tinggal isi blok karakter & aksi, langsung siap tempel ke Flux, Midjourney, Veo, atau Kling.',
          cta: 'Checkout instan di Lynk.id (QRIS/GoPay/VA) — akses selamanya + update template gratis.'
        },
        revisions: []
      },
      {
        id: 'biz-freelance-01',
        title: 'Proposal & 3-Step Outreach: Jasa Audit Security Header & Hardening Web UMKM/Klinik (Rp2,5jt)',
        category: 'cuan',
        divisionId: 'divisi-freelance-outreach',
        ownerId: 'arif',
        brandId: 'cyberbyte',
        platform: 'WhatsApp Bisnis + LinkedIn + Email',
        format: 'Proposal & Skrip Outreach Personal',
        status: 'butuh-lu',
        priority: 'P1',
        scheduledDate: formatDateOffset(2),
        scheduledTime: '10:00 WIB',
        summary: 'Penawaran jasa freelance white-hat dengan pendekatan value-first: kirim ringkasan skor header publik (tanpa intrusion) lalu tawarkan paket hardening 3 hari selesai.',
        businessSpec: {
          channel: 'Direct Outreach (Klinik Gigi, Travel, Agency Kreatif, Toko Online Lokal)',
          pricing: 'Starter Rp1.500.000 | Growth Hardening Rp2.500.000 | Monthly Watch Rp750.000/bln',
          targetMargin: '85% (pengerjaan 2–3 hari di sela jam kuliah)',
          outreachSteps: [
            'Step 1 (Pembuka Santun — maks 4 kalimat): "Halo Kak [Nama], saya Rifqy (mahasiswa Informatika fokus keamanan web). Kemarin sempat buka website [domain] dan melihat konfigurasi security header-nya (CSP & HSTS) belum aktif sehingga rawan klik-jacking/peringatan browser. Saya sudah buatkan ringkasan 1 halaman gratis berisi skor & cara perbaikannya — boleh saya kirimkan ke sini?"',
            'Step 2 (Kirim Mini-Report PDF): Berisi skor A–F dari Header Checker Kirana + 3 prioritas perbaikan paling berdampak untuk kepercayaan pelanggan.',
            'Step 3 (Follow-up H+3): "Halo Kak [Nama], izin follow-up singkat untuk ringkasan keamanan web kemarin. Kalau tim internal sedang padat, saya bisa bantu pasangkan hardening + uji ulang sampai skor A dalam 3 hari kerja tanpa mengganggu website aktif."'
          ],
          pricingTiers: [
            { name: 'Starter Quick Fix', price: 'Rp1.500.000', scope: 'Konfigurasi 6 HTTP Security Headers, SSL/HSTS ketat, & verifikasi ulang skor A.' },
            { name: 'Growth Web Hardening', price: 'Rp2.500.000', scope: 'Semua di Starter + Audit OWASP Top 10 dasar (berizin), sanitasi form/login, proteksi cookie, & laporan eksekutif PDF.' },
            { name: 'Retainer Security Watch', price: 'Rp750.000 / bln', scope: 'Pemantauan rutin bulanan, cek kebocoran dependensi & digest perbaikan cepat.' }
          ]
        },
        script: {
          hook: 'Outreach tanpa hard-selling: beri bukti skor header gratis dulu baru tawarkan jasa perbaikan.',
          body: 'Menggabungkan micro-tool buatan Kirana + template audit Fajar sehingga UMKM langsung melihat nilai konkret dalam 2 menit pertama.',
          cta: 'Approve draf ini untuk mulai dikirim ke 5 prospek prioritas minggu ini.'
        },
        revisions: []
      },
      {
        id: 'biz-saas-01',
        title: 'MVP Web Security Header & Quick Exposure Checker (Micro-Tool Lead Magnet)',
        category: 'cuan',
        divisionId: 'divisi-engineering',
        ownerId: 'kirana',
        brandId: 'personal',
        platform: 'Web App (Lead Magnet Gratis)',
        format: 'Micro-SaaS Utility + CTA Audit',
        status: 'jalan',
        priority: 'P1',
        scheduledDate: formatDateOffset(5),
        scheduledTime: '16:00 WIB',
        summary: 'Tool web gratis milik AI Studio HQ untuk mengecek CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, dan Permissions-Policy secara aman anti-SSRF.',
        businessSpec: {
          channel: 'Landing Page + Link Bio CyberByte ID & Personal Rifqy',
          pricing: 'Gratis (Lead Magnet → Konversi ke Checklist Rp79k atau Jasa Hardening Rp2,5jt)',
          targetMargin: 'Akuisisi lead organik Rp0 biaya iklan',
          engineeringNotes: [
            'Validasi DNS & pemblokiran IP privat (127.0.0.0/8, 10.0.0.0/8, 169.254.169.254, ::1) untuk mencegah SSRF.',
            'Output skor huruf A–F lengkap dengan potongan konfigurasi Nginx, Apache, Cloudflare, dan Next.js.',
            'Salsa (QA) sudah menyiapkan 14 test case edge-case termasuk redirect loop & timeout.'
          ]
        },
        script: {
          hook: 'Input domain, dapat skor keamanan header A–F dalam 5 detik.',
          body: 'Menjadi mesin penghasil prospek otomatis untuk Divisi Produk Digital (Ayu) dan Divisi Freelance (Arif).',
          cta: 'Pantau progres Kirana & Salsa atau kirim tugas lanjutan via agy --agent coder.'
        },
        revisions: []
      },
      {
        id: 'soc-audit-01',
        title: 'Template Laporan Audit Keamanan Web OWASP Top 10 & Hardening UMKM (White-Hat Berizin)',
        category: 'cyber',
        divisionId: 'divisi-cyber-security',
        ownerId: 'fajar',
        brandId: 'cyberbyte',
        platform: 'Deliverable Klien & Produk Digital',
        format: 'Laporan Audit AppSec (PDF/MD)',
        status: 'butuh-lu',
        priority: 'P1',
        scheduledDate: formatDateOffset(1),
        scheduledTime: '14:00 WIB',
        summary: 'Standar dokumen audit white-hat profesional untuk klien UMKM/startup — memetakan temuan OWASP Top 10 ke dampak bisnis dan skrip perbaikan siap salin.',
        cyberReport: {
          scope: 'Pengujian White-Hat Berizin (Authorized Scope Only — Web App & HTTP Layer)',
          compliance: 'OWASP Top 10:2021 + OWASP ASVS Level 1',
          findings: [
            { id: 'SEC-01', severity: 'Tinggi', title: 'Missing Content-Security-Policy & Strict-Transport-Security', impact: 'Memperbesar permukaan serangan XSS & downgrade HTTPS di jaringan publik.', fix: 'Pasang header CSP non-unsafe-inline + HSTS max-age=31536000; includeSubDomains.' },
            { id: 'SEC-02', severity: 'Tinggi', title: 'Session Cookie Tanpa Atribut HttpOnly & SameSite', impact: 'Token sesi dapat dibaca skrip lintas situs (session hijacking).', fix: 'Aktifkan HttpOnly, Secure, dan SameSite=Lax/Strict di middleware autentikasi.' },
            { id: 'SEC-03', severity: 'Sedang', title: 'Tidak Ada Rate Limiting pada Endpoint Login & Reset Password', impact: 'Memungkinkan brute-force kredensial atau spam OTP.', fix: 'Terapkan sliding-window rate limit (maks 5 percobaan/menit per IP + lockout bertahap).' },
            { id: 'SEC-04', severity: 'Rendah', title: 'Kebocoran Versi Server di Header X-Powered-By / Server', impact: 'Memudahkan tahap pengintaian (fingerprinting) oleh pihak tidak berwenang.', fix: 'Nonaktifkan header X-Powered-By dan samarkan banner versi web server.' }
          ],
          contentHandoff: 'Temuan SEC-02 langsung disinkronkan menjadi materi Carousel CyberByte ID & Episode Pilot Animasi AI!'
        },
        script: {
          hook: 'Laporan audit keamanan yang dipahami pemilik bisnis sekaligus langsung bisa dieksekusi developer.',
          body: 'Dilengkapi tabel risiko, bukti reproduksi non-destruktif, dan potongan konfigurasi hardening siap pakai.',
          cta: 'Approve template ini agar siap dipakai Arif untuk klien perdana & dikemas Ayu ke Lynk.id.'
        },
        revisions: []
      },
      {
        id: 'soc-cve-01',
        title: 'Weekly CVE & Threat Intel Digest — Session Token Leakage, SSRF Webhook & Supply-Chain npm',
        category: 'cyber',
        divisionId: 'divisi-cyber-security',
        ownerId: 'dimas',
        brandId: 'cyberbyte',
        platform: 'Internal SOC + Handoff Konten',
        format: 'Threat Intel Briefing Mingguan',
        status: 'butuh-lu',
        priority: 'P2',
        scheduledDate: formatDateOffset(0),
        scheduledTime: '17:00 WIB',
        summary: 'Ringkasan 3 pola kerentanan web & ekosistem JS paling relevan minggu ini beserta langkah mitigasi cepat dan sudut cerita untuk Divisi Animasi AI.',
        cyberReport: {
          scope: 'Pemantauan Advisory Publik (NVD / GHSA / Vendor Advisories)',
          compliance: 'Defensive Blue-Team & AppSec Awareness',
          findings: [
            { id: 'INTEL-01', severity: 'Tinggi', title: 'Pola Kebocoran Token Sesi pada Proxy Cache Salah Konfigurasi', impact: 'Response halaman terautentikasi ikut tersimpan di CDN/edge cache sehingga terbaca pengguna lain.', fix: 'Pastikan seluruh route privat mengirim Cache-Control: private, no-store dan Vary: Cookie.' },
            { id: 'INTEL-02', severity: 'Tinggi', title: 'SSRF pada Fitur Preview URL & Webhook Tester', impact: 'Server dapat diarahkan mengakses metadata cloud internal atau layanan localhost.', fix: 'Validasi skema https saja, resolusi IP tujuan sebelum fetch, blokir rentang RFC1918 & link-local.' },
            { id: 'INTEL-03', severity: 'Sedang', title: 'Typosquatting Paket npm Berisi Skrip Postinstall Berbahaya', impact: 'Mencuri file .env dan token lokal saat developer menjalankan npm install tanpa pemeriksaan.', fix: 'Gunakan lockfile ketat, audit dependensi berkala, dan pertimbangkan --ignore-scripts pada proyek sensitif.' }
          ],
          contentHandoff: 'Sudut Ep.02 Animasi AI: "Ketika CDN Salah Menyimpan Kunci Masuk — Kisah 1 Baris Header Cache-Control".'
        },
        script: {
          hook: '3 pola kerentanan web yang wajib diwaspadai developer & UMKM minggu ini.',
          body: 'Dirangkum oleh Fajar & Dimas di Dark Glass Cyber SOC Pod; siap diteruskan jadi konten edukasi CyberByte ID.',
          cta: 'Approve digest atau kirim langsung sudut ceritanya ke Tiara (Animasi AI).'
        },
        revisions: []
      },
      {
        id: 'socmed-cyberbyte-02',
        title: 'Cek 6 Security Header Website UMKM dalam 30 Detik',
        category: 'sosmed',
        divisionId: 'divisi-content-growth',
        ownerId: 'bima',
        brandId: 'cyberbyte',
        platform: 'Instagram + X',
        format: 'Carousel 7 Slide (1080×1350)',
        status: 'selesai',
        priority: 'P2',
        scheduledDate: formatDateOffset(0),
        scheduledTime: '12:30 WIB',
        summary: 'Panduan cepat membaca 6 HTTP security header utama (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy, X-Content-Type-Options).',
        script: {
          hook: 'Website sudah HTTPS gembok hijau? Ternyata belum tentu aman kalau 6 header ini masih kosong.',
          body: 'Panduan ringkas 6 header HTTP paling penting untuk melindungi pengunjung website bisnis dari clickjacking dan injeksi skrip.',
          cta: 'Simpan buat dicek bareng developer kamu sore ini.'
        },
        captions: {
          igTiktok: 'Gembok hijau HTTPS cuma langkah pertama. Pastikan 6 HTTP Security Header ini juga terpasang rapi di server website bisnis kamu.\n\n#CyberByteID #WebHardening #SecurityHeaders',
          xThread: 'HTTPS saja tidak cukup. Ini 6 HTTP Security Headers wajib di setiap website production 🧵'
        },
        carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
        revisions: []
      },
      {
        id: 'socmed-personal-02',
        title: 'Eksperimen Jual Prompt Pack Pertama di Lynk.id: Transparansi Angka & Funnel',
        category: 'sosmed',
        divisionId: 'divisi-content-growth',
        ownerId: 'bima',
        brandId: 'personal',
        platform: 'X + LinkedIn',
        format: 'Case Study Post',
        status: 'parkir',
        priority: 'P3',
        scheduledDate: formatDateOffset(6),
        scheduledTime: '19:00 WIB',
        summary: 'Diparkir menunggu data penjualan riil minggu pertama setelah Kit Prompt Animasi AI resmi diluncurkan Ayu.',
        script: {
          hook: 'Hari ke-7 jualan produk digital pertama di Lynk.id — ini angka mentah tanpa bumbu.',
          body: 'Akan diisi angka traffic aktual, rasio klik bio, dan evaluasi halaman penjualan setelah produk live 7 hari.',
          cta: 'Diparkir sampai data aktual tersedia (no fake numbers).'
        },
        captions: { igTiktok: 'Menunggu data aktual 7 hari pasca-peluncuran.', xThread: 'Diparkir sampai data aktual tersedia.' },
        carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
        revisions: []
      }
    ],
    calendar: [
      { id: 'cal-1', date: formatDateOffset(0), time: '12:30', brandId: 'cyberbyte', platform: 'Instagram', title: 'Cek 6 Security Header Website UMKM', itemId: 'socmed-cyberbyte-02', status: 'terjadwal' },
      { id: 'cal-2', date: formatDateOffset(0), time: '19:00', brandId: 'cyberbyte', platform: 'IG + TikTok', title: '1 Detik Sebelum Session Hijacking', itemId: 'socmed-cyberbyte-01', status: 'review' },
      { id: 'cal-3', date: formatDateOffset(1), time: '18:30', brandId: 'aicraft', platform: 'IG + Reels', title: 'Karakter Animasi AI Konsisten 10 Episode', itemId: 'socmed-aicraft-01', status: 'review' },
      { id: 'cal-4', date: formatDateOffset(2), time: '20:00', brandId: 'personal', platform: 'X + LinkedIn', title: 'Kantor 10 Agen AI Lokal di Drive D:', itemId: 'socmed-personal-01', status: 'draft' },
      { id: 'cal-5', date: formatDateOffset(3), time: '19:30', brandId: 'aicraft', platform: 'YT Shorts', title: 'Pilot Ep.01 — 1 Detik Sebelum Server Diretas', itemId: 'anim-pilot-01', status: 'review' },
      { id: 'cal-6', date: formatDateOffset(4), time: '12:00', brandId: 'aicraft', platform: 'Lynk.id + IG', title: 'Soft Launch Kit 30 Prompt Animasi AI', itemId: 'biz-lynk-01', status: 'draft' },
      { id: 'cal-7', date: formatDateOffset(5), time: '16:00', brandId: 'personal', platform: 'X + IG', title: 'Demo MVP Web Security Header Checker', itemId: 'biz-saas-01', status: 'draft' },
      { id: 'cal-8', date: formatDateOffset(6), time: '19:00', brandId: 'cyberbyte', platform: 'Instagram', title: 'Weekly CVE & Threat Intel Visual', itemId: 'soc-cve-01', status: 'review' }
    ],
    activityLog: [
      {
        id: 'log-init-1',
        ts: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
        source: 'system',
        employeeId: 'nadia',
        title: 'AI Studio HQ online di Drive D:',
        detail: '10 karyawan AI & Mochi siap bertugas. 7 divisi terhubung ke D:\\ai-studio-hq\\.'
      },
      {
        id: 'log-init-2',
        ts: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
        source: 'handoff',
        employeeId: 'fajar',
        title: 'Handoff Cyber SOC → Sosmed & Animasi AI',
        detail: 'Temuan Session Cookie HttpOnly diteruskan ke Bima (CyberByte ID) & Tiara (Pilot Ep.01).'
      },
      {
        id: 'log-init-3',
        ts: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
        source: 'qc',
        employeeId: 'salsa',
        title: 'Pra-Audit QC Kritikus Desain selesai',
        detail: '2 naskah carousel siap di-render ke 7 slide PNG 1080×1350 oleh Rifqy.'
      }
    ]
  };
}

class HQStore {
  constructor() {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    this.state = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8').replace(/^\uFEFF/, '');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items)) return parsed;
      }
    } catch {
      // fall through to seed
    }
    const seeded = buildSeedState();
    this._save(seeded);
    return seeded;
  }

  _save(next = this.state) {
    next.updatedAt = new Date().toISOString();
    const payload = JSON.stringify(next, null, 2);
    const tmpFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, payload, 'utf8');
    try {
      fs.renameSync(tmpFile, DATA_FILE);
    } catch {
      // Windows antivirus/handle fallback: copy then unlink temp
      fs.writeFileSync(DATA_FILE, payload, 'utf8');
      try { fs.unlinkSync(tmpFile); } catch {}
    }
  }

  getState() {
    return this.state;
  }

  setOfficeMode(mode) {
    if (['siang', 'senja', 'malam'].includes(mode)) {
      this.state.officeMode = mode;
      this._save();
    }
    return this.state.officeMode;
  }

  getItem(id) {
    return this.state.items.find((i) => i.id === id) || null;
  }

  updateItem(id, patch) {
    const item = this.getItem(id);
    if (!item) return null;
    Object.assign(item, patch);
    this._save();
    return item;
  }

  upsertItem(item) {
    if (!item?.id) throw new Error('Item ID wajib ada.');
    const idx = this.state.items.findIndex((i) => i.id === item.id);
    if (idx >= 0) {
      this.state.items[idx] = { ...this.state.items[idx], ...item, updatedAt: new Date().toISOString() };
      this._save();
      return this.state.items[idx];
    }
    this.state.items.unshift(item);
    this._save();
    return item;
  }

  deleteItem(id) {
    const before = this.state.items.length;
    this.state.items = this.state.items.filter((i) => i.id !== id);
    if (this.state.items.length !== before) {
      this._save();
      return true;
    }
    return false;
  }

  addActivity(entry) {
    const record = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ts: new Date().toISOString(),
      ...entry
    };
    this.state.activityLog.unshift(record);
    if (this.state.activityLog.length > 60) {
      this.state.activityLog = this.state.activityLog.slice(0, 60);
    }
    this._save();
    return record;
  }

  scheduleItem(id, { date, time, platform } = {}) {
    const item = this.getItem(id);
    if (!item) return null;

    const targetDate = date || item.scheduledDate || formatDateOffset(0);
    const targetTime = time || (item.scheduledTime || '19:00 WIB').replace(/\s*WIB/i, '');
    const targetPlatform = platform || item.platform;

    item.status = 'selesai';
    item.scheduledDate = targetDate;
    item.scheduledTime = `${targetTime} WIB`;
    item.approvedAt = new Date().toISOString();

    const existing = this.state.calendar.find((c) => c.itemId === item.id);
    if (existing) {
      existing.date = targetDate;
      existing.time = targetTime;
      existing.platform = targetPlatform;
      existing.status = 'terjadwal';
      existing.title = item.title;
    } else {
      this.state.calendar.push({
        id: `cal-${Date.now()}`,
        date: targetDate,
        time: targetTime,
        brandId: item.brandId || 'personal',
        platform: targetPlatform,
        title: item.title,
        itemId: item.id,
        status: 'terjadwal'
      });
    }

    // Persist schedule log into Drive D:\ai-studio-hq\divisi-content-growth\SCHEDULE_LOG.md
    try {
      const schedFile = path.join(HQ_ROOT, 'divisi-content-growth', 'SCHEDULE_LOG.md');
      const line = `- [${targetDate} ${targetTime} WIB] (${item.brandId.toUpperCase()} / ${targetPlatform}) **${item.title}** — Approved by Rifqy\n`;
      if (!fs.existsSync(schedFile)) {
        fs.writeFileSync(schedFile, `# Kalender Tayang Disetujui — AI Studio HQ\n\n${line}`, 'utf8');
      } else {
        fs.appendFileSync(schedFile, line, 'utf8');
      }
    } catch {
      // non-fatal
    }

    this.addActivity({
      source: 'approval',
      employeeId: item.ownerId,
      title: `Disetujui & Dijadwalkan: ${item.title}`,
      detail: `Tayang ${targetDate} ${targetTime} WIB (${item.brandId}).`
    });

    this._save();
    return { item, calendar: this.state.calendar };
  }

  recordRevision(id, note) {
    const item = this.getItem(id);
    if (!item) return null;

    const cleanNote = String(note || '').trim();
    if (!cleanNote) return null;

    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const revEntry = {
      id: `rev-${Date.now()}`,
      ts: new Date().toISOString(),
      note: cleanNote,
      savedToMemory: true
    };
    item.revisions = item.revisions || [];
    item.revisions.unshift(revEntry);
    item.status = 'jalan';

    // Save automatically to division RULES_MEMORY.md on Drive D:
    const division = DIVISIONS.find((d) => d.id === item.divisionId);
    let memoryPath = null;
    if (division) {
      const dir = path.join(HQ_ROOT, division.folder);
      fs.mkdirSync(dir, { recursive: true });
      memoryPath = path.join(dir, 'RULES_MEMORY.md');
      if (!fs.existsSync(memoryPath)) {
        fs.writeFileSync(
          memoryPath,
          `# Aturan & Memori Divisi — ${division.name}\n\n## Riwayat Revisi Human-in-the-Loop\n`,
          'utf8'
        );
      }
      const mdLine = `- **[${stamp}]** *(Item: ${item.title})* — ${cleanNote}\n`;
      fs.appendFileSync(memoryPath, mdLine, 'utf8');
    }

    const emp = EMPLOYEES.find((e) => e.id === item.ownerId);
    this.addActivity({
      source: 'revision',
      employeeId: item.ownerId,
      title: `Revisi tersimpan ke memori ${division ? division.shortName : 'Divisi'}`,
      detail: `"${cleanNote}" → ${memoryPath || 'RULES_MEMORY.md'} (${emp ? emp.name : 'Agen'})`
    });

    this._save();
    return { item, revision: revEntry, memoryPath };
  }

  getDivisionMemories() {
    const result = {};
    for (const div of DIVISIONS) {
      const memPath = path.join(HQ_ROOT, div.folder, 'RULES_MEMORY.md');
      let content = '';
      try {
        if (fs.existsSync(memPath)) {
          content = fs.readFileSync(memPath, 'utf8');
        }
      } catch {
        content = '';
      }
      const rules = content
        .split(/\r?\n/)
        .filter((l) => l.trim().startsWith('- '))
        .map((l) => l.trim().slice(2));
      result[div.id] = {
        divisionId: div.id,
        divisionName: div.name,
        path: memPath,
        rules,
        raw: content
      };
    }
    return result;
  }

  handoffCyberToAnimasi(sourceItemId) {
    const src = this.getItem(sourceItemId);
    if (!src) return null;
    const newId = `anim-handoff-${Date.now().toString(36)}`;
    const newItem = {
      id: newId,
      title: `Ep.Handoff — Visualisasi 3D: ${src.title.slice(0, 62)}`,
      category: 'animasi',
      divisionId: 'divisi-animasi-ai',
      ownerId: 'tiara',
      brandId: 'aicraft',
      platform: 'YouTube Shorts + Reels + TikTok',
      format: 'Animasi AI 9:16 (40 Detik)',
      status: 'antrean',
      priority: 'P1',
      scheduledDate: formatDateOffset(4),
      scheduledTime: '19:30 WIB',
      summary: `Handoff otomatis dari Cyber SOC (${src.title}): ubah temuan keamanan menjadi cerita visual 3D 9:16 bersama maskot Kiro.`,
      animationPack: {
        duration: '40 detik (9:16 Vertikal)',
        aspectRatio: '9:16',
        styleBible: 'Nordic Obsidian Glass + Emerald Data Pulse + Kiro Terracotta Hoodie.',
        characters: ['Kiro (Guardian Mascot)', 'Threat Packet Anomaly'],
        scenes: [
          {
            no: '01',
            time: '00:00–00:04',
            shot: 'Hook 3 detik: Kiro menangkap sinyal anomali di dinding kaca Dark SOC Pod.',
            imagePrompt: 'Stylized 3D matte clay render 9:16, Kiro terracotta hoodie robotic cat noticing sudden amber alert wave across dark glass SOC panel, crisp architectural lighting',
            videoPrompt: 'Fast subtle dolly-in toward glowing warning pulse reflected on round glasses',
            vo: `"Satu konfigurasi kecil terlewat, dan data sensitif langsung terbaca publik."`,
            sfx: 'Low cinematic ping'
          },
          {
            no: '02',
            time: '00:04–00:24',
            shot: 'Diagram 3D mekanisme kerentanan dari digest Cyber SOC + cara perbaikannya.',
            imagePrompt: 'Clean 3D architectural cutaway of web request flow passing through glass security gates, emerald safe beam vs amber leak, vertical 9:16',
            videoPrompt: 'Smooth tracking camera following packet stream into secured emerald filter',
            vo: `"${src.cyberReport?.contentHandoff || src.summary}"`,
            sfx: 'Crisp electronic flow'
          }
        ]
      },
      script: {
        hook: 'Satu baris konfigurasi server bisa menentukan aman atau bocornya data pelanggan.',
        body: src.cyberReport?.contentHandoff || src.summary,
        cta: 'Simpan episode ini & bagikan ke teman developer kamu.'
      },
      carousel: { rendered: false, renderedAt: null, slides: [], designCritique: null },
      revisions: []
    };
    this.state.items.unshift(newItem);
    this.addActivity({
      source: 'handoff',
      employeeId: 'tiara',
      title: 'Handoff Cyber SOC → Animasi AI diterima',
      detail: `Tiara menerima brief baru: ${newItem.title}`
    });
    this._save();
    return newItem;
  }
}

export const store = new HQStore();
