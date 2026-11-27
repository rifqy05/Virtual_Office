# Progress Overhaul AI Studio HQ (`docs/PROGRESS.md`)

- **Branch:** `overhaul`
- **Terakhir Diperbarui:** 2026-11-26

## Status Fase
- [x] **Audit Awal (`docs/AUDIT.md`, `docs/DECISIONS.md`)**: Selesai.
- [x] **Fase 0.5: Guardrail Keamanan & Pembersihan Domain Nyata (`docs/SAFETY.md`)**: Selesai & 16/16 tes hijau.
  - Seluruh request audit keluar dipusatkan di `server/safeHttpClient.mjs` berbasis `node:http`/`node:https` dengan IP pinning (anti DNS rebinding), validasi Scope Guard wajib aktif di sisi server (tanpa opsi mematikan), dukungan catatan Izin Tertulis Pemilik (`authorizedPermissions`), redirect manual maks 3 hop (validasi ulang scope & anti-SSRF per hop), batas respons 512 KB, rate limit per host, deteksi 403/429/WAF/Challenge -> status `"tidak dapat dinilai"` (`grade: null, score: null`), serta log audit append-only `data/soc-audit-log.jsonl`.
  - Grep penuh `D:\ai-studio-hq` & `D:\ai-studio-hq-app` (teks + SQLite + PDF): 0 kecocokan `dana.id` / `webdev.dana.id`; 0 kunci storage klien. Migrasi sekali jalan `server/migrations/cleanupRealDomains.mjs` + pembersih storage klien tetap dipasang & lulus unit test. Nilai default domain di input tab Cuan & Cyber SOC dihapus.
  - Bukti tes: `node --test tests/guardrail.test.mjs tests/gate1.test.mjs tests/gate2.test.mjs tests/gate3.test.mjs` -> **16 pass, 0 fail** (748 ms).
- [x] **Fase 1: Fondasi Desain (`docs/DESIGN_SYSTEM.md`, `public/tokens.css`, `public/fonts/`, `docs/before/`)**: Selesai & 19/19 tes hijau.
  - 12 screenshot baseline lengkap (`6 tab × 1440x900 & 390x844`) tersimpan di `docs/before/`.
  - 12 berkas font `.woff2` self-hosted di `public/fonts/` (`Fraunces`, `Bricolage Grotesque`, `IBM Plex Sans`, `IBM Plex Mono`; tanpa CDN Google Fonts, tanpa Inter/Roboto/Space Grotesk).
  - Token desain per divisi di `server/designTokens.mjs` + `public/tokens.css` (Sosmed editorial majalah, Animasi AI ruang screening sinematik, Cyber SOC analis padat data, Cuan buku kas tabular) maksimal 5 warna inti per divisi.
  - Tes kontras otomatis WCAG 2.1 AA (`tests/contrast.test.mjs`) + guardrail + gate 1-3: **19 pass, 0 fail** (888 ms). Visual tab `animasi`, `cyber`, `sosmed`, `cuan` diverifikasi langsung lewat Playwright + Chrome lokal.
