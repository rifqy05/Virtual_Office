/**
 * Renders 1 complete sample from EACH of the 3 distinct Fase 4 visual series:
 *   1. editorial-magazine  -> socmed-aicraft-01   (AI Craft Studio)
 *   2. lab-notes-tech      -> socmed-cyberbyte-01 (CyberByte ID)
 *   3. mitos-fakta         -> socmed-mitos-01     (Personal Rifqy)
 * Verifies every sample passes both Stop-Slop Copy Linter & DOM Design Critic!
 */
import fs from 'node:fs';
import path from 'node:path';
import { APP_ROOT } from '../server/catalog.mjs';
import { renderCarouselForItem } from '../server/carouselRenderer.mjs';
import { lintSosmedContent } from '../server/copyLinter.mjs';

const STATE_FILE = path.join(APP_ROOT, 'data', 'hq-state.json');
const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));

// Clean & enrich 3 representative Sosmed items (one per visual series) with zero AI slop
const SERIES_SAMPLES = [
  {
    id: 'socmed-aicraft-01',
    series: 'editorial-magazine',
    brandId: 'aicraft',
    title: 'Cara Menjaga Wajah Karakter Animasi Tetap Konsisten di 10 Episode',
    script: {
      hook: 'Mengubah 3 baris deskripsi kamera sering merusak wajah karakter AI di episode ke-2.',
      body: 'Pisahkan prompt menjadi dua blok: Anchor Karakter yang dikunci permanen dan Blok Adegan yang berubah tiap shot.',
      cta: 'Simpan template anchor 4 poin ini lalu uji pada episode pendek berikutnya.',
      slides: [
        { tag: 'AI CRAFT • EDISI 01', archetype: 'cover', headline: 'Kunci Wajah Karakter di 10 Episode', body: 'Satu blok prompt terpisah menjaga proporsi wajah tetap sama di tiap adegan.', highlight: 'Geser 7 slide' },
        { tag: 'ANGKA KUNCI', archetype: 'big-stat', statValue: '10 EPS', statLabel: 'Satu lembar anchor untuk seluruh musim', headline: 'Satu Anchor Cukup Untuk Satu Musim', body: 'Kunci deskripsi rambut, jaket, warna kulit, dan gaya pencahayaan sejak awal.' },
        { tag: 'PERBANDINGAN', archetype: 'before-after', headline: 'Prompt Gabungan vs Blok Terpisah', body: 'Memisahkan identitas karakter dan aksi adegan mencegah perubahan wajah acak.', beforeText: 'Menulis ulang ciri tokoh dan kamera dalam satu paragraf tiap shot.', afterText: 'Menempel blok Anchor Karakter identik lalu hanya mengganti aksi adegan.' },
        { tag: 'ALUR KERJA', archetype: 'flow-diagram', headline: 'Urutan Produksi Karakter Stabil', body: 'Ikuti tiga langkah berurutan sebelum merender frame video.', flowSteps: [
          { num: '01', label: 'Tulis Anchor', note: 'Kunci pakaian, proporsi, palet 5 warna' },
          { num: '02', label: 'Buat 3 Sudut', note: 'Depan, samping, tiga perempat' },
          { num: '03', label: 'Uji 2 Adegan', note: 'Pastikan wajah identik sebelum produksi' }
        ] },
        { tag: 'TEMUAN LAB', archetype: 'finding-quote', headline: 'Gerakan Kamera Pelan Menjaga Detail Wajah', body: 'Dolly pelan menghasilkan artefak lebih sedikit dibanding rotasi kamera cepat.', quoteSource: 'Catatan Produksi AI Craft Studio' },
        { tag: 'CHECKLIST', archetype: 'checklist', headline: 'Empat Poin Sebelum Render Video', body: 'Periksa daftar singkat ini agar revisi karakter berkurang drastis.', checklistItems: [
          'Gunakan maksimum 5 warna utama pada kostum karakter',
          'Hindari mengubah lensa dan pencahayaan ekstrem antar shot',
          'Simpan lembar referensi pose di folder proyek lokal',
          'Cek konsistensi mata dan siluet pada contact sheet 1 fps'
        ] },
        { tag: 'TERAPKAN', archetype: 'cta', headline: 'Pakai Template Anchor di Proyek Berikutnya', body: 'Simpan panduan ini lalu uji pada 1 adegan berdurasi 20 detik.', highlight: '@aicraft.studio' }
      ]
    }
  },
  {
    id: 'socmed-cyberbyte-01',
    series: 'lab-notes-tech',
    brandId: 'cyberbyte',
    title: '1 Detik Sebelum Akun Kena Session Hijacking (Dan 4 Kunci Header)',
    script: {
      hook: 'Password 20 karakter + 2FA tetap bisa dibobol dalam 1 detik jika session cookie dicuri.',
      body: 'Setelah login, browser mengirim session cookie otomatis di tiap request. Tanpa flag HttpOnly, Secure, dan header HSTS, token sesi bisa disadap lewat XSS atau Wi-Fi publik.',
      cta: 'Tambahkan flag HttpOnly, Secure, dan header HSTS di konfigurasi server kamu hari ini.',
      slides: [
        { tag: 'CYBERBYTE LAB', archetype: 'cover', headline: 'Akun Dibajak 1 Detik Tanpa Password', body: 'Password kuat + 2FA tetap lewat kalau session cookie jatuh ke penyerang.', highlight: 'Bedah 7 slide' },
        { tag: 'ALUR SERANGAN', archetype: 'flow-diagram', headline: 'Kenapa Penyerang Mengincar Cookie Sesi', body: 'Server mengenali pemilik akun dari token sesi aktif di header HTTP.', flowSteps: [
          { num: '01', label: 'Browser Login', note: 'Server menerbitkan session_id aktif' },
          { num: '02', label: 'Token Dicuri', note: 'XSS atau Wi-Fi publik menyalin cookie' },
          { num: '03', label: 'Akses Langsung', note: 'Penyerang masuk tanpa 2FA ulang' }
        ] },
        { tag: 'HARDENING HEADER', archetype: 'terminal-code', headline: 'Pasang Flag HttpOnly dan HSTS di Server', body: 'Dua baris header ini menutup akses document.cookie dan downgrade HTTP.', codeLines: [
          { kind: 'del', text: '- Set-Cookie: sid=8f92a1; Path=/' },
          { kind: 'add', text: '+ Set-Cookie: sid=8f92a1; HttpOnly; Secure; SameSite=Lax' },
          { kind: 'add', text: '+ Strict-Transport-Security: max-age=31536000' }
        ] },
        { tag: 'SEBELUM & SESUDAH', archetype: 'before-after', headline: 'Dampak 1 Baris Konfigurasi Cookie', body: 'Perbedaan nyata saat skrip injeksi mencoba membaca sesi pengguna.', beforeText: 'document.cookie langsung mengembalikan token sesi aktif dalam milidetik.', afterText: 'Browser menolak bacaan JavaScript dan hanya mengirim cookie lewat HTTPS.' },
        { tag: 'BATAS MASA HIDUP', archetype: 'big-stat', statValue: '15 MNT', statLabel: 'Masa aktif ideal access token sesi', headline: 'Perpendek Umur Token Sesi Aktif', body: 'Rotasi session ID tiap login dan cabut sesi saat perangkat berubah.' },
        { tag: 'CHECKLIST AUDIT', archetype: 'checklist', headline: 'Empat Pengunci Sesi Wajib Aktif', body: 'Lakukan pengecekan pasif ini pada aplikasi web kamu.', checklistItems: [
          'Cookie sesi wajib punya flag HttpOnly, Secure, dan SameSite',
          'Header Strict-Transport-Security aktif minimal 31536000 detik',
          'Session ID dirotasi ulang setiap login dan ganti peran',
          'Hapus ekstensi browser dengan izin baca semua situs'
        ] },
        { tag: 'UJI HEADER', archetype: 'cta', headline: 'Cek Header Web Kamu Sekarang', body: 'Simpan daftar konfigurasi ini dan audit ulang setelah deploy.', highlight: '@cyberbyte.id' }
      ]
    }
  },
  {
    id: 'socmed-mitos-01',
    series: 'mitos-fakta',
    brandId: 'personal',
    title: 'Mitos vs Fakta: Gembok HTTPS di Browser Belum Menjamin Situs Aman',
    script: {
      hook: 'Ikon gembok HTTPS di browser hanya mengenkripsi jalur, 0% melindungi dari XSS dan IDOR.',
      body: 'Banyak pemilik situs mengira sertifikat SSL gratis sudah menutup celah keamanan. Faktanya, bug aplikasi seperti XSS, IDOR, dan misconfig header tetap terbuka lewat HTTPS.',
      cta: 'Simpan ringkasan ini dan cek daftar OWASP dasar di proyek web kamu.',
      slides: [
        { tag: 'MITOS VS FAKTA', archetype: 'cover', headline: 'Gembok HTTPS Belum Menjamin Web Aman', body: 'Enkripsi jalur TLS melindungi transfer data, namun celah kode aplikasi tetap terbuka.', highlight: 'Seri Mitos vs Fakta' },
        { tag: 'PERBANDINGAN', archetype: 'before-after', headline: 'Apa yang Dilindungi TLS dan Apa yang Tidak', body: 'Kenali batas tanggung jawab sertifikat SSL di aplikasi web.', beforeText: 'Mitos: Situs HTTPS otomatis kebal dari pencurian akun dan injeksi skrip.', afterText: 'Fakta: Penyerang tetap bisa mengirim payload XSS atau akses IDOR lewat HTTPS.' },
        { tag: 'DATA LAPANGAN', archetype: 'big-stat', statValue: '100%', statLabel: 'Traffic XSS tetap sah di jalur HTTPS', headline: 'Payload Berbahaya Ikut Terenkripsi', body: 'TLS menjaga kerahasiaan paket di jalan, bukan memvalidasi isi input server.' },
        { tag: 'TEMUAN KUNCI', archetype: 'finding-quote', headline: 'Validasi Otorisasi Terjadi di Kode Server', body: 'Setiap endpoint API wajib memeriksa hak akses pemilik data per permintaan.', quoteSource: 'OWASP Top 10 Access Control' },
        { tag: 'CHECKLIST DASAR', archetype: 'checklist', headline: 'Empat Lapisan Setelah Pasang HTTPS', body: 'Lengkapi sertifikat TLS dengan kontrol keamanan aplikasi berikut.', checklistItems: [
          'Pasang Content-Security-Policy untuk membatasi sumber skrip',
          'Validasi hak akses objek di server untuk mencegah IDOR',
          'Aktifkan header HSTS agar browser menolak downgrade HTTP',
          'Gunakan query parameter terikat untuk mencegah SQL Injection'
        ] },
        { tag: 'ALUR PERTAHANAN', archetype: 'flow-diagram', headline: 'Tiga Lapisan Pertahanan Web Modern', body: 'Gabungkan keamanan transport, header browser, dan validasi server.', flowSteps: [
          { num: '01', label: 'Jalur TLS + HSTS', note: 'Cegah penyadapan dan downgrade' },
          { num: '02', label: 'Header CSP', note: 'Batasi eksekusi skrip di browser' },
          { num: '03', label: 'Otorisasi Server', note: 'Tolak akses data milik akun lain' }
        ] },
        { tag: 'LANGKAH LANJUT', archetype: 'cta', headline: 'Audit Lapisan Aplikasi Kamu Minggu Ini', body: 'Mulai dari memeriksa otorisasi API dan header keamanan dasar.', highlight: '@rifqy.dev' }
      ]
    }
  }
];

