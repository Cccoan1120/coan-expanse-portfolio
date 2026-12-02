import geography from './china-map.json' with { type: 'json' };
import posts from './blog-posts.json' with { type: 'json' };
import { escapeHTML as h } from './schema.js';

export { posts };
const date = value => h(value.replaceAll('-', '.'));

export function travelAtlas(records, selectedCode) {
  const places = geography.places.map(place => ({ ...place, record: records.find(record => record.slug === place.slug) })).filter(place => place.record);
  const selected = geography.regions.find(region => region.code === String(selectedCode));
  const selectedPlaces = places.filter(place => place.code === selected?.code);
  const region = (entry, inset = false) => {
    const visited = geography.visitedCodes.includes(entry.code);
    const shape = `<path class="map-region ${entry.code === '100000_JD' ? 'map-maritime' : ''} ${visited ? 'is-visited' : ''} ${selected?.code === entry.code ? 'is-selected' : ''}" d="${entry[inset ? 'inset' : 'path']}"/>`;
    return visited && !inset ? `<a class="map-province" href="#interest-travel" data-pick="region" data-index="${entry.code}" aria-label="查看${h(entry.name)}" ${selected?.code === entry.code ? 'aria-current="true"' : ''}>${shape}</a>` : shape;
  };
  return `<section class="travel-atlas" aria-labelledby="atlas-title"><h3 id="atlas-title" tabindex="-1">旅行足迹</h3>
    <svg class="china-map" viewBox="${geography.viewBox}" role="group" aria-label="中国旅行地图，点亮山西、浙江、天津、河南、内蒙古、海南、北京和河北。选择点亮的省份查看名称。">
      <defs><clipPath id="china-main"><rect x="0" y="0" width="600" height="437"/></clipPath><clipPath id="china-sea"><rect x="477" y="316" width="100" height="103"/></clipPath></defs>
      <g clip-path="url(#china-main)">${geography.regions.map(entry => region(entry)).join('')}</g>
      <rect class="sea-inset" x="477" y="316" width="100" height="103" rx="3"/><g class="sea-regions" clip-path="url(#china-sea)">${geography.regions.map(entry => region(entry, true)).join('')}</g><text class="sea-label" x="527" y="434" text-anchor="middle">南海诸岛</text>
    </svg>
    <div class="map-selection" aria-live="polite" aria-atomic="true"><output id="map-selected-name">${h(selected?.name || '')}</output>${selectedPlaces.map(({ record }) => `<button data-pick="item" data-index="${record.index}">查看${h(record.title)}相册 <span aria-hidden="true">↗</span></button>`).join('')}</div>
    <ol class="travel-destinations">${records.map(record => `<li><button data-pick="item" data-index="${record.index}" aria-label="${h(record.title)}，${date(record.date)}，查看相册"><time datetime="${h(record.date)}">${date(record.date)}</time><span>${h(record.title)}</span><span class="destination-arrow" aria-hidden="true">↗</span></button></li>`).join('')}</ol>
  </section>`;
}

export function hikeTrail(records, state, story) {
  return `<ol class="hike-trail">${records.map(record => `<li class="hike-entry ${record.index === state.item ? 'is-current' : ''}">${record.index === state.item
    ? `<article class="screening life-story"><header class="hike-heading"><time datetime="${h(record.date)}">${date(record.date)}</time><h3 id="life-record-title" tabindex="-1">${h(record.title)}</h3><button class="text-back" data-pick="item" data-index="-1" aria-label="收起${h(record.title)}相册">收起相册 ↑</button></header>${story(record)}</article>`
    : `<button class="hike-stop" data-pick="item" data-index="${record.index}" aria-expanded="false" aria-label="${date(record.date)}，${h(record.title)}，展开记录"><img src="${h(record.photos[0].image)}" alt="" loading="eager" decoding="async"/><span><time datetime="${h(record.date)}">${date(record.date)}</time><strong>${h(record.title)}</strong></span><span aria-hidden="true">↗</span></button>`}</li>`).join('')}</ol>`;
}

export function blogView(postIndex) {
  const post = posts[postIndex];
  if (!post) return `<section class="blog-index" aria-label="个人博客文章"><ol>${posts.map((entry, index) => `<li><button data-pick="post" data-index="${index}"><time datetime="${h(entry.date)}">${date(entry.date)}</time><span class="blog-list-title">${h(entry.title)}</span><span class="blog-excerpt">${h(entry.excerpt)}</span><span class="blog-read">阅读全文 <span aria-hidden="true">↗</span></span></button></li>`).join('')}</ol></section>`;
  const originalLink = post.image ? `<a class="action-link" href="${h(post.image)}" target="_blank" rel="noopener noreferrer">查看手记原图 ↗</a>` : '';
  return `<article class="blog-article"><button class="text-back" data-pick="post" data-index="-1">← 返回文章列表</button><header><time datetime="${h(post.date)}">${date(post.date)}</time><h3 id="blog-title" tabindex="-1">${h(post.title)}</h3></header><div class="blog-prose">${post.paragraphs.map(paragraph => `<p>${h(paragraph)}</p>`).join('')}</div><footer>${originalLink}<button class="text-back" data-pick="post" data-index="-1">← 返回文章列表</button></footer></article>`;
}
