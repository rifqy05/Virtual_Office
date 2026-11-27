# Changelog Overhaul AI Studio HQ (`branch: overhaul`)

## Upgrade Video 60 Detik (1 Menit), Otomatisasi 95% & 8 Skill Realisme GitHub MIT
- Menambahkan pemilih target durasi **30 detik vs 60 detik (1 Menit)** pada Motion Engine v2 (`server/motionEngine.mjs`, `server/opuscarEngine.mjs`, `public/js/hitl.js`): expander naskah VO 4 babak (~150-165 kata / 7 scene), pembukaan batas beat ke 18-24 potongan ritmis dengan normalisasi tahap visual proporsional (`normalizedStage6`), lapisan vignette optik kamera non-neon, dan bukti render nyata 60s (`58.74s`, `1.410 frame @ 24fps`, `20.87 MB`, `-13.9 LUFS`, lulus anti-cheat QA **82.2/100 / 90% jendela bergerak / 6.32/16 sel**).
- Membangun **Otomatisasi 95% End-to-End** (`server/productionOrchestrator.mjs`, `server/autopilot.mjs`, `server/index.mjs`): rantai penuh Riset -> Skor Nadia -> Video 60d/30d -> QA Motion -> Repurpose 4 frame MP4 -> 3 Hook A/B/C -> Render 7 PNG + Audit Kritikus Desain -> Catat UTM Tab Cuan -> Ekspor `.ZIP` Video & Carousel ke `D:\ai-studio-hq\siap-upload\YYYY-MM-DD\`, berhenti rapi di antrean `butuh-lu`.
- Mengganti timer 60 menit dengan **Daily Quota Scheduler** persisten (`data/autopilot-config.json`: kuota harian, jam jalan WIB, batas antrean `Butuh Lu`, RAM guard >= 1.1 GB, ekspor Review Mingguan Cuan otomatis tiap Senin, serta auto-UTM & auto-ekspor `.ZIP` saat klik Approve & Jadwalin).
- Mengkurasi dan memasang **8 skill animasi & realisme MIT dari GitHub** di `D:\ai-studio-hq\skills\animation-realism-selected\` (`CloudAI-X/threejs-skills`, `liamrjohnston/remotion-motion-graphics-skill`, `arjun988/blender-skills`) terdaftar pada `server/skillRegistry.mjs` untuk Tiara (`ai-animator`).

## Upgrade Sosmed Content Studio v2 (Visual Media, Repurpose MP4, Hook A/B/C, Preview IG/Thread)
- Merombak `server/carouselRenderer.mjs` agar 3 seri visual punya **3 arsitektur cover berbeda struktur** (`editorial-magazine` dengan hero media/peta edisi, `lab-notes-tech` dengan trace arsitektur mekanisme gelap, `mitos-fakta` dengan split 50/50 krem-hijau penuh), menghapus seluruh kebocoran label internal (`COVER`, `BIG-STAT`, `EDITORIAL-MAGAZINE`, dll.) dari PNG siap upload, serta menambah dukungan gambar nyata (`imageUrl`), grafik batang proporsi SVG pada `big-stat`, perbandingan 2 kolom side-by-side pada `before-after`, dan panah diagram vektor pada `flow-diagram`.
- Membangun `server/sosmedStudio.mjs` & endpoint baru (`POST /api/sosmed/compose`, `POST /api/sosmed/repurpose/:animId`, `POST /api/items/:id/select-hook`, `POST/DELETE /api/items/:id/slide-media/:slideIndex`): form **Buat Konten Baru** dengan **3 variasi Hook A/B/C**, **Repurpose 1-Klik dari video Animasi AI** yang mengekstrak 4 frame MP4 asli via `ffmpeg-static`, unggah gambar per slide, paket copy multi-platform (`IG/TikTok`, `Thread X/Threads`, `LinkedIn`), dan tautan UTM langsung ke Tab Cuan.
- Menambahkan `public/js/sosmedStudio.js`: panel Content Studio di Tab Sosmed, pemilih Hook A/B/C interaktif, preview **Grid / Swipe IG 4:5 / Crop Profil IG 1:1 / Kartu Thread X** dengan penghitung 280 karakter, tombol **Unduh Paket Sosmed (.ZIP)**, serta upgrade editor inline slide (pilih arketipe, data khusus, dan unggah gambar per slide).
- Membersihkan sisa em dash pada label UI (`officeEngine.js`, `app.js`) dan data lama (`hq-state.json`, `bugbounty-workspace.json`).

## Fase 7: Integrasi, Verifikasi (`npm run verify`) & Dokumentasi
- Menambahkan skrip verifikasi terpadu `npm run verify` (`scripts/verify-all.mjs`): syntax check semua berkas JS/ESM, seluruh unit test (`node --test`), E2E + aksesibilitas + alur lintas divisi Playwright (`scripts/e2e-verify.mjs`), serta QA video anti-tipu 5 preset (`npm run qa:video`).
- Menambahkan `DELETE /api/items/:id` untuk manajemen/pembersihan item yang rapi serta sinkronisasi `document.documentElement.dataset.division` agar latar halaman gelap penuh di divisi Animasi & Cyber SOC.
- Mengambil 12 screenshot akhir (`6 tab × 1440×900 & 390×844`) di `docs/after/` sebagai pembanding langsung `docs/before/`.
- Menyelesaikan dokumentasi `README.md`, `docs/CHANGELOG.md`, dan `docs/PROGRESS.md`.

## Fase 6: Cuan & Bisnis (Buku Kas Jujur, Atribusi UTM, Lead Berbasis Izin)
- Membangun `server/ledgerStore.mjs` (`data/cuan-ledger.json`) dengan migrasi bersih tanpa angka demo palsu (default Rp 0, `DATA NYATA (NON-DEMO)`), tombol eksplisit Mode Demo bertanda `[DEMO]`, dan tombol 1-klik **Hapus Data Demo**.
- Menambahkan pembukuan pemasukan/pengeluaran per kategori, saldo bersih, target bulanan + progress bar, atribusi UTM + impor CSV performa, impor CSV penjualan Gumroad & Lynk.id dengan deduplikasi `order_id`, lead berbasis izin (draf balasan mati jika tanpa izin/kontak masuk), dan review mingguan deterministik berbasis aturan.
- Menghapus widget scan domain dari tab Cuan.

## Fase 5: Cyber SOC (Bug Bounty & Lab Notebook)
- Membangun `server/socNotebook.mjs` dengan migrasi bersih `data/bugbounty-workspace.json`: Program, Aset, Temuan (8 status `draf -> dibayar` + timeline + CVSS v3.1 + jam & payout), Catatan Recon, Log Lab/CTF, dan OWASP WSTG 10-item per target dengan progress bar.
- Menambahkan template laporan Markdown untuk 4 platform (`YesWeHack`, `HackerOne`, `Bugcrowd`, `Program Sendiri`) dan penampil Live Audit Log server.
- Menambahkan jembatan **"Jadikan Konten"** yang otomatis menyamarkan nama target, program, domain, URL, IP, dan email kecuali temuan berstatus `diterima`/`dibayar` dan `disclosureAllowed === true`; selalu masuk `butuh-lu`.

## Fase 4: Sosmed (8 Arketipe, 3 Seri Visual, Stop-Slop Linter, Kritikus Desain)
- Merombak `server/carouselRenderer.mjs` menjadi 8 arketipe berbeda nyata (`cover`, `big-stat`, `before-after`, `flow-diagram`, `terminal-code`, `finding-quote`, `checklist`, `cta`) dengan aturan anti-repetisi dan batas Kiro maks 2/7 slide.
- Menyediakan 3 seri visual berbeda total (`editorial-magazine`, `lab-notes-tech`, `mitos-fakta`) yang lolos WCAG AA, plus format Carousel 7 / Mini Carousel 4 / Single Image / Thread Teks.
- Membangun **Stop-Slop Copy Linter** (`server/copyLinter.mjs`) dan **Kritikus Desain DOM Otomatis** (`server/designCritic.mjs`) dengan 1 pass auto-reflow.

## Fase 3: Animasi AI (Motion Engine v2 & Anti-Cheat Motion QA)
- Membangun `server/motionEngine.mjs` & `server/motionPresets.mjs`: virtual-time `window.render(t)` 24 fps, spring physics, cubic-bezier, squash & stretch, path drawing, shape morphing, 2.5D camera rig, selective 3-subframe motion blur, caption <= 6 kata, dan seamless loop.
- Menyediakan 5 preset prioritas berbeda total (hanya 1 dari 5 = `hardcore-info` Hybrid 3D Cutaway dengan pemisahan 3 layer nyata `scripts/split_depth_layers.py` + overlay terkunci ruang kamera).
- Membangun gate QA anti-tipu `scripts/motion_energy_qa.py` (`npm run qa:video`, 160 px + Gaussian blur + grid 4×4 koherensi arah) teruji 3 fixture; seluruh 5 video baru lulus QA (skor 69.9–81.0/100 dibanding video lama 2.0–20.0/100) beserta contact sheet 1 fps.

## Fase 2: Ringkasan & Kantor
- Membangun mesin layout speech bubble anti-tabrakan (`public/js/bubbleLayout.js`: maks 3 bubble, deduplikasi, nameplate `z-index: 90` selalu di atas bubble, clamp 2 baris + ellipsis).
- Menjadikan Antrean Aksi "Butuh Lu" (`public/js/queueHelpers.js`) dominan di Ringkasan (urut P0→P3 lalu umur tertua, kelompok per divisi, thumbnail, durasi, tombol Setujui/Revisi/Tolak).
- Menambahkan indikator RAM adaptif (<25% amber, <12% merah), umur heartbeat `Live`, subjudul selaras (`6 Ruang Kerja • 7 Divisi • 10 Agen`), nama `Vila Isometrik + Masjid`, dan switch outline `Live Backend`.

## Fase 1: Fondasi Desain
- Menangkap 12 screenshot baseline di `docs/before/`.
- Mengganti CDN Google Fonts dengan 12 berkas `.woff2` lokal di `public/fonts/` (`Fraunces`, `Bricolage Grotesque`, `IBM Plex Sans`, `IBM Plex Mono`).
- Membangun `server/designTokens.mjs`, `public/tokens.css`, `docs/DESIGN_SYSTEM.md`, dan tes kontras WCAG 2.1 AA otomatis (`tests/contrast.test.mjs`).

## Fase 0.5: Guardrail Keamanan & Pembersihan Domain Nyata
- Membangun `server/safeHttpClient.mjs`: Anti-SSRF menyeluruh (IPv4/IPv6 privat, loopback, link-local, metadata, IP pinning anti DNS rebinding, validasi ulang redirect maks 3 hop, batas 512 KB, timeout 8 detik).
- Mengunci Scope Guard wajib aktif di sisi server tanpa opsi mematikan, dukungan catatan Izin Tertulis Pemilik, penolakan `noAutomation`, rate limit per host, status `"tidak dapat dinilai"` untuk 403/429/WAF, dan log audit append-only `data/soc-audit-log.jsonl`.
- Grep penuh repo + migrasi sekali jalan `server/migrations/cleanupRealDomains.mjs` + penghapusan nilai default domain di input Cuan & Cyber SOC.
