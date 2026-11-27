import { categories } from './content.js';
import { escapeHTML as h, safeUrl } from './schema.js';
import { travelAtlas, hikeTrail, blogView, posts } from './life-views.js';

const states = new Map();
let current;

const EXPERIENCE_SHORT = {
  'tingling-product-operations': '汀灵智能',
  '58-overseas-growth': '58 同城',
  'grant-thornton-audit': '致同会计师事务所',
};

const links = (items = []) => items.filter(link => safeUrl(link.url)).map(link => `<a class="action-link" href="${h(safeUrl(link.url))}" target="_blank" rel="noopener noreferrer">${h(link.label || '查看链接')} ↗</a>`).join('');
const itemLinks = item => links(item.links?.length ? item.links : item.url ? [{ url: item.url, label: '查看原记录' }] : []);
const metrics = (items = []) => items.length ? `<div class="ex-metrics">${items.map(metric => `<div><strong>${h(metric.value)}</strong><span>${h(metric.label)}</span></div>`).join('')}</div>` : '';
const picture = (item, cls = '') => item.image ? `<button class="evidence ${cls}" data-photo="${h(item.image)}" data-caption="${h(item.alt || item.title)}" aria-label="放大：${h(item.alt || item.title)}"><img src="${h(item.image)}" alt="${h(item.alt || item.title)}" loading="lazy"/><span class="zoom-hint">查看原图 ↗</span></button>` : '';
function album(item, selected = 0) {
  const photos = item.photos || [];
  const index = photos[selected] ? selected : 0;
  const photo = photos[index];
  if (!photo) return '';
  return `<div class="life-album" role="group" aria-label="${h(item.title)}相册">${picture(photo, 'album-cover')}${photos.length > 1 ? `<div class="album-thumbnails" role="group" aria-label="选择照片">${photos.map((entry, i) => `<button class="album-thumbnail" data-pick="photo" data-index="${i}" aria-pressed="${i === index}" aria-label="查看第 ${i + 1} 张照片：${h(entry.alt || item.title)}"><img src="${h(entry.image)}" alt="" loading="lazy"/></button>`).join('')}</div><p class="album-position" aria-live="polite">${index + 1} / ${photos.length}</p>` : ''}</div>`;
}
function recommendations(items = []) {
  if (!items.length) return '';
  return `<section class="podcast-recommendations" aria-labelledby="podcast-recommendations-title"><h3 id="podcast-recommendations-title">推荐播客</h3><div class="podcast-grid">${items.map(item => `<figure><a class="podcast-cover" href="${h(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer" aria-label="去小宇宙收听${h(item.title)}（新窗口）"><img src="${h(item.image)}" alt="${h(item.title)}的播客封面" loading="lazy"/><span class="zoom-hint">去小宇宙收听 ↗</span></a><figcaption>${h(item.title)}</figcaption></figure>`).join('')}</div></section>`;
}
const fold = (title, text) => text ? `<details class="field-fold"><summary>${h(title)} <span>＋</span></summary><p>${h(text)}</p></details>` : '';
function choices(items, scope, selected, cls = 'choice-strip') {
  const label = scope === 'item' ? '选择条目' : scope === 'interest' ? '选择兴趣' : '选择章节';
  return `<div class="${cls}" role="group" aria-label="${label}">${items.map((label, index) => `<button data-pick="${scope}" data-index="${index}" aria-pressed="${index === selected}">${label}</button>`).join('')}</div>`;
}

function renderKickerChips(item) {
  const parts = String(item.kicker || '').split('·').map(s => s.trim()).filter(Boolean);
  const statusMap = { live: '已上线', maintaining: '持续维护', research: '研究与竞赛', private: '已脱敏' };
  const chips = [...parts];
  if (item.status && statusMap[item.status] && !chips.includes(statusMap[item.status])) chips.push(statusMap[item.status]);
  if (!chips.length) return '';
  return `<div class="journal-chips">${chips.map(c => `<span>${h(c)}</span>`).join('')}</div>`;
}

function renderCreationsBento(items, selected) {
  return `<div class="choice-strip creations-grid" role="group" aria-label="选择条目">${items.map((entry, index) => `
    <button class="bento-item" data-pick="item" data-index="${index}" aria-pressed="${index === selected}">
      ${entry.image ? `<img src="${h(entry.image)}" alt="" width="30" height="30" loading="lazy"/>` : '<span class="bento-dot">✦</span>'}
      <span><b>${h(entry.title)}</b><small>${h(entry.timeframe || entry.kicker || '')}</small></span>
    </button>`).join('')}</div>`;
}

