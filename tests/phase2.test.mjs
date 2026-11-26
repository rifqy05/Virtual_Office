import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutSpeechBubbles, boxesOverlap, MAX_VISIBLE_BUBBLES } from '../public/js/bubbleLayout.js';
import {
  sortActionQueue,
  groupQueueByDivision,
  formatRelativeAgeId,
  classifyRamStatus
} from '../public/js/queueHelpers.js';

test('Bubble layout limits visible bubbles to 3 and deduplicates identical messages', () => {
  const candidates = [
    { id: 'a1', text: 'Review di antrean Butuh Lu', anchorX: 20, anchorY: 40, priority: 10 },
    { id: 'a2', text: 'Review di antrean Butuh Lu', anchorX: 50, anchorY: 40, priority: 9 }, // duplicate!
    { id: 'a3', text: 'Merender video 9:16', anchorX: 75, anchorY: 40, priority: 8 },
    { id: 'a4', text: 'Audit CSP selesai', anchorX: 30, anchorY: 75, priority: 7 },
    { id: 'a5', text: 'Ngopi sebentar dulu', anchorX: 70, anchorY: 75, priority: 6 }
  ];

  const res = layoutSpeechBubbles(candidates);
  assert.equal(res.visible.length, MAX_VISIBLE_BUBBLES);
  assert.deepEqual(res.deduplicated, ['a2']);
  assert.deepEqual(res.deferred, ['a5']);
});

test('Bubble layout avoids collisions with other bubbles, character nameplates, and zone tags', () => {
  const nameplateBoxes = [
    { ownerId: 'raka', x: 42, y: 38, w: 8, h: 3.5 },
    { ownerId: 'nadia', x: 45, y: 36, w: 8, h: 3.5 }
  ];
  const zoneBoxes = [
    { x: 35, y: 20, w: 18, h: 4 }
  ];
  const candidates = [
    { id: 'raka', text: 'Riset sumber primer selesai', anchorX: 46, anchorY: 36, priority: 10 },
    { id: 'nadia', text: 'Menilai brief konten baru', anchorX: 48, anchorY: 36, priority: 9 }
  ];

  const res = layoutSpeechBubbles(candidates, { nameplateBoxes, zoneBoxes });
  assert.equal(res.visible.length, 2);

  const [b1, b2] = res.visible.map((v) => v.box);
  assert.equal(boxesOverlap(b1, b2, 0), false, 'Visible bubbles must never overlap each other');
  for (const b of [b1, b2]) {
    for (const np of nameplateBoxes) {
      assert.equal(boxesOverlap(b, np, 0), false, 'Bubble must never cover a character nameplate');
    }
    for (const z of zoneBoxes) {
      assert.equal(boxesOverlap(b, z, 0), false, 'Bubble must never collide with a zone label');
    }
    assert.ok(b.x >= 2 && b.x + b.w <= 98, 'Bubble clamped horizontally inside stage');
    assert.ok(b.y >= 3 && b.y + b.h <= 96, 'Bubble clamped vertically inside stage');
  }
});

test('Bubble layout cleanly defers a bubble when completely surrounded by obstacles', () => {
  // Fill the stage around anchor (50, 50) with dense zone obstacles
  const denseZones = [];
  for (let x = 15; x <= 75; x += 12) {
    for (let y = 15; y <= 75; y += 10) {
      denseZones.push({ x, y, w: 11.5, h: 9.5 });
    }
  }
  const res = layoutSpeechBubbles(
    [{ id: 'blocked', text: 'Tidak ada ruang kosong', anchorX: 50, anchorY: 50, priority: 5 }],
    { zoneBoxes: denseZones }
  );
  assert.equal(res.visible.length, 0);
  assert.deepEqual(res.deferred, ['blocked']);
});

test('Action queue sorts strictly by priority (P0 -> P3) then oldest age first, and groups by division', () => {
  const now = Date.parse('2026-11-26T10:00:00Z');
  const items = [
    { id: 'item-p2-old', priority: 'P2', divisionId: 'divisi-content-growth', createdAt: '2026-11-24T08:00:00Z' },
    { id: 'item-p1-new', priority: 'P1', divisionId: 'divisi-animasi-ai', createdAt: '2026-11-26T09:00:00Z' },
    { id: 'item-p1-old', priority: 'P1', divisionId: 'divisi-animasi-ai', createdAt: '2026-11-25T09:00:00Z' },
    { id: 'item-p0', priority: 'P0', divisionId: 'divisi-cyber-security', createdAt: '2026-11-26T09:30:00Z' }
  ];

  const sorted = sortActionQueue(items, now);
  assert.deepEqual(
    sorted.map((i) => i.id),
    ['item-p0', 'item-p1-old', 'item-p1-new', 'item-p2-old']
  );

  const grouped = groupQueueByDivision(
    items,
    [
      { id: 'divisi-cyber-security', name: 'Cyber Security SOC', tab: 'cyber' },
      { id: 'divisi-animasi-ai', name: 'Animasi AI Studio', tab: 'animasi' },
      { id: 'divisi-content-growth', name: 'Sosmed & Content Growth', tab: 'sosmed' }
    ],
    now
  );
  assert.equal(grouped.length, 3);
  assert.equal(grouped[0].divisionId, 'divisi-cyber-security');
  assert.equal(grouped[1].items.length, 2);
  assert.equal(grouped[1].items[0].id, 'item-p1-old');

  assert.equal(formatRelativeAgeId(now - 30_000, now), 'Baru saja');
  assert.equal(formatRelativeAgeId(now - 5 * 60_000, now), '5 mnt lalu');
  assert.equal(formatRelativeAgeId(now - 3 * 3600_000, now), '3 jam lalu');
  assert.equal(formatRelativeAgeId(now - 48 * 3600_000, now), '2 hari lalu');
});

test('RAM severity indicator flips to warn below 25% and danger below 12%', () => {
  assert.equal(classifyRamStatus(1.0, 12.0).level, 'danger'); // 8.3%
  assert.equal(classifyRamStatus(1.5, 12.0).level, 'warn');   // 12.5%
  assert.equal(classifyRamStatus(2.8, 12.0).level, 'warn');   // 23.3%
  assert.equal(classifyRamStatus(3.6, 12.0).level, 'normal'); // 30.0%
});
