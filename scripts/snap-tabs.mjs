// Reusable Playwright-core screenshot & self-hosted font verifier using system Chrome (zero Chromium download!)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.HQ_URL || 'http://127.0.0.1:4173';
const outDir = process.argv[2] || 'D:\\temp\\phase1_proof';
const tabsArg = process.argv[3] ? process.argv[3].split(',') : ['ringkasan', 'kantor', 'sosmed', 'animasi', 'cuan', 'cyber'];
const vpArg = process.argv[4] || 'desktop'; // 'desktop' | 'both'

fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu']
});

const viewports = vpArg === 'both'
  ? [
      { name: '1440x900', width: 1440, height: 900 },
      { name: '390x844', width: 390, height: 844 }
    ]
  : [{ name: '1440x900', width: 1440, height: 900 }];

try {
  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    for (const tab of tabsArg) {
      await page.goto(`${BASE}/?tab=${tab}`, { waitUntil: 'networkidle' });
      await page.waitForFunction((t) => document.body.dataset.division === t, tab, { timeout: 10000 });
      await page.waitForTimeout(900);
      const outPath = path.join(outDir, `${tab}-${vp.name}.png`);
      await page.screenshot({ path: outPath });
      const fontInfo = await page.evaluate(() => ({
        division: document.body.dataset.division,
        loadedFonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)
      }));
      console.log(`Snapped ${outPath} | div=${fontInfo.division} | fonts=${[...new Set(fontInfo.loadedFonts)].join(', ')}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
