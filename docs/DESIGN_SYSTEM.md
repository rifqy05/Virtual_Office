# Design System AI Studio HQ (`docs/DESIGN_SYSTEM.md`)

Sistem desain ini membuang estetika "buatan AI" (gradien ungu-biru, neon glow menyeluruh, glassmorphism default, kartu identik dengan ikon emoji, dan badge pil di mana-mana) dan menggantinya dengan arsitektur editorial yang tegas, asimetris, dan punya karakter jelas per divisi.

## 1. Tipografi Self-Hosted (`public/fonts/`)
Seluruh font disimpan lokal sebagai `.woff2` di `public/fonts/` tanpa ketergantungan CDN Google Fonts. **Tidak menggunakan Inter, Roboto, atau Space Grotesk.**

| Keluarga Font | Peran | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Bricolage Grotesque** (`600`, `700`, `800`) | Display Shell, Ringkasan, Kantor, Animasi AI | Grotesk berkarakter dengan proporsi ekspresif dan kontras kuat pada judul besar; memberi identitas studio kreatif tanpa terasa seperti template SaaS generik. |
| **Fraunces** (`600`, `700`) | Display Editorial (Sosmed & Cuan Ledger) | Serif editorial berkarakter majalah cetak dan buku kas klasik; menciptakan kontras ukuran ekstrem antara tajuk utama dan teks isi. |
| **IBM Plex Sans** (`400`, `500`, `600`, `700`) | Teks isi seluruh dashboard & UI Cyber SOC | Humanist sans paling jernih pada ukuran kecil maupun padat data, mendukung angka tabular (`font-variant-numeric: tabular-nums`) secara alami. |
| **IBM Plex Mono** (`500`, `600`) | Monospace (CVSS, header HTTP, angka Rupiah, log, kode) | Presisi tinggi untuk inspektor keamanan, vektor CVSS, potongan Nginx, dan kolom buku kas yang sejajar vertikal. |

Aturan per divisi: maksimal **2 keluarga font + 1 mono**:
- **Ringkasan, Kantor, Animasi AI:** `Bricolage Grotesque` + `IBM Plex Sans` + `IBM Plex Mono`
- **Sosmed & Cuan:** `Fraunces` + `IBM Plex Sans` + `IBM Plex Mono`
- **Cyber SOC:** `IBM Plex Sans` + `IBM Plex Mono`

## 2. Token Warna per Divisi (Maksimal 5 Warna Inti + Lolos WCAG 2.1 AA)
Semua pasangan warna diverifikasi otomatis melalui `node --test tests/contrast.test.mjs` dengan rasio minimum **4.5:1** (normal text).

| Divisi | Karakter Visual | Latar (`bg`) | Permukaan (`surface`) | Teks Utama (`ink`) | Sekunder (`muted`) | Aksen (`accent`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Shell (Ringkasan & Kantor)** | Kertas arsitektural hangat | `#F4F0E8` | `#FDFBF7` | `#191714` (`15.7:1`) | `#595148` (`6.9:1`) | `#A83E1D` (`6.1:1`) |
| **Sosmed (`[data-division="sosmed"]`)** | Editorial majalah cetak, garis tipis tegas | `#F8F4EC` | `#FFFFFF` | `#161412` (`17.9:1`) | `#564F47` (`7.3:1`) | `#9E3519` (`6.6:1`) |
| **Animasi AI (`[data-division="animasi"]`)** | Ruang screening sinematik gelap terukur | `#111419` | `#191E26` | `#F2EFE9` (`14.5:1`) | `#A8B0BC` (`7.5:1`) | `#E59535` (`7.4:1`) |
| **Cyber SOC (`[data-division="cyber"]`)** | Konsol analis padat data, minim hiasan | `#0B1117` | `#121B24` | `#E8EEF2` (`15.2:1`) | `#96AAB9` (`7.2:1`) | `#2EC48E` (`8.2:1`) |
| **Cuan & Bisnis (`[data-division="cuan"]`)** | Buku kas bersih, garis horizontal, angka tabular | `#F6F7F4` | `#FFFFFF` | `#131B17` (`17.6:1`) | `#4E5E55` (`6.7:1`) | `#1A634A` (`7.2:1`) |

### Warna Semantik Terverifikasi
- **Mode Terang (`#FDFBF7`):** Ok `#1A634A`, Peringatan RAM < 25% `#8F5608`, Bahaya RAM < 12% / Error `#B42B24`, Info `#1D5B84`.
- **Mode Gelap (`#121B24`):** Ok `#2EC48E`, Peringatan `#F2B544`, Bahaya `#FF7A72`, Info `#67B8F7`.

## 3. Aturan Komposisi & Anti-AI
1. **Satu elemen dominan per layar:** Ringkasan menonjolkan Antrean Aksi ("Butuh Lu"), Animasi AI menonjolkan pemutar video 9:16 + contact sheet, Sosmed menonjolkan galeri & naskah editorial, Cyber SOC menonjolkan workspace Scope/Temuan/Audit padat data, Cuan menonjolkan tabel Buku Kas.
2. **Kontras skala ekstrem:** Tajuk halaman `28–34px` (`letter-spacing: -0.03em`) berbanding teks isi `13–14px` dan label metadata `11px uppercase`.
3. **Tanpa dekorasi berlebihan:** Hapus glassmorphism default (`backdrop-filter`), kurangi radius pil berlebihan menjadi garis tegas/radius terkendali (`4px–10px`), bedakan tegas tombol aksi utama (**solid**) vs toggle/aksi sekunder (**outline**).
4. **Angka tabular wajib:** Semua angka RAM, skor, CVSS, durasi, tanggal, dan Rupiah memakai `font-variant-numeric: tabular-nums`.