- [x] **Fase 2: Ringkasan & Kantor (`public/js/bubbleLayout.js`, `public/js/queueHelpers.js`, `tests/phase2.test.mjs`)**: Selesai & 24/24 tes hijau.
  - Engine layout bubble murni (`public/js/bubbleLayout.js`): maksimal 3 bubble sekaligus (2 di mode ringkas), deduplikasi pesan identik, penghindaran tabrakan bounding-box terhadap bubble lain, nameplate karakter (`z-index: 90` selalu di atas bubble `z-index: 40`), dan label zona, serta clamp viewport + ellipsis 2 baris (`.vtb-clamp`).
  - Antrean Aksi "Butuh Lu" (`public/js/queueHelpers.js` + `public/js/app.js`) kini menjadi elemen dominan di kolom kiri Ringkasan, diurutkan P0→P3 lalu umur tertua, dikelompokkan per divisi, menampilkan thumbnail nyata, durasi/format, umur relatif, serta tombol cepat **Setujui / Revisi / Tolak** langsung di kartu; Kantor Live mendampingi di kolom kanan.
  - Indikator: RAM berubah amber di bawah 25% dan merah di bawah 12%, status `Live • <umur heartbeat>`, tooltip penjelas pada Meja, badge tab "Butuh Lu", dan subjudul selaras (`6 Ruang Kerja • 7 Divisi • 10 Agen`).
  - Konsistensi visual: "Pixel Villa" diganti menjadi **"Vila Isometrik + Masjid"** (tanpa em dash), toggle simulasi diubah jadi switch outline (`.btn-outline-switch`) agar tidak bersaing dengan CTA solid utama.
  - Bukti tes: `node --test tests/phase2.test.mjs tests/contrast.test.mjs tests/guardrail.test.mjs tests/gate1.test.mjs tests/gate2.test.mjs tests/gate3.test.mjs` -> **24 pass, 0 fail** (773 ms) + verifikasi visual Playwright `1440x900` & `390x844`.
- [x] **Fase 3: Animasi AI + Motion Engine v2 + `npm run qa:video` (`docs/MOTION_ENGINE.md`, `server/motionEngine.mjs`, `server/motionPresets.mjs`, `scripts/motion_energy_qa.py`)**: Selesai, 5/5 preset prioritas LULUS QA & 28/28 unit test hijau.
  - Engine virtual-time deterministik (`window.render(t)` 24 fps Chrome CDP -> `ffmpeg-static`) dengan spring physics, cubic-bezier, squash & stretch, path drawing, shape morphing, 2.5D camera rig, motion blur 3-subframe pada transisi cepat, caption maks 6 kata, ritme potong 2.5-3.8s makin rapat ke akhir, dan seamless loop ke frame 0.
  - 5 preset prioritas berbeda total (kamera, easing, transisi, palet 5 warna, koreografi mekanisme): `flat-space-explainer`, `precise-mechanism`, `dark-keynote`, `iso-infographic`, dan maksimal 1/5 Hybrid 3D Cutaway (`hardcore-info`) dengan pemisahan 3 layer kedalaman nyata (`scripts/split_depth_layers.py`) + overlay mekanisme terkunci ruang kamera.
  - Gate QA anti-tipu (`npm run qa:video`, 160 px + Gaussian blur + grid 4×4 + block-matching koherensi arah): lulus 3 fixture (`tests/qa-video.test.mjs`), membuktikan 5 video lama gagal (skor 2.0-20.0), dan 5 video baru semuanya LULUS (skor **69.9-81.0/100**, **74.2%-88.3%** jendela bergerak, **5.84-6.87/16** sel koheren, **-13.9 LUFS**). Video gagal QA otomatis diblokir ke status `perlu-render-ulang`.
  - UI Tab Animasi AI dirombak jadi Screening Room gelap: pemutar video dominan di atas, contact sheet 1 fps langsung di bawahnya, lencana QA motion, 5 kartu preset, estimasi RAM, dan riwayat render.
