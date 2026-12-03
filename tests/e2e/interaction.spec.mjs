import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function explore(page) {
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#world')).toHaveAttribute('data-avatar-ready', 'true');
  await page.locator('#explore').click();
}

test('The welcome page loads the device avatar without showing a temporary character', async ({ page }, testInfo) => {
  const requested = [];
  let releaseModel;
  const paused = new Promise(resolve => { releaseModel = resolve; });
  await page.route('**/assets/coan*.glb', async route => {
    requested.push(new URL(route.request().url()).pathname);
    await paused;
    await route.continue();
  });
  const path = testInfo.project.name === 'mobile' ? '/assets/coan-mobile.glb' : '/assets/coan.glb';
  const world = page.locator('#world');
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => requested).toEqual([path]);
    await expect(page.locator('#loading')).toBeHidden();
    await expect(world).toHaveAttribute('data-avatar-ready', 'false');
    await page.locator('#channel').click();
    const resume = page.locator('#contact-dialog a[download]');
    const pdf = await page.request.get(await resume.getAttribute('href'));
    expect(pdf.headers()['content-type']).toMatch(/^application\/pdf/);
    await page.locator('#close-contact').click();
  } catch (error) {
    releaseModel();
    throw error;
  }
  const received = page.waitForResponse(response => new URL(response.url()).pathname === path);
  releaseModel();
  const model = await received;
  expect(model.ok()).toBe(true);
  const bytes = await model.body();
  expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
  if (testInfo.project.name === 'mobile') expect(bytes.length).toBeLessThan(1.1e6);
  await expect(world).toHaveAttribute('data-avatar-ready', 'true');
  await expect(page.locator('#explore')).toBeVisible();
  await page.locator('#explore').click();
  await expect(world).toHaveAttribute('data-avatar-ready', 'true');
  expect(requested).toEqual([path]);
});

test('Avatar click, accessible actions and Space work without position drift; walking interrupts', async ({ page }) => {
  await explore(page);
  const world = page.locator('#world');
  const position = await world.evaluate(el => [el.dataset.playerX, el.dataset.playerZ]);
  let previousProjection = [Infinity, Infinity];
  await expect.poll(async () => {
    const current = await world.evaluate(el => [Number(el.dataset.avatarScreenX), Number(el.dataset.avatarScreenY)]);
    const delta = Math.hypot(current[0] - previousProjection[0], current[1] - previousProjection[1]);
    previousProjection = current;
    return delta;
  }, { intervals: [200] }).toBeLessThan(0.5);
  const avatar = await world.evaluate(el => ({ x: Number(el.dataset.avatarScreenX), y: Number(el.dataset.avatarScreenY) }));
  await page.mouse.click(avatar.x, avatar.y);
  await expect(world).toHaveAttribute('data-action', 'wave');
  await expect(world).toHaveAttribute('data-action', 'idle');
  const actionToggle = page.locator('.action-picker summary');
  const actionGroup = page.getByRole('group', { name: '人物互动' });
  await expect(actionGroup).toBeHidden();
  await actionToggle.press('Enter');
  await expect(actionGroup).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(actionToggle).toBeFocused();
  await expect(actionGroup).toBeHidden();
  for (const action of ['wave', 'jump']) {
    await actionToggle.press('Space');
    const button = page.locator(`[data-avatar-action="${action}"]`);
    const box = await button.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await button.focus();
    await button.press('Space');
    await expect(world).toHaveAttribute('data-action', action);
    await expect(actionGroup).toBeHidden();
    if (action === 'jump') await expect.poll(() => world.getAttribute('data-jump-height')).not.toBe('0.000');
    await expect(world).toHaveAttribute('data-action', 'idle');
  }
  await expect.poll(() => world.evaluate(el => [el.dataset.playerX, el.dataset.playerZ])).toEqual(position);
  await page.locator('#world canvas').focus();
  await page.keyboard.press('Space');
  await expect(world).toHaveAttribute('data-action', 'jump');
  await page.keyboard.down('ArrowUp');
  await expect(world).toHaveAttribute('data-moving', 'true');
  await page.keyboard.up('ArrowUp');
  await expect(world).toHaveAttribute('data-action', 'idle');
  await page.locator('#category-nav button').first().click();
  await expect(page.locator('#work')).toBeVisible();
  await expect(page.locator('[data-avatar-action="wave"]')).toBeHidden();
});

