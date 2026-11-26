// Pure, deterministic speech bubble layout engine (Fase 2)
// Rules:
// - At most MAX_VISIBLE_BUBBLES (3) bubbles rendered simultaneously
// - Deduplicates identical messages (same normalized text never shown twice)
// - Bounding-box collision avoidance against other bubbles, character nameplates, and zone labels
// - Clamps strictly inside viewport safe bounds; defers bubble if no collision-free slot exists

export const MAX_VISIBLE_BUBBLES = 3;

export function normalizeBubbleText(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function boxesOverlap(a, b, pad = 0.6) {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

function clampBox(box, bounds = { minX: 2, maxX: 98, minY: 3, maxY: 96 }) {
  const x = Math.max(bounds.minX, Math.min(bounds.maxX - box.w, box.x));
  const y = Math.max(bounds.minY, Math.min(bounds.maxY - box.h, box.y));
  return { ...box, x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
}

/**
 * Computes collision-free positions for speech bubbles on the 0..100% stage.
 * @param {Array<{id:string, text:string, html?:string, anchorX:number, anchorY:number, priority:number, ageMs?:number, widthPct?:number, heightPct?:number}>} candidates
 * @param {object} opts
 * @param {Array<{x:number,y:number,w:number,h:number,ownerId?:string}>} opts.nameplateBoxes
 * @param {Array<{x:number,y:number,w:number,h:number}>} opts.zoneBoxes
 * @param {number} opts.maxVisible
 * @returns {{ visible: Array<object>, deferred: Array<string>, deduplicated: Array<string> }}
 */
export function layoutSpeechBubbles(
  candidates = [],
  { nameplateBoxes = [], zoneBoxes = [], maxVisible = MAX_VISIBLE_BUBBLES } = {}
) {
  // Higher priority first; break ties by older age / stable id
  const sorted = [...candidates]
    .filter((c) => c && normalizeBubbleText(c.text || c.html))
    .sort((a, b) => (b.priority || 0) - (a.priority || 0) || (b.ageMs || 0) - (a.ageMs || 0) || String(a.id).localeCompare(String(b.id)));

  const seenTexts = new Set();
  const placedBoxes = [];
  const visible = [];
  const deferred = [];
  const deduplicated = [];

  for (const c of sorted) {
    const norm = normalizeBubbleText(c.text || c.html);
    if (seenTexts.has(norm)) {
      deduplicated.push(c.id);
      continue;
    }
    if (visible.length >= maxVisible) {
      deferred.push(c.id);
      continue;
    }

    const w = c.widthPct || 16.5;
    const h = c.heightPct || 7.2;

    // Candidate offsets relative to actor feet (anchorX, anchorY) in stage %
    // Always avoid actor's own head/nameplate directly at (anchorX, anchorY - 4..+3)
    const attempts = [
      { dx: -w / 2, dy: -(h + 8.5), placement: 'above' },
      { dx: 4.5, dy: -(h + 7.5), placement: 'above-right' },
      { dx: -(w + 4.5), dy: -(h + 7.5), placement: 'above-left' },
      { dx: -w / 2, dy: -(h + 15.0), placement: 'high-above' },
      { dx: 6.5, dy: -(h + 14.5), placement: 'high-right' },
      { dx: -(w + 6.5), dy: -(h + 14.5), placement: 'high-left' },
      { dx: 6.5, dy: -(h / 2 + 2.0), placement: 'right' },
      { dx: -(w + 6.5), dy: -(h / 2 + 2.0), placement: 'left' },
      { dx: -w / 2, dy: 7.0, placement: 'below' }
    ];

    let chosen = null;
    for (const att of attempts) {
      const box = clampBox({
        x: c.anchorX + att.dx,
        y: c.anchorY + att.dy,
        w,
        h
      });
      const hitsBubble = placedBoxes.some((pb) => boxesOverlap(box, pb, 0.8));
      const hitsZone = zoneBoxes.some((zb) => boxesOverlap(box, zb, 0.6));
      const hitsNameplate = nameplateBoxes.some((nb) => boxesOverlap(box, nb, 0.5));
      if (!hitsBubble && !hitsZone && !hitsNameplate) {
        chosen = { ...box, placement: att.placement };
        break;
      }
    }

    if (chosen) {
      seenTexts.add(norm);
      placedBoxes.push(chosen);
      visible.push({
        ...c,
        box: chosen,
        // Offset relative to actor anchor in % so DOM can position cleanly
        offsetX: Number((chosen.x + chosen.w / 2 - c.anchorX).toFixed(2)),
        offsetY: Number((chosen.y + chosen.h - c.anchorY).toFixed(2))
      });
    } else {
      deferred.push(c.id);
    }
  }

  return { visible, deferred, deduplicated };
}
