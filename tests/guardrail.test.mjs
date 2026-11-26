import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  isPrivateOrBlockedIp,
  resolveAndValidateHost,
  safePassiveGet,
  detectWafOrChallenge
} from '../server/safeHttpClient.mjs';
import {
  loadBugBountyWorkspace,
  upsertProgram,
  addAuthorizedPermission,
  checkScopeCompliance,
  runPassiveBugBountyInspect,
  readSocAuditLog,
  calculateCvss31
} from '../server/bugBountyToolkit.mjs';
import {
  runRealDomainCleanupMigration,
  sanitizeKeyValueStorage
} from '../server/migrations/cleanupRealDomains.mjs';

function makeTmpDir(prefix) {
  const dir = path.join('D:\\temp', `${prefix}-${Date.now()}-${Math.floor(Math.random() * 9999)}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

test('Anti-SSRF blocks loopback, RFC1918 private, CGNAT, link-local, cloud metadata, and IPv4-mapped IPv6', () => {
  const blocked = [
    '127.0.0.1',
    '127.1.2.3',
    '10.0.0.1',
    '10.255.255.254',
    '172.16.0.1',
    '172.31.255.254',
    '192.168.0.1',
    '192.168.1.100',
    '169.254.169.254',
    '169.254.170.2',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
    '::ffff:7f00:1'
  ];
  for (const ip of blocked) {
    assert.equal(isPrivateOrBlockedIp(ip), true, `Expected ${ip} to be blocked`);
  }

  const allowed = ['93.184.216.34', '1.1.1.1', '8.8.8.8', '2606:2800:220:1:248:1893:25c8:1946'];
  for (const ip of allowed) {
    assert.equal(isPrivateOrBlockedIp(ip), false, `Expected public IP ${ip} to be allowed`);
  }
});

test('Anti-SSRF rejects literal 127.0.0.1, 169.254.169.254, localhost, and domains resolving to private IPs', async () => {
  await assert.rejects(
    () => resolveAndValidateHost('127.0.0.1'),
    /anti-SSRF/i
  );
  await assert.rejects(
    () => resolveAndValidateHost('169.254.169.254'),
    /anti-SSRF/i
  );
  await assert.rejects(
    () => resolveAndValidateHost('localhost'),
    /anti-SSRF/i
  );
  // Domain that resolves to an internal IP (DNS rebinding / split-horizon internal A record)
  await assert.rejects(
    () =>
      resolveAndValidateHost('rebind.example.com', {
        lookupFn: async () => [{ address: '10.0.0.42', family: 4 }]
      }),
    /IP privat\/internal/i
  );
  // Domain resolving to mixed public + metadata IP MUST STILL BE REJECTED!
  await assert.rejects(
    () =>
      resolveAndValidateHost('dual.example.com', {
        lookupFn: async () => [
          { address: '93.184.216.34', family: 4 },
          { address: '169.254.169.254', family: 4 }
        ]
      }),
    /IP privat\/internal/i
  );
});

test('safePassiveGet blocks redirects to private IP (127.0.0.1, 169.254.169.254), out-of-scope host, and >3 hops', async () => {
  const allowExampleScope = (host) =>
    host === 'example.com' || host.endsWith('.example.com')
      ? { allowed: true, status: 'IN_SCOPE', matchedRule: '*.example.com' }
      : { allowed: false, status: 'OUT_OF_SCOPE', reason: `Out of scope: ${host}` };

  // 1. Redirect from authorized example.com -> http://127.0.0.1/admin MUST FAIL
  await assert.rejects(
    () =>
      safePassiveGet('https://example.com/start', {
        scopeValidator: allowExampleScope,
        lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
        transportFn: async () => ({
          statusCode: 302,
          headers: { location: 'http://127.0.0.1/admin' },
          setCookie: [],
          bodySnippet: '',
          bytesRead: 0
        })
      }),
    /anti-SSRF|lokal|privat/i
  );

  // 2. Redirect from authorized example.com -> http://169.254.169.254/latest/meta-data/ MUST FAIL
  await assert.rejects(
    () =>
      safePassiveGet('https://example.com/meta', {
        scopeValidator: allowExampleScope,
        lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
        transportFn: async () => ({
          statusCode: 301,
          headers: { location: 'http://169.254.169.254/latest/meta-data/' },
          setCookie: [],
          bodySnippet: '',
          bytesRead: 0
        })
      }),
    /anti-SSRF|lokal|privat/i
  );

  // 3. Redirect from example.com -> evil-out-of-scope.org MUST FAIL Scope Guard on hop 2
  await assert.rejects(
    () =>
      safePassiveGet('https://example.com/out', {
        scopeValidator: allowExampleScope,
        lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
        transportFn: async () => ({
          statusCode: 302,
          headers: { location: 'https://evil-out-of-scope.org/' },
          setCookie: [],
          bodySnippet: '',
          bytesRead: 0
        })
      }),
    /Out of scope/i
  );

  // 4. Redirect loop (>3 hops) MUST FAIL
  let hopNum = 0;
  await assert.rejects(
    () =>
      safePassiveGet('https://example.com/loop0', {
        scopeValidator: allowExampleScope,
        lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
        transportFn: async () => ({
          statusCode: 302,
          headers: { location: `https://example.com/loop${++hopNum}` },
          setCookie: [],
          bodySnippet: '',
          bytesRead: 0
        })
      }),
    /melebihi batas maksimum/i
  );

  // 5. Redirect to domain resolving to private IP on hop 2 MUST FAIL
  await assert.rejects(
    () =>
      safePassiveGet('https://example.com/hop-rebind', {
        scopeValidator: allowExampleScope,
        lookupFn: async (h) =>
          h === 'internal.example.com'
            ? [{ address: '192.168.1.5', family: 4 }]
            : [{ address: '93.184.216.34', family: 4 }],
        transportFn: async () => ({
          statusCode: 302,
          headers: { location: 'https://internal.example.com/' },
          setCookie: [],
          bodySnippet: '',
          bytesRead: 0
        })
      }),
    /IP privat\/internal/i
  );
});

