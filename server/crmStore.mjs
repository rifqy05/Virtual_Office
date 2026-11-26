import fs from 'node:fs';
import path from 'node:path';
import { APP_ROOT } from './catalog.mjs';

const CRM_FILE = path.join(APP_ROOT, 'data', 'crm-clients.json');

const LEAD_STAGES = ['prospek', 'outreach', 'followup', 'deal', 'gugur'];

function createDefaultCrm() {
  return {
    leads: [
      {
        id: 'lead-demo-01',
        company: 'Klinik Sehat Nusantara (Demo UMKM)',
        domain: 'klinik-demo.example.com',
        contact: 'Owner / Admin WA',
        grade: 'D',
        score: 35,
        missingHeaders: 'HSTS, CSP, X-Frame-Options',
        packageName: 'Paket Hardening Web UMKM (3 Hari)',
        valueIdr: 1500000,
        stage: 'outreach',
        outreachDraft: 'Halo Kak, saya Rifqy (Informatika — fokus keamanan web). Saya lihat skor HTTP header web masih D (35/100) karena HSTS & CSP belum aktif. Saya sudah siapkan ringkasan audit PDF gratis 1 halaman, boleh saya kirimkan?',
        notes: 'Contoh pipeline prospek Arif. Klik "Simpan ke Pipeline Arif" di tab Cyber SOC untuk menambah prospek nyata dari hasil scan.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'lead-demo-02',
        company: 'Kopi Roastery Lokal (Demo UMKM)',
        domain: 'roastery-demo.example.com',
        contact: 'IG DM @roastery',
        grade: 'C',
        score: 55,
        missingHeaders: 'CSP, Permissions-Policy',
        packageName: 'Audit + Video Explainer AI 9:16',
        valueIdr: 950000,
        stage: 'prospek',
        outreachDraft: 'Halo Kak, saya bantu audit keamanan web + produksi video explainer 9:16 untuk toko online UMKM. Sudah saya cek header webnya di skor C (55/100), izin kirim ringkasan perbaikannya ya.',
        notes: 'Potensi cross-sell jasa hardening + konten video AI Craft Studio.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ],
    digitalProducts: [
      {
        id: 'prod-lynk-01',
        itemId: 'biz-lynk-01',
        name: 'Kit Prompt & Storyboard Animasi AI Sinematik (30 Prompt)',
        platform: 'Lynk.id & Gumroad',
        priceIdr: 59000,
        salesCount: 0,
        liveUrl: 'https://lynk.id/aicraftstudio',
        status: 'siap-upload'
      },
      {
        id: 'prod-lynk-02',
        itemId: 'soc-audit-01',
        name: 'Checklist & Template Audit Security Header UMKM (CyberByte ID)',
        platform: 'Lynk.id',
        priceIdr: 49000,
        salesCount: 0,
        liveUrl: 'https://lynk.id/cyberbyteid',
        status: 'draft'
      }
    ],
    updatedAt: new Date().toISOString()
  };
}

export function loadCrmState() {
  try {
    if (fs.existsSync(CRM_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CRM_FILE, 'utf8'));
      if (Array.isArray(parsed.leads)) {
        if (!Array.isArray(parsed.digitalProducts)) parsed.digitalProducts = createDefaultCrm().digitalProducts;
        return parsed;
      }
    }
  } catch {}
  const fresh = createDefaultCrm();
  saveCrmState(fresh);
  return fresh;
}

export function saveCrmState(data) {
  fs.mkdirSync(path.dirname(CRM_FILE), { recursive: true });
  data.updatedAt = new Date().toISOString();
  const tmp = `${CRM_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, CRM_FILE);
  return data;
}

export function getCrmSummary(data = loadCrmState()) {
  const leads = data.leads || [];
  const activeLeads = leads.filter((l) => !['deal', 'gugur'].includes(l.stage));
  const wonLeads = leads.filter((l) => l.stage === 'deal');
  const pipelineIdr = activeLeads.reduce((s, l) => s + (Number(l.valueIdr) || 0), 0);
  const wonIdr = wonLeads.reduce((s, l) => s + (Number(l.valueIdr) || 0), 0);
  const prodRevIdr = (data.digitalProducts || []).reduce((s, p) => s + (Number(p.priceIdr) || 0) * (Number(p.salesCount) || 0), 0);
  return {
    ...data,
    metrics: {
      totalLeads: leads.length,
      activeCount: activeLeads.length,
      wonCount: wonLeads.length,
      pipelineIdr,
      wonIdr: wonIdr + prodRevIdr
    }
  };
}

export function addCrmLead(payload = {}) {
  const data = loadCrmState();
  const domain = String(payload.domain || payload.hostname || '').trim().toLowerCase();
  const company = String(payload.company || domain || 'Prospek UMKM Baru').trim();
  if (!company) throw new Error('Nama klien atau domain wajib diisi.');

  // Avoid duplicate domain lead; update existing if same domain!
  const existing = domain ? data.leads.find((l) => l.domain === domain) : null;
  if (existing) {
    existing.grade = payload.grade || existing.grade;
    existing.score = payload.score ?? existing.score;
    existing.missingHeaders = payload.missingHeaders ?? existing.missingHeaders;
    existing.outreachDraft = payload.outreachDraft || existing.outreachDraft;
    existing.updatedAt = new Date().toISOString();
    saveCrmState(data);
    return { lead: existing, crm: getCrmSummary(data), updated: true };
  }

  const lead = {
    id: `lead-${Date.now().toString(36)}`,
    company,
    domain: domain || '-',
    contact: String(payload.contact || 'WhatsApp / Email Bisnis').trim(),
    grade: String(payload.grade || 'C').trim().toUpperCase(),
    score: Number(payload.score ?? 50),
    missingHeaders: String(payload.missingHeaders || 'HSTS, CSP').trim(),
    packageName: String(payload.packageName || 'Hardening Security Web UMKM').trim(),
    valueIdr: Math.max(0, Number(payload.valueIdr ?? 1250000)),
    stage: LEAD_STAGES.includes(payload.stage) ? payload.stage : 'prospek',
    outreachDraft: String(payload.outreachDraft || '').trim(),
    notes: String(payload.notes || '').trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  data.leads.unshift(lead);
  saveCrmState(data);
  return { lead, crm: getCrmSummary(data), updated: false };
}

export function updateCrmLead(id, patch = {}) {
  const data = loadCrmState();
  const lead = data.leads.find((l) => l.id === id);
  if (!lead) throw new Error('Prospek tidak ditemukan.');
  if (patch.stage && LEAD_STAGES.includes(patch.stage)) lead.stage = patch.stage;
  if (patch.valueIdr !== undefined) lead.valueIdr = Math.max(0, Number(patch.valueIdr) || 0);
  if (patch.notes !== undefined) lead.notes = String(patch.notes);
  if (patch.contact !== undefined) lead.contact = String(patch.contact);
  if (patch.packageName !== undefined) lead.packageName = String(patch.packageName);
  lead.updatedAt = new Date().toISOString();
  saveCrmState(data);
  return { lead, crm: getCrmSummary(data) };
}

export function deleteCrmLead(id) {
  const data = loadCrmState();
  const before = data.leads.length;
  data.leads = data.leads.filter((l) => l.id !== id);
  if (data.leads.length === before) throw new Error('Prospek tidak ditemukan.');
  saveCrmState(data);
  return { crm: getCrmSummary(data) };
}

export function updateDigitalProduct(id, patch = {}) {
  const data = loadCrmState();
  const prod = (data.digitalProducts || []).find((p) => p.id === id);
  if (!prod) throw new Error('Produk digital tidak ditemukan.');
  if (patch.salesCount !== undefined) prod.salesCount = Math.max(0, Number(patch.salesCount) || 0);
  if (patch.liveUrl !== undefined) prod.liveUrl = String(patch.liveUrl).trim();
  if (patch.status !== undefined) prod.status = String(patch.status).trim();
  saveCrmState(data);
  return { product: prod, crm: getCrmSummary(data) };
}
