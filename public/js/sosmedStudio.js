import { icon } from './icons.js';
import { escapeHtml } from './office.js';

export const ARCHETYPE_OPTIONS = [
  { id: 'cover', label: 'Cover' },
  { id: 'big-stat', label: 'Angka Besar + Grafik' },
  { id: 'before-after', label: 'Sebelum vs Sesudah' },
  { id: 'flow-diagram', label: 'Diagram Alur' },
  { id: 'terminal-code', label: 'Kode / Terminal' },
  { id: 'finding-quote', label: 'Kutipan / Bukti' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'cta', label: 'Penutup / CTA' }
];

export function renderSosmedComposerPanel(ctx) {
  const mode = ctx.sosmedStudioMode || 'compose';
  const open = ctx.sosmedComposerOpen !== false;
  const animItems = (ctx.state?.items || []).filter((i) => i.category === 'animasi');
  const withVideo = animItems.filter((i) => i.opuscarFilm?.videoUrl || i.renderedVideo?.videoUrl);
  const repurposeList = withVideo.length ? withVideo : animItems.slice(0, 6);

  return `
    <section class="panel sosmed-studio-panel">
      <div class="ss-head">
        <div>
          <div class="mono ss-eyebrow">CONTENT STUDIO • BIMA &amp; SALSA</div>
          <h2 class="panel-title" style="margin:2px 0 0;">Buat Konten Sosmed, Repurpose Video, atau Riset Segar</h2>
        </div>
        <div class="toolbar-group">
          <div class="segmented" role="tablist" aria-label="Mode Studio Sosmed">
            <button type="button" class="seg-btn ${mode === 'compose' && open ? 'active' : ''}" data-sosmed-studio-mode="compose">Buat Brief Baru</button>
            <button type="button" class="seg-btn ${mode === 'repurpose' && open ? 'active' : ''}" data-sosmed-studio-mode="repurpose">Repurpose Animasi (${repurposeList.length})</button>
            <button type="button" class="seg-btn ${mode === 'research' && open ? 'active' : ''}" data-sosmed-studio-mode="research">Riset via Bima</button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-toggle-sosmed-composer>${open ? 'Sembunyikan' : 'Buka Studio'}</button>
        </div>
      </div>

      ${
        open
          ? mode === 'compose'
            ? `
          <form class="ss-compose-form" data-sosmed-compose-form>
            <div class="ss-form-grid">
              <div>
                <label class="field-label">Judul / Topik Konten</label>
                <input name="title" class="input" required placeholder="Contoh: Kenapa 90% Website UMKM Gagal di Header HSTS" />
              </div>
              <div>
                <label class="field-label">Brand</label>
                <select name="brandId" class="select">
                  <option value="aicraft">AI Craft Studio (@aicraft.studio)</option>
                  <option value="cyberbyte">CyberByte ID (@cyberbyte.id)</option>
                  <option value="personal">Personal Rifqy (@rifqy.builds)</option>
                </select>
              </div>
              <div>
                <label class="field-label">Seri Visual</label>
                <select name="series" class="select">
                  <option value="editorial-magazine">Editorial Majalah (Fraunces)</option>
                  <option value="lab-notes-tech">Catatan Lab Teknis (Gelap)</option>
                  <option value="mitos-fakta">Mitos vs Fakta (Split 50/50)</option>
                </select>
              </div>
              <div>
                <label class="field-label">Format Output</label>
                <select name="format" class="select">
                  <option value="carousel-7">Carousel 7 Slide (1080x1350)</option>
                  <option value="mini-carousel">Mini Carousel 4 Slide</option>
                  <option value="single-image">Single Image (1 Slide)</option>
                  <option value="text-thread">Thread Teks (X / Threads)</option>
                </select>
              </div>
            </div>

            <div class="ss-form-grid-2">
              <div>
                <label class="field-label">Catatan Mentah / Poin Inti (1 baris = 1 fakta atau langkah)</label>
                <textarea name="notes" class="textarea" style="min-height:82px;" placeholder="Tulis 3 sampai 5 poin nyata dari riset, pengalaman proyek, atau catatan kuliah..."></textarea>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                <div style="display:grid;grid-template-columns:130px 1fr;gap:8px;">
                  <div>
                    <label class="field-label">Angka Kunci</label>
                    <input name="statValue" class="input mono" placeholder="Mis. 90% / 1 DTK" />
                  </div>
                  <div>
                    <label class="field-label">Label Angka (Opsional)</label>
                    <input name="statLabel" class="input" placeholder="Mis. Celah header yang terlewat" />
                  </div>
                </div>
                <div>
                  <label class="field-label">Potongan Kode / Config (Opsional, 1 baris = 1 line)</label>
                  <textarea name="codeSnippet" class="textarea mono" style="min-height:46px;font-size:11.5px;" placeholder="- Set-Cookie: sid=abc&#10;+ Set-Cookie: sid=abc; HttpOnly; Secure"></textarea>
                </div>
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <span style="font-size:12px;color:var(--div-muted);">Otomatis menyusun 3 variasi Hook A/B/C, naskah anti-slop, caption IG, Thread X, LinkedIn, dan link UTM Tab Cuan.</span>
              <button type="submit" class="btn btn-primary" ${ctx.sosmedComposing ? 'disabled' : ''}>
                ${icon('sparkles')} ${ctx.sosmedComposing ? 'Menyusun Brief...' : 'Susun Draf + 3 Opsi Hook'}
              </button>
            </div>
          </form>
        `
            : mode === 'repurpose'
            ? `
          <div class="ss-repurpose-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
              <div style="font-size:12.5px;color:var(--div-muted);">Pilih video Animasi AI yang sudah dirender. FFmpeg otomatis mengekstrak 4 frame mekanisme nyata untuk dipasang ke slide carousel bergambar + Thread X + LinkedIn.</div>
              <select id="repurpose-series-select" class="select" style="width:auto;height:32px;font-size:12px;">
                <option value="editorial-magazine">Seri: Editorial Majalah</option>
                <option value="lab-notes-tech">Seri: Catatan Lab Teknis</option>
                <option value="mitos-fakta">Seri: Mitos vs Fakta</option>
              </select>
            </div>
            <div class="ss-repurpose-grid">
              ${repurposeList
                .map((anim) => {
                  const poster = anim.opuscarFilm?.posterUrl || '';
                  const styleSlug = anim.opuscarFilm?.styleSlug || 'belum render MP4';
                  const dur = anim.opuscarFilm?.durationSec ? `${anim.opuscarFilm.durationSec}d` : 'draft';
                  const busy = ctx.repurposingAnimId === anim.id;
                  return `
                    <article class="ss-repurpose-card">
                      ${
                        poster
                          ? `<img class="ss-rep-thumb" src="${poster}" alt="${escapeHtml(anim.title)}" />`
                          : `<div class="ss-rep-thumb ss-rep-placeholder mono">9:16</div>`
                      }
                      <div class="ss-rep-body">
                        <div class="mono" style="font-size:10.5px;color:var(--div-accent);">${escapeHtml(styleSlug)} • ${escapeHtml(dur)}</div>
                        <div class="ss-rep-title">${escapeHtml(anim.title)}</div>
                        <button type="button" class="btn btn-primary btn-sm" data-repurpose-anim="${anim.id}" ${busy ? 'disabled' : ''}>
                          ${icon('layers')} ${busy ? 'Mengekstrak Frame...' : 'Jadikan Carousel Bergambar'}
                        </button>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
            : `
          <form class="ss-research-form" data-sosmed-bima-research>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
              <div style="flex:1;min-width:260px;">
                <label class="field-label">Arahan Topik / Tren untuk Bima (agy --agent content-growth)</label>
                <input name="topic" class="input" required placeholder="Contoh: Bedah arsitektur keamanan login aplikasi kampus atau tren visual explainer 2026" />
              </div>
              <button type="submit" class="btn btn-primary">
                ${icon('terminal')} Tugaskan Bima Riset &amp; Draft
              </button>
            </div>
            <div style="font-size:12px;color:var(--div-muted);margin-top:8px;">Bima akan membaca RULES_MEMORY.md Divisi Content Growth di Drive D: dan menyusun brief baru sesuai aturan revisi kamu.</div>
          </form>
        `
          : ''
      }
    </section>
  `;
}

export function renderHookVariationsSection(item) {
  const options = Array.isArray(item.hookOptions) && item.hookOptions.length ? item.hookOptions : null;
  if (!options) return '';
  const activeIdx = Number(item.selectedHookIndex || 0);
  return `
    <section class="hook-ab-section">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <div>
          <div class="mono" style="font-size:10.5px;font-weight:700;color:var(--div-accent);text-transform:uppercase;">Variasi Hook Cover (A / B / C)</div>
          <div style="font-size:12px;color:var(--div-muted);">Pilih sudut pembuka paling tajam sebelum render PNG. Memilih opsi langsung memperbarui Cover, Hook, dan Caption multi-platform.</div>
        </div>
      </div>
      <div class="hook-ab-grid">
        ${options
          .map(
            (opt, idx) => `
          <div class="hook-ab-card ${idx === activeIdx ? 'active' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
              <span class="mono" style="font-size:10.5px;font-weight:700;color:${idx === activeIdx ? 'var(--div-accent)' : 'var(--div-muted)'};">${escapeHtml(opt.label)}</span>
              ${idx === activeIdx ? `<span class="pill-tag sage mono" style="font-size:9.5px;">AKTIF</span>` : ''}
            </div>
            <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${escapeHtml(opt.coverHeadline)}</div>
            <div style="font-size:12px;color:var(--div-muted);line-height:1.4;margin-bottom:8px;">${escapeHtml(opt.hookText)}</div>
            <button type="button" class="btn ${idx === activeIdx ? 'btn-sage' : 'btn-secondary'} btn-sm" data-select-hook="${item.id}" data-hook-idx="${idx}">
              ${idx === activeIdx ? 'Sedang Dipakai' : 'Pakai Hook Ini'}
            </button>
          </div>
        `
          )
          .join('')}
      </div>
    </section>
  `;
}

export function renderSosmedPreviewAndCopy(activeItem, ctx) {
  const slides = activeItem.carousel?.slides || [];
  const qc = activeItem.carousel?.designCritique;
  const previewMode = ctx.sosmedPreviewMode || 'grid';
  const copyTab = ctx.sosmedCopyTab || 'ig';
  const swipeIdx = Math.max(0, Math.min(Math.max(0, slides.length - 1), Number(ctx.sosmedSwipeIdx || 0)));
  const brand = ctx.brands?.[activeItem.brandId] || { name: 'AI Craft Studio', handle: '@aicraft.studio' };

  const threadPosts =
    Array.isArray(activeItem.carousel?.threadPosts) && activeItem.carousel.threadPosts.length
      ? activeItem.carousel.threadPosts
      : (activeItem.captions?.xThread || '')
          .split(/\n{2,}/)
          .map((s) => s.trim())
          .filter(Boolean);

  let visualStageHtml = '';
  if (previewMode === 'thread') {
    visualStageHtml = threadPosts.length
      ? `
        <div class="thread-deck">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
            <span class="mono" style="font-size:11px;color:var(--div-muted);">${threadPosts.length} Post Thread Siap Tempel ke X / Threads</span>
            <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(threadPosts.join('\n\n'))}">${icon('copy')} Salin Seluruh Thread</button>
          </div>
          <div class="thread-cards-list">
            ${threadPosts
              .map(
                (post, idx) => `
              <div class="thread-post-card">
                <div class="thread-post-head">
                  <span class="mono" style="font-weight:700;color:var(--div-accent);">${escapeHtml(brand.handle)} • Post ${idx + 1}/${threadPosts.length}</span>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="mono" style="font-size:11px;color:${post.length > 280 ? '#A8381B' : 'var(--div-muted)'};">${post.length}/280</span>
                    <button type="button" class="btn btn-ghost btn-sm" data-copy-text="${escapeHtml(post)}">${icon('copy')} Salin</button>
                  </div>
                </div>
                <p class="thread-post-body">${escapeHtml(post)}</p>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `
      : `<div class="empty-state">Belum ada teks thread. Klik "Render &amp; Uji Kritikus Desain" dengan format Thread Teks atau Carousel untuk membentuk kartu thread.</div>`;
  } else if (!slides.length) {
    visualStageHtml = `
      <div class="empty-state" style="padding:18px;">
        Belum ada file PNG untuk item ini. Pilih Seri Visual &amp; Format di atas lalu klik <strong>Render &amp; Uji Kritikus Desain</strong>.
      </div>
    `;
  } else if (previewMode === 'swipe') {
    const cur = slides[swipeIdx] || slides[0];
    visualStageHtml = `
      <div class="ig-swipe-stage">
        <div class="ig-phone-mock">
          <div class="ig-phone-top">
            <span style="font-weight:700;font-size:12.5px;">${escapeHtml(brand.handle.replace(/^@/, ''))}</span>
            <span class="mono" style="font-size:11px;color:var(--div-muted);">${swipeIdx + 1}/${slides.length}</span>
          </div>
          <div class="ig-phone-viewport">
            <img src="${cur.url}" alt="Preview Slide ${cur.index}" data-open-lightbox="${activeItem.id}" data-slide-idx="${swipeIdx}" style="cursor:zoom-in;" />
            ${
              swipeIdx > 0
                ? `<button type="button" class="ig-nav-arrow left" data-sosmed-swipe="${swipeIdx - 1}" aria-label="Slide sebelumnya">‹</button>`
                : ''
            }
            ${
              swipeIdx < slides.length - 1
                ? `<button type="button" class="ig-nav-arrow right" data-sosmed-swipe="${swipeIdx + 1}" aria-label="Slide berikutnya">›</button>`
                : ''
            }
          </div>
          <div class="ig-dots-row">
            ${slides
              .map(
                (_, i) =>
                  `<button type="button" class="ig-dot ${i === swipeIdx ? 'active' : ''}" data-sosmed-swipe="${i}" aria-label="Ke slide ${i + 1}"></button>`
              )
              .join('')}
          </div>
          <div class="ig-caption-snippet">
            <strong>${escapeHtml(brand.handle.replace(/^@/, ''))}</strong> ${escapeHtml((activeItem.script?.hook || activeItem.title).slice(0, 110))}...
          </div>
        </div>
      </div>
    `;
  } else if (previewMode === 'ig-grid') {
    const cover = slides[0];
    visualStageHtml = `
      <div class="ig-grid-check-wrap">
        <div style="font-size:12px;color:var(--div-muted);margin-bottom:10px;">Simulasi potongan kotak <strong>1:1</strong> di halaman profil Instagram. Pastikan judul utama Cover tetap terbaca utuh tanpa terpotong atas/bawah.</div>
        <div class="ig-profile-3col">
          <div class="ig-square-tile is-featured">
            <img src="${cover.url}" alt="Crop 1:1 Cover" />
            <span class="mono ig-crop-tag">CROP 1:1 COVER</span>
          </div>
          ${
            slides[1]
              ? `<div class="ig-square-tile is-neighbor"><img src="${slides[1].url}" alt="Slide 2" /></div>`
              : `<div class="ig-square-tile is-empty mono">POST LAMA</div>`
          }
          ${
            slides[2]
              ? `<div class="ig-square-tile is-neighbor"><img src="${slides[2].url}" alt="Slide 3" /></div>`
              : `<div class="ig-square-tile is-empty mono">POST LAMA</div>`
          }
        </div>
      </div>
    `;
  } else {
    visualStageHtml = `
      <div class="carousel-strip">
        ${slides
          .map(
            (sl, idx) => `
          <button type="button" class="slide-thumb-card" data-open-lightbox="${activeItem.id}" data-slide-idx="${idx}">
            <img src="${sl.url}" alt="Slide 0${sl.index}: ${escapeHtml(sl.headline)}" />
            <div class="slide-thumb-foot">
              <span class="mono">0${sl.index}</span>
              <span class="mono" style="color:var(--div-muted);font-size:10px;">${sl.hasMedia ? 'MEDIA' : `${sl.sizeKB}KB`}</span>
            </div>
          </button>
        `
          )
          .join('')}
      </div>
    `;
  }

  const activeCopyText =
    copyTab === 'linkedin'
      ? activeItem.captions?.linkedin || `${activeItem.script?.hook || activeItem.title}\n\n${activeItem.script?.body || ''}\n\n${activeItem.script?.cta || ''}`
      : copyTab === 'x'
      ? activeItem.captions?.xThread || threadPosts.join('\n\n')
      : activeItem.captions?.igTiktok || `${activeItem.script?.hook || activeItem.title}\n\n${activeItem.script?.body || ''}`;

  return `
    <section class="carousel-section">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <h3 class="panel-title" style="margin:0;">Preview &amp; Paket Siap Upload (${slides.length} Slide PNG 1080×1350)</h3>
          <div style="font-size:12px;color:var(--div-muted);margin-top:2px;">
            ${
              activeItem.repurposedFrom
                ? `Repurpose dari Animasi AI (${activeItem.repurposedFrom.extractedFrames || 0} frame video asli) • `
                : ''
            }Nol label internal di PNG, siap pindah ke HP lewat 1 paket .ZIP.
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <div class="segmented" role="tablist" aria-label="Mode Preview Sosmed">
            <button type="button" class="seg-btn ${previewMode === 'grid' ? 'active' : ''}" data-sosmed-preview="grid">Grid</button>
            <button type="button" class="seg-btn ${previewMode === 'swipe' ? 'active' : ''}" data-sosmed-preview="swipe">Swipe IG</button>
            <button type="button" class="seg-btn ${previewMode === 'ig-grid' ? 'active' : ''}" data-sosmed-preview="ig-grid">Crop 1:1</button>
            <button type="button" class="seg-btn ${previewMode === 'thread' ? 'active' : ''}" data-sosmed-preview="thread">Thread (${threadPosts.length})</button>
          </div>
          ${
            slides.length || threadPosts.length
              ? `<a class="btn btn-primary btn-sm" href="/api/export/pack/${encodeURIComponent(activeItem.id)}" download="${activeItem.id}-sosmed-pack.zip">${icon('layers')} Unduh Paket (.ZIP)</a>`
              : ''
          }
          <button type="button" class="btn btn-secondary btn-sm" data-register-utm="${activeItem.id}" title="Catat ke Tab Cuan & salin tautan UTM">${icon('copy')} Link UTM Cuan</button>
        </div>
      </div>

      ${visualStageHtml}

      <div class="captions-qc-grid">
        <div class="caption-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <div class="segmented" role="tablist" aria-label="Copy per platform">
              <button type="button" class="seg-btn ${copyTab === 'ig' ? 'active' : ''}" data-sosmed-copy-tab="ig">IG / TikTok</button>
              <button type="button" class="seg-btn ${copyTab === 'x' ? 'active' : ''}" data-sosmed-copy-tab="x">Thread X</button>
              <button type="button" class="seg-btn ${copyTab === 'linkedin' ? 'active' : ''}" data-sosmed-copy-tab="linkedin">LinkedIn</button>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(activeCopyText)}">${icon('copy')} Salin Copy Ini</button>
          </div>
          <pre class="caption-pre">${escapeHtml(activeCopyText)}</pre>
          ${
            activeItem.utmUrl
              ? `<div class="mono" style="margin-top:8px;font-size:11px;color:var(--div-muted);word-break:break-all;">UTM: ${escapeHtml(activeItem.utmUrl)}</div>`
              : ''
          }
        </div>

        <div class="qc-box">
          <div class="qc-score-row">
            <div>
              <h4 class="panel-title" style="font-size:13.5px;">Catatan Kritikus Desain (QC)</h4>
              <div style="font-size:11.5px;color:var(--ink-secondary);">${escapeHtml(qc?.reviewer || 'Salsa (QA & Kritikus Desain)')}</div>
            </div>
            <span class="qc-score-pill">${qc ? `${qc.score}/100` : 'Siap QC'}</span>
          </div>
          ${
            qc
              ? `
            <div style="font-size:12.5px;font-weight:700;color:${qc.pass ? 'var(--accent-sage)' : '#A8381B'};margin-bottom:8px;">${escapeHtml(qc.verdict)}</div>
            ${
              qc.metrics
                ? `
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:9px;">
                <span class="pill-tag mono">${escapeHtml(qc.metrics.resolution || '1080x1350')}</span>
                <span class="pill-tag mono">Rata-rata ${qc.metrics.avgWordsPerSlide ?? 0} kata/slide</span>
                <span class="pill-tag mono">Kiro ${qc.metrics.mascotSlides ?? 0}/7</span>
              </div>
            `
                : ''
            }
            <ul class="qc-list">
              ${(qc.notes || []).map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
            </ul>
          `
              : `<p style="font-size:12.5px;color:var(--ink-secondary);margin:0;">QC otomatis mengaudit overflow DOM, ukuran font ponsel, kontras WCAG AA, batas Kiro, dan kebocoran label internal saat dirender.</p>`
          }
        </div>
      </div>
    </section>
  `;
}