- [x] **Fase 4: Sosmed (`server/copyLinter.mjs`, `server/designCritic.mjs`, `server/carouselRenderer.mjs`, `tests/sosmed.test.mjs`)**: Selesai, 3/3 seri visual lulus 100/100 & 31/31 unit test hijau.
  - 8 arketipe slide berbeda nyata (`cover`, `big-stat`, `before-after`, `flow-diagram`, `terminal-code`, `finding-quote`, `checklist`, `cta`) dengan aturan anti-repetisi (tidak pernah >2 arketipe sama berurutan) dan batas maskot Kiro maks **2 dari 7 slide** dengan pose/crop berbeda.
  - 3 seri visual berbeda karakter (masing-masing <=5 warna inti & lulus WCAG AA): `editorial-magazine` (Fraunces cetak majalah), `lab-notes-tech` (IBM Plex postmortem teknis gelap), dan `mitos-fakta` (Bricolage Grotesque split kontras tinggi). Mendukung format Carousel 7 Slide, Mini Carousel 4 Slide, Single Image, dan Thread Teks.
  - Stop-Slop Copy Linter (`server/copyLinter.mjs` + `POST /api/sosmed/lint`): menolak em dash, pola "bukan X, tapi Y", pembukaan basa-basi, pola daftar 3 poin kaku, penutup kutipan motivasi, hook generik tanpa detail konkret, dan slide >35 kata.
  - Kritikus Desain Otomatis (`server/designCritic.mjs`): mengaudit overflow DOM nyata via `playwright-core`, ukuran font minimum ponsel (judul >=72px, isi >=36px, kode >=28px), kontras WCAG AA, batas maskot, dan menjalankan 1 pass auto-reflow jika ada temuan yang bisa diperbaiki.
  - Bukti: 3 sampel seri (`socmed-aicraft-01`, `socmed-cyberbyte-01`, `socmed-mitos-01`) dirender & lulus **100/100** (0 overflow, Kiro 2/7) + diverifikasi visual PNG dan screenshot Tab Sosmed.
- [x] **Fase 5: Cyber SOC (`server/socNotebook.mjs`, `public/js/cyberSoc.js`, `tests/soc-notebook.test.mjs`)**: Selesai & 33/33 unit test hijau.
  - Migrasi bersih `data/bugbounty-workspace.json` tanpa menghapus data lama: entitas Program, Aset target, Temuan (8 status `draf -> dibayar` + timeline + CVSS v3.1 + bukti lokal + jam riset & payout), Catatan Recon, Log Lab/CTF, serta Checklist OWASP WSTG 10-item per target dengan progress bar.
  - Template laporan Markdown khusus 4 platform (`YesWeHack`, `HackerOne`, `Bugcrowd`, `Program Sendiri`) + ekspor PDF resmi.
  - Tombol **"Jadikan Konten"** membangun draf Sosmed tersanitasi yang otomatis menyamarkan nama target, program, domain, URL, IP, dan email kecuali temuan berstatus `diterima`/`dibayar` **dan** `disclosureAllowed === true`; selalu masuk antrean `butuh-lu` (tidak pernah auto-publish) dan lulus Stop-Slop Copy Linter.
  - Seluruh guardrail Fase 0.5 tetap wajib aktif di server + ditampilkan lewat penampil Live Audit Log (`data/soc-audit-log.jsonl`) pada UI analis padat data.
- [x] **Fase 6: Cuan & Bisnis (`server/ledgerStore.mjs`, `public/js/crmPanel.js`, `tests/ledger.test.mjs`)**: Selesai & 36/36 unit test hijau.
  - Mengganti CRM demo palsu dengan **Buku Kas Jujur** (`data/cuan-ledger.json`): default kosong jujur **Rp 0** tanpa angka demo palsu, migrasi bersih produk digital non-demo, tombol eksplisit **Mode Demo** (bertanda `[DEMO]`) + tombol 1 klik **Hapus Data Demo** yang hanya menghapus baris demo.
  - Pemasukan per sumber (`bounty`, `lynk`, `gumroad`, `jasa-audit`, `monetisasi-konten`), pengeluaran per kategori (`langganan`, `api`, `domain`, `lainnya`), saldo bersih, target bulanan + progress bar, angka Rupiah `tabular-nums`.
  - **Atribusi Konten & UTM:** ID atribusi + tautan UTM siap salin untuk tiap item Sosmed/Animasi + input manual & impor CSV performa.
  - **Produk Digital:** metrik funnel + **impor CSV penjualan Gumroad & Lynk.id** (deduplikasi `order_id`) + tetap mempertahankan unduhan Bundle `.ZIP`.
  - **Lead Berbasis Izin:** sumber wajib (`dm-masuk`, `komentar`, `referensi`, `izin-tertulis`), status izin audit, draf balasan hanya aktif jika kontak menghubungi duluan atau memberi izin tertulis (widget scan cold-outreach dihapus dari tab Cuan).
  - **Review Mingguan Berbasis Aturan (non-LLM):** ringkasan angka deterministik, Top 3 bekerja, Top 3 perlu evaluasi, dan aksi konkret minggu depan.
