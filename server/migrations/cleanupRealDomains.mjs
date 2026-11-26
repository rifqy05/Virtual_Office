import fs from 'node:fs';
import path from 'node:path';
import { APP_ROOT } from '../catalog.mjs';

export const BLOCKED_SAMPLE_DOMAINS = ['webdev.dana.id', 'dana.id'];

export function containsBlockedRealDomain(value, extraDomains = []) {
  const list = [...BLOCKED_SAMPLE_DOMAINS, ...extraDomains].map((d) => String(d || '').toLowerCase()).filter(Boolean);
  const str = typeof value === 'string' ? value.toLowerCase() : JSON.stringify(value ?? '').toLowerCase();
  return list.some((d) => str.includes(d));
}

function purgeArrayEntries(arr, extraDomains) {
  if (!Array.isArray(arr)) return { next: arr, removed: 0 };
  const next = arr.filter((entry) => !containsBlockedRealDomain(entry, extraDomains));
  return { next, removed: arr.length - next.length };
}

/**
 * Pure helper usable both in unit tests and browser startup:
 * removes any key/value pair containing a leaked real domain (e.g. webdev.dana.id) from storage.
 */
export function sanitizeKeyValueStorage(storage, extraDomains = []) {
  if (!storage || typeof storage.length !== 'number' || typeof storage.key !== 'function') {
    return { removedKeys: [] };
  }
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k !== null) keys.push(k);
  }
  const removedKeys = [];
  for (const k of keys) {
    const val = storage.getItem(k);
    if (containsBlockedRealDomain(k, extraDomains) || containsBlockedRealDomain(val, extraDomains)) {
      storage.removeItem(k);
      removedKeys.push(k);
    }
  }
  return { removedKeys };
}

/**
 * One-shot server-side migration that purges legacy real-domain sample/audit entries
 * (such as webdev.dana.id) from JSON & JSONL files without touching valid data.
 */
export function runRealDomainCleanupMigration({
  dataDir = path.join(APP_ROOT, 'data'),
  extraDomains = [],
  force = false
} = {}) {
  const markerPath = path.join(dataDir, '.migration-real-domains-v1.json');
  if (!force && fs.existsSync(markerPath)) {
    try {
      return { skipped: true, receipt: JSON.parse(fs.readFileSync(markerPath, 'utf8')) };
    } catch {}
  }

  const report = {
    migrationId: 'cleanup-real-domains-v1',
    ranAt: new Date().toISOString(),
    checkedFiles: [],
    removedEntries: 0,
    details: []
  };

  // 1. Clean JSON files (hq-state.json activityLog, crm-clients.json leads, bugbounty-workspace.json reports/programs)
  const jsonTargets = [
    { file: 'crm-clients.json', arrayFields: ['leads'] },
    { file: 'hq-state.json', arrayFields: ['activityLog'] },
    { file: 'bugbounty-workspace.json', arrayFields: ['reports'] }
  ];

  for (const t of jsonTargets) {
    const fp = path.join(dataDir, t.file);
    if (!fs.existsSync(fp)) continue;
    report.checkedFiles.push(t.file);
    try {
      const raw = JSON.parse(fs.readFileSync(fp, 'utf8'));
      let changed = false;
      for (const field of t.arrayFields) {
        if (Array.isArray(raw[field])) {
          const { next, removed } = purgeArrayEntries(raw[field], extraDomains);
          if (removed > 0) {
            raw[field] = next;
            changed = true;
            report.removedEntries += removed;
            report.details.push({ file: t.file, field, removed });
          }
        }
      }
      // Also strip blocked domains from sample program inScope lists if mistakenly seeded as non-authorized demo
      if (t.file === 'bugbounty-workspace.json' && Array.isArray(raw.programs)) {
        for (const p of raw.programs) {
          if (p.id === 'umkm-audit' && Array.isArray(p.inScope)) {
            const before = p.inScope.length;
            p.inScope = p.inScope.filter((d) => !containsBlockedRealDomain(d, extraDomains));
            if (p.inScope.length !== before) {
              changed = true;
              report.removedEntries += before - p.inScope.length;
              report.details.push({ file: t.file, field: 'programs.umkm-audit.inScope', removed: before - p.inScope.length });
            }
          }
        }
      }
      if (changed) {
        const tmp = `${fp}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(raw, null, 2), 'utf8');
        fs.renameSync(tmp, fp);
      }
    } catch {}
  }

  // 2. Clean JSONL audit logs if they contain sample leaks
  const jsonlPath = path.join(dataDir, 'soc-audit-log.jsonl');
  if (fs.existsSync(jsonlPath)) {
    report.checkedFiles.push('soc-audit-log.jsonl');
    const lines = fs.readFileSync(jsonlPath, 'utf8').split(/\r?\n/).filter(Boolean);
    const kept = lines.filter((ln) => !containsBlockedRealDomain(ln, extraDomains));
    if (kept.length !== lines.length) {
      const removed = lines.length - kept.length;
      fs.writeFileSync(jsonlPath, kept.length ? `${kept.join('\n')}\n` : '', 'utf8');
      report.removedEntries += removed;
      report.details.push({ file: 'soc-audit-log.jsonl', field: 'lines', removed });
    }
  }

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(markerPath, JSON.stringify(report, null, 2), 'utf8');
  return { skipped: false, receipt: report };
}
