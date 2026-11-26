// Deterministic Action Queue ("Butuh Lu") Sorting, Division Grouping & Age Formatting (Fase 2)

const PRIORITY_RANK = { P0: 0, P1: 1, P2: 2, P3: 3 };

export function getPriorityWeight(item) {
  const p = String(item?.priority || 'P2').toUpperCase();
  if (PRIORITY_RANK[p] !== undefined) return PRIORITY_RANK[p];
  return 2;
}

export function getItemTimestampMs(item, fallbackMs = Date.now()) {
  const raw = item?.createdAt || item?.updatedAt || item?.renderedAt || item?.carousel?.renderedAt;
  if (raw) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (item?.scheduledDate) {
    const parsed = Date.parse(`${item.scheduledDate}T00:00:00+07:00`);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallbackMs;
}

/**
 * Sorts items deterministically by:
 * 1) Priority (P0 > P1 > P2 > P3)
 * 2) Age (oldest createdAt/scheduled first so older waiting items are never starved)
 * 3) Stable ID tie-break
 */
export function sortActionQueue(items = [], nowMs = Date.now()) {
  return [...items].sort((a, b) => {
    const pa = getPriorityWeight(a);
    const pb = getPriorityWeight(b);
    if (pa !== pb) return pa - pb;
    const ta = getItemTimestampMs(a, nowMs);
    const tb = getItemTimestampMs(b, nowMs);
    if (ta !== tb) return ta - tb; // oldest first
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

export function groupQueueByDivision(items = [], divisions = [], nowMs = Date.now()) {
  const sorted = sortActionQueue(items, nowMs);
  const divMap = new Map((divisions || []).map((d) => [d.id, d]));
  const groups = new Map();

  for (const item of sorted) {
    const divId = item.divisionId || item.category || 'lainnya';
    if (!groups.has(divId)) {
      const meta = divMap.get(divId);
      groups.set(divId, {
        divisionId: divId,
        divisionName: meta?.name || item.category || 'Lainnya',
        shortName: meta?.shortName || meta?.name || item.category || 'Lainnya',
        tab: meta?.tab || item.category || 'ringkasan',
        items: []
      });
    }
    groups.get(divId).items.push(item);
  }

  return [...groups.values()];
}

export function formatRelativeAgeId(tsMs, nowMs = Date.now()) {
  const diffSec = Math.max(0, Math.floor((nowMs - tsMs) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

export function classifyRamStatus(freeGB, totalGB) {
  if (!totalGB || totalGB <= 0) return { level: 'normal', freePct: 100, label: 'Normal' };
  const freePct = (freeGB / totalGB) * 100;
  if (freePct < 12) return { level: 'danger', freePct: Number(freePct.toFixed(1)), label: 'Kritis (<12%)' };
  if (freePct < 25) return { level: 'warn', freePct: Number(freePct.toFixed(1)), label: 'Rendah (<25%)' };
  return { level: 'normal', freePct: Number(freePct.toFixed(1)), label: 'Aman' };
}
