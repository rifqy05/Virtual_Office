/**
 * Honest Accounting Ledger, Content UTM Attribution, Digital Product CSV Importer,
 * Permission-Based Leads, and Rule-Based Weekly Review (Fase 6 — ZERO fake demo numbers by default).
 */

import fs from 'node:fs';
import path from 'node:path';
import { APP_ROOT } from './catalog.mjs';

const DEFAULT_LEDGER_FILE = path.join(APP_ROOT, 'data', 'cuan-ledger.json');
const LEGACY_CRM_FILE = path.join(APP_ROOT, 'data', 'crm-clients.json');

export const INCOME_CATEGORIES = ['bounty', 'lynk', 'gumroad', 'jasa-audit', 'monetisasi-konten'];
export const EXPENSE_CATEGORIES = ['langganan', 'api', 'domain', 'lainnya'];
export const LEAD_SOURCES = ['dm-masuk', 'komentar', 'referensi', 'izin-tertulis'];
export const LEAD_STAGES = ['baru', 'diskusi', 'proposal', 'deal', 'selesai', 'arsip'];

function createHonestEmptyLedger() {
  return {
    version: 2,
    demoMode: false,
    monthlyTargetIdr: 2000000,
    entries: [],
    attributions: [],
    digitalProducts: [
      {
        id: 'prod-lynk-01',
        itemId: 'biz-lynk-01',
        name: 'Kit Prompt & Storyboard Animasi AI (30 Prompt)',
        platform: 'Lynk.id & Gumroad',
        priceIdr: 59000,
        liveUrl: 'https://lynk.id/aicraftstudio',
        status: 'siap-upload',
        impressions: 0,
        clicks: 0,
        checkouts: 0,
        salesCount: 0,
        revenueIdr: 0
      },
      {
        id: 'prod-lynk-02',
        itemId: 'soc-audit-01',
        name: 'Checklist & Template Audit Security Header UMKM',
        platform: 'Lynk.id',
        priceIdr: 49000,
        liveUrl: 'https://lynk.id/cyberbyteid',
        status: 'draft',
        impressions: 0,
        clicks: 0,
        checkouts: 0,
        salesCount: 0,
        revenueIdr: 0
      }
    ],
    leads: [],
    importedOrderIds: [],
    updatedAt: new Date().toISOString()
  };
}

/**
 * Clean one-time migration from legacy crm-clients.json:
 * Preserves any real user-entered non-demo products/leads while purging fake demo seeds
 * (`lead-demo-01`, `lead-demo-02`, `(Demo UMKM)`).
 */
export function loadLedgerState(ledgerFile = DEFAULT_LEDGER_FILE) {
  try {
    if (fs.existsSync(ledgerFile)) {
      const parsed = JSON.parse(fs.readFileSync(ledgerFile, 'utf8'));
      if (parsed && Array.isArray(parsed.entries)) {
        if (!Array.isArray(parsed.attributions)) parsed.attributions = [];
        if (!Array.isArray(parsed.digitalProducts)) parsed.digitalProducts = createHonestEmptyLedger().digitalProducts;
        if (!Array.isArray(parsed.leads)) parsed.leads = [];
        if (!Array.isArray(parsed.importedOrderIds)) parsed.importedOrderIds = [];
        return parsed;
      }
    }
  } catch {}

  const fresh = createHonestEmptyLedger();
  // Migrate non-demo data from legacy crm-clients.json if present on disk
  if (ledgerFile === DEFAULT_LEDGER_FILE && fs.existsSync(LEGACY_CRM_FILE)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_CRM_FILE, 'utf8'));
      if (Array.isArray(legacy.digitalProducts) && legacy.digitalProducts.length) {
        fresh.digitalProducts = legacy.digitalProducts.map((p) => ({
          id: p.id,
          itemId: p.itemId || 'biz-lynk-01',
          name: p.name,
          platform: p.platform || 'Lynk.id',
          priceIdr: Number(p.priceIdr) || 0,
          liveUrl: p.liveUrl || '',
          status: p.status || 'draft',
          impressions: Number(p.impressions) || 0,
          clicks: Number(p.clicks) || 0,
          checkouts: Number(p.checkouts) || 0,
          salesCount: Number(p.salesCount) || 0,
          revenueIdr: (Number(p.priceIdr) || 0) * (Number(p.salesCount) || 0)
        }));
      }
      // Only migrate non-demo leads (strip fake Demo UMKM rows!)
      if (Array.isArray(legacy.leads)) {
        const realLeads = legacy.leads.filter(
          (l) => !String(l.id || '').startsWith('lead-demo-') && !String(l.company || '').includes('(Demo')
        );
        fresh.leads = realLeads.map((l) => ({
          id: l.id,
          name: l.company,
          domain: l.domain || '',
          contact: l.contact || '',
          source: 'izin-tertulis',
          permissionGranted: false,
          auditPermissionStatus: 'belum-ada',
          stage: 'baru',
          notes: l.notes || '',
          createdAt: l.createdAt || new Date().toISOString()
        }));
      }
    } catch {}
  }

  saveLedgerState(fresh, ledgerFile);
  return fresh;
}

