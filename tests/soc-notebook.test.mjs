import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  loadNotebookWorkspace,
  addSocAsset,
  upsertSocFinding,
  addReconNote,
  addLabLog,
  toggleWstgItem,
  getSocNotebookMetrics,
  buildPlatformReportMarkdown,
  buildSanitizedSosmedDraftFromFinding
} from '../server/socNotebook.mjs';
import { lintSosmedContent } from '../server/copyLinter.mjs';

const TMP_WS = 'D:\\temp\\test-soc-notebook.json';

test('SOC Notebook migrates cleanly, manages Assets/Findings/Recon/Lab/WSTG, and tracks payout/hours', () => {
  try { fs.unlinkSync(TMP_WS); } catch {}
  const ws0 = loadNotebookWorkspace(TMP_WS);
  assert.ok(ws0.programs.length >= 1);
  const progId = ws0.programs[0].id;
  assert.ok(ws0.targetChecklists[progId].length >= 10);

  const { asset } = addSocAsset({ programId: progId, host: 'api.example.com', assetType: 'api', techStack: 'Node + Nginx' }, TMP_WS);
  assert.equal(asset.host, 'api.example.com');

  const { finding } = upsertSocFinding(
    {
      programId: progId,
      assetId: asset.id,
      title: 'IDOR pada Endpoint Profil Akun Uji',
      targetHost: 'api.example.com',
      status: 'draf',
      impact: 'Akun uji B dapat membaca metadata akun uji A karena kurang validasi kepemilikan.',
      reproductionSteps: '1. Login akun B.\n2. Ubah parameter id menjadi milik akun A.',
      hoursSpent: 3.5,
      payoutIdr: 0
    },
    TMP_WS
  );
  assert.equal(finding.status, 'draf');
  assert.equal(finding.timeline.length, 1);

  const updated = upsertSocFinding({ id: finding.id, title: finding.title, status: 'dibayar', payoutIdr: 4500000 }, TMP_WS);
  assert.equal(updated.finding.status, 'dibayar');
  assert.equal(updated.finding.timeline.length, 2);

  addReconNote({ programId: progId, host: 'api.example.com', category: 'Auth', body: 'JWT RS256 dengan TTL 15 menit' }, TMP_WS);
  addLabLog({ platform: 'PortSwigger', roomName: 'Access Control Lab 02', durationMin: 60, technique: 'IDOR', lessonsLearned: 'Selalu cek UUID vs numeric ID di server' }, TMP_WS);
  const wstg = toggleWstgItem(progId, 'WSTG-ATHZ-02', 'finding', TMP_WS);
  assert.equal(wstg.progress.completed, 1);
  assert.equal(wstg.progress.findings, 1);

  const metrics = getSocNotebookMetrics(wstg.workspace);
  assert.equal(metrics.assetCount, 1);
  assert.equal(metrics.findingCount, 1);
  assert.equal(metrics.acceptedFindingCount, 1);
  assert.equal(metrics.totalPayoutIdr, 4500000);
  assert.equal(metrics.totalBountyHours, 3.5);
  assert.equal(metrics.totalLabHours, 1.0);

  // All 4 platform report templates generate structured markdown
  for (const plat of ['YesWeHack', 'HackerOne', 'Bugcrowd', 'Program Sendiri']) {
    const md = buildPlatformReportMarkdown(updated.finding, wstg.workspace.programs[0], plat);
    assert.ok(md.includes(finding.title));
    assert.ok(md.length > 120);
  }
});

test('"Jadikan Konten" strictly strips target name, domain, IP, and emails unless resolved AND disclosureAllowed === true', () => {
  const prog = { id: 'p1', name: 'BankRahasia Corp', inScope: ['*.bankrahasia.co.id'] };
  const secretFinding = {
    id: 'fnd-secret',
    title: 'Kebocoran Session Cookie di api.bankrahasia.co.id (203.0.113.45)',
    targetHost: 'api.bankrahasia.co.id',
    status: 'triase',
    disclosureAllowed: false,
    cvss: { score: 7.4, severity: 'High', vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N' },
    impact: 'Server BankRahasia Corp pada https://api.bankrahasia.co.id/v1 (203.0.113.45) milik sec@bankrahasia.co.id belum memasang HttpOnly.'
  };

  // Case 1: Unresolved finding -> MUST redact EVERY sensitive identifier and enter butuh-lu
  const draft1 = buildSanitizedSosmedDraftFromFinding(secretFinding, prog);
  assert.equal(draft1.status, 'butuh-lu', 'Must NEVER auto-publish');
  assert.equal(draft1.sanitized, true);
  const blob1 = JSON.stringify(draft1).toLowerCase();
  assert.ok(!blob1.includes('bankrahasia'), 'Target/program name must be redacted');
  assert.ok(!blob1.includes('203.0.113.45'), 'IP address must be redacted');
  assert.ok(!blob1.includes('sec@'), 'Email must be redacted');

  // Draft must also pass Stop-Slop Copy Linter!
  const lint1 = lintSosmedContent({
    hook: draft1.script.hook,
    body: draft1.script.body,
    cta: draft1.script.cta,
    slides: draft1.script.slides
  });
  assert.equal(lint1.pass, true, `Sanitized draft should pass Stop-Slop Linter, got: ${JSON.stringify(lint1.violations)}`);

  // Case 2: Resolved (dibayar) BUT disclosureAllowed === false -> STILL MUST REDACT!
  const draft2 = buildSanitizedSosmedDraftFromFinding({ ...secretFinding, status: 'dibayar', disclosureAllowed: false }, prog);
  assert.equal(draft2.sanitized, true);
  assert.ok(!JSON.stringify(draft2).toLowerCase().includes('bankrahasia'));

  // Case 3: Resolved (dibayar) AND disclosureAllowed === true -> public mode allowed, STILL butuh-lu!
  const draft3 = buildSanitizedSosmedDraftFromFinding({ ...secretFinding, status: 'dibayar', disclosureAllowed: true }, prog);
  assert.equal(draft3.sanitized, false);
  assert.equal(draft3.status, 'butuh-lu');
  assert.equal(draft3.disclosureMode, 'public-disclosed');
});
