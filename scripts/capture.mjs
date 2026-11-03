import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5191';
const output = path.resolve(process.env.CAPTURE_OUTPUT || '.visual');
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] });
const errors = [];
for (const [name, viewport] of [['desktop', { width: 1440, height: 960 }], ['mobile', { width: 390, height: 844 }]]) {
  const context = await browser.newContext({ viewport, isMobile: name === 'mobile', hasTouch: name === 'mobile', deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ viewport: name, error: error.message }));
  await page.goto(base);
  await page.locator('#loading').waitFor({ state: 'hidden' });
  await page.screenshot({ path: path.join(output, `${name}-welcome.png`) });
  await page.locator('#explore').click();
  for (const theme of ['forest', 'desert', 'ocean']) {
    await page.locator(`.theme-picker [data-theme="${theme}"]`).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(output, `${name}-${theme}.png`) });
  }
  await page.locator('.theme-picker [data-theme="forest"]').click();
  for (const [section, hash] of [['experience', 'experience'], ['project', 'project-mine'], ['apply-assistant', 'project-apply-assistant'], ['research', 'project-smart-agriculture-live'], ['life', 'life'], ['travel', 'interest-travel'], ['podcasts', 'interest-podcasts'], ['blog', 'blog']]) {
    await page.goto(`${base}/#${hash}`);
    await page.locator('#work').waitFor({ state: 'visible' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(output, `${name}-${section}.png`) });
  }
  await page.locator('#close-work').click();
  await page.locator('#contact').click();
  await page.screenshot({ path: path.join(output, `${name}-contact.png`) });
  await context.close();
}
await browser.close();
console.log(JSON.stringify({ output, errors }, null, 2));
if (errors.length) process.exitCode = 1;