export function saveLedgerState(data, ledgerFile = DEFAULT_LEDGER_FILE) {
  fs.mkdirSync(path.dirname(ledgerFile), { recursive: true });
  data.updatedAt = new Date().toISOString();
  const tmp = `${ledgerFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, ledgerFile);
  return data;
}

export function buildUtmLink({ baseUrl = 'https://lynk.id/aistudiohq', itemId, brandId = 'aicraft', category = 'sosmed', platform = 'instagram' } = {}) {
  const cleanBase = String(baseUrl || 'https://lynk.id/aistudiohq').replace(/\?.*$/, '');
  const qs = new URLSearchParams({
    utm_source: String(platform || 'instagram').toLowerCase().replace(/[^a-z0-9_-]/g, ''),
    utm_medium: String(category || 'sosmed').toLowerCase().replace(/[^a-z0-9_-]/g, ''),
    utm_campaign: String(brandId || 'aicraft').toLowerCase().replace(/[^a-z0-9_-]/g, ''),
    utm_content: String(itemId || 'general').replace(/[^a-z0-9_-]/gi, '')
  });
  return `${cleanBase}?${qs.toString()}`;
}

export function addLedgerEntry(payload = {}, ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  const type = payload.type === 'expense' ? 'expense' : 'income';
  const validCats = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const category = validCats.includes(payload.category) ? payload.category : validCats[0];
  const amountIdr = Math.max(0, Math.round(Number(payload.amountIdr) || 0));
  if (amountIdr <= 0) throw new Error('Nominal transaksi harus lebih dari Rp 0.');
  const description = String(payload.description || '').trim();
  if (!description) throw new Error('Keterangan transaksi wajib diisi.');

  const entry = {
    id: `tx-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
    date: String(payload.date || new Date().toISOString().slice(0, 10)),
    type,
    category,
    amountIdr,
    description,
    sourceRef: String(payload.sourceRef || '').trim(),
    attributionId: String(payload.attributionId || '').trim(),
    isDemo: Boolean(payload.isDemo),
    createdAt: new Date().toISOString()
  };
  data.entries.unshift(entry);
  saveLedgerState(data, ledgerFile);
  return { entry, summary: getLedgerSummary(data) };
}

export function deleteLedgerEntry(entryId, ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  data.entries = data.entries.filter((e) => e.id !== entryId);
  saveLedgerState(data, ledgerFile);
  return { summary: getLedgerSummary(data) };
}

export function setMonthlyTarget(targetIdr, ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  data.monthlyTargetIdr = Math.max(100000, Math.round(Number(targetIdr) || 2000000));
  saveLedgerState(data, ledgerFile);
  return { summary: getLedgerSummary(data) };
}