test('The welcome screen offers collapsed actions before any interaction', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden();
  const toggle = page.locator('.action-picker summary');
  const jump = page.locator('[data-avatar-action="jump"]');
  await expect(toggle).toBeInViewport({ ratio: 1 });
  await expect(jump).toBeHidden();
  await toggle.click();
  await expect(page.locator('#welcome')).not.toHaveAttribute('inert', '');
  await expect(jump).toBeInViewport({ ratio: 1 });
  await jump.click();
  await expect(page.locator('#world')).toHaveAttribute('data-action', 'jump');
  await expect(jump).toBeHidden();
});

test('Reduced motion replaces a jump with a still greeting; reading Space does not animate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await explore(page);
  await page.locator('.action-picker summary').click();
  await page.locator('[data-avatar-action="jump"]').click();
  await expect(page.locator('#world')).toHaveAttribute('data-action', 'jump');
  await expect(page.locator('#world')).toHaveAttribute('data-jump-height', '0.000');
  await expect(page.locator('#toast')).toContainText('你好');
  await expect(page.locator('#world')).toHaveAttribute('data-action', 'idle');
  await page.locator('#category-nav button').last().click();
  await page.locator('#work-title').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#world')).toHaveAttribute('data-action', 'idle');
});

test('Music loads only on request, switches the four playlists, stops and coexists with exploration', async ({ page }) => {
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (request.url().includes('music.163.com')) requests.push(request.url()); });
  // Deterministic provider fixture; real provider playback is verified separately.
  await page.route('https://music.163.com/outchain/**', route => route.fulfill({ contentType: 'text/html', body: '<html lang="zh-CN"><title>网易云音乐</title><body><button>播放</button></body></html>' }));
  await explore(page);
  expect(requests).toEqual([]);
  await page.locator('#music-toggle').click();
  await expect(page.locator('#music-dialog')).toBeVisible();
  await expect(page.locator('#music-playlist option')).toHaveCount(4);
  await expect(page.locator('#music-playlist')).toHaveValue('2891095417');
  await expect(page.locator('#music-external')).toHaveAttribute('href', 'https://music.163.com/#/playlist?id=2891095417');
  await expect(page.locator('#music-player iframe')).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 640 : 960 });
    expect(await page.locator('#music-dialog').evaluate(el => el.scrollWidth > el.clientWidth + 1)).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
  }
  await page.locator('#music-load').click();
  await expect(page.locator('#music-player iframe')).toHaveAttribute('src', /id=2891095417&auto=0/);
  await page.locator('#music-close').click();
  await expect(page.locator('#music-dialog')).toBeHidden();
  await expect(page.locator('#music-player iframe')).toHaveCount(1);
  await page.locator('.action-picker summary').click();
  await page.locator('[data-avatar-action="wave"]').click();
  await expect(page.locator('#world')).toHaveAttribute('data-action', 'wave');
  await page.locator('#music-toggle').click();
  await page.locator('#music-playlist').selectOption('5076728029');
  await expect(page.locator('#music-player iframe')).toHaveCount(0);
  await expect(page.locator('#music-external')).toHaveAttribute('href', /id=5076728029$/);
  await page.locator('#music-load').click();
  await expect(page.locator('#music-player iframe')).toHaveAttribute('src', /id=5076728029&auto=0/);
  await page.locator('#music-load').click();
  await expect(page.locator('#music-player iframe')).toHaveCount(0);
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })) ).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#music-dialog')).toBeHidden();
  await expect(page.locator('#music-toggle')).toBeFocused();
  await page.locator('#sound').click();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#music-toggle').click();
  await page.locator('#music-load').click();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#music-close').click();
  await page.locator('#sound').click();
  await expect(page.locator('#music-player iframe')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Cowboy hat toggle, banner illustrations and panel scroll separation', async ({ page }, testInfo) => {
  await explore(page);
  const hat = page.locator('#hat-toggle');
  const actionToggle = page.locator('.action-picker summary');
  await actionToggle.click();
  await expect(hat).toHaveAttribute('aria-pressed', 'false');
  await hat.click();
  await expect(hat).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#world')).toHaveAttribute('data-hat', 'true');
  await actionToggle.click();
  await hat.click();
  await expect(hat).toHaveAttribute('aria-pressed', 'false');

  // Verify the custom mocap actions trigger cleanly and meet minimum tap target sizes.
  for (const action of ['stretch', 'hiphop', 'sad']) {
    await actionToggle.click();
    const btn = page.locator(`[data-avatar-action="${action}"]`);
    const box = await btn.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await btn.click();
    await expect(page.locator('#world')).toHaveAttribute('data-action', action);
  }
  const sitBtn = page.locator('[data-avatar-action="sit"]');
  await actionToggle.click();
  const sitBox = await sitBtn.boundingBox();
  expect(sitBox.width).toBeGreaterThanOrEqual(44);
  expect(sitBox.height).toBeGreaterThanOrEqual(44);

  // No secondary stand-up stage landmark label exists.
  await expect(page.locator('.landmark-label')).toHaveCount(0);

  // Bespoke banner loads per camp, and close button sits above .panel-scroll (never overlaps scrolled content).
  await page.locator('#category-nav button').nth(2).click();
  await expect(page.locator('#panel-banner')).toHaveAttribute('src', '/assets/panel-research.webp');
  await expect.poll(() => page.locator('#panel-banner').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  const closeBox = await page.locator('#close-work').boundingBox();
  const scrollBox = await page.locator('#work-scroll').boundingBox();
  expect(closeBox.y + closeBox.height).toBeLessThanOrEqual(scrollBox.y + 2);

  // On desktop, walk-status stays left of the open drawer (not occluded).
  if (testInfo.project.name === 'desktop') {
    const statusBox = await page.locator('#walk-status').boundingBox();
    const panelBox = await page.locator('#work').boundingBox();
    expect(statusBox.x + statusBox.width).toBeLessThanOrEqual(panelBox.x + 20);
  }
});

