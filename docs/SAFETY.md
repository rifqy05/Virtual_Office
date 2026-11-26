# Keamanan & Guardrail Cyber SOC (`docs/SAFETY.md`)

Dokumen ini menetapkan batas keamanan wajib untuk seluruh fitur inspeksi pasif dan alur kerja Bug Bounty di AI Studio HQ.

## 1. Titik Keluar Request Audit
- **Seluruh request audit keamanan keluar dari sisi server Express** (`D:\ai-studio-hq-app\server\safeHttpClient.mjs`, dipanggil oleh `server/headerScanner.mjs` dan `server/bugBountyToolkit.mjs`).
- Browser klien (`public/js/*`) **tidak pernah** menghubungi host target secara langsung. Semua permintaan melewati endpoint lokal `POST /api/soc/passive-inspect` dan `POST /api/tools/check-headers` sehingga seluruh guardrail ditegakkan 100% di sisi server dan tidak dapat dilewati oleh manipulasi UI/klien.

## 2. Scope Guard Wajib Aktif (Server-Side, Tidak Bisa Dimatikan)
- Tidak ada flag, toggle UI, atau parameter API yang dapat mematikan Scope Guard (parameter seperti `enforceScope: false` diabaikan).
- Suatu host hanya diizinkan diaudit pasif jika memenuhi **salah satu** syarat berikut:
  1. Cocok dengan aturan `inScope` (domain persis atau wildcard `*.domain.tld`) pada **Program aktif**, **tidak** cocok dengan aturan `outOfScope` (Out-of-Scope selalu menang atas In-Scope), dan program **tidak** menandai larangan otomatisasi (`noAutomation: true`); **ATAU**
  2. Terdaftar pada catatan **Izin Tertulis Pemilik** (`authorizedPermissions`) yang lengkap memuat `domain`, `ownerName`, `grantedDate` (tanggal izin), dan `evidenceRef` (bukti izin).
- Host di luar keduanya langsung ditolak (`HTTP 403`) sebelum DNS di-resolve atau koneksi dibuka.

## 3. Proteksi Anti-SSRF & DNS Rebinding
1. **Skema & Hostname:** Hanya mengizinkan `http:` dan `https:`. Menolak kredensial dalam URL (`user:pass@host`), `localhost`, `*.local`, `*.internal`, serta IP literal privat.
2. **Validasi DNS Sebelum Koneksi + Pinning IP:** Hostname di-resolve lewat `dns.lookup(..., { all: true })`. Jika **satu saja** alamat IP yang dikembalikan termasuk jaringan terlarang, request ditolak. Koneksi `node:http`/`node:https` kemudian menggunakan fungsi `lookup` kustom yang **mengunci koneksi ke IP publik yang sudah tervalidasi** (dengan `servername` SNI yang benar), menutup celah *DNS rebinding*.
3. **Rentang IP Terlarang:**
   - IPv4: `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10` (CGNAT), `127.0.0.0/8` (loopback), `169.254.0.0/16` (link-local & metadata cloud AWS/GCP/Azure), `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `224.0.0.0/4` ke atas (multicast/reserved).
   - IPv6: `::`, `::1`, `fc00::/7` (ULA), `fe80::/10` (link-local), `ff00::/8` (multicast), `2001:db8::/32`, `64:ff9b::/96` (NAT64), serta alamat IPv4-mapped `::ffff:x.x.x.x` (didekode dan diperiksa terhadap aturan IPv4).
4. **Redirect Manual Terbatas:** Redirect tidak pernah diikuti otomatis (`redirect` ditangani manual, maksimal **3 hop**). Setiap hop tujuan menjalani ulang pemeriksaan skema, **Scope Guard**, dan **DNS + Anti-SSRF**.
5. **Batas Ukuran & Waktu:** Body respons dibatasi maksimal **512 KB** (stream langsung dihentikan bila melebihi batas) dengan timeout **8 detik**.

## 4. Perilaku Pasif & Rate Limit
- Hanya melakukan **1 request HTTP GET pasif** setara browser biasa per inspeksi (ditambah query DNS TXT publik pasif untuk SPF/DMARC bila diminta). **Tidak ada fuzzing, brute force, directory enumeration, atau pengiriman payload eksploitasi.**
- Rate limit per host ditegakkan di server (minimal jeda **15 detik** per host, atau mengikuti `rateLimitSec` program jika lebih ketat).

## 5. Penanganan 403, 429, WAF & Challenge
- Respons HTTP `403`, `429`, `503` berisi halaman tantangan, atau tanda tangan WAF/Challenge (Cloudflare `cf-mitigated` / *"Just a moment"*, Akamai, Imperva/Incapsula, DataDome, PerimeterX, Sucuri, CAPTCHA) **tidak pernah dinilai dengan huruf A–F**.
- Sistem mengembalikan `assessable: false`, `assessmentStatus: "tidak dapat dinilai"`, `grade: null`, `score: null`, beserta alasan teknisnya agar tidak menghasilkan skor `F` yang menyesatkan.

## 6. Log Audit Append-Only & Sanitasi Data Nyata
- Setiap percobaan inspeksi (baik `ALLOWED` maupun `DENIED`) dicatat ke `D:\ai-studio-hq-app\data\soc-audit-log.jsonl` memuat waktu ISO-8601, endpoint, host target, IP hasil resolve, keputusan, alasan scope/SSRF, status HTTP, dan status penilaian.
- Seed, fixture, dan data sampel hanya boleh memakai domain dokumentasi RFC 2606 (`example.com`, `example.org`, `*.example.com`) atau domain lab milik sendiri. Migrasi sekali jalan `server/migrations/cleanupRealDomains.mjs` membersihkan sisa domain nyata dari file lama/storage tanpa menghapus data sah.
