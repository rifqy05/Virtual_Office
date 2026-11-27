import { icon } from './icons.js';
import { escapeHtml } from './office.js';
import { ARCHETYPE_OPTIONS, renderHookVariationsSection, renderSosmedPreviewAndCopy } from './sosmedStudio.js';

export const HITL_BUCKETS = [
  { id: 'butuh-lu', label: 'Butuh Lu' },
  { id: 'perlu-render-ulang', label: 'Perlu Render Ulang' },
  { id: 'jalan', label: 'Jalan' },
  { id: 'antrean', label: 'Antrean' },
  { id: 'selesai', label: 'Selesai' },
  { id: 'parkir', label: 'Parkir' }
];

function statusLabel(id) {
  return HITL_BUCKETS.find((b) => b.id === id)?.label || id;
}

function getNext7Days() {
  const days = [];
  const names = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({
      iso,
      isToday: i === 0,
      dayName: i === 0 ? `Hari Ini (${names[d.getDay()]})` : names[d.getDay()],
      shortDate: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
    });
  }
  return days;
}

export function renderCalendar7Days(ctx) {
  const { state, brands, brandFilter } = ctx;
  const days = getNext7Days();
  const events = (state.calendar || []).filter((ev) => brandFilter === 'all' || ev.brandId === brandFilter);

  const brandPills = [
    { id: 'all', name: 'Semua Brand', color: '#1C1916' },
    ...Object.values(brands).map((b) => ({ id: b.id, name: b.name, color: b.theme.accent }))
  ];

  return `
    <section class="panel calendar-panel">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <h2 class="panel-title">Kalender Tayang 7 Hari per Brand</h2>
          <p class="page-sub">Jadwal lintas platform CyberByte ID, AI Craft Studio, dan Personal Rifqy. Klik slot untuk langsung membuka naskah &amp; QC.</p>
        </div>
        <div class="hitl-tabs">
          ${brandPills
            .map(
              (b) => `
            <button type="button" class="hitl-pill ${brandFilter === b.id ? 'active' : ''}" data-brand-filter="${b.id}">
              <span class="brand-dot" style="background:${b.color};"></span>
              <span>${escapeHtml(b.name)}</span>
            </button>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="calendar-grid">
        ${days
          .map((d) => {
            const dayEvents = events.filter((ev) => ev.date === d.iso);
            return `
              <div class="cal-day ${d.isToday ? 'today' : ''}">
                <div class="cal-day-head">
                  <span class="cal-day-name">${d.dayName}</span>
                  <span class="cal-day-date">${d.shortDate}</span>
                </div>
                ${
                  dayEvents.length
                    ? dayEvents
                        .map((ev) => {
                          const b = brands[ev.brandId] || brands.aicraft;
                          return `
                            <button type="button" class="cal-slot" data-open-item="${ev.itemId}">
                              <div class="cal-slot-top">
                                <span style="display:inline-flex;align-items:center;gap:5px;color:${b.theme.accent};">
                                  <span class="brand-dot" style="background:${b.theme.accent};"></span>
                                  ${escapeHtml(b.name)}
                                </span>
                                <span class="mono" style="color:var(--ink-muted);">${escapeHtml(ev.time)}</span>
                              </div>
                              <div class="cal-slot-title">${escapeHtml(ev.title)}</div>
                              <div class="cal-slot-meta">
                                <span>${escapeHtml(ev.platform)}</span>
                                <span style="font-weight:700;color:${ev.status === 'terjadwal' ? 'var(--accent-sage)' : 'var(--accent-amber)'};">
                                  ${ev.status === 'terjadwal' ? 'Terjadwal' : ev.status === 'review' ? 'Review' : 'Draft'}
                                </span>
                              </div>
                            </button>
                          `;
                        })
                        .join('')
                    : `<div style="font-size:11.5px;color:var(--ink-muted);padding:10px 4px;">Slot kosong siap diisi</div>`
                }
              </div>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}

function renderOpuscarStudioPanel(item, ctx) {
  const op = ctx?.opuscar || { installed: false, count: 0, featured: [], styles: [] };
  const activeSlug = ctx?.selectedOpuscarStyle || item.opuscarFilm?.styleSlug || (item.brandId === 'cyberbyte' ? 'dark-keynote' : 'iso-infographic');
  const activeMeta = (op.styles || []).find((s) => s.slug === activeSlug) || op.styles?.[0] || null;
  const spec = ctx?.selectedOpuscarSpec && ctx.selectedOpuscarSpec.slug === activeSlug ? ctx.selectedOpuscarSpec : null;
  const isRendering = ctx?.renderingOpuscarId === item.id;
  const film = item.opuscarFilm || (item.renderedVideo?.videoUrl
    ? {
        styleSlug: 'cinema-3d',
        styleTitle: 'AI Cinema 3D Render',
        resolution: item.renderedVideo.resolution || '1080×1920 (9:16)',
        visualMode: 'AI Cinema 3D (Belum diuji QA Motion v2)',
        videoUrl: item.renderedVideo.videoUrl,
        posterUrl: item.renderedVideo.posterUrl || '',
        srtUrl: item.renderedVideo.srtUrl || '',
        sizeMB: item.renderedVideo.sizeMB || '--',
        durationSec: item.renderedVideo.durationSec || 30,
        totalFrames: item.renderedVideo.totalFrames || 0,
        foleyEvents: 0,
        qa: null
      }
    : null);
  const history = Array.isArray(item.renderHistory) ? item.renderHistory : [];

  const byCat = new Map();
  for (const st of op.styles || []) {
    if (!byCat.has(st.catEn)) byCat.set(st.catEn, []);
    byCat.get(st.catEn).push(st);
  }

  const featuredCards = (op.featured || [])
    .map((f) => {
      const meta = (op.styles || []).find((s) => s.slug === f.slug) || {};
      const selected = activeSlug === f.slug;
      const swatches = (f.palette || []).map((hex) => `<span style="width:12px;height:12px;border-radius:2px;background:${hex};border:1px solid rgba(255,255,255,0.2);"></span>`).join('');
      return `
        <button type="button" class="opuscar-style-card ${selected ? 'active' : ''}" data-pick-opuscar-style="${f.slug}">
          <div class="opuscar-style-body">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
              <span class="pill-tag ${f.isHybrid3d ? 'terracotta' : 'sage'} mono" style="font-size:10px;">${escapeHtml(f.badge)}</span>
              <span style="display:inline-flex;gap:3px;">${swatches}</span>
            </div>
            <div class="opuscar-style-name">${escapeHtml(f.name || meta.en || f.slug)}</div>
            <div class="opuscar-style-desc">${escapeHtml(f.bestFor)}</div>
            <div class="mono" style="font-size:10px;color:var(--div-muted);margin-top:6px;">Transisi: ${escapeHtml(f.transition || 'wipe')} • Easing: ${escapeHtml(f.easing || 'spring')}</div>
          </div>
        </button>
      `;
    })
    .join('');

  const optionsHtml = [...byCat.entries()]
    .map(
      ([cat, list]) => `
      <optgroup label="${escapeHtml(cat)} (${list.length})">
        ${list
          .map(
            (st) => `<option value="${st.slug}" ${st.slug === activeSlug ? 'selected' : ''}>${escapeHtml(st.num)} : ${escapeHtml(st.en)} (${escapeHtml(st.slug)})</option>`
          )
          .join('')}
      </optgroup>
    `
    )
    .join('');

  const qa = film?.qa || null;
  const qaPass = qa ? Boolean(qa.pass) : null;

  return `
    <section class="opuscar-studio-panel screening-room-shell">
      ${
        film
          ? `
        <!-- 1. DOMINANT SCREENING ROOM PLAYER + QA TELEMETRY -->
        <div class="screening-hero-grid">
          <div class="screening-player-col">
            <div class="opuscar-video-frame ${ctx?.showVideoSafeZone ? 'show-safezone' : ''}">
              <video controls playsinline preload="metadata" poster="${film.posterUrl || ''}" src="${film.videoUrl}" class="screening-video-el"></video>
              <div class="video-safezone-overlay" aria-hidden="true">
                <span class="sz-top">Area Status TikTok/Reels</span>
                <span class="sz-right">Like / Komen</span>
                <span class="sz-bottom">Area Caption TikTok/Reels</span>
              </div>
            </div>
          </div>

          <div class="screening-meta-col">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div>
                <div class="mono" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--div-accent);letter-spacing:0.06em;">Screening Room 9:16 Deterministik</div>
                <div style="font-size:20px;font-weight:700;margin-top:2px;font-family:var(--font-display);">${escapeHtml(film.styleTitle || film.styleSlug)}</div>
                <div class="mono" style="font-size:11.5px;color:var(--div-muted);margin-top:2px;">${escapeHtml(film.resolution)} • ${escapeHtml(film.visualMode || 'Motion Engine v2')}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                ${
                  qa
                    ? `<span class="pill-tag ${qaPass ? 'sage' : 'terracotta'} mono">${qaPass ? 'LULUS QA MOTION' : 'PERLU RENDER ULANG'}</span>`
                    : `<span class="pill-tag mono">BELUM DIUJI QA</span>`
                }
                <span class="pill-tag mono">${film.sizeMB} MB</span>
              </div>
            </div>

            <div class="opuscar-metrics-row">
              <div class="opuscar-metric">
                <span class="opuscar-metric-k">Motion Koheren (4x4)</span>
                <span class="opuscar-metric-v mono">${qa ? `${qa.motionEnergyScore}/100 (${Math.round((qa.movingWindowRatio || 0) * 100)}%)` : 'Jalankan Render v2'}</span>
              </div>
              <div class="opuscar-metric">
                <span class="opuscar-metric-k">Sel Bergerak / Jendela</span>
                <span class="opuscar-metric-v mono">${qa ? `${qa.avgCoherentCells}/16 sel` : '--/16'}</span>
              </div>
              <div class="opuscar-metric">
                <span class="opuscar-metric-k">Loudness / True Peak</span>
                <span class="opuscar-metric-v mono">${film.loudness?.integratedLUFS ?? -14.0} LUFS / ${film.loudness?.truePeakDB ?? -1.2} dBFS</span>
              </div>
              <div class="opuscar-metric">
                <span class="opuscar-metric-k">Frame &amp; Foley</span>
                <span class="opuscar-metric-v mono">${film.totalFrames || 0}f (${film.durationSec}s) • ${film.foleyEvents || 0} cue</span>
              </div>
            </div>

            ${
              qa && !qa.pass && (qa.reasons || []).length
                ? `<div class="qa-fail-box"><strong>Alasan QA Gagal (Diblokir dari Butuh Lu):</strong><ul>${qa.reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul></div>`
                : ''
            }

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <a class="btn btn-primary btn-sm" href="/api/export/pack/${encodeURIComponent(item.id)}" download="${item.id}-upload-pack.zip">${icon('layers')} Unduh Paket (.ZIP)</a>
              <a class="btn btn-sage btn-sm" href="${film.videoUrl}" download="${item.id}-${film.styleSlug}-1080x1920.mp4">Unduh .MP4</a>
              ${film.srtUrl ? `<a class="btn btn-secondary btn-sm" href="${film.srtUrl}" download="${item.id}-${film.styleSlug}.srt">Unduh .SRT</a>` : ''}
              <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(item.captions?.igTiktok || `${item.script?.hook || item.title}\n\n${item.script?.body || ''}\n\n${item.script?.cta || ''}`)}">${icon('copy')} Salin Caption</button>
              <button type="button" class="btn ${ctx?.showVideoSafeZone ? 'btn-primary' : 'btn-ghost'} btn-sm" data-toggle-video-safezone>Safe Zone 9:16</button>
            </div>
          </div>
        </div>

        ${
          film.contactSheetUrl
            ? `
          <!-- 2. 1 FPS CONTACT SHEET STRIP DIRECTLY UNDER PLAYER -->
          <div class="contact-sheet-strip">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span class="mono" style="font-size:11px;font-weight:700;color:var(--div-muted);text-transform:uppercase;">Contact Sheet 1 fps (Klik untuk periksa ritme potong)</span>
              <span class="mono" style="font-size:11px;color:var(--div-accent);">${escapeHtml(film.parallaxMode || '2.5d-vector-parallax')}</span>
            </div>
            <img src="${film.contactSheetUrl}" alt="Contact sheet 1 fps ${escapeHtml(item.title)}" class="contact-sheet-img" data-open-lightbox-url="${film.contactSheetUrl}" data-open-lightbox-title="Contact Sheet 1 fps: ${escapeHtml(item.title)}" />
          </div>
        `
            : ''
        }
      `
          : `<div class="empty-state">Belum ada video hasil render Motion Engine v2 untuk item ini. Pilih preset di bawah lalu klik Render.</div>`
      }

      <!-- 3. PARAMETER & RENDER CONTROL PANEL (5 PRIORITY ENGINE PRESETS) -->
      <div class="screening-controls-section">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <h3 class="panel-title" style="margin:0;">5 Preset Motion Engine Prioritas</h3>
            <div style="font-size:12px;color:var(--div-muted);margin-top:2px;">Setiap preset punya aturan kamera, easing, transisi, dan palet 5 warna sendiri. Skill GitHub MIT aktif untuk Tiara: Three.js PBR/Lighting, Cinematic Camera, dan Blender Lookdev.</div>
          </div>
          <span class="mono" style="font-size:11px;color:var(--div-muted);">RAM ~450-550 MB • 24 fps • 30d / 60d (1 Menit)</span>
        </div>

        <div class="opuscar-featured-grid preset-5-grid">
          ${featuredCards}
        </div>

        <div class="opuscar-picker-row">
          <div style="flex:1;min-width:210px;">
            <label class="field-label" style="margin-bottom:4px;">Atau pilih dari ${op.count || 99} katalog gaya Lemo-Opuscar</label>
            <select class="select" data-opuscar-select aria-label="Pilih gaya animasi">
              ${optionsHtml}
            </select>
          </div>
          <div style="min-width:195px;">
            <label class="field-label" style="margin-bottom:4px;">Target Durasi Video</label>
            <select class="select" id="opuscar-dur-${item.id}" aria-label="Pilih durasi video">
              <option value="60" ${(film?.targetDurationSec ?? 60) >= 50 ? 'selected' : ''}>1 Menit (~55-65d • 4 Babak)</option>
              <option value="30" ${(film?.targetDurationSec ?? 60) < 50 ? 'selected' : ''}>Cepat (~23-30d • Ringkas)</option>
            </select>
          </div>
          <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" data-render-opuscar="${item.id}" ${isRendering ? 'disabled' : ''}>
              ${icon('sparkles')} ${isRendering ? 'Merender 24fps + Foley + Uji QA Motion...' : `Render Video (${activeSlug})`}
            </button>
            <button type="button" class="btn btn-secondary" data-dispatch-opuscar-tiara="${item.id}" data-style-slug="${activeSlug}">
              ${icon('terminal')} Tugaskan Tiara (CLI)
            </button>
          </div>
        </div>

        ${
          isRendering
            ? `<div class="render-progress-bar"><div class="render-progress-fill"></div><span>Merender frame deterministik 1080x1920, foley window.EV, mastering -14 LUFS, dan validasi motion energy 4x4...</span></div>`
            : ''
        }

        ${
          activeSlug === 'hardcore-info'
            ? `
          <div class="kf-uploader-bar">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div>
                <div style="font-size:12px;font-weight:700;color:var(--div-ink);">Plate Hybrid 3D Cutaway (${(ctx?.itemKeyframesMap?.[item.id] || []).length} gambar aktif)</div>
                <div style="font-size:11.5px;color:var(--div-muted);">Gambar otomatis dipecah menjadi 3 layer kedalaman (latar, tengah, depan) untuk parallax nyata, atau zoom pelan jujur jika layer tidak bisa dipisah.</div>
              </div>
              <label class="btn btn-sage btn-sm" style="cursor:pointer;">
                ${icon('layers')} ${ctx?.uploadingKeyframesId === item.id ? 'Mengunggah...' : '+ Unggah Plate 9:16'}
                <input type="file" accept="image/png,image/jpeg,image/webp" multiple data-upload-keyframes="${item.id}" style="display:none;" />
              </label>
            </div>
            ${
              (ctx?.itemKeyframesMap?.[item.id] || []).length
                ? `
              <div class="kf-thumb-strip">
                ${(ctx.itemKeyframesMap[item.id] || [])
                  .map(
                    (kf, idx) => `
                  <div class="kf-thumb-item">
                    <img src="${kf.url}" alt="Plate 0${idx + 1}" />
                    <span class="mono kf-thumb-tag">PLATE 0${idx + 1}</span>
                    <button type="button" class="kf-thumb-del" data-delete-keyframe="${item.id}" data-kf-file="${escapeHtml(kf.filename)}" title="Hapus plate">×</button>
                  </div>
                `
                  )
                  .join('')}
              </div>
            `
                : ''
            }
          </div>
        `
            : ''
        }

        ${
          history.length
            ? `
          <div class="render-history-box">
            <div class="mono" style="font-size:11px;font-weight:700;color:var(--div-muted);text-transform:uppercase;margin-bottom:6px;">Riwayat Render (${history.length})</div>
            <div class="render-history-list">
              ${history
                .map(
                  (h) => `
                <div class="render-history-row">
                  <span class="mono" style="font-weight:700;">${escapeHtml(h.styleSlug)}</span>
                  <span class="mono">${h.durationSec}s • ${h.sizeMB} MB</span>
                  <span class="pill-tag ${h.qaPass ? 'sage' : 'terracotta'} mono" style="font-size:10px;">${h.qaPass ? `QA ${h.motionScore}/100` : 'GAGAL QA'}</span>
                  <span class="mono" style="color:var(--div-muted);font-size:10.5px;">${new Date(h.renderedAt).toLocaleString('id-ID')}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }
      </div>
    </section>
  `;
}

function renderDomainSpecificBlocks(item, isCyber, ctx) {
  let html = '';

  // 1. Animation Storyboard, Live 9:16 Karaoke Animatic Player & Lemo-Opuscar Studio
  if (item.animationPack) {
    const p = item.animationPack;
    html += renderOpuscarStudioPanel(item, ctx);
    html += `
      <section style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <h3 class="panel-title">Preview Animatic 9:16 (Subtitle Karaoke) &amp; Paket Produksi Animasi</h3>
            <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">Uji ritme hook, pacing narasi, dan subtitle karaoke kuning-putih sebelum Approve ekspor paket produksi (VO + .SRT + Prompts).</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${item.topicArea ? `<span class="pill-tag sage">${escapeHtml(item.topicArea)}</span>` : ''}
            ${item.viralScore ? `<span class="pill-tag terracotta mono">Skor Ide ${item.viralScore}/100</span>` : ''}
            <span class="pill-tag">${escapeHtml(p.duration)}</span>
          </div>
        </div>

        <div class="animatic-workbench">
          <div class="animatic-phone-col" id="animatic-mount">
            <div class="segmented" style="width:100%;display:grid;grid-template-columns:1fr 1fr;" role="group" aria-label="Mode Visual Video">
              <button type="button" class="seg-btn active" data-visual-mode="cinema">AI Cinema Pro</button>
              <button type="button" class="seg-btn" data-visual-mode="3d">3D CGI Live</button>
            </div>
            <div class="animatic-phone">
              <div class="animatic-progress" data-animatic-progress></div>
              <canvas class="cgi-canvas" data-cgi-canvas width="540" height="960"></canvas>
            </div>
            <div class="animatic-controls">
              <button type="button" class="btn btn-primary btn-sm" data-animatic-play="${item.id}">${item.audioPack ? 'Play + VO Indonesia' : 'Play Preview 9:16'}</button>
              <button type="button" class="btn btn-secondary btn-sm" data-toggle-safezone>Safe Zone UI</button>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select class="select" id="vo-voice-${item.id}" style="height:30px;padding:0 8px;font-size:11.5px;flex:1;" aria-label="Pilih suara narator Indonesia">
                <option value="id-ID-ArdiNeural">Ardi (Pria Neural ID)</option>
                <option value="id-ID-GadisNeural">Gadis (Wanita Neural ID)</option>
              </select>
              <button type="button" class="btn btn-secondary btn-sm" data-gen-vo="${item.id}">Buat VO + BGM</button>
            </div>
            <button type="button" class="btn btn-soc btn-sm" style="width:100%;" data-render-mp4="${item.id}">
              ${icon('sparkles')} Render MP4 1080×1920 (Siap Upload)
            </button>
            <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" data-animatic-record>
              ${icon('layers')} Rekam Kanvas (.webm)
            </button>
            ${
              item.renderedVideo
                ? `
              <div class="panel" style="padding:10px;display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
                  <strong style="color:var(--accent-sage);">MP4 Final Siap Upload</strong>
                  <span class="mono">${item.renderedVideo.sizeMB} MB</span>
                </div>
                <video controls playsinline preload="metadata" src="${item.renderedVideo.videoUrl}" style="width:100%;border-radius:10px;background:#000;"></video>
                <a class="btn btn-sage btn-sm" href="${item.renderedVideo.videoUrl}" download="${item.id}-1080x1920.mp4" style="width:100%;">Unduh Video .MP4 (1080×1920)</a>
              </div>
            `
                : ''
            }
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;min-width:0;">
            <div class="script-block">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                <div class="script-block-label" style="margin:0;">Style Anchor Upgrade (3D Matte Diorama + Karakter Ekspresif)</div>
                <button type="button" class="btn btn-sage btn-sm" data-export-production="${item.id}">
                  ${icon('check')} Approve &amp; Ekspor VO + .SRT + Prompts
                </button>
              </div>
              <p>${escapeHtml(p.styleBible)}</p>
              <ul class="qc-list" style="margin-top:6px;">
                ${(p.characters || []).map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
              </ul>
              ${
                item.productionExport
                  ? `<div class="mono" style="margin-top:8px;font-size:11px;color:var(--accent-sage);background:var(--accent-sage-soft);padding:6px 9px;border-radius:7px;">Tersimpan di ${escapeHtml(item.productionExport.outputDir)} (${escapeHtml((item.productionExport.files || []).join(', '))})</div>`
                  : ''
              }
            </div>

            <div class="scene-grid">
              ${(p.scenes || [])
                .map(
                  (sc, scIdx) => `
                <div class="scene-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <button type="button" class="pill-tag" style="cursor:pointer;" data-animatic-jump="${scIdx}">Scene ${escapeHtml(sc.no)} • ${escapeHtml(sc.time)}</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-copy-text="${escapeHtml(`${sc.imagePrompt}\n\nMOTION: ${sc.videoPrompt}`)}">
                      ${icon('copy')} Salin Prompt
                    </button>
                  </div>
                  <div style="font-weight:700;font-size:12.5px;">${escapeHtml(sc.shot)}</div>
                  <div class="prompt-code"><strong>Image:</strong> ${escapeHtml(sc.imagePrompt)}</div>
                  <div class="prompt-code"><strong>Video:</strong> ${escapeHtml(sc.videoPrompt)}</div>
                  <div style="font-size:12px;color:var(--ink-secondary);"><strong>VO:</strong> ${escapeHtml(sc.vo)}</div>
                  <div style="font-size:11px;color:var(--ink-muted);"><strong>SFX:</strong> ${escapeHtml(sc.sfx)}</div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  // 2. Digital Product / Freelance Proposal / Engineering Spec
  if (item.businessSpec) {
    const b = item.businessSpec;
    html += `
      <section style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <h3 class="panel-title">Blueprint Monetisasi &amp; Penawaran Bisnis</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <a class="btn btn-primary btn-sm" href="/api/export/pack/${encodeURIComponent(item.id)}" download="${item.id}-bundle-lynk-id.zip">${icon('layers')} Unduh Bundle Produk PDF + Cover (.ZIP)</a>
            <button type="button" class="btn btn-sage btn-sm" data-export-sales="${item.id}">${icon('check')} Ekspor Sales Page ke Drive D:</button>
          </div>
        </div>
        <div class="script-grid">
          <div class="script-block">
            <div class="script-block-label">Channel &amp; Distribusi</div>
            <p>${escapeHtml(b.channel)}</p>
          </div>
          <div class="script-block">
            <div class="script-block-label">Struktur Harga</div>
            <p><strong>${escapeHtml(b.pricing)}</strong></p>
          </div>
          <div class="script-block">
            <div class="script-block-label">Margin &amp; Lead Time</div>
            <p>${escapeHtml(b.targetMargin)}</p>
          </div>
        </div>
        ${
          b.salesCopy
            ? `
          <div class="script-block">
            <div class="script-block-label">Copy Halaman Penjualan (Lynk.id / Gumroad)</div>
            <p style="font-weight:700;font-size:14px;margin-bottom:8px;">${escapeHtml(b.salesCopy.headline)}</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
              <div>
                <div style="font-size:11.5px;font-weight:700;margin-bottom:4px;color:var(--ink-secondary);">Masalah Target Pembeli</div>
                <ul class="qc-list">${b.salesCopy.painPoints.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
              </div>
              <div>
                <div style="font-size:11.5px;font-weight:700;margin-bottom:4px;color:var(--ink-secondary);">Isi Paket Deliverable</div>
                <ul class="qc-list">${b.salesCopy.deliverables.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
              </div>
            </div>
          </div>
        `
            : ''
        }
        ${
          b.outreachSteps
            ? `
          <div class="script-block">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <div class="script-block-label" style="margin:0;">Skrip 3-Step Outreach Personal (Value-First)</div>
              <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(b.outreachSteps.join('\n\n'))}">${icon('copy')} Salin Skrip</button>
            </div>
            <ul class="qc-list">${b.outreachSteps.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </div>
        `
            : ''
        }
        ${
          b.pricingTiers
            ? `
          <div class="script-grid">
            ${b.pricingTiers
              .map(
                (t) => `
              <div class="script-block">
                <div class="script-block-label">${escapeHtml(t.name)}</div>
                <p style="font-weight:800;font-size:15px;color:var(--accent-terracotta);margin-bottom:4px;">${escapeHtml(t.price)}</p>
                <p>${escapeHtml(t.scope)}</p>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : ''
        }
        ${
          b.engineeringNotes
            ? `
          <div class="script-block">
            <div class="script-block-label">Arsitektur &amp; Catatan QA Engineering</div>
            <ul class="qc-list">${b.engineeringNotes.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </div>
        `
            : ''
        }
      </section>
    `;
  }

  // 3. Cyber SOC Audit / CVE Threat Intel Report
  if (item.cyberReport) {
    const cr = item.cyberReport;
    html += `
      <section class="panel-soc" style="padding:16px;display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h3 class="panel-title" style="color:var(--soc-ink);">${icon('shield')} Laporan Cyber SOC (White-Hat Berizin)</h3>
            <div style="font-size:12px;color:var(--soc-muted);margin-top:2px;">${escapeHtml(cr.scope)} • ${escapeHtml(cr.compliance)}</div>
          </div>
          <button type="button" class="btn btn-soc btn-sm" data-handoff-animasi="${item.id}">
            ${icon('send')} Kirim Sudut Cerita ke Animasi AI (Tiara)
          </button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${cr.findings
            .map((f) => {
              const sevClass = f.severity.toLowerCase().includes('tinggi')
                ? 'sev-tinggi'
                : f.severity.toLowerCase().includes('sedang')
                ? 'sev-sedang'
                : 'sev-rendah';
              return `
                <div class="cyber-finding">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <span class="mono" style="font-weight:700;color:var(--soc-emerald);">${escapeHtml(f.id)} — ${escapeHtml(f.title)}</span>
                    <span class="severity-badge ${sevClass}">${escapeHtml(f.severity)}</span>
                  </div>
                  <div style="font-size:12.5px;color:var(--soc-muted);"><strong>Dampak:</strong> ${escapeHtml(f.impact)}</div>
                  <div style="font-size:12.5px;color:var(--soc-ink);"><strong>Rekomendasi Hardening:</strong> <span class="mono">${escapeHtml(f.fix)}</span></div>
                </div>
              `;
            })
            .join('')}
        </div>
        <div style="font-size:12px;color:var(--soc-emerald);background:var(--soc-emerald-soft);padding:9px 12px;border-radius:9px;border:1px solid rgba(40,199,142,0.28);">
          <strong>Jembatan Handoff Lintas Divisi:</strong> ${escapeHtml(cr.contentHandoff)}
        </div>
      </section>
    `;
  }

  // 4. Slide-by-Slide Script Outline (when present)
  if (item.script?.slides?.length) {
    html += `
      <section>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 class="panel-title">Struktur Naskah 7 Slide (Siap Render PNG 1080×1350)</h3>
          <span class="mono" style="font-size:11.5px;color:var(--ink-muted);">7 Slide • Rasio 4:5</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;">
          ${item.script.slides
            .map(
              (sl, idx) => `
            <div class="script-block" style="padding:10px 12px;">
              <div class="script-block-label">Slide 0${idx + 1} • ${escapeHtml(sl.tag)}</div>
              <div style="font-weight:700;font-size:12.5px;margin-bottom:4px;line-height:1.3;">${escapeHtml(sl.headline)}</div>
              <p style="font-size:12px;color:var(--ink-secondary);">${escapeHtml(sl.body)}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `;
  }

  return html;
}

export function renderHitlWorkspace(ctx, { category, title, subtitle, showCalendar = false }) {
  const { state, brands, employees, memories, hitlStatusFilter, selectedItemId, renderingItemId } = ctx;
  const allCatItems = state.items.filter((i) => !category || i.category === category);
  const filteredItems = allCatItems.filter((i) => {
    if (hitlStatusFilter !== 'all' && i.status !== hitlStatusFilter) return false;
    if (showCalendar && ctx.brandFilter !== 'all' && i.brandId !== ctx.brandFilter) return false;
    return true;
  });

  let activeItem = filteredItems.find((i) => i.id === selectedItemId) || filteredItems[0] || allCatItems[0] || null;

  const bucketPills = [
    ...HITL_BUCKETS.map((b) => {
      const count = allCatItems.filter((i) => i.status === b.id).length;
      return `
        <button type="button" class="hitl-pill ${hitlStatusFilter === b.id ? 'active' : ''}" data-hitl-status="${b.id}">
          <span>${b.label}</span>
          <span class="hitl-count">${count}</span>
        </button>
      `;
    }),
    `<button type="button" class="hitl-pill ${hitlStatusFilter === 'all' ? 'active' : ''}" data-hitl-status="all">Semua <span class="hitl-count">${allCatItems.length}</span></button>`
  ].join('');

  const listHtml = filteredItems.length
    ? filteredItems
        .map((item) => {
          const brand = brands[item.brandId] || brands.aicraft;
          const owner = employees.find((e) => e.id === item.ownerId) || employees[0];
          const hasPngs = Boolean(item.carousel?.rendered && item.carousel?.slides?.length);
          return `
            <button type="button" class="queue-row ${activeItem && activeItem.id === item.id ? 'active' : ''}" data-select-item="${item.id}">
              <div class="queue-row-top">
                <span style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:${brand.theme.accent};">
                  <span class="brand-dot" style="background:${brand.theme.accent};"></span>
                  ${escapeHtml(brand.name)}${item.fromAutopilot ? ' • Autopilot' : ''}
                </span>
                <span class="pill-tag ${item.status === 'butuh-lu' ? 'terracotta' : item.status === 'selesai' ? 'sage' : ''}">${item.viralScore ? `${item.viralScore} • ` : ''}${statusLabel(item.status)}</span>
              </div>
              <div class="queue-row-title">${escapeHtml(item.title)}</div>
              <div class="queue-row-foot">
                <span style="display:inline-flex;align-items:center;gap:5px;">
                  <img class="mini-ava" style="width:18px;height:18px;" src="${owner.avatar}" alt="${escapeHtml(owner.name)}" />
                  ${escapeHtml(owner.name)} • ${escapeHtml(item.format)}
                </span>
                ${hasPngs ? `<span class="mono" style="color:var(--accent-sage);font-weight:700;">7 PNG</span>` : `<span class="mono">${escapeHtml(item.scheduledDate || '')}</span>`}
              </div>
            </button>
          `;
        })
        .join('')
    : `<div class="empty-state">Belum ada antrean pada status <strong>${statusLabel(hitlStatusFilter)}</strong>. Pilih status lain atau tugaskan agen di tab Kantor.</div>`;

  let detailHtml = `<div class="panel detail-pane"><div class="empty-state">Pilih item di daftar kiri untuk meninjau naskah, render 7 slide PNG, atau memberi revisi.</div></div>`;

  if (activeItem) {
    const brand = brands[activeItem.brandId] || brands.aicraft;
    const owner = employees.find((e) => e.id === activeItem.ownerId) || employees[0];
    const mem = memories[activeItem.divisionId];
    const isRendering = renderingItemId === activeItem.id;
    const slides = activeItem.carousel?.slides || [];
    const qc = activeItem.carousel?.designCritique;
    const defaultTime = (activeItem.scheduledTime || '19:00').replace(/\s*WIB/i, '');

    const carouselSectionHtml = `
        <!-- Real 7-Slide 1080x1350 PNG Carousel Gallery + Captions + Salsa QC -->
        <section class="carousel-section">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <h3 class="panel-title">Galeri Carousel 7 Slide PNG (1080×1350) &amp; Kritikus Desain</h3>
              <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">
                ${
                  slides.length
                    ? `Ter-render nyata lewat Chrome headless di Drive D: dengan maskot studio Kiro konsisten (${slides.length} file PNG).`
                    : 'Klik "Approve & lanjut ke carousel" untuk men-render 7 slide PNG 1080×1350 asli via Chrome headless.'
                }
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${
                slides.length
                  ? `<a class="btn btn-primary btn-sm" href="/api/export/pack/${encodeURIComponent(activeItem.id)}" download="${activeItem.id}-carousel-pack.zip">${icon('layers')} Unduh Paket 7 Slide + Caption (.ZIP)</a>`
                  : ''
              }
              ${
                activeItem.carousel?.outputDir
                  ? `<span class="mono" style="font-size:11px;color:var(--accent-sage);">${escapeHtml(activeItem.carousel.outputDir)}</span>`
                  : ''
              }
            </div>
          </div>

          ${
            isRendering
              ? `
            <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;">
              ${Array.from({ length: 7 })
                .map(
                  (_, idx) => `
                <div style="background:var(--bg-surface);border:1px solid var(--border-oak);border-radius:10px;padding:10px;aspect-ratio:4/5;display:flex;flex-direction:column;justify-content:space-between;">
                  <div class="skeleton-bar" style="width:60%;"></div>
                  <div class="skeleton-bar" style="width:90%;"></div>
                  <div class="mono" style="font-size:10.5px;color:var(--ink-muted);">Slide 0${idx + 1}</div>
                </div>
              `
                )
                .join('')}
            </div>
          `
              : slides.length
              ? `
            <div class="slide-gallery">
              ${slides
                .map(
                  (sl, idx) => `
                <button type="button" class="slide-thumb-card" data-open-lightbox="${activeItem.id}" data-slide-idx="${idx}">
                  <img src="${sl.url}" alt="Slide 0${sl.index}: ${escapeHtml(sl.headline)}" />
                  <div class="slide-thumb-foot">
                    <span class="mono">0${sl.index}</span>
                    <span class="mono" style="color:var(--div-muted);font-size:10px;">${escapeHtml(sl.archetype || `${sl.sizeKB}KB`)}</span>
                  </div>
                </button>
              `
                )
                .join('')}
            </div>
          `
              : `
            <div class="empty-state" style="padding:18px;">
              Belum ada file PNG untuk item ini. Klik <strong>Approve &amp; lanjut ke carousel</strong> di atas untuk langsung menghasilkan 7 gambar PNG 1080×1350 asli + audit QC Salsa.
            </div>
          `
          }

          <div class="captions-qc-grid">
            <div class="caption-box">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <h4 class="panel-title" style="font-size:13.5px;">Caption IG / TikTok &amp; Thread X</h4>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(activeItem.captions?.igTiktok || activeItem.script?.body || '')}">${icon('copy')} Salin IG/TikTok</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(activeItem.captions?.xThread || activeItem.script?.hook || '')}">${icon('copy')} Salin X</button>
                </div>
              </div>
              <pre class="caption-pre">${escapeHtml(activeItem.captions?.igTiktok || activeItem.script?.body || 'Caption siap disusun saat render.')}</pre>
              ${
                activeItem.captions?.xThread
                  ? `
                <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-oak);">
                  <div style="font-size:11px;font-weight:700;color:var(--ink-muted);text-transform:uppercase;">Versi Thread X</div>
                  <pre class="caption-pre" style="max-height:110px;">${escapeHtml(activeItem.captions.xThread)}</pre>
                </div>
              `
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
                <div style="font-size:12.5px;font-weight:700;color:var(--accent-sage);margin-bottom:8px;">${escapeHtml(qc.verdict)}</div>
                ${
                  qc.metrics
                    ? `
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:9px;">
                    <span class="pill-tag mono">${escapeHtml(qc.metrics.resolution)}</span>
                    <span class="pill-tag mono">Rata-rata ${qc.metrics.avgWordsPerSlide} kata/slide</span>
                    <span class="pill-tag">${escapeHtml(qc.metrics.mascotConsistency)}</span>
                  </div>
                `
                    : ''
                }
                <ul class="qc-list">
                  ${(qc.notes || []).map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
                </ul>
              `
                  : `<p style="font-size:12.5px;color:var(--ink-secondary);margin:0;">QC otomatis oleh Salsa akan menghitung skor keterbacaan, kontras palet brand, dan konsistensi maskot Kiro segera setelah 7 slide PNG dirender.</p>`
              }
            </div>
          </div>
        </section>
    `;

    const domainBlocksHtml = renderDomainSpecificBlocks(activeItem, category === 'cyber', ctx);

    detailHtml = `
      <div class="panel detail-pane">
        <div class="detail-header">
          <div>
            <h2 class="detail-title">${escapeHtml(activeItem.title)}</h2>
            <div class="detail-meta-row">
              <span class="pill-tag" style="color:${brand.theme.accent};border-color:${brand.theme.accent}44;">
                <span class="brand-dot" style="background:${brand.theme.accent};"></span>
                ${escapeHtml(brand.name)}
              </span>
              <span class="pill-tag">
                <img class="mini-ava" style="width:16px;height:16px;" src="${owner.avatar}" alt="${escapeHtml(owner.name)}" />
                ${escapeHtml(owner.name)} (${escapeHtml(owner.agentSlug)})
              </span>
              <span class="pill-tag">${escapeHtml(activeItem.platform)}</span>
              <span class="pill-tag">${escapeHtml(activeItem.format)}</span>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:8px;">
            <select class="select" style="width:auto;height:32px;padding:0 10px;font-size:12px;" data-change-status="${activeItem.id}" aria-label="Ubah status antrean">
              ${HITL_BUCKETS.map((b) => `<option value="${b.id}" ${activeItem.status === b.id ? 'selected' : ''}>Status: ${b.label}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" data-quick-dispatch="${owner.id}" data-item-title="${escapeHtml(activeItem.title)}">
              ${icon('terminal')} Jalankan ${escapeHtml(owner.name)}
            </button>
          </div>
        </div>

        <div class="action-bar">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${
              category === 'sosmed'
                ? `
              <select class="select" id="sosmed-series-${activeItem.id}" style="width:auto;height:34px;font-size:12px;" aria-label="Pilih seri visual">
                <option value="editorial-magazine" ${(activeItem.sosmedSeries || activeItem.carousel?.series) === 'editorial-magazine' ? 'selected' : ''}>Seri: Editorial Majalah</option>
                <option value="lab-notes-tech" ${(activeItem.sosmedSeries || activeItem.carousel?.series || (activeItem.brandId === 'cyberbyte' ? 'lab-notes-tech' : '')) === 'lab-notes-tech' ? 'selected' : ''}>Seri: Catatan Lab Teknis</option>
                <option value="mitos-fakta" ${(activeItem.sosmedSeries || activeItem.carousel?.series || (activeItem.brandId === 'personal' ? 'mitos-fakta' : '')) === 'mitos-fakta' ? 'selected' : ''}>Seri: Mitos vs Fakta</option>
              </select>
              <select class="select" id="sosmed-format-${activeItem.id}" style="width:auto;height:34px;font-size:12px;" aria-label="Pilih format output">
                <option value="carousel-7">Carousel 7 Slide</option>
                <option value="mini-carousel">Mini Carousel 4 Slide</option>
                <option value="single-image">Single Image (1 Slide)</option>
                <option value="text-thread">Thread Teks</option>
              </select>
            `
                : ''
            }
            <button type="button" class="btn btn-primary" data-render-carousel="${activeItem.id}" ${isRendering ? 'disabled' : ''}>
              ${icon('layers')} ${isRendering ? 'Merender & Mengaudit Desain...' : category === 'sosmed' ? 'Render & Uji Kritikus Desain' : 'Approve & lanjut ke carousel'}
            </button>
            <button type="button" class="btn ${ctx.inlineEditItemId === activeItem.id ? 'btn-sage' : 'btn-secondary'}" data-toggle-inline-edit="${activeItem.id}">
              ${icon('sparkles')} ${ctx.inlineEditItemId === activeItem.id ? 'Tutup Editor Cepat' : 'Edit Teks & Slide'}
            </button>
          </div>

          <div class="inline-schedule">
            <input type="date" class="input mono" id="sched-date-${activeItem.id}" value="${escapeHtml(activeItem.scheduledDate || '')}" aria-label="Tanggal tayang" />
            <input type="time" class="input mono" id="sched-time-${activeItem.id}" value="${escapeHtml(defaultTime)}" aria-label="Jam tayang" />
            <button type="button" class="btn btn-sage" data-approve-schedule="${activeItem.id}">
              ${icon('calendar')} Approve &amp; jadwalin tayang
            </button>
          </div>
        </div>

        ${
          ctx.inlineEditItemId === activeItem.id
            ? `
          <form class="inline-editor-card" data-inline-edit-form="${activeItem.id}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <h3 class="panel-title" style="margin:0;">Editor Cepat Inline (Human-in-the-Loop 5 Detik)</h3>
                <div style="font-size:11.5px;color:var(--ink-secondary);">Ubah langsung judul, hook, naskah slide, atau caption lalu simpan &amp; render ulang tanpa menunggu agen dari nol.</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="submit" class="btn btn-secondary btn-sm" data-edit-mode="save">Simpan Teks</button>
                ${
                  activeItem.category === 'sosmed' || slides.length
                    ? `<button type="submit" class="btn btn-primary btn-sm" data-edit-mode="save-render">Simpan &amp; Render Ulang 7 Slide PNG</button>`
                    : ''
                }
              </div>
            </div>

            <div>
              <label class="field-label">Judul Konten</label>
              <input name="title" class="input" value="${escapeHtml(activeItem.title)}" required />
            </div>

            <div class="script-grid">
              <div>
                <label class="field-label">Hook Pembuka (0–3 Detik)</label>
                <textarea name="hook" class="textarea" style="min-height:66px;">${escapeHtml(activeItem.script?.hook || '')}</textarea>
              </div>
              <div>
                <label class="field-label">Inti Pesan &amp; Bukti</label>
                <textarea name="body" class="textarea" style="min-height:66px;">${escapeHtml(activeItem.script?.body || '')}</textarea>
              </div>
              <div>
                <label class="field-label">CTA &amp; Jembatan Monetisasi</label>
                <textarea name="cta" class="textarea" style="min-height:66px;">${escapeHtml(activeItem.script?.cta || '')}</textarea>
              </div>
            </div>

            ${
              (activeItem.script?.slides || []).length
                ? `
              <div>
                <label class="field-label" style="margin-bottom:6px;">Edit Langsung Slide 01 sampai 0${activeItem.script.slides.length} (Arketipe, Teks, Data Khusus &amp; Gambar)</label>
                <div class="inline-slides-grid">
                  ${activeItem.script.slides
                    .map(
                      (sl, idx) => `
                    <div class="inline-slide-box">
                      <div style="display:flex;gap:6px;align-items:center;margin-bottom:5px;">
                        <span class="mono" style="font-size:10.5px;font-weight:800;color:var(--accent-terracotta);">0${idx + 1}</span>
                        <input name="slide_tag_${idx}" class="input" style="height:26px;font-size:11px;padding:2px 7px;flex:1;" value="${escapeHtml(sl.tag || '')}" placeholder="Tag rubrik" />
                        <select name="slide_arch_${idx}" class="select" style="height:26px;font-size:10.5px;padding:0 6px;width:auto;">
                          <option value="">Auto</option>
                          ${ARCHETYPE_OPTIONS.map((a) => `<option value="${a.id}" ${sl.archetype === a.id ? 'selected' : ''}>${a.label}</option>`).join('')}
                        </select>
                      </div>
                      <input name="slide_head_${idx}" class="input" style="height:30px;font-size:12px;font-weight:700;margin-bottom:5px;" value="${escapeHtml(sl.headline || '')}" placeholder="Headline slide" />
                      <textarea name="slide_body_${idx}" class="textarea" style="min-height:52px;font-size:11.5px;margin-bottom:5px;">${escapeHtml(sl.body || '')}</textarea>
                      <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:6px;">
                        <input name="slide_stat_${idx}" class="input mono" style="height:26px;font-size:10.5px;padding:2px 6px;" value="${escapeHtml(sl.statValue || '')}" placeholder="Angka Stat (mis. 90%)" />
                        <input name="slide_stat_label_${idx}" class="input" style="height:26px;font-size:10.5px;padding:2px 6px;" value="${escapeHtml(sl.statLabel || '')}" placeholder="Label Stat / Sumber" />
                      </div>
                      <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:6px;">
                        <input name="slide_before_${idx}" class="input" style="height:26px;font-size:10.5px;padding:2px 6px;" value="${escapeHtml(sl.beforeText || '')}" placeholder="Sebelum / Mitos (opsional)" />
                        <input name="slide_after_${idx}" class="input" style="height:26px;font-size:10.5px;padding:2px 6px;" value="${escapeHtml(sl.afterText || '')}" placeholder="Sesudah / Fakta (opsional)" />
                      </div>
                      <div class="slide-media-edit-row">
                        ${
                          sl.imageUrl
                            ? `<img src="${sl.imageUrl}" alt="Media Slide 0${idx + 1}" class="slide-media-mini" /><button type="button" class="btn btn-ghost btn-sm" data-delete-slide-media="${activeItem.id}" data-slide-index="${idx}">Hapus Gambar</button>`
                            : `<span class="mono" style="font-size:10px;color:var(--ink-muted);">Belum ada gambar</span>`
                        }
                        <label class="btn btn-secondary btn-sm" style="cursor:pointer;margin-left:auto;">
                          + Gambar Slide
                          <input type="file" accept="image/png,image/jpeg,image/webp" data-upload-slide-media="${activeItem.id}" data-slide-index="${idx}" style="display:none;" />
                        </label>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>
            `
                : ''
            }

            <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:10px;">
              <div>
                <label class="field-label">Caption IG / TikTok / Reels</label>
                <textarea name="captionIg" class="textarea" style="min-height:78px;font-size:12px;">${escapeHtml(activeItem.captions?.igTiktok || '')}</textarea>
              </div>
              <div>
                <label class="field-label">Versi Thread X / Threads</label>
                <textarea name="captionX" class="textarea" style="min-height:78px;font-size:12px;">${escapeHtml(activeItem.captions?.xThread || '')}</textarea>
              </div>
              <div>
                <label class="field-label">Versi LinkedIn</label>
                <textarea name="captionLinkedin" class="textarea" style="min-height:78px;font-size:12px;">${escapeHtml(activeItem.captions?.linkedin || '')}</textarea>
              </div>
            </div>
          </form>
        `
            : ''
        }

        ${category === 'sosmed' ? renderHookVariationsSection(activeItem) : ''}

        ${category === 'animasi' ? domainBlocksHtml : ''}

        ${
          activeItem.script
            ? `
          <div class="script-grid">
            <div class="script-block">
              <div class="script-block-label">Hook Pembuka (0-3 Detik)</div>
              <p>${escapeHtml(activeItem.script.hook)}</p>
            </div>
            <div class="script-block">
              <div class="script-block-label">Inti Pesan &amp; Bukti</div>
              <p>${escapeHtml(activeItem.script.body)}</p>
            </div>
            <div class="script-block">
              <div class="script-block-label">CTA &amp; Jembatan Monetisasi</div>
              <p>${escapeHtml(activeItem.script.cta)}</p>
            </div>
          </div>
        `
            : ''
        }

        ${
          category === 'sosmed'
            ? `${renderSosmedPreviewAndCopy(activeItem, ctx)}${domainBlocksHtml}`
            : category === 'animasi'
            ? carouselSectionHtml
            : slides.length
            ? `${carouselSectionHtml}${domainBlocksHtml}`
            : `${domainBlocksHtml}${carouselSectionHtml}`
        }

        <!-- Kolom Minta Revisi -> Auto-Save ke Memori / Aturan Divisi -->
        <section class="revision-section">
          <form data-revision-form="${activeItem.id}">
            <h3 class="panel-title" style="margin-bottom:6px;">Minta Revisi (Otomatis Masuk Memori Divisi)</h3>
            <p style="margin:0 0 8px;font-size:12px;color:var(--ink-secondary);">Setiap arahan revisi langsung dicatat permanen ke <span class="mono">RULES_MEMORY.md</span> divisi terkait di Drive D: agar agen tidak mengulang kesalahan yang sama.</p>
            <textarea
              class="textarea"
              name="note"
              required
              placeholder="Contoh: Kurangi istilah teknis terlalu berat di slide 2, tambahkan contoh UMKM klinik atau kedai kopi..."
            ></textarea>
            <label class="checkbox-row">
              <input type="checkbox" name="dispatchAgent" />
              <span>Sekaligus jalankan <span class="mono">agy --agent ${escapeHtml(owner.agentSlug)}</span> untuk merevisi otomatis</span>
            </label>
            <button type="submit" class="btn btn-secondary">${icon('refresh')} Kirim Revisi &amp; Simpan ke Aturan Divisi</button>
          </form>

          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <h3 class="panel-title">Memori &amp; Aturan Divisi (${mem ? mem.rules.length : 0})</h3>
              <span class="mono" style="font-size:10.5px;color:var(--ink-muted);">${escapeHtml(mem?.divisionName || '')}</span>
            </div>
            <div class="mono" style="font-size:10.5px;color:var(--ink-muted);margin-top:2px;word-break:break-all;">${escapeHtml(mem?.path || '')}</div>
            <ul class="memory-list">
              ${
                mem && mem.rules.length
                  ? mem.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')
                  : `<li>Belum ada aturan revisi tambahan.</li>`
              }
            </ul>
          </div>
        </section>
      </div>
    `;
  }

  return `
    <div class="section-header">
      <div>
        <h1 class="page-title">${escapeHtml(title)}</h1>
        <p class="page-sub">${escapeHtml(subtitle)}</p>
      </div>
    </div>

    ${showCalendar ? renderCalendar7Days(ctx) : ''}

    <div class="hitl-bar">
      <div class="hitl-tabs" role="tablist" aria-label="Filter Antrian Human-in-the-Loop">
        ${bucketPills}
      </div>
      <span class="mono" style="font-size:12px;color:var(--ink-muted);">Human-in-the-Loop Queue</span>
    </div>

    <div class="hitl-split">
      <div class="hitl-list">${listHtml}</div>
      <div>${detailHtml}</div>
    </div>
  `;
}
