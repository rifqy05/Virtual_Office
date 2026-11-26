# Audit Menyeluruh AI Studio HQ (Baseline Sebelum Overhaul)

- **Tanggal Audit:** 2026-11-26
- **Branch Kerja:** `overhaul`
- **Lokasi App:** `D:\ai-studio-hq-app`
- **Lokasi Workspace:** `D:\ai-studio-hq`
- **Lingkungan Mesin:** Windows, total RAM 12 GB (~11.996 MB), sisa RAM bebas saat audit **1.948 MB (~1,9 GB)**.

---

## 1. Inventaris Arsitektur Aktual
- **Stack aktual:** Node.js ESM + **Express 4** + **WebSocket (`ws`)** di `127.0.0.1:4173` melayani HTML/CSS/Vanilla ES Modules langsung dari `public/`. **Tidak ada Vite (`vite.config.*` tidak ada).**
- **Penyimpanan:**
  - `data/hq-state.json` (255 KB): antrean HITL, kalender 7 hari, log aktivitas.
  - `data/hq-runtime.sqlite` (+ WAL): persistent job queue, handoffs, knowledge base.
  - `data/bugbounty-workspace.json`: program & checklist Cyber SOC.
  - `data/crm-clients.json`: data demo CRM & produk digital.
  - `data/office-layout.json`: tema kantor aktif & prop kustom.
- **Dependencies:** `express`, `ws`, `ffmpeg-static`, `three` (87 paket di `node_modules`). Tes bawaan memakai `node --test` (`tests/gate1..3.test.mjs`, 9 tes lulus).
- **Font saat ini:** `public/index.html` masih mengambil Google Fonts eksternal (`Plus Jakarta Sans` & `JetBrains Mono`) — belum self-hosted di `public/fonts/`.

---

## 2. Audit Keamanan, Outbound Request & Pembersihan Domain Nyata

### 2.1 Peta Seluruh Outbound HTTP Request di Server & Browser
- **Browser (`public/js/`):** 0 panggilan `fetch` ke target eksternal. Semua audit keamanan keluar melalui backend Express (`POST /api/tools/check-headers` dan `POST /api/soc/passive-inspect`).
- **Server (`server/`):**
  1. `server/headerScanner.mjs:115` — memakai `fetch(url, { redirect: 'follow' })`. **Temuan Kritis:**
     - `redirect: 'follow'` tidak memvalidasi ulang IP pada hop redirect (rentan SSRF via `302 -> http://127.0.0.1` atau `169.254.169.254`).
     - Tidak mengunci (pin) IP hasil `dns.lookup` ke socket koneksi (celah DNS rebinding).
     - Tidak ada batas ukuran body respons.
     - Tidak ada deteksi `403`, `429`, WAF, atau challenge — situs yang membalas `403` tetap diberi skor `F (0/100)` yang menyesatkan.
     - Tidak menegakkan Scope Guard.
  2. `server/bugBountyToolkit.mjs:335 & 387` — **Temuan Kritis:**
     - Menyediakan flag `enforceScope` yang dapat dimatikan klien (`enforceScope: false`).
     - Mengirim request ganda ke host yang sama (GET di `headerScanner` + GET kedua + `/robots.txt` + `/.well-known/security.txt`) tanpa rate limit per host.
     - Tidak mencatat log audit append-only untuk setiap percobaan request.
     - Tidak mendukung catatan izin tertulis pemilik (`written permission`) sebagai syarat eksplisit non-program.
  3. `server/researchPipeline.mjs:163` — fetch publik terbatas ke API Wikipedia & OpenAlex untuk riset pengetahuan umum.
  4. `server/exportPackager.mjs:138` & `server/opuscarEngine.mjs:344` — komunikasi lokal Chrome CDP (`127.0.0.1`) untuk render PDF/frame video.

