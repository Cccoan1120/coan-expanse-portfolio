import { test, expect } from '@playwright/test';

async function disableWebGL(page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...args);
    };
  });
}

test('Project list, detail, closed panel and welcome follow browser history', async ({ page }) => {
  await disableWebGL(page);
  await page.goto('/');
  await page.locator('#explore').click();
  await page.locator('#category-nav button').nth(1).click();
  await expect(page).toHaveURL(/\/projects$/);
  const first = page.locator('.project-cover h3');
  const initialTitle = await first.textContent();
  await page.getByRole('button', { name: /Orbito/ }).click();
  await expect(page).toHaveURL(/\/projects\/orbito$/);
  await expect(first).toHaveText('Orbito');
  await expect(page).toHaveTitle(/^Orbito ·/);
  await page.goBack();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(first).toHaveText(initialTitle);
  await expect(page).toHaveTitle(/^个人作品 ·/);
  await page.goForward();
  await expect(first).toHaveText('Orbito');
  await page.locator('#close-work').click();
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page.locator('#work')).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/exploring/);
  await page.goBack();
  await expect(first).toHaveText('Orbito');
  await page.locator('#home').click();
  await expect(page.locator('body')).not.toHaveClass(/exploring/);
  await page.goBack();
  await expect(first).toHaveText('Orbito');
});

test('Old project links canonicalize without adding a browser history entry', async ({ page }) => {
  await disableWebGL(page);
  await page.goto('/');
  await page.goto('/#project-mine');
  await expect(page).toHaveURL(/\/projects\/mine$/);
  await expect(page.locator('.project-cover h3')).toHaveText('Mine');
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#work')).toBeHidden();
  await page.goForward();
  await expect(page.locator('.project-cover h3')).toHaveText('Mine');
});

test('Postcard mode focuses its controls and restores a visible trigger', async ({ page }) => {
  await page.goto('/');
  await page.locator('#explore').click();
  const toolsToggle = page.locator('#island-tools-toggle');
  const collapsed = await toolsToggle.isVisible();
  if (collapsed) await toolsToggle.click();
  await page.locator('#photo-mode-btn').press('Enter');
  await expect(page.locator('#photo-save')).toBeFocused();
  await expect(page.locator('.bottom-bar')).toHaveAttribute('inert', '');
  await page.keyboard.press('Tab');
  await expect(page.locator('#photo-exit')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#photo-frame')).toBeHidden();
  await expect(collapsed ? toolsToggle : page.locator('#photo-mode-btn')).toBeFocused();
});

test('Reading mode omits camera controls and ignores the photo shortcut', async ({ page }) => {
  await disableWebGL(page);
  await page.goto('/');
  await expect(page.locator('#fallback')).toBeVisible();
  await page.locator('#explore').click();
  await expect(page.locator('#photo-mode-btn')).toBeHidden();
  await expect(page.locator('#island-tools-toggle')).toBeHidden();
  await page.keyboard.press('p');
  await expect(page.locator('#photo-frame')).toBeHidden();
  await page.locator('#category-nav button').nth(1).click();
  await expect(page.locator('.project-cover')).toBeVisible();
});

test('A spark collected near spawn stays collected after a reload', async ({ page }) => {
  await page.goto('/');
  await page.locator('#explore').click();
  await page.keyboard.down('ArrowDown');
  try {
    await expect(page.locator('#spark-count')).toHaveText('01');
  } finally {
    await page.keyboard.up('ArrowDown');
  }
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#spark-count')).toHaveText('01');
  await page.locator('#world canvas').focus();
  await page.keyboard.down('ArrowDown');
  try {
    await expect.poll(async () => Number(await page.locator('#world').getAttribute('data-player-z'))).toBeGreaterThan(8.9);
  } finally {
    await page.keyboard.up('ArrowDown');
  }
  await expect(page.locator('#toast')).not.toContainText('拾取好奇火花');
  await expect(page.locator('#spark-count')).toHaveText('01');
});
