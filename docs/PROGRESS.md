# Progress Overhaul AI Studio HQ (`docs/PROGRESS.md`)

- **Branch:** `overhaul`
- **Terakhir Diperbarui:** 2026-11-26

## Status Fase
- [x] **Audit Awal (`docs/AUDIT.md`, `docs/DECISIONS.md`)** — Selesai.
- [x] **Fase 0.5: Guardrail Keamanan & Pembersihan Domain Nyata (`docs/SAFETY.md`)** — Selesai & 16/16 tes hijau.
  - Seluruh request audit keluar dipusatkan di `server/safeHttpClient.mjs` berbasis `node:http`/`node:https` dengan IP pinning (anti DNS rebinding), validasi Scope Guard wajib aktif di sisi server (tanpa opsi mematikan), dukungan catatan Izin Tertulis Pemilik (`authorizedPermissions`), redirect manual maks 3 hop (validasi ulang scope & anti-SSRF per hop), batas respons 512 KB, rate limit per host, deteksi 403/429/WAF/Challenge -> status `"tidak dapat dinilai"` (`grade: null, score: null`), serta log audit append-only `data/soc-audit-log.jsonl`.
  - Grep penuh `D:\ai-studio-hq` & `D:\ai-studio-hq-app` (teks + SQLite + PDF): 0 kecocokan `dana.id` / `webdev.dana.id`; 0 kunci storage klien. Migrasi sekali jalan `server/migrations/cleanupRealDomains.mjs` + pembersih storage klien tetap dipasang & lulus unit test. Nilai default domain di input tab Cuan & Cyber SOC dihapus.
  - Bukti tes: `node --test tests/guardrail.test.mjs tests/gate1.test.mjs tests/gate2.test.mjs tests/gate3.test.mjs` -> **16 pass, 0 fail** (748 ms).
- [ ] **Fase 1: Fondasi Desain** — Berikutnya (ambil screenshot `docs/before/` di `1440x900` & `390x844`, self-host font di `public/fonts/`, design tokens per divisi di `docs/DESIGN_SYSTEM.md`, tes otomatis WCAG AA).
- [ ] **Fase 2: Ringkasan & Kantor** — Menunggu Fase 1.
- [ ] **Fase 3: Animasi AI + Motion Engine + `npm run qa:video`** — Menunggu Fase 2.
- [ ] **Fase 4: Sosmed (8 Arketipe, 3 Seri, Stop-Slop Linter, Kritikus Desain)** — Menunggu Fase 3.
- [ ] **Fase 5: Cyber SOC (Bug Bounty & Lab Notebook penuh)** — Menunggu Fase 4.
- [ ] **Fase 6: Cuan & Bisnis (Buku Kas Jujur, Atribusi UTM, Lead Berbasis Izin)** — Menunggu Fase 5.
- [ ] **Fase 7: Integrasi, `npm run verify`, Dokumentasi & Laporan Akhir** — Menunggu Fase 6.

## Keputusan Aktif
Lihat rincian di `docs/DECISIONS.md` (ADR-001 s.d. ADR-004).