export function upsertAttribution(payload = {}, ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  const itemId = String(payload.itemId || '').trim();
  if (!itemId) throw new Error('Item ID konten wajib diisi untuk atribusi UTM.');
  const idx = data.attributions.findIndex((a) => a.itemId === itemId);
  const record = {
    attributionId: `attr_${itemId}`,
    itemId,
    title: String(payload.title || itemId).trim(),
    brandId: String(payload.brandId || 'aicraft'),
    category: String(payload.category || 'sosmed'),
    utmUrl: buildUtmLink({ itemId, brandId: payload.brandId, category: payload.category, platform: payload.platform || 'instagram' }),
    views: Math.max(0, Math.round(Number(payload.views) || 0)),
    clicks: Math.max(0, Math.round(Number(payload.clicks) || 0)),
    saves: Math.max(0, Math.round(Number(payload.saves) || 0)),
    leads: Math.max(0, Math.round(Number(payload.leads) || 0)),
    sales: Math.max(0, Math.round(Number(payload.sales) || 0)),
    revenueIdr: Math.max(0, Math.round(Number(payload.revenueIdr) || 0)),
    isDemo: Boolean(payload.isDemo),
    updatedAt: new Date().toISOString()
  };
  if (idx >= 0) data.attributions[idx] = { ...data.attributions[idx], ...record };
  else data.attributions.unshift(record);
  saveLedgerState(data, ledgerFile);
  return { attribution: record, summary: getLedgerSummary(data) };
}

function parseSimpleCsv(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const splitRow = (line) => {
    const out = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQ = !inQ;
      else if (ch === ',' && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  return lines.slice(1).map((ln) => {
    const cols = splitRow(ln);
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = cols[i] ?? '';
    });
    return obj;
  });
}

export function importAttributionCsv(csvText, ledgerFile = DEFAULT_LEDGER_FILE) {
  const rows = parseSimpleCsv(csvText);
  if (!rows.length) throw new Error('CSV kosong atau tidak memiliki baris data (wajib header + minimal 1 baris).');
  let imported = 0;
  for (const r of rows) {
    const itemId = r.itemid || r.item_id || r.utm_content || r.content || '';
    if (!itemId) continue;
    upsertAttribution(
      {
        itemId,
        title: r.title || itemId,
        brandId: r.brandid || r.brand || 'aicraft',
        category: r.category || 'sosmed',
        views: Number(r.views || 0),
        clicks: Number(r.clicks || 0),
        saves: Number(r.saves || 0),
        leads: Number(r.leads || 0),
        sales: Number(r.sales || 0),
        revenueIdr: Number(r.revenueidr || r.revenue || 0)
      },
      ledgerFile
    );
    imported++;
  }
  return { imported, summary: getLedgerSummary(loadLedgerState(ledgerFile)) };
}

/**
 * Imports sales CSV exports from Gumroad or Lynk.id into ledger entries + digitalProducts + attribution.
 * Deduplicates by orderId so re-importing the same CSV never double-counts revenue.
 */
