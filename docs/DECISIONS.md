# Catatan Keputusan Arsitektur (`docs/DECISIONS.md`)

## ADR-001: Pertahankan Stack Express + Vanilla ES Modules (Tanpa Vite)
- **Konteks:** Spesifikasi awal menyebut Vite, namun repo aktual di `D:\ai-studio-hq-app` berjalan murni dengan Node.js ESM + Express 4 + WebSocket (`ws`) melayani `public/`. Mesin target hanya memiliki RAM 12 GB dengan sisa bebas sering 1.5–2.2 GB.
- **Keputusan:** Pertahankan Express + Vanilla ES Modules, pakai `node --test` untuk unit test, `playwright-core` menunjuk Chrome sistem (`C:\Program Files\Google\Chrome\Application\chrome.exe`) untuk e2e & visual capture, serta font self-host di `public/fonts/`.
- **Alasan:** Hemat ~300–500 MB RAM dan ~400 MB disk Drive C:, zero build friction, dan lebih stabil saat proses berat (render frame + ffmpeg) berjalan.

## ADR-002: Transport HTTP Pasif Menggunakan `node:http` / `node:https` dengan Pinned IP
- **Konteks:** `fetch()` bawaan Node (Undici) tidak menyediakan cara sederhana untuk mengunci IP hasil DNS lookup dan memeriksa ulang setiap hop redirect terhadap Scope Guard & Anti-SSRF.
- **Keputusan:** Bangun `server/safeHttpClient.mjs` berbasis `node:http` dan `node:https` dengan `lookup` kustom yang langsung mengembalikan `pinnedIp` tervalidasi, `servername` SNI eksplisit, penanganan redirect manual (maks 3 hop dengan re-validasi Scope + DNS), dan batas ukuran stream 512 KB.
- **Alasan:** Menutup celah DNS rebinding, redirect-to-localhost/metadata SSRF, dan memory exhaustion secara deterministik dan mudah diuji dengan stub unit test.

## ADR-003: Urutan Eksekusi Fase 0.5 (Guardrail) Sebelum Fase 1
- **Konteks:** Adendum menetapkan perbaikan keamanan & guardrail Cyber SOC sebagai fondasi sebelum overhaul UI dan fitur lainnya.
- **Keputusan:** Selesaikan Fase 0.5 penuh (kode guardrail, migrasi pembersihan domain nyata, `docs/SAFETY.md`, unit test serangan SSRF/redirect/scope/WAF) hingga 100% hijau dan di-commit di branch `overhaul` sebelum mengambil baseline screenshot & mengerjakan Fase 1.

## ADR-004: Hapus Alur Cold-Outreach Otomatis dari Hasil Scan
- **Konteks:** Sebelumnya `headerScanner.mjs` otomatis menghasilkan draf pesan WA *cold outreach* setiap kali memindai situs.
- **Keputusan:** Hapus generator cold-outreach otomatis dari hasil scan pasif; seluruh komunikasi outreach klien dipindahkan ke alur lead berbasis izin di Fase 6.
- **Alasan:** Menjaga etika riset keamanan dan kepatuhan program bug bounty/VDP.
