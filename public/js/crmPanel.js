/**
 * Cuan & Bisnis: Buku Kas Jujur, Atribusi UTM, Produk Digital CSV Import,
 * Lead Berbasis Izin & Review Mingguan Berbasis Aturan (Fase 6).
 * Default: honest empty state (Rp 0, nol angka demo palsu).
 */
import { icon } from './icons.js';
import { escapeHtml } from './office.js';

const INCOME_CATS = [
  ['bounty', 'Bounty'],
  ['lynk', 'Lynk.id'],
  ['gumroad', 'Gumroad'],
  ['jasa-audit', 'Jasa Audit'],
  ['monetisasi-konten', 'Monetisasi Konten']
];

const EXPENSE_CATS = [
  ['langganan', 'Langganan'],
  ['api', 'API / Kredit'],
  ['domain', 'Domain / Hosting'],
  ['lainnya', 'Lainnya']
];

const LEAD_SOURCES = [
  ['dm-masuk', 'DM Masuk'],
  ['komentar', 'Komentar'],
  ['referensi', 'Referensi'],
  ['izin-tertulis', 'Izin Tertulis']
];

const LEAD_STAGES = ['baru', 'diskusi', 'proposal', 'deal', 'selesai', 'arsip'];

function fmtRp(n) {
  const num = Math.round(Number(n) || 0);
  const sign = num < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(num).toLocaleString('id-ID')}`;
}

function buildClientUtmUrl(item) {
  const qs = new URLSearchParams({
    utm_source: 'instagram',
    utm_medium: item.category || 'sosmed',
    utm_campaign: item.brandId || 'aicraft',
    utm_content: item.id
  });
  return `https://lynk.id/aistudiohq?${qs.toString()}`;
}

