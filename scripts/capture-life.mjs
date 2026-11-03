import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5191';
const output = path.resolve(process.env.CAPTURE_OUTPUT || '.visual/2026-11-03-life-redesign');
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] });
const errors = [];
for (const [name, viewport] of [['desktop', { width: 1440, height: 960 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport, isMobile: name === 'mobile', hasTouch: name === 'mobile', deviceScaleFactor: 1 });
  page.on('pageerror', error => errors.push({ viewport: name, error: error.message }));
  async function shot(label, target) {
    if (target) await page.locator(target).first().scrollIntoViewIfNeeded();
    await page.locator('#work').evaluate(panel => Promise.all(panel.getAnimations({ subtree: true }).map(animation => animation.finished.catch(() => {}))));
    await page.screenshot({ path: path.join(output, `${name}-${label}.png`) });
  }
  for (const [label, hash] of [
    ['travel', 'interest-travel'], ['travel-album', 'hangzhou-trip'], ['hiking', 'interest-hiking'],
    ['blog-index', 'blog'], ['blog-article', 'blog-watching-clarksons-farm'], ['blog-long', 'blog-beijing-first-year'], ['podcasts', 'interest-podcasts']
  ]) {
    await page.goto(`${base}/#${hash}`);
    await page.locator('#loading').waitFor({ state: 'hidden' });
    await page.locator('#work').waitFor({ state: 'visible' });
    await shot(label);
    if (label === 'travel') await shot('travel-destinations', '.travel-destinations');
    if (label === 'hiking') await shot('hiking-route', '.hike-stop');
    if (label === 'blog-long') {
      await shot('blog-long-middle', '.blog-prose p:nth-child(70)');
      await shot('blog-original-link', '.blog-article footer');
    }
    if (label === 'podcasts') await shot('podcast-covers', '.podcast-grid');
  }
  await page.close();
}
await browser.close();
await fs.writeFile(path.join(output, 'capture-result.json'), JSON.stringify({ output, errors }, null, 2));
console.log(JSON.stringify({ output, errors }, null, 2));
if (errors.length) process.exitCode = 1;