### 2.2 Grep `webdev.dana.id` & Pemeriksaan Client Storage
- **Grep penuh seluruh `D:\ai-studio-hq-app` dan `D:\ai-studio-hq`** (termasuk teks, JSON, log, markdown, renders, serta pencarian biner di `.sqlite` & `.pdf`, mengecualikan `node_modules` & `.git`): **0 kecocokan** untuk `dana.id` / `webdev.dana.id`.
- **Pemeriksaan `localStorage`, `sessionStorage`, `indexedDB`** di seluruh `public/js/`: **0 penggunaan saat ini**.
- **Celah yang tetap harus ditutup:** Input domain di tab Cuan & Cyber SOC saat ini masih mengisi ulang `value="${r?.hostname}"`, dan belum ada mekanisme migrasi sekali jalan (server + klien) untuk menyapu data sampel/audit lama bila domain nyata pernah masuk cache/storage.

---

## 3. Audit Kualitas Produk & UI per Divisi (Temuan Pemilik + Inspeksi Kode)

| Area | Kondisi Sekarang | Masalah Inti yang Harus Dibongkar |
| :--- | :--- | :--- |
| **Fondasi Desain (`styles.css`, `index.html`)** | Satu palet krem + aksen terakota/emerald yang seragam di semua tab; Google Fonts CDN; badge pil di mana-mana. | Belum ada sistem token per karakter divisi (Sosmed editorial, Animasi sinematik, Cyber SOC analis padat data, Cuan buku kas tabular), belum self-host font, belum ada tes kontras WCAG AA otomatis. |
| **Ringkasan & Kantor (`app.js`, `office.js`, `officeEngine.js`)** | Peta kantor dominan di Ringkasan; bubble muncul bebas tanpa collision box; RAM tampil netral; badge tab/Meja/Live tanpa konteks; nama "Pixel Villa" tidak cocok dengan gaya ilustrasi; tombol `SIMULATION` dan CTA sama-sama solid kuat. | Bubble menumpuk dan menutupi nameplate; teks bubble terpotong tanpa ellipsis; pesan duplikat; label zona menimpa bubble; antrean "Butuh Lu" tidak terurut umur/prioritas & tanpa aksi cepat langsung di kartu; "7 Divisi" tidak selaras dengan 6 tab. |
| **Animasi AI (`opuscarEngine.mjs`)** | Render 24 fps deterministik via Chrome CDP + FFmpeg, namun sebagian besar video berupa slide info atau zoom pelan satu gambar statis. | Belum ada mesin mekanisme gerak sungguhan (molekul bertemu, gear berputar mengikuti kamera, parallax 3 layer, spring easing, sub-frame motion blur terbatas), belum ada gate otomatis `npm run qa:video` (motion energy grid 4x4 anti-tipu + optical flow/block tracking + contact sheet 1 fps). |
| **Sosmed (`carouselRenderer.mjs`)** | 1 layout dominan yang diulang lintas slide; Kiro tampil berulang di pose sama; teks kadang >35 kata & copy masih memuat pola klise AI (em dash `—`, "bukan X, tapi Y"). | Butuh minimal 8 arketipe slide, 3 seri visual berbeda nyata, batasan Kiro maks 2/7 slide, aturan font HP (`>=72px` judul, `>=36px` isi, `>=28px` kode), Stop-Slop Copy Linter, dan Kritikus Desain otomatis + 1x re-render. |
| **Cyber SOC (`bugBountyToolkit.mjs`, `cyberSoc.js`)** | Baru berisi scanner header pasif + kalkulator CVSS + checklist generik 6 poin; masih menghasilkan draf cold-outreach otomatis. | Butuh transformasi penuh ke **Bug Bounty & Lab Notebook** nyata (Program, Aset, Temuan, Recon Notes, Lab/CTF Log, Waktu & Payout, template YesWeHack/H1/Bugcrowd, OWASP WSTG per target, tombol "Jadikan Konten" tersanitasi). |
| **Cuan & Bisnis (`crmStore.mjs`, `crmPanel.js`)** | Menampilkan data demo palsu (`Rp2.450.000` Klinik/Roastery) tanpa label Mode Demo jelas; alur cold-outreach otomatis dari hasil scan. | Harus diganti **Buku Kas Jujur** (pemasukan/pengeluaran/saldo/target tabular IDR, state kosong nyata + Mode Demo eksplisit bisa dihapus 1 klik), **Atribusi UTM Konten**, funnel produk + impor CSV Gumroad/Lynk.id, **Lead berbasis izin**, dan review mingguan berbasis aturan (tanpa LLM). |
