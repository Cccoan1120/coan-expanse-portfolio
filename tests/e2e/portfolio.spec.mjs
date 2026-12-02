import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import data from '../../src/portfolio.json' with { type: 'json' };
import posts from '../../src/blog-posts.json' with { type: 'json' };

async function ready(page, path = '/') {
  await page.goto(path);
  await expect(page.locator('#loading')).toBeHidden();
}
async function settlePanel(page) {
  await page.locator('#work').evaluate(panel => Promise.all(panel.getAnimations({ subtree: true }).map(animation => animation.finished.catch(() => {}))));
}
async function readModule(page, index) {
  const nav = page.locator('#category-nav button').nth(index);
  await nav.focus();
  await nav.press('Enter');
  await expect(page.locator('#work')).toBeVisible();
  await expect(page.locator('#work-title')).toHaveText(data.modules[index].name);
  await settlePanel(page);
  await expect(page.locator('#work-intro')).toHaveText(data.modules[index].intro);
  await expect(page.locator('#work-intro')).toBeVisible();
}
const moduleIndex = id => data.modules.findIndex(module => module.id === id);

test('Personal welcome, four scene entries, local resources and silent start', async ({ page }) => {
  const errors = [], foreign = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:4319') && !request.url().startsWith('blob:http://127.0.0.1:4319') && !request.url().startsWith('data:')) foreign.push(request.url()); });
  await ready(page);
  await expect(page).toHaveTitle("宵瀚浮屿 · Coan's Isle | Coan Chen");
  await expect(page.locator('#welcome h1')).toContainText('宵瀚浮屿');
  await expect(page.locator('#welcome .eyebrow')).toHaveText("WELCOME TO COAN'S ISLE");
  await expect(page.locator('.welcome-story > p')).toHaveText(data.profile.welcomeParagraphs);
  await expect(page.locator('.welcome-identity')).toHaveText(data.profile.identity);
  await expect(page.locator('.brand-slogan')).toHaveText(data.profile.slogan);
  await expect(page.locator('.brand-slogan-english')).toHaveText(data.profile.sloganEnglish);
  await expect(page.locator('.brand-signature')).toHaveText(data.profile.signature);
  const wordmark = page.locator('img.brand-wordmark');
  await expect(wordmark).toHaveAttribute('src', '/assets/coans-isle-logo.webp');
  await expect(wordmark).toHaveAttribute('alt', "宵瀚浮屿 Coan's Isle");
  await expect.poll(() => wordmark.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/assets/coans-isle-icon.png');
  for (const asset of ['/assets/coans-isle-logo.webp', '/assets/coans-isle-icon.png']) {
    const response = await page.request.get(asset);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toMatch(/^image\//);
  }
  await expect(page.locator('#world canvas')).toBeVisible();
  await expect(page.locator('#category-nav button')).toHaveCount(4);
  await expect(page.locator('.camp-label')).toHaveCount(4);
  await expect(page.locator('.map-site')).toHaveCount(4);
  await expect(page.locator('#camp-total')).toHaveText('04');
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
  expect(foreign).toEqual([]);
});

test('Map and category clicks actually walk to all four destinations', async ({ page }) => {
  await ready(page);
  await page.locator('#explore').click();
  for (let index = 0; index < 4; index++) {
    const entry = index % 2 ? page.locator('#category-nav button').nth(index) : page.locator('#map-sites button').nth(index);
    await entry.click();
    await expect(page.locator('#work')).toBeVisible({ timeout: 35000 });
    await expect(page.locator('#work-title')).toHaveText(data.modules[index].name);
    await expect(page.locator('#world')).toHaveAttribute('data-near', String(index));
    await page.locator('#close-work').click();
  }
  await expect(page.locator('#visited-count')).toHaveText('04');
});

test('Bottom navigation opens content before arrival and keeps the selected chapter while walking', async ({ page }) => {
  await ready(page);
  await page.locator('#explore').click();
  const index = moduleIndex('research');
  const position = await page.locator('#world').evaluate(world => [world.dataset.playerX, world.dataset.playerZ]);
  await page.locator('#category-nav button').nth(index).click();
  await expect(page.locator('#work')).toBeVisible();
  await expect(page.locator('#work-title')).toHaveText('科研与探索');
  await expect(page.locator('#walk-status')).toContainText('正在走向');
  expect(await page.locator('#world').getAttribute('data-near')).not.toBe(String(index));
  await expect(page.locator('#world')).toHaveAttribute('data-moving', 'true');
  await page.locator('[data-pick="chapter"]').nth(1).click();
  await expect.poll(() => page.locator('#world').evaluate(world => [world.dataset.playerX, world.dataset.playerZ])).not.toEqual(position);
  await expect(page.locator('#world')).toHaveAttribute('data-near', String(index), { timeout: 35000 });
  await expect(page.locator('[data-pick="chapter"]').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-pick="chapter"]').nth(1)).toBeFocused();
  await expect(page.locator('#work')).toBeVisible();
});

test('Map and island labels still wait until the character arrives before opening content', async ({ page }) => {
  await ready(page);
  await page.locator('#explore').click();
  for (const [selector, index] of [['#map-sites button', 0], ['.camp-label', moduleIndex('research')]]) {
    await page.locator(selector).nth(index).click();
    await expect(page.locator('#work')).toBeHidden();
    await expect(page.locator('#world')).toHaveAttribute('data-moving', 'true');
    await expect(page.locator('#work')).toBeVisible({ timeout: 35000 });
    await expect(page.locator('#world')).toHaveAttribute('data-near', String(index));
    await expect(page.locator('#work-title')).toHaveText(data.modules[index].name);
    await page.locator('#close-work').click();
  }
});

test('Four primary interests, simple hobby labels and legacy life records remain distinct', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await ready(page);
  await readModule(page, moduleIndex('life'));
  await expect(page.locator('[data-pick="interest"]')).toHaveText(['徒步', '旅行', '播客', '个人博客']);
  await expect(page.locator('.hike-entry')).toHaveCount(4);
  await expect(page.locator('.hike-stop')).toHaveCount(4);
  await expect(page.locator('.life-album')).toHaveCount(0);
  await expect(page.locator('.other-interests li')).toHaveText(['攀岩', '游泳', '阅读', '喜剧', '脱口秀', '电影']);
  await expect(page.locator('.other-interests button')).toHaveCount(0);
  await page.locator('[data-pick="interest"]').nth(1).click();
  await expect(page.locator('.china-map')).toBeVisible();
  await expect(page.locator('.travel-destinations button')).toHaveCount(7);
  await page.locator('[data-pick="interest"]').nth(2).click();
  await expect(page.locator('.screening h3')).toHaveText('听别人聊聊世界');
  await page.locator('[data-pick="interest"]').first().click();
  await expect(page.locator('.hike-stop')).toHaveCount(4);
  await expect(page.locator('.life-album')).toHaveCount(0);
  await page.locator('[data-pick="interest"]').nth(3).click();
  await expect(page.locator('.blog-index li')).toHaveCount(posts.length);
  await expect(page.locator('.screening')).toHaveCount(0);
  await expect(page).toHaveURL(/#interest-journal$/);
  await page.reload();
  await expect(page.locator('.blog-index li')).toHaveCount(posts.length);
  await ready(page, '/life#climbing');
  await expect(page.locator('.screening h3')).toHaveText('在岩壁上寻找下一步');
  await page.locator('#close-work').click();
  await readModule(page, moduleIndex('life'));
  await expect(page.locator('[data-pick="interest"]').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.hike-stop')).toHaveCount(4);
  await expect(page.locator('.life-album')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Hiking albums open and collapse by keyboard, return focus and reset on re-entry', async ({ page }) => {
  const trips = data.modules.find(module => module.id === 'life').items;
  const hikes = trips.map((item, index) => ({ ...item, index })).filter(item => item.interest === 'hiking');
  await ready(page, '/#interest-hiking');
  await expect(page.locator('.hike-stop')).toHaveCount(4);
  await expect(page.locator('.life-album')).toHaveCount(0);
  for (const hike of hikes) {
    const cover = page.locator(`.hike-stop[data-index="${hike.index}"]`);
    await cover.focus();
    await cover.press('Enter');
    await expect(page.locator('.screening h3')).toHaveText(hike.title);
    await expect(page.locator('.life-album')).toHaveCount(1);
    await expect(page.locator('.album-position')).toHaveText(`1 / ${hike.photos.length}`);
    await expect(page.locator('#life-record-title')).toBeFocused();
    await expect(page).toHaveURL(new RegExp(`#${hike.slug}$`));
    const collapse = page.locator('button[data-pick="item"][data-index="-1"]');
    await expect(collapse).toBeVisible();
    await collapse.focus();
    await collapse.press('Space');
    await expect(page.locator('.life-album')).toHaveCount(0);
    await expect(page.locator('.hike-stop')).toHaveCount(4);
    await expect(cover).toBeFocused();
    await expect(page).toHaveURL(/#interest-hiking$/);
  }
  const firstCover = page.locator(`.hike-stop[data-index="${hikes[0].index}"]`);
  await firstCover.click();
  await expect(page.locator('.life-album')).toHaveCount(1);
  await page.locator('[data-pick="interest"]').nth(1).click();
  await expect(page.locator('.china-map')).toBeVisible();
  await page.locator('[data-pick="interest"]').first().click();
  await expect(page.locator('.hike-stop')).toHaveCount(4);
  await expect(page.locator('.life-album')).toHaveCount(0);
  await firstCover.click();
  await expect(page.locator('.life-album')).toHaveCount(1);
  await page.locator('#close-work').click();
  await readModule(page, moduleIndex('life'));
  await expect(page.locator('[data-pick="interest"]').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.hike-stop')).toHaveCount(4);
  await expect(page.locator('.life-album')).toHaveCount(0);
});

test('Dated trip albums switch photos by keyboard, reset per trip and keep full-image zoom', async ({ page }) => {
  const trips = data.modules.find(module => module.id === 'life').items;
  const jinhaihu = trips.find(item => item.slug === 'jinhaihu-hike');
  await ready(page, '/#jinhaihu-hike');
  await expect(page.locator('.hike-trail time')).toHaveText(['2026.04', '2026.06', '2026.08', '2026.08']);
  await expect(page.locator('.album-thumbnail')).toHaveCount(jinhaihu.photos.length);
  await expect(page.locator('.album-cover')).toHaveAttribute('data-photo', jinhaihu.image);
  expect(jinhaihu.photos.some(photo => photo.image === '/assets/life-jinhaihu-01.webp')).toBe(false);
  const last = page.locator('.album-thumbnail').last();
  await last.focus();
  await last.press('Enter');
  await expect(page.locator('.album-thumbnail').last()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.album-position')).toHaveText(`${jinhaihu.photos.length} / ${jinhaihu.photos.length}`);
  await expect(page.locator('.album-cover')).toHaveAttribute('data-photo', jinhaihu.photos.at(-1).image);
  await page.locator('.album-cover').click();
  await expect(page.locator('#evidence-dialog')).toBeVisible();
  await expect.poll(() => page.locator('#evidence-dialog img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.album-cover')).toBeFocused();
  await page.locator('.hike-stop[data-index="1"]').click();
  await expect(page.locator('.screening h3')).toHaveText('饮牛渠');
  await expect(page.locator('.album-position')).toHaveText(`1 / ${trips.find(item => item.slug === 'yinniuqu-hike').photos.length}`);
  await page.locator('.hike-stop[data-index="2"]').click();
  await expect(page.locator('.screening h3')).toHaveText('老龙窝');
  await expect(page.locator('.album-thumbnail')).toHaveCount(trips.find(item => item.slug === 'laolongwo-hike').photos.length);
  await page.locator('[data-pick="interest"]').nth(1).click();
  await expect(page.locator('.travel-destinations time')).toHaveText(['2025.08', '2025.09', '2025.10', '2026.05', '2026.07', '2026.11', '2026.11']);
  await page.locator('.travel-destinations button').first().click();
  await expect(page.locator('.screening h3')).toHaveText('山西');
});

test('Latest listening record and nine podcast covers link to their verified shows', async ({ page }) => {
  await ready(page, '/#interest-podcasts');
  await expect(page.locator('.listening-record')).toHaveAttribute('data-photo', '/assets/podcast-listening-20261102.webp');
  await expect(page.locator('.podcast-story .ex-metrics')).toContainText('251 小时 13 分钟');
  await expect(page.locator('.podcast-grid figure')).toHaveCount(9);
  await expect(page.locator('.podcast-grid figcaption')).toContainText(['声动早咖啡', '半拿铁', '知行小酒馆', '无人知晓', '张小珺商业访谈录', '无聊斋', '得意忘形', '面基', '霓达播客']);
  const recommendations = data.modules.find(module => module.id === 'life').items.find(item => item.slug === 'podcast-listening').recommendations;
  for (const [index, item] of recommendations.entries()) {
    const cover = page.locator('a.podcast-cover').nth(index);
    await expect(cover).toHaveAttribute('href', item.url);
    await expect(cover).toHaveAttribute('target', '_blank');
    await expect(cover).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(cover).not.toHaveAttribute('data-photo');
  }
  await expect(page.locator('#evidence-dialog')).toBeHidden();
  await ready(page, '/#blog');
  await expect(page.locator('[data-pick="interest"]').last()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.blog-index li')).toHaveCount(posts.length);
  await expect(page.locator('.screening')).toHaveCount(0);
});

test('Travel map lights eight provinces, reveals names on selection and keeps album access', async ({ page }) => {
  await ready(page, '/#interest-travel');
  await expect(page.locator('.china-map > g[clip-path="url(#china-main)"] .is-visited')).toHaveCount(8);
  await expect(page.locator('#map-selected-name')).toHaveText('');
  await expect(page.locator('.china-map text')).toHaveText(['南海诸岛']);
  for (const [code, name] of [['110000', '北京市'], ['130000', '河北省']]) {
    const province = page.locator(`.map-province[data-index="${code}"]`);
    await province.focus();
    await province.press('Enter');
    await expect(page.locator('#map-selected-name')).toHaveText(name);
    await expect(province).toBeFocused();
    await expect(province).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.china-map')).toBeVisible();
  }
  const destinations = page.locator('.travel-destinations button');
  for (const button of await destinations.all()) expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await destinations.nth(2).focus();
  await destinations.nth(2).press('Enter');
  await expect(page.locator('.screening h3')).toHaveText('天津');
  await expect(page.locator('#life-record-title')).toBeFocused();
  await expect(page).toHaveURL(/#tianjin-trip$/);
  await page.reload();
  await expect(page.locator('.screening h3')).toHaveText('天津');
  await expect(page.locator('.album-thumbnail')).toHaveCount(3);
  await page.locator('[data-pick="atlas"]').click();
  await expect(page.locator('#atlas-title')).toBeFocused();
  await expect(page).toHaveURL(/#interest-travel$/);
  await page.locator('.map-province[data-index="330000"] path').click();
  await expect(page.locator('#map-selected-name')).toHaveText('浙江省');
  await expect(page.locator('.map-selection button')).toHaveCount(2);
  await page.getByRole('button', { name: '查看杭州 · 第二次相册' }).click();
  await expect(page.locator('.album-thumbnail')).toHaveCount(17);
  await page.locator('[data-pick="atlas"]').click();
  await page.locator('.map-province[data-index="460000"]').press('Enter');
  await page.getByRole('button', { name: '查看海南相册' }).click();
  await expect(page.locator('.album-thumbnail')).toHaveCount(4);
  await expect(page.locator('video.life-video')).toHaveAttribute('src', '/assets/life-hainan-birthday.mp4');
  await page.locator('[data-pick="atlas"]').click();
  await page.locator('.map-province[data-index="330000"]').press('Enter');
  await page.getByRole('button', { name: '查看杭州相册' }).click();
  await expect(page.locator('.screening h3')).toHaveText('杭州');
  await expect(page.locator('.album-thumbnail')).toHaveCount(3);
});

test('Blog posts read as complete text and article deep links survive refresh', async ({ page }) => {
  await ready(page, '/#blog');
  await expect(page.locator('.blog-list-title')).toHaveText(posts.map(post => post.title));
  for (const [index, post] of posts.entries()) {
    const entry = page.locator('.blog-index button').nth(index);
    await entry.focus();
    await entry.press('Enter');
    await expect(page.locator('#blog-title')).toHaveText(post.title);
    await expect(page.locator('#blog-title')).toBeFocused();
    await expect(page.locator('.blog-prose p')).toHaveText(post.paragraphs);
    if (post.image) {
      await expect(page.locator('.blog-article footer a')).toHaveAttribute('href', post.image);
      expect((await page.request.get(post.image)).status()).toBe(200);
    } else {
      await expect(page.locator('.blog-article footer a')).toHaveCount(0);
    }
    await expect(page).toHaveURL(new RegExp(`#blog-${post.slug}$`));
    await page.reload();
    await expect(page.locator('#blog-title')).toHaveText(post.title);
    await expect(page.locator('.blog-prose p')).toHaveCount(post.paragraphs.length);
    await page.locator('.blog-article > .text-back').click();
    await expect(page.locator('.blog-index li')).toHaveCount(posts.length);
    await expect(page).toHaveURL(/#interest-journal$/);
  }
});

test('All entries, chapters, real links and images remain readable after regrouping', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await ready(page);
  for (const [index, module] of data.modules.entries()) {
    await readModule(page, index);
    await expect(page.locator('#work-title')).toBeFocused();
    for (const [itemIndex, item] of module.items.entries()) {
      if (module.id === 'life') {
        await page.evaluate(slug => { location.hash = slug; }, item.slug);
        await expect(page.locator('.screening h3')).toHaveText(item.title);
      } else await page.locator('[data-pick="item"]').nth(itemIndex).click();
      await expect(page.locator('#work-sections')).toContainText(item.summary);
      for (const [chapterIndex, chapter] of (item.chapters || []).entries()) {
        if (item.chapters.length > 1) await page.locator('[data-pick="chapter"]').nth(chapterIndex).click();
        await expect(page.locator('.case-step, .research-leaf')).toContainText(chapter.text);
      }
      for (const link of item.links || []) await expect(page.locator('#work-sections a').filter({ hasText: link.label }).first()).toHaveAttribute('href', link.url);
      const images = page.locator('#work-sections img');
      for (const image of await images.all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      }
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#work')).toBeHidden();
    await expect(page.locator('#category-nav button').nth(index)).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test('Photo zoom, video manual playback, themes and reading state', async ({ page }) => {
  await ready(page);
  await readModule(page, moduleIndex('life'));
  await page.locator('[data-pick="interest"][data-index="1"]').click();
  await page.locator('.travel-destinations button').first().click();
  await page.locator('.evidence').click();
  await expect(page.locator('#evidence-dialog')).toBeVisible();
  await expect.poll(() => page.locator('#evidence-dialog img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.evidence')).toBeFocused();
  const videoIndex = data.modules.find(module => module.id === 'life').items.findIndex(item => item.slug === 'grassland-horseback');
  await page.locator('[data-pick="atlas"]').click();
  await page.locator(`button[data-pick="item"][data-index="${videoIndex}"]`).click();
  const video = page.locator('video');
  expect(await video.evaluate(element => element.paused && !element.autoplay)).toBe(true);
  await video.evaluate(element => element.play());
  await expect.poll(() => video.evaluate(element => element.currentTime)).toBeGreaterThan(0);
  for (const theme of ['dusk', 'night', 'dawn']) {
    await page.locator(`.theme-picker [data-theme="${theme}"]`).click();
    await expect(page.locator('body')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('#world')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('.screening h3')).toHaveText('内蒙古');
  }
  await page.locator('#close-work').click();
  expect(await video.evaluate(element => element.paused)).toBe(true);
  await page.locator('#sound').click();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#sound').click();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
});

test('Movement, boundary, overview and help release movement keys', async ({ page }, testInfo) => {
  await ready(page);
  await page.locator('#explore').click();
  const start = await page.locator('#world').getAttribute('data-player-z');
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowUp');
  await expect.poll(() => page.locator('#world').getAttribute('data-player-z')).not.toBe(start);
  await page.keyboard.down('ArrowDown');
  await expect(page.locator('#world')).toHaveAttribute('data-moving', 'true');
  await page.locator('#help').click();
  await page.keyboard.up('ArrowDown');
  await expect(page.locator('#help-dialog')).toBeVisible();
  await expect(page.locator('#world')).toHaveAttribute('data-moving', 'false');
  await page.keyboard.press('Escape');
  const position = await page.locator('#world').evaluate(world => [world.dataset.playerX, world.dataset.playerZ]);
  await page.waitForTimeout(300);
  expect(await page.locator('#world').evaluate(world => [world.dataset.playerX, world.dataset.playerZ])).toEqual(position);
  if (testInfo.project.name === 'mobile') {
    const forward = page.locator('.touch-pad button').first();
    const box = await forward.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.up();
  }
  await page.locator('#world canvas').focus();
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowDown');
  const radius = await page.locator('#world').evaluate(world => Math.hypot(Number(world.dataset.playerX), Number(world.dataset.playerZ)));
  expect(radius).toBeLessThanOrEqual(13.3);
  await page.locator('#overview').click();
  await expect(page.locator('#walk-status')).toContainText('全岛视角');
});

test('Contact, QR, email copy failure/retry, resume and dialog focus', async ({ page }) => {
  await page.addInitScript(() => {
    window.copiedEmail = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { if (!window.clipboardAllowed) throw new Error('denied'); window.copiedEmail = text; } } });
  });
  await ready(page);
  await page.locator('#contact').click();
  await expect(page.locator('#contact-dialog')).toBeVisible();
  await expect(page.locator('#contact-title')).toHaveText(data.profile.aboutTitle);
  await expect(page.locator('#about-identity')).toHaveText(data.profile.identity);
  await expect(page.locator('#about-identity-note')).toHaveText(data.profile.identityNote);
  await expect(page.locator('#about-copy > p:not(.about-closing)')).toHaveText(data.profile.aboutParagraphs);
  await expect(page.locator('#about-copy > .about-closing')).toHaveText(data.profile.aboutClosing);
  for (const link of data.profile.links.filter(link => !link.url.startsWith('mailto:'))) {
    await expect(page.locator('#contact-links a').filter({ hasText: link.label })).toHaveAttribute('href', link.url);
  }
  await expect(page.locator('#email-details')).toBeHidden();
  await page.locator('#reveal-email').click();
  await expect(page.locator('#email-address')).toHaveText(data.profile.email);
  await page.locator('#copy-email').click();
  await expect(page.locator('#copy-status')).toContainText('复制未成功');
  await page.evaluate(() => { window.clipboardAllowed = true; });
  await page.locator('#copy-email').click();
  await expect(page.locator('#copy-status')).toHaveText('邮箱已复制');
  expect(await page.evaluate(() => window.copiedEmail)).toBe(data.profile.email);
  await page.locator('#wechat-details summary').click();
  await expect.poll(() => page.locator('#wechat-details img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.locator('#honors summary').click();
  await expect(page.locator('#honors-list li')).toHaveText(data.profile.honors.map(honor => `${honor.year}${honor.title}`));
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: '下载简历' }).click();
  expect((await download).suggestedFilename()).toBe('chen-xiaohan-resume.pdf');
  await page.keyboard.press('Escape');
  await expect(page.locator('#contact')).toBeFocused();
});

test('Deep links, legacy project/life addresses and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page, '/projects/mine');
  await expect(page.locator('.project-cover h3')).toHaveText('Mine');
  await expect(page).toHaveURL(/\/projects\/mine$/);
  await ready(page, '/#project-e-companion');
  await expect(page.locator('.journal-cover h3')).toHaveText('E 小伴');
  await expect(page.locator('.ex-metrics')).toContainText('方案测算');
  await ready(page, '/projects/teeni-insight-suite');
  await expect(page.locator('#work-title')).toHaveText('个人作品');
  await expect(page.locator('.project-cover h3')).toHaveText('Teeni 对话分析套件');
  await ready(page, '/#project-apply-assistant');
  await expect(page.locator('.project-cover h3')).toHaveText('网申助手');
  await expect(page.locator('.paper-links a')).toHaveAttribute('href', 'https://github.com/Cccoan1120/apply-assistant');
  await ready(page, '/life#east-monkey-peak-night-hike');
  await expect(page.locator('.screening h3')).toHaveText('夜爬东猴顶');
  await page.locator('#close-work').click();
  await page.locator('#category-nav button').last().click();
  await expect(page.locator('#work-title')).toHaveText(data.modules[3].name);
});

test('WebGL unavailable still permits all four content sections', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) { return String(type).startsWith('webgl') ? null : original.call(this, type, ...args); };
  });
  await ready(page);
  await expect(page.locator('#fallback')).toBeVisible();
  for (let index = 0; index < 4; index++) {
    await page.locator('#category-nav button').nth(index).click();
    await expect(page.locator('#work-title')).toHaveText(data.modules[index].name);
  }
});

test('Welcome remains scrollable and both entry actions stay reachable from 320 to 1920px', async ({ page }) => {
  await ready(page);
  for (const width of [320, 375, 390, 414, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 700 ? 640 : 900 });
    await page.locator('#home').click();
    const welcome = page.locator('#welcome');
    await expect(welcome).toBeVisible();
    await expect(welcome).not.toHaveAttribute('inert');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const scroll = await welcome.evaluate(element => {
      element.scrollTop = element.scrollHeight;
      return {
        overflowY: getComputedStyle(element).overflowY,
        scrollTop: element.scrollTop,
        needsScroll: element.scrollHeight > element.clientHeight + 1,
        horizontalOverflow: element.scrollWidth > element.clientWidth + 1,
      };
    });
    expect(scroll.horizontalOverflow).toBe(false);
    if (scroll.needsScroll) {
      expect(['auto', 'scroll']).toContain(scroll.overflowY);
      expect(scroll.scrollTop).toBeGreaterThan(0);
    }
    await page.locator('.brand-signature').scrollIntoViewIfNeeded();
    await expect(page.locator('.brand-signature')).toBeInViewport();
    await page.locator('#channel').scrollIntoViewIfNeeded();
    await expect(page.locator('#channel')).toBeInViewport({ ratio: 1 });
    await page.locator('#channel').click();
    await expect(page.locator('#contact-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#channel')).toBeFocused();
    await page.locator('#explore').scrollIntoViewIfNeeded();
    await expect(page.locator('#explore')).toBeInViewport({ ratio: 1 });
    await page.locator('#explore').click();
    await expect(welcome).toHaveAttribute('inert', '');
    await expect(page.locator('#world canvas')).toBeFocused();
  }
});

test('Responsive content and serious accessibility checks in every theme', async ({ page }) => {
  const originalViewport = page.viewportSize();
  await ready(page);
  for (const width of [320, 375, 390, 414, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await readModule(page, moduleIndex('life'));
    for (const interest of [0, 1, 2, 3]) {
      await page.locator(`[data-pick="interest"][data-index="${interest}"]`).click();
      expect(await page.locator('#work').evaluate(panel => panel.scrollWidth > panel.clientWidth + 1)).toBe(false);
    }
    await page.locator('.blog-index button').nth(2).click();
    expect(await page.locator('#work').evaluate(panel => panel.scrollWidth > panel.clientWidth + 1)).toBe(false);
    await expect(page.locator('.blog-prose p').last()).toBeAttached();
    await page.locator('#close-work').click();
    if (width === 320) {
      const about = page.locator('#contact-dialog');
      await page.locator('#contact').click();
      await expect(about).toBeVisible();
      expect(await about.evaluate(dialog => dialog.scrollWidth > dialog.clientWidth + 1)).toBe(false);
      await page.locator('#about-copy .about-closing').scrollIntoViewIfNeeded();
      await expect(page.locator('#about-copy .about-closing')).toBeInViewport();
      await page.locator('#honors summary').click();
      await page.locator('#honors-list li').last().scrollIntoViewIfNeeded();
      await expect(page.locator('#honors-list li').last()).toBeInViewport();
      expect(await about.evaluate(dialog => dialog.scrollTop)).toBeGreaterThan(0);
      expect(await about.evaluate(dialog => dialog.scrollWidth > dialog.clientWidth + 1)).toBe(false);
      await page.keyboard.press('Escape');
      await expect(about).toBeHidden();
    }
  }
  await page.setViewportSize(originalViewport);
  for (const theme of ['dawn', 'dusk', 'night']) {
    await page.locator(`.theme-picker [data-theme="${theme}"]`).click();
    await readModule(page, moduleIndex('life'));
    for (const interest of [0, 1, 2, 3]) {
      await page.locator(`[data-pick="interest"][data-index="${interest}"]`).click();
      if (interest === 1) {
        const province = page.locator('.map-province[data-index="330000"]');
        await province.focus();
        await province.press('Enter');
      }
      await settlePanel(page);
      const result = await new AxeBuilder({ page }).analyze();
      expect(result.violations.filter(issue => ['serious', 'critical'].includes(issue.impact)).map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => ({ target: node.target, reason: node.failureSummary })) }))).toEqual([]);
    }
    await page.locator('.blog-index button').first().click();
    await settlePanel(page);
    const article = await new AxeBuilder({ page }).analyze();
    expect(article.violations.filter(issue => ['serious', 'critical'].includes(issue.impact)).map(issue => issue.id)).toEqual([]);
    await page.locator('#close-work').click();
  }
});

test('Welcome, life, research and contact have no serious accessibility defects', async ({ page }) => {
  await ready(page);
  async function audit() {
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations.filter(issue => ['serious', 'critical'].includes(issue.impact)).map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => ({ target: node.target, reason: node.failureSummary })) }))).toEqual([]);
  }
  await audit();
  for (const index of [moduleIndex('experience'), moduleIndex('life'), moduleIndex('research')]) {
    await readModule(page, index);
    await audit();
    await page.locator('#close-work').click();
  }
  await page.locator('#contact').click();
  await audit();
});
