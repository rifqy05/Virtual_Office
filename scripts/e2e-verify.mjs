/**
 * Comprehensive Playwright-Core E2E, Accessibility (A11y), and Cross-Division Integration Verifier (Fase 7).
 * Uses already-installed system Chrome (zero Chromium downloads).
 * If http://127.0.0.1:4173 is not running, automatically spawns a temporary server instance on an ephemeral port.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DEFAULT_BASE = process.env.HQ_URL || 'http://127.0.0.1:4173';

async function isServerUp(url) {
  try {
    const r = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(2000) });
    return r.ok;
  } catch {
    return false;
  }
}

let tempProc = null;
let BASE = DEFAULT_BASE;

if (!(await isServerUp(BASE))) {
  const port = 4199;
  BASE = `http://127.0.0.1:${port}`;
  tempProc = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, HQ_PORT: String(port), TEMP: 'D:\\temp', TMP: 'D:\\temp' },
    stdio: 'ignore'
  });
  for (let i = 0; i < 30; i++) {
    if (await isServerUp(BASE)) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.ok(await isServerUp(BASE), 'Gagal menyalakan server sementara untuk e2e verify.');
}

async function apiJson(pathUrl, opts = {}) {
  const r = await fetch(`${BASE}${pathUrl}`, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts
  });
  const body = await r.json().catch(() => ({}));
  return { status: r.status, body };
}

try {
  // 1. Live Server Guardrail Verification (Fase 0.5)
  const ssrfRes = await apiJson('/api/soc/passive-inspect', {
    method: 'POST',
    body: JSON.stringify({ domain: '127.0.0.1' })
  });
  assert.equal(ssrfRes.status, 400, 'Anti-SSRF must reject 127.0.0.1 with 400');

  const scopeBypassAttempt = await apiJson('/api/soc/passive-inspect', {
    method: 'POST',
    body: JSON.stringify({ domain: 'unlisted-random-target.org', enforceScope: false })
  });
  assert.equal(scopeBypassAttempt.status, 403, 'Server-side Scope Guard must reject unlisted target even with enforceScope:false');

  // 2. Cross-Division Integration Flow: Cyber SOC Finding -> Sanitized Sosmed Draft -> UTM Attribution -> Cleanup
  const created = await apiJson('/api/soc/findings', {
    method: 'POST',
    body: JSON.stringify({
      title: 'E2E Test Cookie Tanpa HttpOnly di api.secret-client.id',
      targetHost: 'api.secret-client.id',
      status: 'triase',
      impact: 'Token sesi di https://api.secret-client.id (198.51.100.12) dapat dibaca skrip XSS.',
      disclosureAllowed: false
    })
  });
  assert.equal(created.status, 200);
  const findingId = created.body.finding.id;

  const toContent = await apiJson(`/api/soc/findings/${encodeURIComponent(findingId)}/to-content`, {
    method: 'POST',
    body: '{}'
  });
  assert.equal(toContent.status, 200);
  assert.equal(toContent.body.sanitized, true, 'Unresolved finding MUST be sanitized');
  assert.equal(toContent.body.item.status, 'butuh-lu', 'Draft MUST enter butuh-lu (never auto-publish)');
  const draftStr = JSON.stringify(toContent.body.item).toLowerCase();
  assert.ok(!draftStr.includes('secret-client.id'), 'Sanitized draft must strip real domain');
  assert.ok(!draftStr.includes('198.51.100.12'), 'Sanitized draft must strip real IP');

  // Link the sanitized content item to UTM attribution in Cuan Ledger
  const attr = await apiJson('/api/ledger/attributions', {
    method: 'POST',
    body: JSON.stringify({
      itemId: toContent.body.item.id,
      title: toContent.body.item.title,
      brandId: 'cyberbyte',
      category: 'sosmed',
      views: 150,
      clicks: 12,
      saves: 20,
      isDemo: true
    })
  });
  assert.equal(attr.status, 200);
  assert.ok(attr.body.attribution.utmUrl.includes(`utm_content=${toContent.body.item.id}`));

  // Clean up ephemeral E2E finding, draft item, & demo attribution so workspace stays spotless
  await apiJson(`/api/soc/findings/${encodeURIComponent(findingId)}`, { method: 'DELETE' });
  await apiJson(`/api/items/${encodeURIComponent(toContent.body.item.id)}`, { method: 'DELETE' });
  await apiJson('/api/ledger/demo/clear', { method: 'POST', body: '{}' });
  console.log('[PASS] Cross-division API & Guardrail E2E flow (SOC Guardrail -> Finding -> Sanitized Sosmed -> UTM Attribution)');

  // 3. Browser E2E + Accessibility Audit across ALL 6 tabs (Desktop 1440x900 + Mobile 390x844)
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu']
  });

  const tabs = ['ringkasan', 'kantor', 'sosmed', 'animasi', 'cuan', 'cyber'];
  const externalFontReqs = [];
  const pageErrors = [];

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      const u = req.url();
      if (u.includes('fonts.googleapis.com') || u.includes('fonts.gstatic.com')) externalFontReqs.push(u);
    });

    for (const tab of tabs) {
      await page.goto(`${BASE}/?tab=${tab}`, { waitUntil: 'networkidle' });
      await page.waitForFunction((t) => document.body.dataset.division === t, tab, { timeout: 10000 });
      await page.waitForTimeout(350);

      const audit = await page.evaluate((t) => {
        const htmlLang = document.documentElement.lang;
        const title = document.title;
        const activeTab = document.querySelector('.nav-tab.active')?.dataset?.tab;
        const h1 = document.querySelector('h1');
        const imgsWithoutAlt = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length;
        const unlabeledBtns = [...document.querySelectorAll('button')].filter((b) => {
          const txt = (b.textContent || '').trim();
          return !txt && !b.getAttribute('aria-label') && !b.getAttribute('title');
        }).length;
        const overflowX = document.documentElement.scrollWidth > window.innerWidth + 4;
        const bodyText = document.body.innerText || '';
        return {
          tab: t,
          htmlLang,
          title,
          activeTab,
          hasH1: Boolean(h1),
          imgsWithoutAlt,
          unlabeledBtns,
          overflowX,
          hasEmDashInTitle: title.includes('\u2014'),
          hasHonestEmptyCuan: t === 'cuan' ? bodyText.includes('DATA NYATA (NON-DEMO)') && bodyText.includes('Rp 0') : true,
          hasScopeGuardCyber: t === 'cyber' ? bodyText.includes('Scope Guard Wajib Aktif') : true
        };
      }, tab);

      assert.equal(audit.htmlLang, 'id', `html lang must be id on ${tab}`);
      assert.equal(audit.activeTab, tab, `Active nav tab mismatch on ${tab}`);
      assert.equal(audit.imgsWithoutAlt, 0, `Images missing alt attribute on ${tab}`);
      assert.equal(audit.unlabeledBtns, 0, `Unlabeled buttons found on ${tab}`);
      assert.equal(audit.overflowX, false, `Horizontal overflow detected at 1440x900 on ${tab}`);
      assert.equal(audit.hasEmDashInTitle, false, 'Page title must not contain em dash');
      assert.equal(audit.hasHonestEmptyCuan, true, 'Cuan tab must display honest non-demo empty state (Rp 0)');
      assert.equal(audit.hasScopeGuardCyber, true, 'Cyber tab must display mandatory Scope Guard');
      console.log(`[PASS] Tab "${tab}" E2E + A11y audit (active=${audit.activeTab}, altOK=true, unlabeledBtns=0, overflowX=false)`);
    }

    // Mobile 390x844 smoke check on key tabs
    await page.setViewportSize({ width: 390, height: 844 });
    for (const tab of ['ringkasan', 'animasi', 'cuan', 'cyber']) {
      await page.goto(`${BASE}/?tab=${tab}`, { waitUntil: 'networkidle' });
      await page.waitForFunction((t) => document.body.dataset.division === t, tab, { timeout: 10000 });
      await page.waitForTimeout(250);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 6);
      assert.equal(ov, false, `Mobile 390x844 horizontal overflow on tab ${tab}`);
    }
    console.log('[PASS] Mobile 390x844 layout check (zero horizontal overflow)');
    await page.close();
  } finally {
    await browser.close();
  }

  assert.equal(externalFontReqs.length, 0, `External Google Fonts request detected: ${externalFontReqs.join(', ')}`);
  assert.equal(pageErrors.length, 0, `Runtime page errors detected: ${pageErrors.join(' | ')}`);
  console.log('[PASS] Zero console pageerrors & zero external Google Fonts CDN calls');
} finally {
  if (tempProc) {
    try { tempProc.kill(); } catch {}
  }
}