test('Phase 2: camera follow, photo mode, sparks, summit constellations and continuous journal panels', async ({ page }, testInfo) => {
  await explore(page);

  // Initial spark counter displays 00 / 08.
  await expect(page.locator('#spark-count')).toHaveText('00');
  await expect(page.locator('#spark-total')).toHaveText('08');

  // Toggle follow camera on and back off.
  const camBtn = page.locator('#camera-mode');
  await expect(camBtn).toHaveAttribute('aria-pressed', 'false');
  await camBtn.click();
  await expect(camBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#world')).toHaveAttribute('data-follow', 'true');
  await camBtn.click();
  await expect(camBtn).toHaveAttribute('aria-pressed', 'false');

  // Walk to south edge seat — passes right over steady-motto spark ([0.4, 9.6]) -> increments spark count & persists!
  await page.locator('.action-picker summary').click();
  await page.locator('[data-avatar-action="sit"]').click();
  await expect(page.locator('#spark-count')).toHaveText('01', { timeout: 10000 });

  // Open Postcard Photo Mode, cycle theme & pose, then exit with Escape.
  await page.locator('#photo-mode-btn').click();
  await expect(page.locator('#photo-frame')).toBeVisible();
  await page.locator('#photo-theme').click();
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'dusk');
  await page.locator('#photo-pose').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#photo-frame')).toBeHidden();
  await page.locator('.theme-picker button[data-theme="dawn"]').click();

  // Walk up mountain trail to summit (camp 2) via minimap, close work sheet, and trigger summit telescope [E] constellation dialog.
  await page.locator('#map-sites button[data-camp="2"]').click();
  await expect(page.locator('#work')).toBeVisible({ timeout: 20000 });
  await page.locator('#close-work').click();
  await expect(page.locator('#work')).toBeHidden();
  await expect(page.locator('#interact-prompt')).toBeVisible();
  await page.locator('#interact-prompt').click();
  await expect(page.locator('#constellation-dialog')).toBeVisible();
  const secondStar = page.locator('#constellation-svg [data-constellation="vibe-coding"]').first();
  await secondStar.click();
  await expect(page.locator('#constellation-detail')).toContainText('Vibe Coding');
  const axeConstellation = await new AxeBuilder({ page }).analyze();
  expect(
    axeConstellation.violations
      .filter(v => ['serious', 'critical'].includes(v.impact))
      .map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })),
  ).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#constellation-dialog')).toBeHidden();

  // Continuous journal panels render multiple .journal-chapter sections inside ONE .case-step / .research-leaf wrapper.
  await page.locator('#category-nav button').nth(1).click();
  await expect(page.locator('#work')).toBeVisible();
  await expect(page.locator('.case-step, .research-leaf')).toHaveCount(1);
  expect(await page.locator('.journal-flow .journal-chapter').count()).toBeGreaterThanOrEqual(2);
  if (testInfo.project.name === 'desktop') {
    expect(await page.locator('.creations-grid button').count()).toBeGreaterThanOrEqual(4);
  }
  await page.locator('#category-nav button').nth(2).click();
  await expect(page.locator('.case-step, .research-leaf')).toHaveCount(1);
  expect(await page.locator('.journal-flow .journal-chapter').count()).toBeGreaterThanOrEqual(2);
});