test('Scope Guard is ALWAYS enforced server-side (In-Scope, Out-of-Scope override, Written Permission, noAutomation, Rate Limit, Audit Log)', async () => {
  const dir = makeTmpDir('guardrail-scope');
  const wsFile = path.join(dir, 'ws.json');
  const logFile = path.join(dir, 'audit.jsonl');
  const rlMap = new Map();
  let clock = 1_700_000_000_000;

  try {
    loadBugBountyWorkspace(wsFile);
    upsertProgram(
      {
        id: 'no-auto-prog',
        platform: 'YesWeHack',
        name: 'Manual Only Program',
        inScope: ['manual.example.org'],
        outOfScope: [],
        noAutomation: true
      },
      wsFile
    );

    const mockLookup = async () => [{ address: '93.184.216.34', family: 4 }];
    const mockTransportOk = async () => ({
      statusCode: 200,
      headers: {
        'strict-transport-security': 'max-age=31536000',
        'content-security-policy': "default-src 'self'; object-src 'none'; frame-ancestors 'self'; base-uri 'self'",
        'x-frame-options': 'DENY',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'permissions-policy': 'camera=()'
      },
      setCookie: [],
      bodySnippet: '<html><body>OK</body></html>',
      bytesRead: 28
    });

    // 1. Out-of-scope (status.example.com) MUST BE DENIED even though *.example.com is In-Scope!
    await assert.rejects(
      () =>
        runPassiveBugBountyInspect('https://status.example.com', {
          programId: 'ywh-starter',
          workspaceFile: wsFile,
          auditLogFile: logFile,
          lookupFn: mockLookup,
          transportFn: mockTransportOk,
          skipDnsTxt: true,
          rateLimiterMap: rlMap,
          nowFn: () => clock
        }),
      /OUT-OF-SCOPE/i
    );

    // 2. Unlisted host MUST BE DENIED (zero option to disable Scope Guard!)
    await assert.rejects(
      () =>
        runPassiveBugBountyInspect('https://random-unlisted.org', {
          programId: 'ywh-starter',
          enforceScope: false, // attacker tries to disable scope guard — MUST BE IGNORED!
          workspaceFile: wsFile,
          auditLogFile: logFile,
          lookupFn: mockLookup,
          transportFn: mockTransportOk,
          skipDnsTxt: true,
          rateLimiterMap: rlMap,
          nowFn: () => clock
        }),
      /Scope Guard/i
    );

    // 3. Program with noAutomation=true MUST BE DENIED
    await assert.rejects(
      () =>
        runPassiveBugBountyInspect('https://manual.example.org', {
          programId: 'no-auto-prog',
          workspaceFile: wsFile,
          auditLogFile: logFile,
          lookupFn: mockLookup,
          transportFn: mockTransportOk,
          skipDnsTxt: true,
          rateLimiterMap: rlMap,
          nowFn: () => clock
        }),
      /noAutomation/i
    );

    // 4. Written Owner Permission allows an otherwise unlisted domain!
    addAuthorizedPermission(
      {
        domain: 'client-lab.example.net',
        ownerName: 'Lab Mandiri',
        grantedDate: '2026-11-26',
        evidenceRef: 'SURAT-IZIN-001'
      },
      wsFile
    );
    const permReport = await runPassiveBugBountyInspect('https://client-lab.example.net', {
      programId: 'ywh-starter',
      workspaceFile: wsFile,
      auditLogFile: logFile,
      lookupFn: mockLookup,
      transportFn: mockTransportOk,
      skipDnsTxt: true,
      rateLimiterMap: rlMap,
      nowFn: () => clock
    });
    assert.equal(permReport.assessable, true);
    assert.equal(permReport.grade, 'A');
    assert.equal(permReport.scopeCheck.status, 'WRITTEN_PERMISSION');

    // 5. Per-host Rate Limit blocks immediate 2nd request to same host!
    await assert.rejects(
      () =>
        runPassiveBugBountyInspect('https://client-lab.example.net', {
          programId: 'ywh-starter',
          workspaceFile: wsFile,
          auditLogFile: logFile,
          lookupFn: mockLookup,
          transportFn: mockTransportOk,
          skipDnsTxt: true,
          rateLimiterMap: rlMap,
          nowFn: () => clock + 3000 // only 3s later (<15s)
        }),
      /rate limit/i
    );

    // 6. Audit log MUST record both DENIED and ALLOWED entries with timestamps & reasons
    const logs = readSocAuditLog(20, logFile);
    assert.ok(logs.length >= 5, `Expected >=5 audit log entries, got ${logs.length}`);
    assert.ok(logs.some((e) => e.decision === 'ALLOWED' && e.hostname === 'client-lab.example.net'));
    assert.ok(logs.some((e) => e.decision === 'DENIED' && e.hostname === 'status.example.com'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('HTTP 403, 429, and Cloudflare WAF Challenge produce "tidak dapat dinilai" without letter grade F', async () => {
  const dir = makeTmpDir('guardrail-waf');
  const wsFile = path.join(dir, 'ws.json');
  const logFile = path.join(dir, 'audit.jsonl');

  try {
    loadBugBountyWorkspace(wsFile);
    const mockLookup = async () => [{ address: '93.184.216.34', family: 4 }];

    const cases = [
      {
        host: 'waf403.example.com',
        resp: { statusCode: 403, headers: { server: 'cloudflare' }, setCookie: [], bodySnippet: '<h1>403 Forbidden</h1>', bytesRead: 22 }
      },
      {
        host: 'rl429.example.com',
        resp: { statusCode: 429, headers: {}, setCookie: [], bodySnippet: 'Too Many Requests', bytesRead: 17 }
      },
      {
        host: 'cfchal.example.com',
        resp: {
          statusCode: 503,
          headers: { 'cf-mitigated': 'challenge', server: 'cloudflare' },
          setCookie: [],
          bodySnippet: '<title>Just a moment...</title>',
          bytesRead: 31
        }
      }
    ];

    for (const c of cases) {
      const r = await runPassiveBugBountyInspect(`https://${c.host}`, {
        programId: 'ywh-starter',
        workspaceFile: wsFile,
        auditLogFile: logFile,
        lookupFn: mockLookup,
        transportFn: async () => c.resp,
        skipDnsTxt: true,
        rateLimiterMap: new Map()
      });
      assert.equal(r.assessable, false, `${c.host} must not be assessable`);
      assert.equal(r.assessmentStatus, 'tidak dapat dinilai');
      assert.equal(r.grade, null, `${c.host} must NEVER receive letter grade F`);
      assert.equal(r.score, null);
      assert.ok(r.assessmentReason && r.assessmentReason.length > 5);
    }

    assert.equal(detectWafOrChallenge({ statusCode: 200, headers: {}, bodySnippet: '<html>Hello</html>' }).blocked, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CVSS v3.1 matches official FIRST.org reference vectors', () => {
  const vectors = [
    { m: { AV: 'N', AC: 'L', PR: 'N', UI: 'N', S: 'U', C: 'H', I: 'H', A: 'H' }, score: 9.8, sev: 'Critical' },
    { m: { AV: 'N', AC: 'L', PR: 'N', UI: 'R', S: 'C', C: 'L', I: 'L', A: 'N' }, score: 6.1, sev: 'Medium' },
    { m: { AV: 'N', AC: 'L', PR: 'L', UI: 'N', S: 'U', C: 'H', I: 'N', A: 'N' }, score: 6.5, sev: 'Medium' },
    { m: { AV: 'L', AC: 'H', PR: 'H', UI: 'R', S: 'U', C: 'L', I: 'N', A: 'N' }, score: 1.8, sev: 'Low' },
    { m: { AV: 'N', AC: 'L', PR: 'N', UI: 'N', S: 'C', C: 'H', I: 'H', A: 'H' }, score: 10.0, sev: 'Critical' }
  ];
  for (const v of vectors) {
    const out = calculateCvss31(v.m);
    assert.equal(out.score, v.score, `Expected ${v.score} for ${out.vector}, got ${out.score}`);
    assert.equal(out.severity, v.sev);
  }
});

test('One-shot cleanup migration purges webdev.dana.id from JSON, JSONL, and client storage while preserving valid data', () => {
  const dir = makeTmpDir('guardrail-mig');
  try {
    fs.writeFileSync(
      path.join(dir, 'crm-clients.json'),
      JSON.stringify({
        leads: [
          { id: 'bad1', company: 'DANA Leak', domain: 'webdev.dana.id', score: 0 },
          { id: 'ok1', company: 'Example Lab', domain: 'example.com', score: 90 }
        ]
      })
    );
    fs.writeFileSync(
      path.join(dir, 'hq-state.json'),
      JSON.stringify({
        activityLog: [
          { title: 'Header Check webdev.dana.id: Skor F', detail: '403' },
          { title: 'Normal activity', detail: 'example.com' }
        ]
      })
    );
    fs.writeFileSync(
      path.join(dir, 'soc-audit-log.jsonl'),
      `${JSON.stringify({ hostname: 'webdev.dana.id', decision: 'ALLOWED' })}\n${JSON.stringify({ hostname: 'example.com', decision: 'ALLOWED' })}\n`
    );

    const first = runRealDomainCleanupMigration({ dataDir: dir });
    assert.equal(first.skipped, false);
    assert.equal(first.receipt.removedEntries, 3);

    const crmAfter = JSON.parse(fs.readFileSync(path.join(dir, 'crm-clients.json'), 'utf8'));
    assert.equal(crmAfter.leads.length, 1);
    assert.equal(crmAfter.leads[0].domain, 'example.com');

    const stateAfter = JSON.parse(fs.readFileSync(path.join(dir, 'hq-state.json'), 'utf8'));
    assert.equal(stateAfter.activityLog.length, 1);
    assert.equal(stateAfter.activityLog[0].title, 'Normal activity');

    // Second run MUST be idempotent (skipped: true)
    const second = runRealDomainCleanupMigration({ dataDir: dir });
    assert.equal(second.skipped, true);

    // Client storage sanitizer test (mock localStorage)
    const mem = new Map([
      ['last_scan_result', '{"hostname":"webdev.dana.id","grade":"F"}'],
      ['user_theme_pref', 'siang']
    ]);
    const mockStorage = {
      get length() { return mem.size; },
      key: (i) => [...mem.keys()][i] ?? null,
      getItem: (k) => mem.get(k) ?? null,
      removeItem: (k) => mem.delete(k)
    };
    const cleaned = sanitizeKeyValueStorage(mockStorage);
    assert.deepEqual(cleaned.removedKeys, ['last_scan_result']);
    assert.equal(mem.has('user_theme_pref'), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
