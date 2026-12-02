import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import posts from '../src/blog-posts.json' with { type: 'json' };
import map from '../src/china-map.json' with { type: 'json' };
import data from '../src/portfolio.json' with { type: 'json' };
import { blogView, travelAtlas } from '../src/life-views.js';

test('Local map keeps all province-level features, sea boundaries and only confirmed travel destinations', () => {
  assert.equal(map.regions.length, 35);
  for (const name of ['台湾省', '香港特别行政区', '澳门特别行政区', '海南省']) assert.ok(map.regions.some(region => region.name === name && region.path && region.inset));
  assert.ok(map.regions.some(region => region.code === '100000_JD' && region.path && region.inset));
  assert.deepEqual(map.places.map(place => [place.slug, place.code]), [
    ['shanxi-trip', '140000'], ['hangzhou-trip', '330000'], ['tianjin-trip', '120000'], ['zhengzhou-trip', '410000'], ['grassland-horseback', '150000'], ['hangzhou-return-trip', '330000'], ['hainan-trip', '460000']
  ]);
  assert.deepEqual(new Set(map.visitedCodes), new Set(['140000', '330000', '120000', '410000', '150000', '460000', '110000', '130000']));
  const records = data.modules.find(module => module.id === 'life').items.map((record, index) => ({ ...record, index })).filter(record => record.interest === 'travel');
  assert.equal(records.length, map.places.length);
  assert.ok(map.places.every(place => records.some(record => record.slug === place.slug)));
  assert.ok(!map.regions.some(region => /NaN|Infinity/.test(region.path + region.inset)));
  assert.equal((travelAtlas(records).match(/<button /g) || []).length, 7);
  assert.ok(!travelAtlas(records).includes('map-places'));
  assert.ok(travelAtlas(records, '110000').includes('<output id="map-selected-name">北京市</output>'));
  assert.ok(travelAtlas(records, '130000').includes('<output id="map-selected-name">河北省</output>'));
});

test('Every recommended podcast points to the user-supplied show rather than a cover image', () => {
  const podcasts = data.modules.find(module => module.id === 'life').items.find(item => item.slug === 'podcast-listening').recommendations;
  assert.deepEqual(podcasts.map(podcast => [podcast.title, podcast.url.split('/').at(-1)]), [
    ['声动早咖啡', '60de7c003dd577b40d5a40f3'], ['半拿铁', '62382c1103bea1ebfffa1c00'], ['知行小酒馆', '6013f9f58e2f7ee375cf4216'],
    ['无人知晓', '611719d3cb0b82e1df0ad29e'], ['张小珺商业访谈录', '626b46ea9cbbf0451cf5a962'], ['无聊斋', '5e280fac418a84a0461fb129'],
    ['得意忘形', '5e74543a418a84a046c4e50e'], ['面基', '6388760f22567e8ea6ad070f'], ['霓达播客', '620e4b8f52d497504647ce24']
  ]);
  assert.ok(podcasts.every(podcast => podcast.url.startsWith('https://www.xiaoyuzhoufm.com/podcast/')));
});

test('Scenery albums use the four supplied covers and omit the rejected Jinhaihu portrait', () => {
  const life = data.modules.find(module => module.id === 'life');
  for (const [slug, cover, count] of [
    ['jinhaihu-hike', 'jinhaihu', 6], ['yinniuqu-hike', 'yinniuqu', 9],
    ['laolongwo-hike', 'laolongwo', 3], ['east-monkey-peak-night-hike', 'donghouding', 9]
  ]) {
    const item = life.items.find(item => item.slug === slug);
    assert.equal(item.image, `/assets/life-${cover}-scenery-cover.webp`);
    assert.equal(item.photos[0].image, item.image);
    assert.equal(item.photos.length, count);
    assert.equal(new Set(item.photos.map(photo => photo.image)).size, count);
  }
  assert.equal(life.items.find(item => item.slug === 'grassland-horseback').photos.length, 8);
  assert.ok(!JSON.stringify(data).includes('/assets/life-jinhaihu-01.webp'));
});

test('Blogs retain supplied originals, chronological dates and escaped text', () => {
  assert.equal(posts.length, 6);
  assert.equal(new Set(posts.map(post => post.slug)).size, posts.length);
  assert.deepEqual(posts.map(post => post.date), ['2026-11-20', '2026-10-14', '2026-09-22', '2026-09-12', '2026-05-18', '2026-04-10']);
  for (const post of posts) {
    assert.ok(post.title && post.excerpt && post.paragraphs.length);
    if (post.slug === 'becoming-myself-at-24') {
      assert.ok(!blogView(posts.indexOf(post)).includes('查看手记原图'));
    } else {
      assert.match(post.image, /^\/assets\/blog-[a-z0-9-]+\.(jpg|webp)$/);
      assert.ok(fs.existsSync(path.resolve('public', post.image.slice(1))));
    }
    assert.ok(!post.paragraphs.join('').includes('flomo · 陈宵瀚'));
  }
  const paragraph = posts[0].paragraphs[0];
  try {
    posts[0].paragraphs[0] = '<script>alert("unsafe")</script>';
    const html = blogView(0);
    assert.ok(html.includes('&lt;script&gt;'));
    assert.ok(!html.includes('<script>'));
  } finally { posts[0].paragraphs[0] = paragraph; }
});