export function importDigitalSalesCsv(csvText, platform = 'lynk', ledgerFile = DEFAULT_LEDGER_FILE) {
  const rows = parseSimpleCsv(csvText);
  if (!rows.length) throw new Error('CSV penjualan kosong atau format header tidak dikenali.');
  const data = loadLedgerState(ledgerFile);
  const cat = String(platform).toLowerCase().includes('gumroad') ? 'gumroad' : 'lynk';
  let imported = 0;
  let skipped = 0;

  for (const r of rows) {
    const orderId = r.orderid || r.order_id || r.saleid || r.id || `${cat}-${r.date || ''}-${r.product || r.item || ''}-${r.amount || r.price || ''}`;
    if (data.importedOrderIds.includes(orderId)) {
      skipped++;
      continue;
    }
    const prodName = r.product || r.productname || r.item || r.itemname || 'Produk Digital';
    const rawAmt = String(r.amountidr || r.totalidr || r.amount || r.price || r.total || '0').replace(/[^0-9.]/g, '');
    let amountIdr = Math.round(Number(rawAmt) || 0);
    // If Gumroad USD amount looks like $9 or $5.00 (< 500), convert cleanly at transparent estimate only when currency=USD
    if (cat === 'gumroad' && (String(r.currency || '').toUpperCase() === 'USD' || (amountIdr > 0 && amountIdr < 500))) {
      amountIdr = Math.round(Number(rawAmt) * 16000);
    }
    if (amountIdr <= 0) continue;

    const utmContent = r.utmcontent || r.utm_content || '';
    const txDate = (r.date || r.purchasedate || r.createdat || new Date().toISOString().slice(0, 10)).slice(0, 10);

    data.entries.unshift({
      id: `tx-csv-${Date.now().toString(36)}-${imported}`,
      date: txDate,
      type: 'income',
      category: cat,
      amountIdr,
      description: `${cat === 'gumroad' ? 'Gumroad' : 'Lynk.id'}: ${prodName}`,
      sourceRef: orderId,
      attributionId: utmContent ? `attr_${utmContent}` : '',
      isDemo: false,
      createdAt: new Date().toISOString()
    });
    data.importedOrderIds.push(orderId);

    // Match product in catalog
    const prod = data.digitalProducts.find((p) => p.name.toLowerCase().includes(prodName.toLowerCase().slice(0, 12))) || data.digitalProducts[0];
    if (prod) {
      prod.salesCount = (Number(prod.salesCount) || 0) + 1;
      prod.revenueIdr = (Number(prod.revenueIdr) || 0) + amountIdr;
    }
    if (utmContent) {
      const attr = data.attributions.find((a) => a.itemId === utmContent);
      if (attr) {
        attr.sales = (Number(attr.sales) || 0) + 1;
        attr.revenueIdr = (Number(attr.revenueIdr) || 0) + amountIdr;
      }
    }
    imported++;
  }

  saveLedgerState(data, ledgerFile);
  return { imported, skipped, summary: getLedgerSummary(data) };
}

export function updateProductFunnel(productId, patch = {}, ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  const p = data.digitalProducts.find((x) => x.id === productId);
  if (!p) throw new Error('Produk digital tidak ditemukan.');
  if (patch.impressions !== undefined) p.impressions = Math.max(0, Number(patch.impressions) || 0);
  if (patch.clicks !== undefined) p.clicks = Math.max(0, Number(patch.clicks) || 0);
  if (patch.checkouts !== undefined) p.checkouts = Math.max(0, Number(patch.checkouts) || 0);
  if (patch.salesCount !== undefined) {
    p.salesCount = Math.max(0, Number(patch.salesCount) || 0);
    p.revenueIdr = p.salesCount * (Number(p.priceIdr) || 0);
  }
  if (patch.status !== undefined) p.status = String(patch.status).trim();
  saveLedgerState(data, ledgerFile);
  return { product: p, summary: getLedgerSummary(data) };
}

/**
 * Permission-Based Lead (Fase 6):
 * Reply/message draft is ONLY generated when lead initiated contact (dm-masuk/komentar/referensi)
 * OR explicitly granted written permission (`permissionGranted === true`).
 * ZERO unsolicited cold-outreach from scanning!
 */
export function buildPermissionReplyDraft(lead) {
  const inbound = ['dm-masuk', 'komentar', 'referensi'].includes(lead.source);
  if (!inbound && !lead.permissionGranted) {
    return null;
  }
  const opener =
    lead.source === 'dm-masuk'
      ? `Halo ${lead.name}, terima kasih sudah menghubungi lewat DM.`
      : lead.source === 'komentar'
      ? `Halo ${lead.name}, melanjutkan pertanyaan kamu di komentar.`
      : lead.source === 'referensi'
      ? `Halo ${lead.name}, terima kasih atas referensi dari kenalan kita.`
      : `Halo ${lead.name}, terima kasih atas izin tertulis yang sudah diberikan.`;
  return `${opener} Saya sudah catat kebutuhan proyeknya. Kalau cocok, kita bisa jadwalkan obrolan singkat 15 menit untuk menyepakati ruang lingkup dan estimasi pengerjaan.`;
}

