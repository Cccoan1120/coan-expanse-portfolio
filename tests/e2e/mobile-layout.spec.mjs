import { test, expect } from '@playwright/test';

test('Short touch screens keep the welcome card, landmarks, and exploration tools reachable', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Requires a touch viewport');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await expect(page.locator('#world canvas')).toBeVisible();
  await expect(page.locator('#loading')).toBeHidden();
  const card = await page.locator('#welcome').boundingBox();
  expect(card.x).toBeGreaterThanOrEqual(0);
  expect(card.x + card.width).toBeLessThanOrEqual(320);
  const actions = page.locator('.action-picker summary');
  const actionBox = await actions.boundingBox();
  expect(actionBox.y).toBeGreaterThanOrEqual(card.y + card.height);
  await actions.tap();
  await page.locator('#hat-toggle').tap();
  await expect(page.locator('#hat-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#hat-toggle')).toBeHidden();
  await page.locator('#channel').scrollIntoViewIfNeeded();
  await expect(page.locator('#channel')).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ width: 375, height: 667 });
  await page.locator('#explore').tap();
  await page.getByRole('button', { name: '走向个人作品', exact: true }).tap();
  await expect(page.locator('#work-title')).toHaveText('个人作品');
  await page.locator('#close-work').tap();

  await page.setViewportSize({ width: 568, height: 320 });
  const toggle = page.getByRole('button', { name: '漫游工具', exact: true });
  await toggle.tap();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#hat-toggle')).toBeHidden();
  await page.locator('.action-picker summary').tap();
  await page.locator('#hat-toggle').tap();
  await expect(page.locator('#hat-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.tap();
  await page.locator('#photo-mode-btn').tap();
  await expect(page.locator('#photo-frame')).toBeVisible();
  await page.locator('#photo-exit').tap();
  await expect(toggle).toBeVisible();
});
