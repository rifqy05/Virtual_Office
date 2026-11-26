# Motion Engine v2 & Anti-Cheat Video QA (`docs/MOTION_ENGINE.md`)

Dokumen ini menjelaskan arsitektur engine animasi deterministik AI Studio HQ (Fase 3), 5 preset gaya prioritas, dan metodologi QA *coherent motion energy* anti-tipu.

## 1. Masalah Inti Sebelum Overhaul
Audit video lama menggunakan gate *coherent motion energy* membuktikan diagnosis pemilik: seluruh 5 video lama hanya bergerak pada **0,8% sampai 19,4%** jendela 0,6 detik (rata-rata hanya **0,48–2,13 sel** dari grid 4×4 yang bergerak koheren), sehingga terasa seperti slideshow statis yang ditempeli teks.

## 2. Arsitektur Virtual-Time Deterministik (`server/motionEngine.mjs`)
- **Kontrak Waktu Virtual:** Seluruh frame dirender dari `t = frame / 24` lewat `window.render(t)` di Chrome headless (CDP) ke pipa `ffmpeg-static` (`1080×1920`, `24 fps`, `yuv420p`). Engine tidak bergantung pada `requestAnimationFrame` real-time.
- **Font Self-Hosted:** Film server lokal (`/@fonts/*.woff2`) menyajikan `Bricolage Grotesque`, `Fraunces`, `IBM Plex Sans`, dan `IBM Plex Mono` secara luring dan deterministik.
- **Primitif Animasi & Prinsip Gerak:**
  - **Spring Physics (`springVal`)** dan **Cubic-Bezier (`cubicBezier`)** dengan *anticipation*, *overshoot*, *follow-through*, dan *volume-preserving squash & stretch* (`squashStretch`). Linear hanya dipakai untuk loop mekanis kontinu.
  - **Camera Rig 2.5D (`computeCamera`, `applyCameraLayer`):** Pan, zoom, dolly, rotasi roll halus, dan multi-layer parallax (`depth 0.35 / 1.0 / 1.32`).
  - **Vector & Kinetic Primitives:** Aset vektor konsisten satu gaya stroke (`lineJoin='round'`, `lineCap='round'`), *path drawing* progresif (`drawAnimatedPath`), *shape morphing* (`morphPoints`), partikel PRNG deterministik (`mulberry32`), tipografi kinetik maksimal **6 kata per caption** (`clampCaptionSixWords`), dan counter angka dinamis.
  - **Transisi & Motion Blur Hemat RAM:** Mendukung *zoom-through*, *match-cut* (iris sentral pada poros mekanisme), *directional wipe*, dan *cutaway-wipe*. Pada frame transisi cepat (`localSec < 0.30s`) dan hook awal (`t < 0.45s`), engine mengakumulasi 3 sub-frame virtual pada offscreen canvas tanpa menambah tangkapan Chrome atau penggunaan RAM.
  - **Ritme & Seamless Loop:** Timeline VO dipecah otomatis menjadi beat **2,5–3,8 detik** yang makin rapat menuju akhir (`buildRhythmicBeats`), dan 0,65 detik terakhir mengembalikan pose kamera menuju frame `t = 0`.
- **Audio & Mastering (`scripts/opuscar_mix.py`, `twoPassLoudnormMux`):** VO Neural Indonesia (`edge-tts`), foley prosedural sinkron `window.EV` (`whoosh`, `cut`, `snap`, `click`, `crystal`, `splash`, `thump`, `ding`, `silence`), musik skor otomatis ducking, dan mastering two-pass EBU R128 **-14 ± 1 LUFS** dengan True Peak **<= -1.0 dBTP**.

## 3. Lima Preset Gaya Prioritas (`server/motionPresets.mjs`)
Setiap preset memakai maksimal **5 warna inti** dengan aturan kamera, easing, transisi, dan koreografi mekanisme sendiri (bukan sekadar ganti warna):