export function addPermissionLead(payload = {}, ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  const name = String(payload.name || payload.company || '').trim();
  if (!name) throw new Error('Nama kontak/klien wajib diisi.');
  const source = LEAD_SOURCES.includes(payload.source) ? payload.source : 'dm-masuk';
  const inbound = ['dm-masuk', 'komentar', 'referensi'].includes(source);
  const permissionGranted = inbound ? true : Boolean(payload.permissionGranted);

  const lead = {
    id: `lead-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
    name,
    domain: String(payload.domain || '').trim(),
    contact: String(payload.contact || '').trim(),
    source,
    permissionGranted,
    auditPermissionStatus: ['belum-ada', 'izin-tertulis', 'selesai'].includes(payload.auditPermissionStatus)
      ? payload.auditPermissionStatus
      : 'belum-ada',
    stage: LEAD_STAGES.includes(payload.stage) ? payload.stage : 'baru',
    notes: String(payload.notes || '').trim(),
    replyDraft: null,
    isDemo: Boolean(payload.isDemo),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  lead.replyDraft = buildPermissionReplyDraft(lead);

  data.leads.unshift(lead);
  saveLedgerState(data, ledgerFile);
  return { lead, summary: getLedgerSummary(data) };
}

export function updatePermissionLead(leadId, patch = {}, ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  const lead = data.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead tidak ditemukan.');
  if (patch.stage && LEAD_STAGES.includes(patch.stage)) lead.stage = patch.stage;
  if (patch.auditPermissionStatus && ['belum-ada', 'izin-tertulis', 'selesai'].includes(patch.auditPermissionStatus)) {
    lead.auditPermissionStatus = patch.auditPermissionStatus;
  }
  if (patch.permissionGranted !== undefined) lead.permissionGranted = Boolean(patch.permissionGranted);
  if (patch.notes !== undefined) lead.notes = String(patch.notes);
  lead.replyDraft = buildPermissionReplyDraft(lead);
  lead.updatedAt = new Date().toISOString();
  saveLedgerState(data, ledgerFile);
  return { lead, summary: getLedgerSummary(data) };
}

export function deletePermissionLead(leadId, ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  data.leads = data.leads.filter((l) => l.id !== leadId);
  saveLedgerState(data, ledgerFile);
  return { summary: getLedgerSummary(data) };
}

export function enableDemoMode(ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  // Avoid duplicating demo rows if already active
  clearDemoData(ledgerFile);
  const fresh = loadLedgerState(ledgerFile);
  const today = new Date().toISOString().slice(0, 10);
  fresh.demoMode = true;
  fresh.entries.unshift(
    {
      id: 'demo-tx-1',
      date: today,
      type: 'income',
      category: 'lynk',
      amountIdr: 177000,
      description: '[DEMO] 3x penjualan Kit Prompt Animasi AI',
      sourceRef: 'DEMO-LYNK-01',
      attributionId: 'attr_socmed-aicraft-01',
      isDemo: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'demo-tx-2',
      date: today,
      type: 'income',
      category: 'bounty',
      amountIdr: 850000,
      description: '[DEMO] Reward Low Finding VDP Lab',
      sourceRef: 'DEMO-YWH-01',
      attributionId: '',
      isDemo: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'demo-tx-3',
      date: today,
      type: 'expense',
      category: 'domain',
      amountIdr: 165000,
      description: '[DEMO] Perpanjangan domain proyek',
      sourceRef: 'DEMO-EXP-01',
      attributionId: '',
      isDemo: true,
      createdAt: new Date().toISOString()
    }
  );
  fresh.attributions.unshift(
    {
      attributionId: 'attr_socmed-cyberbyte-01',
      itemId: 'socmed-cyberbyte-01',
      title: '[DEMO] 1 Detik Sebelum Akun Kena Session Hijacking',
      brandId: 'cyberbyte',
      category: 'sosmed',
      utmUrl: buildUtmLink({ itemId: 'socmed-cyberbyte-01', brandId: 'cyberbyte', category: 'sosmed' }),
      views: 4200,
      clicks: 118,
      saves: 240,
      leads: 2,
      sales: 1,
      revenueIdr: 49000,
      isDemo: true,
      updatedAt: new Date().toISOString()
    },
    {
      attributionId: 'attr_socmed-aicraft-01',
      itemId: 'socmed-aicraft-01',
      title: '[DEMO] Kunci Wajah Karakter di 10 Episode',
      brandId: 'aicraft',
      category: 'sosmed',
      utmUrl: buildUtmLink({ itemId: 'socmed-aicraft-01', brandId: 'aicraft', category: 'sosmed' }),
      views: 6800,
      clicks: 194,
      saves: 390,
      leads: 1,
      sales: 3,
      revenueIdr: 177000,
      isDemo: true,
      updatedAt: new Date().toISOString()
    }
  );
  fresh.leads.unshift({
    id: 'demo-lead-1',
    name: '[DEMO] Studio Kreatif Lokal',
    domain: '',
    contact: 'IG DM @studiokreatif',
    source: 'dm-masuk',
    permissionGranted: true,
    auditPermissionStatus: 'belum-ada',
    stage: 'diskusi',
    notes: 'Contoh lead masuk lewat DM (berbasis izin). Klik "Hapus Data Demo" untuk kembali ke buku kas kosong.',
    replyDraft: buildPermissionReplyDraft({ name: '[DEMO] Studio Kreatif Lokal', source: 'dm-masuk', permissionGranted: true }),
    isDemo: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });
  saveLedgerState(fresh, ledgerFile);
  return { summary: getLedgerSummary(fresh) };
}

export function clearDemoData(ledgerFile = DEFAULT_LEDGER_FILE) {
  const data = loadLedgerState(ledgerFile);
  data.demoMode = false;
  data.entries = (data.entries || []).filter((e) => !e.isDemo);
  data.attributions = (data.attributions || []).filter((a) => !a.isDemo);
  data.leads = (data.leads || []).filter((l) => !l.isDemo);
  saveLedgerState(data, ledgerFile);
  return { summary: getLedgerSummary(data) };
}

/**
 * Deterministic Rule-Based Weekly Review (ZERO LLM!).
 */
export function generateWeeklyReview(data) {
  const entries = data.entries || [];
  const attrs = data.attributions || [];
  const prods = data.digitalProducts || [];
  const leads = data.leads || [];

  const totalIncome = entries.filter((e) => e.type === 'income').reduce((s, e) => s + (Number(e.amountIdr) || 0), 0);
  const totalExpense = entries.filter((e) => e.type === 'expense').reduce((s, e) => s + (Number(e.amountIdr) || 0), 0);
  const net = totalIncome - totalExpense;
  const targetPct = data.monthlyTargetIdr ? Math.min(100, Math.round((totalIncome / data.monthlyTargetIdr) * 100)) : 0;

  // Top 3 working items (by revenue, then clicks, then saves)
  const rankedAttrs = [...attrs].sort(
    (a, b) => (b.revenueIdr - a.revenueIdr) || (b.clicks - a.clicks) || (b.saves - a.saves)
  );
  const topWorking = rankedAttrs.slice(0, 3).map((a) => ({
    title: a.title,
    reason: `${a.clicks} klik, ${a.saves} simpan, Rp ${a.revenueIdr.toLocaleString('id-ID')} atribusi`
  }));
  if (!topWorking.length) {
    topWorking.push({ title: 'Belum ada data atribusi konten', reason: 'Catat klik/simpan UTM atau impor CSV setelah posting pertama.' });
  }

  // Top 3 underperforming or missing areas
  const underperforming = [];
  const lowAttrs = [...attrs].filter((a) => a.views > 0 && a.clicks < 10).slice(0, 2);
  for (const la of lowAttrs) {
    underperforming.push({ title: la.title, reason: `${la.views} tayangan tapi hanya ${la.clicks} klik CTA` });
  }
  const zeroSaleProds = prods.filter((p) => (p.salesCount || 0) === 0).slice(0, 2);
  for (const zp of zeroSaleProds) {
    underperforming.push({ title: zp.name, reason: `Belum ada penjualan tercatat (status: ${zp.status})` });
  }
  if (totalIncome === 0) {
    underperforming.push({ title: 'Pemasukan bulan ini masih Rp 0', reason: 'Belum ada transaksi pemasukan nyata yang dicatat di buku kas.' });
  }

  // Concrete rule-based next-week actions
  const nextActions = [];
  if (totalIncome === 0) {
    nextActions.push('Publikasikan 1 produk digital siap jual di Lynk.id dengan tautan UTM aktif dari tab Atribusi.');
  } else if (targetPct < 100) {
    const gap = Math.max(0, data.monthlyTargetIdr - totalIncome);
    nextActions.push(`Sisa target bulanan Rp ${gap.toLocaleString('id-ID')}: dorong kanal dengan rasio klik tertinggi minggu ini.`);
  }
  const openPermLeads = leads.filter((l) => l.permissionGranted && ['baru', 'diskusi'].includes(l.stage));
  if (openPermLeads.length) {
    nextActions.push(`Tindak lanjuti ${openPermLeads.length} lead berizin aktif (${openPermLeads[0].name}) menggunakan draf balasan.`);
  } else {
    nextActions.push('Tambahkan CTA komentar/DM yang jelas di akhir carousel agar lead masuk secara sukarela.');
  }
  if (attrs.length < 3) {
    nextActions.push('Pasang tautan UTM di minimal 3 konten Sosmed/Animasi lalu catat metrik mingguan (views, klik, simpan).');
  }

  return {
    generatedAt: new Date().toISOString(),
    isDemo: Boolean(data.demoMode),
    numbers: {
      totalIncomeIdr: totalIncome,
      totalExpenseIdr: totalExpense,
      netBalanceIdr: net,
      targetPct,
      totalClicks: attrs.reduce((s, a) => s + (a.clicks || 0), 0),
      totalLeads: leads.length
    },
    topWorking: topWorking.slice(0, 3),
    underperforming: underperforming.slice(0, 3),
    nextActions: nextActions.slice(0, 3)
  };
}

export function getLedgerSummary(data = loadLedgerState()) {
  const entries = data.entries || [];
  const totalIncomeIdr = entries.filter((e) => e.type === 'income').reduce((s, e) => s + (Number(e.amountIdr) || 0), 0);
  const totalExpenseIdr = entries.filter((e) => e.type === 'expense').reduce((s, e) => s + (Number(e.amountIdr) || 0), 0);
  const netBalanceIdr = totalIncomeIdr - totalExpenseIdr;
  const targetIdr = Number(data.monthlyTargetIdr) || 2000000;
  const targetPct = Math.min(100, Math.round((totalIncomeIdr / Math.max(1, targetIdr)) * 100));

  const incomeByCategory = {};
  for (const c of INCOME_CATEGORIES) incomeByCategory[c] = 0;
  const expenseByCategory = {};
  for (const c of EXPENSE_CATEGORIES) expenseByCategory[c] = 0;

  for (const e of entries) {
    if (e.type === 'income') incomeByCategory[e.category] = (incomeByCategory[e.category] || 0) + (Number(e.amountIdr) || 0);
    else expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + (Number(e.amountIdr) || 0);
  }

  return {
    ...data,
    metrics: {
      totalIncomeIdr,
      totalExpenseIdr,
      netBalanceIdr,
      monthlyTargetIdr: targetIdr,
      targetPct,
      entryCount: entries.length,
      leadCount: (data.leads || []).length,
      permissionLeadCount: (data.leads || []).filter((l) => l.permissionGranted).length,
      totalClicks: (data.attributions || []).reduce((s, a) => s + (Number(a.clicks) || 0), 0),
      incomeByCategory,
      expenseByCategory
    },
    weeklyReview: generateWeeklyReview(data)
  };
}