- [x] **Fase 7: Integrasi, `npm run verify`, `docs/after/`, Dokumentasi & Laporan Akhir**: Selesai.
  - Alur lintas divisi terverifikasi end-to-end (`scripts/e2e-verify.mjs`): Guardrail SOC (400 SSRF / 403 out-of-scope) -> Temuan SOC -> Draf Sosmed Tersanitasi (`butuh-lu`, nol kebocoran domain/IP) -> Atribusi UTM Cuan -> Pembersihan rapi.
  - Satu perintah `npm run verify` aktif di `package.json`: Syntax Check + Unit Tests (`node --test`) + Playwright E2E/A11y + Anti-Cheat `npm run qa:video` (5 preset).
  - 12 screenshot akhir (`6 tab × 1440×900 & 390×844`) tersimpan di `docs/after/` berpasangan dengan `docs/before/`.
  - Dokumentasi lengkap tersedia: `README.md`, `docs/AUDIT.md`, `docs/DESIGN_SYSTEM.md`, `docs/MOTION_ENGINE.md`, `docs/SAFETY.md`, `docs/DECISIONS.md`, `docs/CHANGELOG.md`, `docs/PROGRESS.md`.
- [x] **Upgrade Divisi Sosmed v2 (`server/sosmedStudio.mjs`, `server/carouselRenderer.mjs`, `public/js/sosmedStudio.js`)**: Selesai & 37/37 unit test + `npm run verify` hijau penuh.
  - 3 arsitektur cover berbeda struktur (nol ruang kosong di tengah, nol label teknis internal di PNG), dukungan media foto/frame video nyata per slide, grafik proporsi SVG, before/after side-by-side, serta Kritikus Desain memblokir `INTERNAL_LABEL_LEAK`.
  - Content Studio di Tab Sosmed: form Buat Brief Baru + 3 variasi Hook A/B/C, Repurpose 1-klik dari MP4 Animasi AI (ekstrak 4 frame asli via FFmpeg), riset topik via Bima CLI, editor arketipe & media per slide, preview Grid / Swipe IG 4:5 / Crop 1:1 / Kartu Thread X, copy multi-platform (IG, X, LinkedIn), tombol Link UTM Tab Cuan, dan ekspor `.ZIP` siap kirim ke HP.
- [x] **Upgrade Video 60 Detik + Otomatisasi 95% + 8 Skill Realisme GitHub MIT (`tests/automation-60s.test.mjs`)**: Selesai & 40/40 unit test + `npm run verify` hijau penuh.
  - Mode durasi 60 detik (1 menit): 4 babak (~150-165 kata VO), 18-24 beat dinamis, bukti render nyata Bioluminesensi `58.74s` (`1.410 frame`, `20.87 MB`, `-13.9 LUFS`, QA Motion **82.2/100**, **90%** jendela bergerak, **6.32/16** sel koheren).
  - Otomatisasi 95%: Daily Quota Scheduler + Queue Cap + RAM Guard + folder harian `D:\ai-studio-hq\siap-upload\YYYY-MM-DD\` + auto-UTM & auto-ZIP saat Approve & Jadwalin + auto-ekspor Review Mingguan Cuan.
  - 8 skill animasi & realisme MIT GitHub terpasang untuk Tiara di `D:\ai-studio-hq\skills\animation-realism-selected\` (`threejs-lighting`, `threejs-materials`, `threejs-postprocessing`, `threejs-animation`, `cinematic-camera`, `blender-realistic-style`, `blender-camera-cinematography`, `blender-lighting-lookdev`).

## Keputusan Aktif
Lihat rincian di `docs/DECISIONS.md` (ADR-001 s.d. ADR-004).