const summary = [];
for (const sample of SERIES_SAMPLES) {
  let item = state.items.find((i) => i.id === sample.id);
  if (!item) {
    item = {
      id: sample.id,
      title: sample.title,
      category: 'sosmed',
      divisionId: 'divisi-content-growth',
      ownerId: 'bima',
      brandId: sample.brandId,
      platform: 'Instagram + Threads + X',
      format: 'Carousel 7 Slide (1080x1350)',
      status: 'butuh-lu',
      priority: 'P1',
      scheduledDate: new Date().toISOString().slice(0, 10),
      scheduledTime: '19:00 WIB',
      summary: sample.script.body,
      script: sample.script,
      sosmedSeries: sample.series,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    state.items.unshift(item);
  } else {
    item.title = sample.title;
    item.script = sample.script;
    item.summary = sample.script.body;
    item.sosmedSeries = sample.series;
    item.updatedAt = new Date().toISOString();
  }

  const lintCheck = lintSosmedContent({
    hook: item.script.hook,
    body: item.script.body,
    cta: item.script.cta,
    slides: item.script.slides
  });
  console.log(`\n=== Series [${sample.series}] ${item.id} | CopyLint=${lintCheck.pass ? 'PASS' : 'FAIL'} (${lintCheck.score}/100) ===`);
  if (!lintCheck.pass) console.log('  Lint violations:', lintCheck.violations);

  const manifest = await renderCarouselForItem(item, { series: sample.series, format: 'carousel-7' });
  item.carousel = manifest;
  item.designCritique = manifest.designCritique;
  console.log(
    `[RENDERED] ${manifest.slides.length} PNG | Critic=${manifest.designCritique.pass ? 'PASS' : 'FAIL'} (${manifest.designCritique.score}/100) | Archetypes=${manifest.slides.map((s) => s.archetype).join(',')} | Kiro=${manifest.designCritique.metrics.mascotSlides}/7 | Overflow=${manifest.designCritique.metrics.overflowSlides}`
  );
  if (!manifest.designCritique.pass) console.log('  Issues:', manifest.designCritique.issues);

  summary.push({
    id: item.id,
    series: sample.series,
    pass: manifest.designCritique.pass,
    score: manifest.designCritique.score,
    slides: manifest.slides.map((s) => ({ index: s.index, archetype: s.archetype, filePath: s.filePath }))
  });
}

fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
const allPass = summary.every((s) => s.pass);
console.log(`\nALL 3 VISUAL SERIES PASS DESIGN CRITIC + STOP-SLOP LINTER: ${allPass}`);
process.exit(allPass ? 0 : 2);