| Preset | Karakter Visual | Transisi & Easing | Koreografi Mekanisme | Mode Hybrid 3D |
|---|---|---|---|---|
| `flat-space-explainer` | Sains editorial laut dalam (`#09131F`, `#28C9DE`, `#EFA93B`) | `zoom-through`, `spring-elastic` | Ikan pemancing berenang → zoom fotopor → Luciferin melengkung masuk rahang Luciferase (squash-stretch) → O2 menempel → gelombang foton 470 nm → counter 98% vs 10% | Tidak (Vektor 2.5D) |
| `precise-mechanism` | Blueprint vellum horologi (`#F4EFE4`, `#C05524`, `#246A84`) | `match-cut`, `mechanical-detent` | 5 roda gigi perunggu bertaut + piston engkol bolak-balik + lengan slot episiklik + cincin zodiak Saros 223 bulan berputar + rel kaliper vernier | Tidak (Vektor 2.5D) |
| `dark-keynote` | Analis jaringan CyberByte ID (`#0A0F14`, `#2EC48E`, `#E25555`) | `wipe`, `keynote-snap` | Paket HTTP melintas → Rogue Wi-Fi mencegat & mencuri cookie → 0,1 detik → injeksi header HSTS → perisai TLS morphing memantulkan serangan + waterfall paket | Tidak (Vektor 2.5D) |
| `iso-infographic` | Potongan geologi 30 derajat (`#F5EDE0`, `#1E7E8F`, `#C55129`) | `cutaway-wipe`, `follow-through` | Hujan mengisi sumur induk gunung → aliran gravitasi bawah tanah → cerobong konveksi udara → perbandingan penguapan 20% vs 95% → oasis mekar | Tidak (Vektor 2.5D) |
| `hardcore-info` | Hybrid 3D Cutaway Chinampa (`#0B1418`, `#34B383`, `#E59535`) | `cutaway-wipe`, `cinematic-dolly` | Pemecahan plate 3 layer nyata (`scripts/split_depth_layers.py`: latar 0.35x, tengah 1.0x, depan 1.32x) + overlay arus kanal & nutrisi akar willow yang dikunci ke ruang kamera (bukan ditempel ke layar). Jika plate gagal dipisah, otomatis turun ke mode jujur `slow-zoom-only`. | **Ya (1 dari 5 maks)** |

## 4. Gate QA Motion Energy Anti-Tipu (`scripts/motion_energy_qa.py`, `npm run qa:video`)
Untuk mencegah video statis dengan grain/partikel halus lolos QA:
1. Video di-stream pada `12 fps`, di-downscale ke lebar **160 px** (`flags=area`), lalu diberi **Gaussian Blur (`sigma = 1.8`)** agar grain film dan partikel kecil lenyap.
2. Frame dibagi menjadi **grid 4×4 (16 sel)**.
3. Tiap pasangan frame diukur vektor geraknya `(dx, dy)` menggunakan *block-matching SAD* (`R = ±5 px`). Pergeseran non-nol hanya diterima jika SAD membaik minimal **8%** dibanding posisi diam dan perbedaan luminansi rata-rata >= `0.75`.
4. Pada setiap jendela **0,6 detik**:
   - Sebuah sel dinilai bergerak koheren hanya jika perpindahan bersih `||sum(v)|| >= 1.4 px` (setara ~9,5 px pada 1080p) **dan** koherensi arah `||sum(v)|| / sum(||v||) >= 0.60`.
   - Jendela 0,6 detik dinilai bergerak hanya jika minimal **4 dari 16 sel** bergerak koheren.
   - Video lulus jika rasio jendela bergerak >= **72%**, rata-rata sel koheren >= **4.0/16**, resolusi `1080×1920`, `24 fps`, loudness `-14 ± 1 LUFS`, true peak `<= -1.0 dBTP`, dan `.srt` valid.
5. **Validasi 3 Fixture (`tests/qa-video.test.mjs`):**
   - Slideshow statis → **GAGAL** (`perlu-render-ulang`)
   - Slideshow statis + grain/noise berat tiap frame → **GAGAL** (`perlu-render-ulang`)
   - Animasi mekanisme sungguhan → **LULUS** (`lulus-qa`)
6. Video yang gagal QA otomatis berstatus **`perlu-render-ulang`** dan diblokir masuk ke antrean `butuh-lu`.

## 5. Perbandingan Metrik Video Lama vs Baru (`npm run qa:video`)

| Preset | Video Uji | Lama (Skor / Jendela / Sel) | Baru (Skor / Jendela / Sel) | Loudness / Peak | Mode Parallax | Status QA Baru |
|---|---|---|---|---|---|---|
| `flat-space-explainer` | Bioluminescence | 15.4 / 14.7% / 1.71 | **80.6 / 88.3% / 6.27** | -13.9 LUFS / -4.6 dBFS | `2.5d-vector-parallax` | **LULUS** |
| `precise-mechanism` | Antikythera | 9.4 / 8.8% / 1.09 | **75.7 / 83.1% / 5.84** | -13.9 LUFS / -4.7 dBFS | `2.5d-vector-parallax` | **LULUS** |
| `dark-keynote` | HSTS / Hijacking | 20.0 / 19.4% / 2.13 | **81.0 / 87.1% / 6.70** | -13.9 LUFS / -3.1 dBFS | `2.5d-vector-parallax` | **LULUS** |
| `iso-infographic` | Qanat Persia | 2.0 / 0.8% / 0.48 | **69.9 / 74.2% / 5.99** | -13.9 LUFS / -4.6 dBFS | `2.5d-vector-parallax` | **LULUS** |
| `hardcore-info` | Chinampa Aztec | 10.2 / 9.4% / 1.19 | **74.2 / 76.5% / 6.87** | -13.9 LUFS / -5.0 dBFS | `3-layer-parallax` | **LULUS** |

Setiap render juga otomatis menghasilkan **Contact Sheet 1 fps** (`*-contact-sheet.jpg`) yang tampil langsung di bawah pemutar video pada tab Animasi AI.