export function mountExhibit(host, id, slug, { entering = false } = {}) {
  const module = categories.find(category => category.id === id);
  if (!module) return;
  host.querySelectorAll('video').forEach(video => video.pause());
  current = { host, id };
  if (!module.items.length) {
    host.innerHTML = '<article class="award-card story-enter"><h3>暂无展示内容</h3></article>';
    return;
  }
  if (!states.has(id) || entering) states.set(id, { item: module.kind === 'gallery' ? -1 : 0, chapter: 0, post: -1, tripOpen: false });
  const state = states.get(id);
  const requested = slug ? module.items.findIndex(item => item.slug === slug) : -1;
  if (requested >= 0) { state.item = requested; state.chapter = 0; state.photo = 0; state.tripOpen = true; state.post = -1; }
  const interests = module.kind === 'gallery' ? module.interests : null;
  if (interests?.length) {
    if (slug?.startsWith('interest-')) state.interest = interests.findIndex(interest => interest.id === slug.slice(9));
    const requestedPost = slug?.startsWith('blog-') ? posts.findIndex(post => `blog-${post.slug}` === slug) : -1;
    if (requestedPost >= 0) { state.interest = interests.findIndex(interest => interest.id === 'journal'); state.post = requestedPost; }
    if (requested >= 0) state.interest = interests.findIndex(interest => interest.id === module.items[requested].interest);
    if (state.interest === undefined || (requested < 0 && !interests[state.interest])) state.interest = 0;
    const selected = interests[state.interest];
    if (entering && !slug && selected?.id === 'hiking') { state.item = -1; state.photo = 0; }
    if (selected && module.items[state.item]?.interest !== selected.id && !(selected.id === 'hiking' && state.item === -1))
      state.item = module.items.findIndex(item => item.interest === selected.id);
  }
  const item = module.items[state.item] || {};
  const chapters = item.chapters || [];
  let view = '';
  const intro = `${metrics(module.metrics)}<div class="account-links">${links(module.links)}</div>`;
  if (module.kind === 'gallery') {
    let customView = false;
    if (interests?.length) {
      view = choices(interests.map(interest => h(interest.title)), 'interest', state.interest, 'interest-tabs');
      const selected = interests[state.interest];
      const records = module.items.map((entry, index) => ({ ...entry, index })).filter(entry => selected && entry.interest === selected.id);
      if (selected?.id === 'hiking') {
        customView = true;
        view += hikeTrail(records, state, record => `${album(record, state.photo)}<p class="life-caption">${h(record.summary)}</p>${itemLinks(record)}`);
      } else if (selected?.id === 'travel') {
        customView = !state.tripOpen;
        if (customView) view += travelAtlas(records, state.region);
        else view += '<button class="text-back" data-pick="atlas" data-index="0">← 返回旅行地图</button>';
      } else if (selected?.id === 'journal') {
        customView = true;
        view += blogView(state.post);
      }
    } else view = choices(module.items.map((entry, index) => `${String(index + 1).padStart(2, '0')} · ${h(entry.title)}`), 'item', state.item);
    if (!customView && item.title) view += item.photos?.length
      ? `<article class="screening life-story story-enter"><div class="screening-copy">${item.date ? `<time datetime="${h(item.date)}">${h(item.date.replace('-', '.'))}</time>` : ''}<h3 id="life-record-title" tabindex="-1">${h(item.title)}</h3></div>${album(item, state.photo)}<p class="life-caption">${h(item.summary)}</p>${itemLinks(item)}</article>`
      : item.recommendations?.length
        ? `<article class="screening podcast-story story-enter"><div class="screening-copy"><h3>${h(item.title)}</h3></div><div class="podcast-overview">${picture(item, 'listening-record')}<div>${metrics(item.metrics)}<p>${h(item.summary)}</p></div></div></article>`
        : `<article class="screening story-enter ${item.image ? '' : 'text-only'}">${picture(item, 'poster')}<div class="screening-copy"><span class="tiny-label">${h(item.kicker || '')}</span><h3>${h(item.title)}</h3><p>${h(item.summary)}</p>${metrics(item.metrics)}${itemLinks(item)}</div></article>`;
    if (!customView && item.video) view += `<video class="life-video" controls playsinline preload="none" poster="${h(item.video.poster)}" src="${h(item.video.src)}" aria-label="${h(item.title)}的视频">当前浏览器无法播放视频，可以通过原记录链接观看。</video>`;
    if (!customView) view += recommendations(item.recommendations);
    if (module.hobbies?.length) view += `<section class="other-interests" aria-label="其他爱好"><h3>也喜欢</h3><ul>${module.hobbies.map(hobby => `<li>${h(hobby)}</li>`).join('')}</ul></section>`;
  } else if (module.kind === 'awards') {
    view = choices(module.items.map((entry, index) => `<span class="medal">${h(entry.rank || String(index + 1).padStart(2, '0'))}</span><span>${h(entry.title)}</span>`), 'item', state.item, 'medal-shelf');
    view += `<article class="award-card story-enter"><div class="award-heading"><div><span class="tiny-label">${h(item.kicker || '')}</span><h3>${h(item.title)}</h3></div>${item.result ? `<strong>${h(item.result)}</strong>` : ''}</div>${picture(item, 'award-photo')}<p class="photo-caption">${h(item.summary)}</p>${metrics(item.metrics)}${itemLinks(item)}</article>`;
  } else {
    if (module.timeline?.length) view += `<details class="career-fold" open><summary>查看经历时间线 ＋</summary><div class="career-timeline">${module.timeline.map(entry => `<article><small>${h(entry.period)}</small><h4>${h(entry.title)}</h4><p>${h(entry.text)}</p></article>`).join('')}</div></details>`;
    if (module.items.length > 1) {
      if (module.id === 'creations') {
        view += renderCreationsBento(module.items, state.item);
      } else {
        const labels = module.items.map(entry => h(module.id === 'experience' ? (EXPERIENCE_SHORT[entry.slug] || entry.title) : entry.title));
        view += choices(labels, 'item', state.item, module.id === 'experience' ? 'choice-strip experience-strip' : 'choice-strip');
      }
    }
    view += `<div class="${module.kind === 'research' ? 'journal-cover' : 'project-cover'}">${item.logo && item.image ? `<img class="project-logo" src="${h(item.image)}" alt="${h(item.alt || item.title)}" width="64" height="64"/>` : ''}<div>${renderKickerChips(item)}<h3>${h(item.title)}</h3><p>${h(item.summary)}</p>${metrics(item.metrics)}</div></div>`;
    if (chapters.length > 1) view += choices(chapters.map((chapter, index) => `<b>${String(index + 1).padStart(2, '0')}</b>${h(chapter.title)}`), 'chapter', state.chapter, 'step-path');
    // Continuous travel-journal chapter flow: single .case-step / .research-leaf container holding all chapters continuously!
    view += `<article class="${module.kind === 'research' ? 'research-leaf' : 'case-step'} journal-flow story-enter">${chapters.map((ch, idx) => `<section class="journal-chapter${idx === state.chapter ? ' is-current' : ''}" data-chapter-card="${idx}"><h4><span aria-hidden="true">${String(idx + 1).padStart(2, '0')}</span>${h(ch.title)}</h4><p>${h(ch.text)}</p></section>`).join('')}</article>`;
    if (item.image && !item.logo) view += picture(item, 'award-photo');
    view += `<div class="paper-links">${itemLinks(item)}</div>`;
  }
  host.innerHTML = intro + view + fold('打开复盘笔记', item.reflection) + (item.sourceNote ? `<p class="source-note">${h(item.sourceNote)}</p>` : '');
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-pick]');
  if (button && current) {
    event.preventDefault();
    const state = states.get(current.id);
    const scope = button.dataset.pick;
    const previousItem = state.item;
    state[scope] = Number(button.dataset.index);
    if (scope === 'interest') { state.item = -1; state.chapter = 0; state.photo = 0; state.tripOpen = false; state.post = -1; state.region = undefined; }
    if (scope === 'item') { state.chapter = 0; state.photo = 0; state.tripOpen = true; }
    if (scope === 'atlas') state.tripOpen = false;
    const scroller = document.getElementById('work-scroll') || document.getElementById('work');
    const scroll = scroller.scrollTop;
    mountExhibit(current.host, current.id);
    current.host.querySelector(`${scope === 'region' ? 'a' : 'button'}[data-pick="${scope}"][data-index="${state[scope]}"]`)?.focus({ preventScroll: true });
    scroller.scrollTop = scroll;
    if (scope === 'chapter') {
      current.host.querySelector(`[data-chapter-card="${state.chapter}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    if (scope === 'region') current.host.querySelector('.map-selection')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    if (['item', 'post', 'atlas'].includes(scope) && current.id === 'life') {
      const target = current.host.querySelector(scope === 'post' ? state.post >= 0 ? '#blog-title' : '.blog-index button' : scope === 'atlas' ? '#atlas-title' : state.item < 0 ? `.hike-stop[data-index="${previousItem}"]` : '#life-record-title');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    const module = categories.find(category => category.id === current.id);
    const item = module.items[state.item];
    const interest = module.interests?.[state.interest]?.id;
    const slug = interest === 'journal' ? posts[state.post] ? `blog-${posts[state.post].slug}` : undefined : interest === 'travel' && !state.tripOpen ? undefined : item?.slug;
    document.dispatchEvent(new CustomEvent('portfolio:selection', { detail: { slug, module: current.id, interest } }));
  }
  const photo = event.target.closest('[data-photo]');
  if (photo) {
    const dialog = document.getElementById('evidence-dialog');
    dialog.querySelector('img').src = photo.dataset.photo;
    dialog.querySelector('img').alt = photo.dataset.caption;
    dialog.querySelector('p').textContent = photo.dataset.caption;
    dialog.showModal();
  }
});
const evidence = document.getElementById('evidence-dialog');
document.getElementById('close-evidence').addEventListener('click', () => evidence.close());
evidence.addEventListener('click', event => {
  if (event.target !== evidence) return;
  const rect = evidence.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) evidence.close();
});
evidence.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
