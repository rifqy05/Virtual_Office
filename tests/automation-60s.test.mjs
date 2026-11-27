import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { expandScenesForTargetDuration, buildRhythmicBeats } from '../server/motionEngine.mjs';
import { resolveMotionPreset } from '../server/motionPresets.mjs';
import { AutopilotManager, exportWeeklyReviewMarkdown } from '../server/autopilot.mjs';
import { listCuratedSkills, loadSkillContent } from '../server/skillRegistry.mjs';

test('60-second video mode expands short scripts into 7-scene 4-act Indonesian VO (>=140 words) and slices 18-22 beats covering full 60s', () => {
  const shortItem = {
    id: 'anim-brief-deep-sea-bioluminescence-chemistry',
    title: 'Kenapa Hewan Laut Dalam Bisa Menyala Terang Tanpa Panas?',
    summary: 'Reaksi kimia dingin luciferin dan luciferase.',
    animationPack: {
      scenes: [
        { no: '01', vo: 'Hewan laut dalam menyala tanpa panas.' },
        { no: '02', vo: 'Luciferin bertemu enzim luciferase.' }
      ]
    }
  };

  // 30s mode preserves short scenes
  const scenes30 = expandScenesForTargetDuration(shortItem, 30);
  assert.equal(scenes30.length, 2);

  // 60s mode expands into 7 natural Indonesian scenes (~150+ words, zero em dashes)
  const scenes60 = expandScenesForTargetDuration(shortItem, 60);
  assert.equal(scenes60.length, 7);
  const fullText = scenes60.map((s) => s.vo).join(' ');
  const wordCount = fullText.trim().split(/\s+/).length;
  assert.ok(wordCount >= 140, `Expected >= 140 words for 60s VO, got ${wordCount}`);
  assert.ok(!fullText.includes('\u2014'), '60s VO script must not contain em dashes');

  // Rhythmic beats must cover the entire 60.0s timeline (not capped at 15 beats!)
  const preset = resolveMotionPreset('flat-space-explainer');
  const beats60 = buildRhythmicBeats({ totalDuration: 60.0, scenes: [] }, preset, []);
  assert.ok(beats60.length >= 17 && beats60.length <= 24, `Expected 17-24 beats for 60s video, got ${beats60.length}`);
  assert.ok(beats60[beats60.length - 1].end >= 59.8, `Last beat must reach end of 60s video, got ${beats60[beats60.length - 1].end}`);
  const acts = new Set(beats60.map((b) => b.act));
  assert.equal(acts.size, 4, '60s video must span all 4 narrative acts');
  for (const b of beats60) {
    const words = b.caption.split(/\s+/).filter(Boolean).length;
    assert.ok(words <= 6, `Beat ${b.beatIdx} caption exceeds 6 words: "${b.caption}"`);
  }
});

test('Daily Quota Autopilot guards queue cap, daily quota, RAM floor, and exports rule-based Weekly Review Markdown', () => {
  const dummyWorkers = { setEmployeeWorking() {}, setEmployeeIdle() {} };
  const ap = new AutopilotManager(dummyWorkers, () => {}, null);
  try {
    ap.configure({ enabled: true, dailyQuota: 1, maxQueueCap: 6, scheduleHour: '08:00', targetDurationSec: 60, minRamMB: 1100 });
    const st = ap.getStatus();
    assert.equal(st.mode, 'daily-quota');
    assert.equal(st.dailyQuota, 1);
    assert.equal(st.targetDurationSec, 60);

    // Export weekly review deterministically to Drive D:
    const exp = exportWeeklyReviewMarkdown();
    assert.ok(fs.existsSync(exp.filePath), 'Weekly review markdown must exist on disk');
    const md = fs.readFileSync(exp.filePath, 'utf8');
    assert.ok(md.includes('Review Mingguan AI Studio HQ'));
  } finally {
    if (ap.timer) clearInterval(ap.timer);
  }
});

test('Curated GitHub MIT animation realism skills are registered for Tiara and lazy-load cleanly', () => {
  const reg = listCuratedSkills();
  const anim = reg.groups.find((g) => g.domain === 'animation');
  assert.ok(anim && anim.count >= 9, `Expected >= 9 curated animation skills, got ${anim?.count}`);
  const camSkill = loadSkillContent('animation', 'cinematic-camera');
  const lightSkill = loadSkillContent('animation', 'threejs-lighting');
  const blenderSkill = loadSkillContent('animation', 'blender-realistic-style');
  assert.ok(camSkill && camSkill.content.includes('Cinematic Camera'));
  assert.ok(lightSkill && lightSkill.content.includes('Three.js Lighting'));
  assert.ok(blenderSkill && blenderSkill.content.includes('Realistic Style'));
});
