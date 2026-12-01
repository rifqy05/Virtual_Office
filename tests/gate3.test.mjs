import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { listCuratedSkills, loadSkillContent, classifySecurityOperation } from '../server/skillRegistry.mjs';

test('Gate 3 Lazy Skill Registry loads all curated MIT skills cleanly from Drive D:', () => {
  const reg = listCuratedSkills();
  assert.equal(reg.opuscarInstalled, true);
  assert.equal(reg.totalCuratedSkills, 43);

  const resGroup = reg.groups.find((g) => g.domain === 'research');
  const socGroup = reg.groups.find((g) => g.domain === 'social');
  const secGroup = reg.groups.find((g) => g.domain === 'security');
  const animGroup = reg.groups.find((g) => g.domain === 'animation');
  const engGroup = reg.groups.find((g) => g.domain === 'engineering');

  assert.equal(resGroup.count, 6);
  assert.equal(socGroup.count, 7);
  assert.equal(secGroup.count, 17);
  assert.equal(animGroup.count, 9);
  assert.equal(engGroup.count, 4);
  assert.equal(animGroup.skills.filter((s) => s.assignedEmployee === 'tiara').length, 9);

  // Verify Blue Team -> Fajar and Red Team / AppSec -> Dimas
  assert.equal(secGroup.skills.filter((s) => s.assignedEmployee === 'fajar').length, 10);
  assert.equal(secGroup.skills.filter((s) => s.assignedEmployee === 'dimas').length, 7);

  // Verify NOTICE.md and LICENSE exist in every curated directory
  for (const g of reg.groups) {
    assert.equal(fs.existsSync(path.join(reg.skillsRoot, g.folder, 'NOTICE.md')), true);
    assert.equal(fs.existsSync(path.join(reg.skillsRoot, g.folder, 'LICENSE')), true);
  }

  // Lazy load single skill on demand
  const loaded = loadSkillContent('security', 'red-owasp-top-10-web');
  assert.ok(loaded && loaded.content.length > 200);
  assert.equal(loadSkillContent('security', '../../etc/passwd'), null);
});

test('Gate 3 Security Operation Classifier blocks high-risk auto-execution and allows passive review', () => {
  const high = classifySecurityOperation({ actionType: 'active_scan_exploit', target: 'example.com', authorized: true });
  assert.equal(high.riskLevel, 'HIGH');
  assert.equal(high.requiresHumanApproval, true);
  assert.equal(high.autoExecuteAllowed, false);

  const low = classifySecurityOperation({ actionType: 'passive_code_review', target: 'server/index.mjs', authorized: true });
  assert.equal(low.riskLevel, 'LOW');
  assert.equal(low.autoExecuteAllowed, true);
});