export function renderCrmWorkspace(ctx) {
  const ledger = ctx.ledger || {
    demoMode: false,
    entries: [],
    attributions: [],
    digitalProducts: [],
    leads: [],
    metrics: { totalIncomeIdr: 0, totalExpenseIdr: 0, netBalanceIdr: 0, monthlyTargetIdr: 2000000, targetPct: 0, totalClicks: 0, leadCount: 0 },
    weeklyReview: { topWorking: [], underperforming: [], nextActions: [], numbers: {} }
  };
  const m = ledger.metrics || {};
  const subTab = ctx.cuanSubTab || 'buku-kas';
  const entries = ledger.entries || [];
  const attrs = ledger.attributions || [];
  const products = ledger.digitalProducts || [];
  const leads = ledger.leads || [];
  const review = ledger.weeklyReview || { topWorking: [], underperforming: [], nextActions: [] };
  const contentItems = (ctx.state?.items || []).filter((i) => ['sosmed', 'animasi'].includes(i.category));

  return `
    <section class="panel ledger-workspace">
      <!-- Top Header + Explicit Demo Mode Controls -->
      <div class="ledger-head">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h2 class="panel-title" style="margin:0;">Buku Kas &amp; Bisnis Studio</h2>
            ${
              ledger.demoMode
                ? `<span class="pill-tag terracotta mono">MODE DEMO AKTIF</span>`
                : `<span class="pill-tag sage mono">DATA NYATA (NON-DEMO)</span>`
            }
          </div>
          <p style="margin:3px 0 0;font-size:12.5px;color:var(--div-muted);">
            Catatan pemasukan, pengeluaran, atribusi UTM konten, produk digital (impor CSV Gumroad/Lynk.id), dan lead berbasis izin. Angka default jujur Rp 0 tanpa data buatan.
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${
            ledger.demoMode
              ? `<button type="button" class="btn btn-primary btn-sm" data-ledger-clear-demo>Hapus Data Demo</button>`
              : `<button type="button" class="btn btn-secondary btn-sm" data-ledger-enable-demo title="Muat contoh data bertanda [DEMO] yang bisa dihapus dalam 1 klik">Coba Mode Demo</button>`
          }
        </div>
      </div>

      ${
        ledger.demoMode
          ? `
        <div class="ledger-demo-banner">
          <span><strong>Mode Demo sedang aktif:</strong> Entri bertanda <span class="mono">[DEMO]</span> hanya contoh simulasi, bukan transaksi nyata.</span>
          <button type="button" class="btn btn-secondary btn-sm" data-ledger-clear-demo>Hapus Data Demo Sekarang</button>
        </div>
      `
          : ''
      }

      <!-- Tabular Accounting KPI Strip -->
      <div class="ledger-kpi-grid">
        <div class="ledger-kpi-card">
          <span class="ledger-kpi-k">Total Pemasukan</span>
          <strong class="ledger-kpi-v mono" style="color:var(--div-accent);">${fmtRp(m.totalIncomeIdr)}</strong>
          <span class="ledger-kpi-sub">Bounty, Lynk.id, Gumroad, Jasa</span>
        </div>
        <div class="ledger-kpi-card">
          <span class="ledger-kpi-k">Total Pengeluaran</span>
          <strong class="ledger-kpi-v mono">${fmtRp(m.totalExpenseIdr)}</strong>
          <span class="ledger-kpi-sub">Langganan, API, Domain</span>
        </div>
        <div class="ledger-kpi-card">
          <span class="ledger-kpi-k">Saldo Bersih</span>
          <strong class="ledger-kpi-v mono" style="color:${(m.netBalanceIdr || 0) < 0 ? '#A83232' : 'var(--div-ink)'};">${fmtRp(m.netBalanceIdr)}</strong>
          <span class="ledger-kpi-sub">${entries.length} transaksi tercatat</span>
        </div>
        <div class="ledger-kpi-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="ledger-kpi-k">Target Bulanan</span>
            <span class="mono" style="font-size:11.5px;font-weight:700;color:var(--div-accent);">${m.targetPct || 0}%</span>
          </div>
          <strong class="ledger-kpi-v mono">${fmtRp(m.monthlyTargetIdr)}</strong>
          <div class="ledger-target-track"><div class="ledger-target-fill" style="width:${m.targetPct || 0}%;"></div></div>
        </div>
      </div>

      <!-- Sub-Navigation -->
      <div class="ledger-subtabs" role="tablist" aria-label="Bagian Cuan & Bisnis">
        <button type="button" class="ledger-subtab ${subTab === 'buku-kas' ? 'active' : ''}" data-cuan-subtab="buku-kas">1. Buku Kas (${entries.length})</button>
        <button type="button" class="ledger-subtab ${subTab === 'utm' ? 'active' : ''}" data-cuan-subtab="utm">2. Atribusi &amp; UTM (${attrs.length})</button>
        <button type="button" class="ledger-subtab ${subTab === 'produk' ? 'active' : ''}" data-cuan-subtab="produk">3. Produk Digital (${products.length})</button>
        <button type="button" class="ledger-subtab ${subTab === 'leads' ? 'active' : ''}" data-cuan-subtab="leads">4. Lead Berbasis Izin (${leads.length})</button>
        <button type="button" class="ledger-subtab ${subTab === 'review' ? 'active' : ''}" data-cuan-subtab="review">5. Review Mingguan</button>
      </div>

      ${
        subTab === 'buku-kas'
          ? `
        <div class="ledger-two-col">
          <!-- Add Transaction Form -->
          <form class="ledger-box" data-ledger-add-tx-form style="display:flex;flex-direction:column;gap:8px;">
            <div class="ledger-box-title">Catat Transaksi Nyata</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <select name="type" class="select" data-ledger-tx-type>
                <option value="income">Pemasukan (+)</option>
                <option value="expense">Pengeluaran (-)</option>
              </select>
              <select name="category" class="select">
                <optgroup label="Pemasukan">${INCOME_CATS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</optgroup>
                <optgroup label="Pengeluaran">${EXPENSE_CATS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</optgroup>
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input name="amountIdr" type="number" min="1" required class="input mono" placeholder="Nominal Rp (mis. 59000)" />
              <input name="date" type="date" class="input mono" value="${new Date().toISOString().slice(0, 10)}" />
            </div>
            <input name="description" class="input" required placeholder="Keterangan transaksi (mis. Penjualan Kit Prompt Lynk.id)" />
            <input name="attributionId" class="input mono" placeholder="ID Atribusi Konten (opsional, mis. attr_socmed-cyberbyte-01)" />
            <button type="submit" class="btn btn-primary btn-sm">Simpan ke Buku Kas</button>
          </form>

          <!-- Ledger Entries Table -->
          <div class="ledger-box" style="overflow-x:auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
              <div class="ledger-box-title" style="margin:0;">Jurnal Transaksi</div>
              <form data-ledger-target-form style="display:flex;gap:6px;align-items:center;">
                <input name="targetIdr" type="number" min="100000" step="100000" class="input mono" style="width:140px;height:28px;font-size:11.5px;" value="${m.monthlyTargetIdr || 2000000}" aria-label="Target bulanan Rupiah" />
                <button type="submit" class="btn btn-secondary btn-sm">Ubah Target</button>
              </form>
            </div>
            ${
              entries.length
                ? `
              <table class="division-table ledger-table">
                <thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th style="text-align:right;">Nominal</th><th></th></tr></thead>
                <tbody>
                  ${entries
                    .map(
                      (e) => `
                    <tr>
                      <td class="mono" style="white-space:nowrap;">${escapeHtml(e.date)}</td>
                      <td><span class="pill-tag mono" style="font-size:10px;">${escapeHtml(e.category)}</span></td>
                      <td>${escapeHtml(e.description)} ${e.attributionId ? `<span class="mono" style="font-size:10px;color:var(--div-muted);">(${escapeHtml(e.attributionId)})</span>` : ''}</td>
                      <td class="mono" style="text-align:right;font-weight:700;color:${e.type === 'income' ? 'var(--div-accent)' : '#A83232'};white-space:nowrap;">
                        ${e.type === 'income' ? '+' : '-'}${fmtRp(e.amountIdr)}
                      </td>
                      <td style="text-align:right;"><button type="button" class="btn btn-ghost btn-sm" data-ledger-del-tx="${escapeHtml(e.id)}">×</button></td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            `
                : `<div class="empty-state">Buku kas masih kosong (Rp 0). Catat transaksi nyata pertamamu di sebelah kiri, impor CSV penjualan, atau klik "Coba Mode Demo" untuk melihat simulasi.</div>`
            }
          </div>
        </div>
      `
          : subTab === 'utm'
          ? `
        <div class="ledger-two-col">
          <div style="display:flex;flex-direction:column;gap:12px;">
            <form class="ledger-box" data-ledger-add-attr-form style="display:flex;flex-direction:column;gap:8px;">
              <div class="ledger-box-title">Catat Metrik Konten (Atribusi UTM)</div>
              <select name="itemId" class="select">
                ${contentItems.map((it) => `<option value="${escapeHtml(it.id)}">[${escapeHtml(it.category)}] ${escapeHtml(it.title.slice(0, 52))}</option>`).join('')}
              </select>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
                <input name="views" type="number" min="0" class="input mono" placeholder="Views" />
                <input name="clicks" type="number" min="0" class="input mono" placeholder="Klik UTM" />
                <input name="saves" type="number" min="0" class="input mono" placeholder="Simpan" />
              </div>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
                <input name="leads" type="number" min="0" class="input mono" placeholder="Lead" />
                <input name="sales" type="number" min="0" class="input mono" placeholder="Penjualan" />
                <input name="revenueIdr" type="number" min="0" class="input mono" placeholder="Omzet Rp" />
              </div>
              <button type="submit" class="btn btn-primary btn-sm">Simpan Metrik Atribusi</button>
            </form>

            <form class="ledger-box" data-ledger-import-attr-csv style="display:flex;flex-direction:column;gap:8px;">
              <div class="ledger-box-title">Impor CSV Metrik Konten</div>
              <textarea name="csv" class="textarea mono" style="min-height:74px;font-size:11px;" placeholder="itemId,title,views,clicks,saves,leads,sales,revenueIdr&#10;socmed-cyberbyte-01,Session Hijacking,3200,95,180,1,1,49000" required></textarea>
              <button type="submit" class="btn btn-secondary btn-sm">Impor CSV Atribusi</button>
            </form>
          </div>

          <div class="ledger-box">
            <div class="ledger-box-title">Tautan UTM Siap Salin &amp; Performa per Konten</div>
            <div style="display:flex;flex-direction:column;gap:8px;max-height:360px;overflow-y:auto;">
              ${contentItems
                .slice(0, 8)
                .map((it) => {
                  const attr = attrs.find((a) => a.itemId === it.id);
                  const utmUrl = attr?.utmUrl || buildClientUtmUrl(it);
                  return `
                  <div style="padding:8px 10px;border:1px solid var(--div-border);border-radius:4px;background:var(--div-bg);">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                      <div>
                        <div style="font-weight:700;font-size:12.5px;">${escapeHtml(it.title)}</div>
                        <div class="mono" style="font-size:10.5px;color:var(--div-muted);">ID: attr_${escapeHtml(it.id)}</div>
                      </div>
                      <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(utmUrl)}">${icon('copy')} Salin UTM</button>
                    </div>
                    <div class="mono" style="font-size:11px;margin-top:6px;display:flex;gap:12px;flex-wrap:wrap;color:var(--div-ink);">
                      <span>Views: <strong>${attr?.views ?? 0}</strong></span>
                      <span>Klik: <strong>${attr?.clicks ?? 0}</strong></span>
                      <span>Simpan: <strong>${attr?.saves ?? 0}</strong></span>
                      <span>Lead: <strong>${attr?.leads ?? 0}</strong></span>
                      <span style="color:var(--div-accent);">Omzet: <strong>${fmtRp(attr?.revenueIdr ?? 0)}</strong></span>
                    </div>
                  </div>
                `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `
          : subTab === 'produk'
          ? `
        <div class="ledger-two-col">
          <!-- Gumroad & Lynk.id Sales CSV Importer -->
          <form class="ledger-box" data-ledger-import-sales-csv style="display:flex;flex-direction:column;gap:8px;">
            <div class="ledger-box-title">Impor CSV Penjualan (Lynk.id / Gumroad)</div>
            <p style="margin:0;font-size:11.5px;color:var(--div-muted);">Tempel isi file ekspor CSV dari Lynk.id atau Gumroad. Order ID otomatis dideduplikasi agar omzet tidak tercatat ganda.</p>
            <select name="platform" class="select">
              <option value="lynk">Lynk.id (Rupiah)</option>
              <option value="gumroad">Gumroad (USD/IDR)</option>
            </select>
            <textarea name="csv" class="textarea mono" style="min-height:92px;font-size:11px;" placeholder="order_id,date,product,amount_idr,utm_content&#10;LYNK-001,2026-11-26,Kit Prompt Animasi AI,59000,socmed-aicraft-01" required></textarea>
            <button type="submit" class="btn btn-primary btn-sm">Impor ke Buku Kas &amp; Funnel Produk</button>
          </form>

          <!-- Product Catalog with Real Funnel Metrics & ZIP Bundle -->
          <div class="ledger-box">
            <div class="ledger-box-title">Katalog Produk Digital &amp; Funnel Konversi</div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${products
                .map((p) => {
                  const conv = p.clicks > 0 ? ((p.salesCount / p.clicks) * 100).toFixed(1) : '0.0';
                  return `
                  <div style="padding:10px 12px;border:1px solid var(--div-border);border-radius:4px;background:var(--div-bg);">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
                      <div>
                        <div style="font-weight:700;font-size:13px;">${escapeHtml(p.name)}</div>
                        <div class="mono" style="font-size:11px;color:var(--div-muted);">${escapeHtml(p.platform)} • ${fmtRp(p.priceIdr)} • status: ${escapeHtml(p.status)}</div>
                      </div>
                      <a class="btn btn-primary btn-sm" href="/api/export/pack/${encodeURIComponent(p.itemId)}" download="${p.itemId}-bundle.zip">Unduh Bundle .ZIP</a>
                    </div>
                    <div class="mono" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;font-size:11px;padding-top:8px;border-top:1px solid var(--div-border);">
                      <div>Tayang: <strong>${p.impressions || 0}</strong></div>
                      <div>Klik: <strong>${p.clicks || 0}</strong></div>
                      <div>Terjual: <strong>${p.salesCount || 0}</strong> (${conv}%)</div>
                      <div style="color:var(--div-accent);">Omzet: <strong>${fmtRp(p.revenueIdr || 0)}</strong></div>
                    </div>
                  </div>
                `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `
          : subTab === 'leads'
          ? `
        <div class="ledger-two-col">
          <form class="ledger-box" data-ledger-add-lead-form style="display:flex;flex-direction:column;gap:8px;">
            <div class="ledger-box-title">Tambah Lead Berbasis Izin</div>
            <p style="margin:0;font-size:11.5px;color:var(--div-muted);">Draf balasan hanya aktif jika kontak menghubungi lebih dulu (DM/komentar/referensi) atau memberi izin tertulis. Tidak ada alur scan lalu cold outreach.</p>
            <input name="name" class="input" required placeholder="Nama kontak / usaha" />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <select name="source" class="select">
                ${LEAD_SOURCES.map(([v, l]) => `<option value="${v}">Sumber: ${l}</option>`).join('')}
              </select>
              <select name="auditPermissionStatus" class="select">
                <option value="belum-ada">Izin Audit: Belum ada</option>
                <option value="izin-tertulis">Izin Audit: Izin tertulis</option>
                <option value="selesai">Izin Audit: Selesai</option>
              </select>
            </div>
            <input name="contact" class="input" placeholder="Kontak (IG DM / WA / Email)" />
            <input name="domain" class="input mono" placeholder="Domain klien (opsional, biarkan kosong jika belum ada)" value="" />
            <textarea name="notes" class="textarea" style="min-height:54px;" placeholder="Catatan kebutuhan atau konteks percakapan..."></textarea>
            <label style="font-size:11.5px;display:flex;align-items:center;gap:6px;">
              <input type="checkbox" name="permissionGranted" checked /> Kontak sudah memberi izin komunikasi / menghubungi lebih dulu
            </label>
            <button type="submit" class="btn btn-primary btn-sm">Simpan Lead</button>
          </form>

          <div class="ledger-box">
            <div class="ledger-box-title">Daftar Lead Aktif (${leads.length})</div>
            ${
              leads.length
                ? leads
                    .map(
                      (l) => `
                  <div style="padding:10px 12px;border:1px solid var(--div-border);border-radius:4px;background:var(--div-bg);margin-bottom:8px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                      <div>
                        <strong style="font-size:13px;">${escapeHtml(l.name)}</strong>
                        <span class="pill-tag mono" style="font-size:10px;margin-left:6px;">${escapeHtml(l.source)}</span>
                        <span class="pill-tag ${l.permissionGranted ? 'sage' : 'terracotta'} mono" style="font-size:10px;">${l.permissionGranted ? 'IZIN AKTIF' : 'BELUM ADA IZIN'}</span>
                      </div>
                      <select class="select mono" style="width:auto;height:28px;font-size:11px;" data-ledger-lead-stage="${escapeHtml(l.id)}" aria-label="Tahap lead">
                        ${LEAD_STAGES.map((st) => `<option value="${st}" ${l.stage === st ? 'selected' : ''}>${st}</option>`).join('')}
                      </select>
                    </div>
                    <div class="mono" style="font-size:11px;color:var(--div-muted);margin-top:3px;">${escapeHtml(l.contact || '-')} ${l.domain ? `• ${escapeHtml(l.domain)}` : ''} • Izin audit: ${escapeHtml(l.auditPermissionStatus)}</div>
                    ${l.notes ? `<div style="font-size:12px;margin-top:5px;">${escapeHtml(l.notes)}</div>` : ''}
                    <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
                      ${
                        l.replyDraft
                          ? `<button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(l.replyDraft)}">${icon('copy')} Salin Draf Balasan</button>`
                          : `<span style="font-size:11px;color:#A83232;">Draf pesan dinonaktifkan sampai kontak menghubungi atau memberi izin tertulis.</span>`
                      }
                      <button type="button" class="btn btn-ghost btn-sm" data-ledger-del-lead="${escapeHtml(l.id)}">Hapus</button>
                    </div>
                  </div>
                `
                    )
                    .join('')
                : `<div class="empty-state">Belum ada lead masuk. Tambahkan kontak yang sudah menghubungi lewat DM, komentar, referensi, atau izin tertulis.</div>`
            }
          </div>
        </div>
      `
          : `
        <!-- Rule-Based Weekly Review (Deterministic, ZERO LLM) -->
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="font-size:12px;color:var(--div-muted);">Review mingguan deterministik dari Buku Kas &amp; UTM nyata. Otomatis tersimpan tiap Senin pagi ke Drive D:.</div>
          <button type="button" class="btn btn-secondary btn-sm" data-export-weekly-review>Ekspor Review Mingguan (.MD)</button>
        </div>
        <div class="ledger-review-grid">
          <div class="ledger-box">
            <div class="ledger-box-title">Top 3 Paling Bekerja</div>
            <ul class="ledger-review-list">
              ${(review.topWorking || []).map((x) => `<li><strong>${escapeHtml(x.title)}</strong><div>${escapeHtml(x.reason)}</div></li>`).join('')}
            </ul>
          </div>
          <div class="ledger-box">
            <div class="ledger-box-title">Top 3 Perlu Evaluasi</div>
            <ul class="ledger-review-list">
              ${(review.underperforming || []).map((x) => `<li><strong>${escapeHtml(x.title)}</strong><div>${escapeHtml(x.reason)}</div></li>`).join('')}
            </ul>
          </div>
          <div class="ledger-box">
            <div class="ledger-box-title">Aksi Konkret Minggu Depan (Berbasis Aturan)</div>
            <ol class="ledger-review-list">
              ${(review.nextActions || []).map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
            </ol>
          </div>
        </div>
      `
      }
    </section>
  `;
}
