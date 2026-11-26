# AI Studio HQ

Dashboard operasional lokal untuk **AI Studio HQ** (6 ruang kerja, 7 divisi, 10 agen AI, workspace data di `D:\ai-studio-hq`, aplikasi di `D:\ai-studio-hq-app`).

## Stack Teknis
- **Backend:** Node.js ESM + Express 4 + WebSocket (`ws`) + SQLite bawaan (`node:sqlite`)
- **Frontend:** Vanilla ES Modules (`public/js/*`), token desain CSS per divisi (`public/tokens.css`), font lokal self-hosted (`public/fonts/*.woff2`, tanpa Google Fonts CDN)
- **Motion & Carousel Renderer:** Chrome lokal (`playwright-core` / CDP) + `ffmpeg-static` + Python (`numpy`, `PIL`, `edge-tts`)
- **Pengujian:** `node --test` (unit test) + `playwright-core` (E2E & aksesibilitas) + QA video *coherent motion energy* anti-tipu

## Menjalankan Aplikasi
```powershell
cd D:\ai-studio-hq-app
npm start
```
Buka di browser: `http://127.0.0.1:4173`

> Catatan RAM (laptop 12 GB): semua proses berat (render video 1080×1920, capture Chrome, FFmpeg) berjalan berurutan dan mengecek sisa RAM bebas (`>= 900 MB` floor) dengan seluruh cache & temp diarahkan ke Drive `D:`.

## Verifikasi & QA
Jalankan seluruh gerbang kualitas dalam satu perintah:
```powershell
npm run verify
```
Perintah ini menjalankan secara berurutan:
1. Pemeriksaan sintaks seluruh berkas JS/ESM (`server/`, `public/js/`, `scripts/`)
2. Seluruh unit test (`npm test` / `node --test tests/*.test.mjs`)
3. Pengujian E2E, aksesibilitas, guardrail SOC, dan alur lintas divisi lewat Chrome lokal (`scripts/e2e-verify.mjs`)
4. QA video *coherent motion energy* anti-tipu pada 5 video preset prioritas (`npm run qa:video`)

Menguji satu file video secara langsung:
```powershell
npm run qa:video -- public\videos\nama-video.mp4
```

## Ruang Kerja & Fitur Utama
- **Ringkasan & Kantor:** Antrean aksi "Butuh Lu" dominan (urut prioritas P0→P3 lalu umur tertua, kelompok per divisi, aksi cepat Setujui/Revisi/Tolak), indikator RAM adaptif (amber <25%, merah <12%), umur heartbeat `Live`, serta Vila Isometrik + Masjid dengan mesin layout bubble anti-tabrakan (maks 3 bubble, deduplikasi, nameplate selalu di atas).
- **Animasi AI (Screening Room 9:16):** Motion Engine v2 deterministik `window.render(t)` 24 fps dengan 5 preset prioritas berbeda total (`flat-space-explainer`, `precise-mechanism`, `dark-keynote`, `iso-infographic`, dan `hardcore-info` Hybrid 3D Cutaway 3-layer parallax), contact sheet 1 fps, serta gate QA anti-tipu (downscale 160 px + Gaussian blur + grid 4×4 koherensi arah; video gagal otomatis masuk `perlu-render-ulang`).
- **Sosmed:** 8 arketipe slide berbeda, 3 seri visual kontras WCAG AA (`editorial-magazine`, `lab-notes-tech`, `mitos-fakta`), format Carousel 7 / Mini Carousel 4 / Single Image / Thread Teks, batas maskot Kiro maks 2/7 slide, **Stop-Slop Copy Linter**, serta **Kritikus Desain DOM Otomatis** dengan 1 pass auto-reflow.
- **Cyber SOC (Bug Bounty & Lab Notebook):** Scope Guard wajib aktif di sisi server tanpa opsi mematikan, Anti-SSRF dengan IP pinning & validasi ulang redirect, status `"tidak dapat dinilai"` untuk 403/429/WAF, log audit append-only (`data/soc-audit-log.jsonl`), inventaris aset, pipeline temuan (`draf` sampai `dibayar`), OWASP WSTG 10-item per target, kalkulator CVSS v3.1 (FIRST.org), template laporan 4 platform, log Lab/CTF, dan tombol **"Jadikan Konten"** yang otomatis menyamarkan target sebelum masuk antrean `butuh-lu`.
- **Cuan & Bisnis:** Buku Kas jujur (default Rp 0 tanpa data demo palsu; Mode Demo eksplisit dengan tombol 1-klik **Hapus Data Demo**), atribusi UTM per konten + impor CSV, katalog produk digital + impor CSV Gumroad/Lynk.id + unduh `.ZIP`, lead berbasis izin (tanpa cold-outreach dari scan), serta review mingguan deterministik berbasis aturan.

## Dokumentasi Lengkap
- [docs/AUDIT.md](docs/AUDIT.md): Temuan audit awal & pembersihan domain nyata
- [docs/SAFETY.md](docs/SAFETY.md): Arsitektur Scope Guard, Anti-SSRF, batas respons & log audit
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md): Token desain, font self-hosted, dan kontras WCAG AA
- [docs/MOTION_ENGINE.md](docs/MOTION_ENGINE.md): Engine virtual-time, 5 preset, QA anti-tipu, dan metrik sebelum/sesudah
- [docs/DECISIONS.md](docs/DECISIONS.md): Catatan keputusan arsitektur (ADR)
- [docs/CHANGELOG.md](docs/CHANGELOG.md): Rangkuman perubahan per fase
- [docs/PROGRESS.md](docs/PROGRESS.md): Status penyelesaian tiap fase
- `docs/before/` & `docs/after/`: 12 pasang screenshot perbandingan (6 tab × 1440×900 & 390×844)
