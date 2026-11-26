import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  loadLedgerState,
  getLedgerSummary,
  addLedgerEntry,
  enableDemoMode,
  clearDemoData,
  buildUtmLink,
  importAttributionCsv,
  importDigitalSalesCsv,
  addPermissionLead,
  buildPermissionReplyDraft,
  generateWeeklyReview
} from '../server/ledgerStore.mjs';

const TMP_LEDGER = 'D:\\temp\\test-cuan-ledger.json';

test('Ledger defaults to honest empty state (Rp 0, zero fake leads), and Mode Demo cleanly adds and removes ONLY demo rows', () => {
  try { fs.unlinkSync(TMP_LEDGER); } catch {}
  const init = getLedgerSummary(loadLedgerState(TMP_LEDGER));
  assert.equal(init.demoMode, false);
  assert.equal(init.metrics.totalIncomeIdr, 0);
  assert.equal(init.metrics.totalExpenseIdr, 0);
  assert.equal(init.metrics.netBalanceIdr, 0);
  assert.equal(init.leads.length, 0);

  // Add 1 real transaction
  const realTx = addLedgerEntry(
    { type: 'income', category: 'bounty', amountIdr: 500000, description: 'Bounty validasi nyata' },
    TMP_LEDGER
  );
  assert.equal(realTx.summary.metrics.totalIncomeIdr, 500000);

  // Enable Demo Mode -> adds clearly tagged demo rows
  const withDemo = enableDemoMode(TMP_LEDGER);
  assert.equal(withDemo.summary.demoMode, true);
  assert.ok(withDemo.summary.metrics.totalIncomeIdr > 500000);
  assert.ok(withDemo.summary.entries.some((e) => e.isDemo));

  // 1-click Hapus Data Demo -> purges ONLY demo rows, preserves real Rp 500.000 transaction!
  const cleaned = clearDemoData(TMP_LEDGER);
  assert.equal(cleaned.summary.demoMode, false);
  assert.equal(cleaned.summary.metrics.totalIncomeIdr, 500000);
  assert.equal(cleaned.summary.entries.filter((e) => e.isDemo).length, 0);
});

test('UTM builder, Attribution CSV import, and Gumroad/Lynk.id CSV sales import work with order deduplication', () => {
  try { fs.unlinkSync(TMP_LEDGER); } catch {}
  const utm = buildUtmLink({ itemId: 'socmed-cyberbyte-01', brandId: 'cyberbyte', category: 'sosmed', platform: 'instagram' });
  assert.ok(utm.includes('utm_content=socmed-cyberbyte-01'));
  assert.ok(utm.includes('utm_campaign=cyberbyte'));

  const attrCsv = [
    'itemId,title,brandId,views,clicks,saves,leads,sales,revenueIdr',
    'socmed-cyberbyte-01,Session Hijacking,cyberbyte,3200,95,180,1,0,0'
  ].join('\n');
  const attrRes = importAttributionCsv(attrCsv, TMP_LEDGER);
  assert.equal(attrRes.imported, 1);
  assert.equal(attrRes.summary.metrics.totalClicks, 95);

  const salesCsv = [
    'order_id,date,product,amount_idr,utm_content',
    'LYNK-9001,2026-11-26,Kit Prompt Animasi AI,59000,socmed-cyberbyte-01',
    'LYNK-9002,2026-11-26,Checklist Audit Header,49000,socmed-cyberbyte-01'
  ].join('\n');
  const s1 = importDigitalSalesCsv(salesCsv, 'lynk', TMP_LEDGER);
  assert.equal(s1.imported, 2);
  assert.equal(s1.summary.metrics.totalIncomeIdr, 108000);

  // Re-importing same CSV must skip duplicates cleanly
  const s2 = importDigitalSalesCsv(salesCsv, 'lynk', TMP_LEDGER);
  assert.equal(s2.imported, 0);
  assert.equal(s2.skipped, 2);
  assert.equal(s2.summary.metrics.totalIncomeIdr, 108000);

  // Rule-based weekly review produces concrete non-empty summary without em dashes
  const rev = generateWeeklyReview(loadLedgerState(TMP_LEDGER));
  assert.equal(rev.numbers.totalIncomeIdr, 108000);
  assert.ok(rev.topWorking.length >= 1);
  assert.ok(rev.nextActions.length >= 1);
  assert.ok(!JSON.stringify(rev).includes('\u2014'));
});

test('Permission-based leads block reply drafts unless inbound contact or explicit written permission', () => {
  try { fs.unlinkSync(TMP_LEDGER); } catch {}
  // Unsolicited / no permission -> replyDraft MUST be null!
  const noPerm = addPermissionLead(
    { name: 'Kontak Tanpa Izin', source: 'izin-tertulis', permissionGranted: false },
    TMP_LEDGER
  );
  assert.equal(noPerm.lead.permissionGranted, false);
  assert.equal(noPerm.lead.replyDraft, null);
  assert.equal(buildPermissionReplyDraft(noPerm.lead), null);

  // Inbound DM -> replyDraft enabled!
  const inbound = addPermissionLead(
    { name: 'Pemilik Toko Kopi', source: 'dm-masuk', contact: 'IG DM' },
    TMP_LEDGER
  );
  assert.equal(inbound.lead.permissionGranted, true);
  assert.ok(typeof inbound.lead.replyDraft === 'string' && inbound.lead.replyDraft.includes('DM'));
});
