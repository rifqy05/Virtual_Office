import { icon } from './icons.js';
import { escapeHtml } from './office.js';

const STAGE_OPTIONS = [
  { id: 'prospek', label: 'Prospek Baru' },
  { id: 'outreach', label: 'Sudah Outreach' },
  { id: 'followup', label: 'Follow-Up' },
  { id: 'deal', label: 'DEAL / Cuan' },
  { id: 'gugur', label: 'Gugur' }
];

function formatRp(n) {
  const num = Number(n) || 0;
  return `Rp${num.toLocaleString('id-ID')}`;
}

export function renderCrmWorkspace(ctx) {
  const crm = ctx.crm || { leads: [], digitalProducts: [], metrics: { totalLeads: 0, activeCount: 0, wonCount: 0, pipelineIdr: 0, wonIdr: 0 } };
  const m = crm.metrics || { totalLeads: 0, activeCount: 0, wonCount: 0, pipelineIdr: 0, wonIdr: 0 };
  const leads = crm.leads || [];
  const products = crm.digitalProducts || [];

  return `
    <section class="panel crm-workspace">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h2 class="panel-title" style="margin:0;">Mini CRM Pipeline Klien (Arif) &amp; Etalase Produk Digital (Ayu)</h2>
            <span class="pill-tag sage mono">Terhubung Cyber SOC → Cuan</span>
          </div>
          <p style="margin:3px 0 0;font-size:12px;color:var(--ink-secondary);">
            Setiap web UMKM yang diaudit Fajar di tab Cyber SOC bisa langsung disimpan 1 klik ke sini lengkap dengan skor header, draf outreach WhatsApp, dan estimasi nilai proyek.
          </p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-toggle-add-crm-lead>
          ${ctx.crmShowAddLead ? 'Tutup Form Prospek' : '+ Tambah Prospek Klien'}
        </button>
      </div>

      <!-- KPI Revenue Strip -->
      <div class="crm-kpi-grid">
        <div class="crm-kpi">
          <div class="crm-kpi-k">Prospek Aktif</div>
          <div class="crm-kpi-v mono">${m.activeCount} <span style="font-size:11px;font-weight:600;color:var(--ink-muted);">/ ${m.totalLeads} total</span></div>
        </div>
        <div class="crm-kpi">
          <div class="crm-kpi-k">Potensi Pipeline Aktif</div>
          <div class="crm-kpi-v mono" style="color:var(--accent-terracotta);">${formatRp(m.pipelineIdr)}</div>
        </div>
        <div class="crm-kpi">
          <div class="crm-kpi-k">Omzet Terealisasi (Deal + Produk)</div>
          <div class="crm-kpi-v mono" style="color:var(--accent-sage);">${formatRp(m.wonIdr)}</div>
        </div>
        <div class="crm-kpi">
          <div class="crm-kpi-k">Klien Deal</div>
          <div class="crm-kpi-v mono">${m.wonCount} proyek</div>
        </div>
      </div>

      ${
        ctx.crmShowAddLead
          ? `
        <form data-add-crm-lead-form class="crm-add-form">
          <input name="company" class="input" placeholder="Nama UMKM / Klien (mis. Klinik Gigi Melati)" required />
          <input name="domain" class="input mono" placeholder="Domain (mis. klinikmelati.id)" />
          <input name="contact" class="input" placeholder="Kontak WA / Email / IG" />
          <input name="packageName" class="input" placeholder="Paket (mis. Hardening Web 3 Hari)" value="Paket Hardening Security Web UMKM" />
          <input name="valueIdr" type="number" class="input mono" placeholder="Nilai Proyek (Rp)" value="1250000" />
          <button type="submit" class="btn btn-sage btn-sm">Simpan ke Pipeline Arif</button>
        </form>
      `
          : ''
      }

      <!-- Pipeline Table -->
      <div style="overflow-x:auto;">
        <table class="division-table crm-table">
          <thead>
            <tr>
              <th>Klien &amp; Domain</th>
              <th>Skor Audit</th>
              <th>Paket &amp; Nilai</th>
              <th>Tahap Pipeline</th>
              <th style="text-align:right;">Aksi Cepat</th>
            </tr>
          </thead>
          <tbody>
            ${
              leads.length
                ? leads
                    .map(
                      (l) => `
                  <tr>
                    <td>
                      <div style="font-weight:700;color:var(--ink-primary);">${escapeHtml(l.company)}</div>
                      <div class="mono" style="font-size:11px;color:var(--ink-muted);">${escapeHtml(l.domain)} • ${escapeHtml(l.contact)}</div>
                      ${l.missingHeaders ? `<div style="font-size:11px;color:var(--accent-terracotta);margin-top:2px;">Temuan: ${escapeHtml(l.missingHeaders)}</div>` : ''}
                    </td>
                    <td>
                      <span class="pill-tag ${['A', 'B'].includes(l.grade) ? 'sage' : 'terracotta'} mono">${escapeHtml(l.grade)} (${l.score}/100)</span>
                    </td>
                    <td>
                      <div style="font-weight:700;font-size:12px;">${escapeHtml(l.packageName)}</div>
                      <div class="mono" style="font-size:11.5px;color:var(--accent-sage);font-weight:700;">${formatRp(l.valueIdr)}</div>
                    </td>
                    <td>
                      <select class="select" style="width:145px;height:30px;padding:2px 8px;font-size:11.5px;" data-crm-stage="${escapeHtml(l.id)}" aria-label="Tahap prospek">
                        ${STAGE_OPTIONS.map((o) => `<option value="${o.id}" ${l.stage === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}
                      </select>
                    </td>
                    <td style="text-align:right;white-space:nowrap;">
                      <div style="display:inline-flex;gap:5px;">
                        ${l.outreachDraft ? `<button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(l.outreachDraft)}">${icon('copy')} Salin WA</button>` : ''}
                        <button type="button" class="btn btn-ghost btn-sm" data-crm-delete="${escapeHtml(l.id)}" title="Hapus prospek">×</button>
                      </div>
                    </td>
                  </tr>
                `
                    )
                    .join('')
                : `<tr><td colspan="5" style="text-align:center;color:var(--ink-muted);padding:16px;">Belum ada prospek. Jalankan audit pasif di tab Cyber SOC lalu klik "Simpan ke Pipeline Arif".</td></tr>`
            }
          </tbody>
        </table>
      </div>

      <!-- Digital Products Counter Strip (Ayu — Lynk.id / Gumroad) -->
      <div style="border-top:1px solid var(--border-oak);padding-top:12px;">
        <div style="font-size:12px;font-weight:800;margin-bottom:8px;color:var(--ink-primary);">Etalase Produk Digital Lynk.id / Gumroad (Ayu)</div>
        <div class="crm-prod-grid">
          ${products
            .map(
              (p) => `
            <div class="crm-prod-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <div>
                  <div style="font-weight:700;font-size:12.5px;">${escapeHtml(p.name)}</div>
                  <div class="mono" style="font-size:11px;color:var(--ink-muted);">${escapeHtml(p.platform)} • ${formatRp(p.priceIdr)}</div>
                </div>
                <span class="pill-tag sage mono">${p.salesCount} terjual</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap;">
                <span class="mono" style="font-size:11.5px;font-weight:700;color:var(--accent-sage);">Omzet: ${formatRp(p.priceIdr * p.salesCount)}</span>
                <div style="display:flex;gap:5px;">
                  <button type="button" class="btn btn-secondary btn-sm" data-crm-add-sale="${escapeHtml(p.id)}" data-crm-next-sales="${p.salesCount + 1}">+1 Terjual</button>
                  <a class="btn btn-primary btn-sm" href="/api/export/pack/${encodeURIComponent(p.itemId)}" download="${p.itemId}-bundle-lynk-id.zip">Unduh Bundle .ZIP</a>
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </section>
  `;
}
