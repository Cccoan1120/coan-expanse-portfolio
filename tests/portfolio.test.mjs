import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import data from '../src/portfolio.json' with { type: 'json' };

test('Confirmed content keeps the four modules, visible works and local media', () => {
  assert.equal(data.profile.name, '陈宵瀚');
  assert.equal(data.profile.title, '宵瀚浮屿');
  assert.deepEqual(data.modules.map(module => [module.id, module.items.length]), [['experience', 3], ['creations', 8], ['research', 5], ['life', 15]]);
  const hidden = new Set(['tenni-signal', 'spider-frame', 'multi-rag-service', 'retention-scoring', 'wsrec-strategy']);
  const slugs = new Set();
  for (const item of data.modules.flatMap(module => module.items)) {
    assert.ok(!hidden.has(item.slug));
    assert.ok(!slugs.has(item.slug));
    slugs.add(item.slug);
    for (const url of [item.image, item.video?.src, item.video?.poster, ...(item.photos || []).map(photo => photo.image), ...(item.recommendations || []).map(podcast => podcast.image)].filter(Boolean)) {
      assert.ok(url.startsWith('/assets/'));
      assert.ok(fs.existsSync(path.resolve('public', url.slice(1))), `Missing media: ${url}`);
    }
  }
});

test('Financial projections retain their qualifiers and internships gain no fabricated results', () => {
  const research = data.modules.find(module => module.id === 'research').items;
  for (const slug of ['e-companion', 'liyuan-study-tour']) {
    const item = research.find(entry => entry.slug === slug);
    assert.ok(item.metrics.every(metric => metric.label.includes('方案测算')));
    assert.ok(item.chapters.some(chapter => chapter.text.includes('方案测算')));
  }
  for (const item of data.modules[0].items.slice(0, 3)) {
    assert.ok(item.chapters.length >= 3);
    assert.equal(item.metrics, undefined);
    assert.match(item.timeframe, /^2026\./);
  }
});

test('Updated works, team achievements and interest groups retain their intended boundaries', () => {
  const [experience, creations, research, life] = data.modules;
  assert.equal(experience.items[0].role, 'AI产品运营实习生');
  assert.ok(!experience.items.some(item => item.slug === 'teeni-insight-suite'));
  assert.ok(creations.items.some(item => item.slug === 'teeni-insight-suite'));
  assert.equal(creations.items.find(item => item.slug === 'apply-assistant').url, 'https://github.com/Cccoan1120/apply-assistant');
  const agriculture = research.items.find(item => item.slug === 'smart-agriculture-live');
  const practice = agriculture.chapters.map(chapter => chapter.text).join('\n');
  for (const fact of ['368', '15', '团队', '市级优秀团队推荐', '三等奖']) assert.ok(practice.includes(fact), fact);
  assert.ok(!practice.includes('获得市级优秀团队'));
  assert.doesNotMatch(JSON.stringify(agriculture), /1535|LightGBM|SHAP/);
  assert.deepEqual(life.interests.map(interest => interest.title), ['徒步', '旅行', '播客', '个人博客']);
  assert.deepEqual(life.hobbies, ['攀岩', '游泳', '阅读', '喜剧', '脱口秀', '电影']);
  assert.ok(!life.items.some(item => item.interest === 'journal'));
});

test('Trip albums preserve the supplied dates, local images and latest listening record', () => {
  const life = data.modules.find(module => module.id === 'life');
  const trips = life.items.filter(item => item.photos?.length);
  assert.deepEqual(trips.map(item => [item.title, item.date]), [
    ['金海湖', '2026-04'], ['饮牛渠', '2026-06'], ['老龙窝', '2026-08'], ['夜爬东猴顶', '2026-08'],
    ['山西', '2025-08'], ['杭州', '2025-09'], ['天津', '2025-10'], ['郑州', '2026-05'], ['内蒙古', '2026-07'], ['杭州 · 第二次', '2026-11'], ['海南', '2026-11']
  ]);
  for (const item of trips) {
    assert.equal(item.image, item.photos[0].image);
    assert.ok(item.photos.every(photo => photo.alt && photo.width > 0 && photo.height > 0));
    if (item.title !== '老龙窝') assert.ok(item.photos.length > 1);
  }
  const podcast = life.items.find(item => item.slug === 'podcast-listening');
  assert.equal(podcast.image, '/assets/podcast-listening-20261102.webp');
  assert.equal(podcast.metrics[0].value, '251 小时 13 分钟');
  assert.deepEqual(podcast.recommendations.map(entry => entry.title), ['声动早咖啡', '半拿铁', '知行小酒馆', '无人知晓', '张小珺商业访谈录', '无聊斋', '得意忘形', '面基', '霓达播客']);
});
