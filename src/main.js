import "./style.css";
import "./exhibits.css";
import "./personal.css";
import { openContact } from "./contact.js";
import { mountExhibit } from "./exhibits.js";
import { posts } from "./life-views.js";
import { categories, themes, profile } from "./content.js";
import { escapeHTML } from "./schema.js";
import { createIsland } from "./island.js";
import { ForestAudio } from "./audio.js";
import { mountMusic } from './music.js';
const $ = (id) => document.getElementById(id),
  visited = new Set(),
  audio = new ForestAudio();
let island,
  active = -1,
  started = false,
  toastTimer,
  webglFailed = false,
  lastTrigger = null,
  previewDestination = -1;
document.title = `${profile.title} · ${profile.subtitle} | Coan Chen`;
document.querySelector('.brand-wordmark').alt = `${profile.title} ${profile.subtitle}`;
document.querySelector('.welcome h1').innerHTML = `欢迎来到<br /><span>${escapeHTML(profile.title)}<span class="title-dot">。</span></span>`;
document.querySelector('.welcome-story').innerHTML = (profile.welcomeParagraphs || [profile.intro]).map(paragraph => `<p>${escapeHTML(paragraph)}</p>`).join('');
document.querySelector('.welcome-identity').textContent = profile.identity;
document.querySelector('.brand-slogan').textContent = profile.slogan;
document.querySelector('.brand-slogan-english').textContent = profile.sloganEnglish;
document.querySelector('.brand-signature').textContent = profile.signature;
document.querySelector('meta[name="description"]').content = profile.intro.replace(/\s+/g, ' ');
$("world").setAttribute('aria-label', `${profile.title}三维场景`);
$("camp-total").textContent = String(categories.length).padStart(2,'0');
$("channel").innerHTML = '先来认识我 <span aria-hidden="true">↗</span>';
categories.forEach((c, i) => {
  const label = document.createElement("button");
  label.className = "camp-label";
  label.dataset.camp = i;
  label.setAttribute("aria-label", `走向${escapeHTML(c.name)}`);
  label.innerHTML = `<span>${c.number}</span>${escapeHTML(c.short)}<i></i>`;
  $("camp-labels").append(label);
  const nav = document.createElement("button");
  nav.dataset.camp = i;
  nav.innerHTML = `<span>${c.number}</span>${escapeHTML(c.short)}`;
  nav.setAttribute("aria-label", `前往${escapeHTML(c.name)}`);
  $("category-nav").append(nav);
  const dot = document.createElement("button");
  dot.className = "map-site";
  dot.dataset.camp = i;
  dot.style.left = `${50 + (c.arrival[0] / 28) * 100}%`;
  dot.style.top = `${50 + (c.arrival[1] / 28) * 100}%`;
  dot.setAttribute("aria-label", `地图：${escapeHTML(c.name)}`);
  $("map-sites").append(dot);
});
function toast(text) {
  clearTimeout(toastTimer);
  $("toast").textContent = text;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3600);
}
function syncSound(enabled) {
  $("sound").setAttribute('aria-pressed', String(enabled));
  $("sound").setAttribute('aria-label', enabled ? '关闭环境音' : '开启环境音');
  $("sound-waves").setAttribute('d', enabled ? 'M15 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14' : 'm16 9 5 6m0-6-5 6');
}
const music = mountMusic({
  beforeLoad: () => { if (audio.enabled) audio.stop(); syncSound(false); },
  onOpen: () => island?.stop(),
});
document.querySelectorAll('[data-avatar-action]').forEach(button => {
  button.addEventListener('click', () => island?.performAction(button.dataset.avatarAction));
});
function begin() {
  started = true;
  document.body.classList.add("exploring");
  $("welcome").setAttribute("inert", "");
  $("walk-status").textContent = "点击地面行走 · 拖动环顾 · 跟着微光，发现沿途的故事";
}
function closeWork(restoreFocus = true) {
  const wasOpen = !$("work").hidden;
  $("work").querySelectorAll('video').forEach(video => video.pause());
  active = -1;
  $("work").hidden = true;
  document.body.classList.remove("panel-open");
  document
    .querySelectorAll("#category-nav button")
    .forEach((b) => { b.classList.remove("active"); b.removeAttribute('aria-current'); });
  if (wasOpen && restoreFocus) {
    if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
    else document.querySelector('#world canvas')?.focus({ preventScroll: true });
  }
}
function openWork(i, slug, { keepWalking = false } = {}) {
  const c = categories[i];
  if (!c) return;
  if (!keepWalking) {
    island?.stop();
    previewDestination = -1;
  }
  begin();
  active = i;
  visited.add(i);
  $("work").hidden = false;
  document.body.classList.add("panel-open");
  $("panel-number").textContent = c.number;
  $("panel-english").textContent = c.english;
  $("panel-category").textContent = `FIELD NOTES / ${c.number}`;
  $("work-title").textContent = c.name;
  $("work-intro").textContent = c.intro;
  $("work-description").textContent = c.description;
  mountExhibit($("work-sections"), c.id, slug, { entering: true });
  $("work").dataset.category = c.id;
  $("work").scrollTop = 0;
  $("visited-count").textContent = String(visited.size).padStart(2, "0");
  document.querySelectorAll("[data-camp]").forEach((b) => {
    const idx = Number(b.dataset.camp);
    b.classList.toggle("visited", visited.has(idx));
    b.classList.toggle("active", idx === i);
    if (idx === i) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
  $("walk-status").textContent = keepWalking ? `正在走向 · ${c.short}` : `已抵达 · ${c.short}`;
  requestAnimationFrame(() => ($("blog-title") || $("work-title")).focus({ preventScroll: true }));
  const hash = slug ? `#${c.id === 'life' ? slug : `project-${slug}`}` : `#${c.id === 'creations' ? 'projects' : c.id}`;
  history.replaceState(null, '', `/${hash}`);
}
function navigate(i, event) {
  lastTrigger = event?.currentTarget || document.activeElement;
  begin();
  closeWork(false);
  previewDestination = -1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (event?.currentTarget?.closest('#category-nav')) {
    const keepWalking = !webglFailed && !reduced;
    if (keepWalking) previewDestination = i;
    openWork(i, undefined, { keepWalking });
    if (keepWalking) island?.travelTo(i, { source: 'navigation' });
    return;
  }
  if (webglFailed || event?.detail === 0 || reduced) {
    openWork(i);
    return;
  }
  island?.travelTo(i);
  $("walk-status").textContent = `正在走向 · ${categories[i].short}`;
}
document
  .querySelectorAll("[data-camp]")
  .forEach((b) =>
    b.addEventListener("click", event => navigate(Number(b.dataset.camp), event)),
  );
$("explore").addEventListener("click", () => { begin(); document.querySelector('#world canvas')?.focus(); });
$("close-work").addEventListener("click", () => closeWork());
$("continue").addEventListener("click", () => closeWork());
$("overview").addEventListener("click", () => {
  previewDestination = -1;
  island?.stop();
  closeWork(false);
  island?.overview();
  $("walk-status").textContent = `全岛视角 · ${categories.length} 个营地，随心出发`;
});
$("home").addEventListener("click", () => {
  previewDestination = -1;
  closeWork(false);
  island?.stop();
  island?.overview();
  started = false;
  document.body.classList.remove("exploring");
  $("welcome").removeAttribute("inert");
  $("welcome").scrollTop = 0;
  history.replaceState(null, '', '/');
});
function showAbout() { previewDestination = -1; island?.stop(); openContact(); }
$("channel").addEventListener("click", showAbout);
$("contact").addEventListener("click", showAbout);
const help = $("help-dialog");
$("help").addEventListener("click", () => {
  previewDestination = -1;
  island?.stop();
  help.showModal();
});
$("close-help").addEventListener("click", () => help.close());
$("help-done").addEventListener("click", () => help.close());
help.addEventListener("click", (e) => {
  if (e.target === help) {
    const r = help.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      help.close();
  }
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !document.querySelector('dialog[open]'))
    closeWork();
});
document.querySelectorAll(".theme-picker button").forEach((b) =>
  b.addEventListener("click", () => {
    const id = b.dataset.theme;
    document.body.dataset.theme = id;
    document.documentElement.style.setProperty("--accent", themes[id].accent);
    document
      .querySelectorAll(".theme-picker button")
      .forEach((btn) => btn.setAttribute("aria-pressed", String(btn === b)));
    $("theme-english").textContent = themes[id].english;
    $("theme-caption").textContent = themes[id].caption;
    const art = $("panel-art");
    const drawings = {
      forest:
        '<path d="m38 98 74-75 76 75H38Zm74-75v75m0-47-30 47m30-47 28 47M27 99h178"/><circle cx="184" cy="30" r="12"/>',
      desert:
        '<path d="M8 94q45-44 90-5t130-9M7 110q80-43 146-5M121 81V31m0 20q-19 0-19-18m19 7q17 0 17-17"/><circle cx="190" cy="31" r="17"/>',
      ocean:
        '<path d="M12 84q18-12 36 0t36 0t36 0t36 0t36 0t36 0M12 104q18-12 36 0t36 0t36 0t36 0t36 0t36 0M91 65l20-17-20-17q49-24 72 17-23 39-72 17Z"/><circle cx="147" cy="45" r="2"/><circle cx="187" cy="22" r="5"/>',
    };
    art.innerHTML = `<g stroke="currentColor" stroke-width="1.5" fill="none">${drawings[id]}</g>`;
    island?.setTheme(id);
    audio.setNight(id === "ocean");
  }),
);
$("sound").addEventListener("click", async () => {
  try {
    if (!audio.enabled) music.stop('开启环境音时已停止音乐，点击加载可以重新听。');
    const enabled = await audio.toggle();
    syncSound(enabled);
  } catch {
    toast("当前浏览器暂时无法播放环境音。");
  }
});
document.addEventListener("visibilitychange", () => {
  if (audio.context) {
    if (document.hidden) audio.context.suspend();
    else if (audio.enabled) audio.context.resume();
  }
});
document.querySelectorAll(".touch-pad button").forEach((b) => {
  const [x, z] = b.dataset.dir.split(",").map(Number);
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    begin();
    island?.setTouchDirection(x, z);
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    b.addEventListener(event, () => island?.setTouchDirection(0, 0));
});
try {
  island = createIsland($("world"), {
    onReady: () => {
      $("loading").classList.add("loaded");
      setTimeout(() => ($("loading").hidden = true), 800);
    },
    onArrive: i => {
      if (previewDestination >= 0) {
        if (i !== previewDestination) return;
        previewDestination = -1;
        island?.stop();
        $("walk-status").textContent = `已抵达 · ${categories[i].short}`;
        return;
      }
      openWork(i);
    },
    onLeave: () => {
      if (active >= 0 && previewDestination < 0) closeWork(false);
    },
    onMove: source => {
      if (source === 'navigation') return;
      begin();
      previewDestination = -1;
      closeWork(false);
    },
    onBoundary: toast,
    onAction: (type, reduced) => {
      begin();
      previewDestination = -1;
      closeWork(false);
      toast(type === 'wave' || reduced ? '你好呀，欢迎来我的小岛！' : '跳一下，继续探索。');
    },
  });
} catch (error) {
  console.info('三维场景不可用，已启用内容阅读模式。');
  webglFailed = true;
  $("loading").hidden = true;
  $("fallback").hidden = false;
  $("camp-labels").hidden = true;
  document.querySelector('.avatar-actions').hidden = true;
}

function readLocation() {
  let hash;
  try { hash = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const path = location.pathname.replace(/\/$/, '');
  if (path === '/projects') hash = 'projects';
  else if (path.startsWith('/projects/')) hash = `project-${path.slice(10)}`;
  else if (path === '/life' && !hash) hash = 'life';
  if (hash === 'contact' || hash === 'about') { showAbout(); return; }
  if (hash === 'home') { $("home").click(); return; }
  if (hash.startsWith('blog-') && posts.some(post => `blog-${post.slug}` === hash)) {
    openWork(categories.findIndex(c => c.id === 'life'), hash);
    return;
  }
  const slug = hash.startsWith('project-') ? hash.slice(8) : hash;
  if (hash === 'blog' || hash === 'interest-blog') hash = 'interest-journal';
  if (hash.startsWith('interest-')) {
    const life = categories.findIndex(c => c.id === 'life');
    if (life >= 0) {
      openWork(life);
      const index = categories[life].interests?.findIndex(interest => interest.id === hash.slice(9));
      if (index >= 0) $("work-sections").querySelector(`[data-pick="interest"][data-index="${index}"]`)?.click();
      return;
    }
  }
  const index = categories.findIndex(c => c.items.some(item => item.slug === slug));
  if (index >= 0) { openWork(index, slug); return; }
  const category = hash === 'projects' ? 'creations' : hash;
  const moduleIndex = categories.findIndex(c => c.id === category);
  if (moduleIndex >= 0) openWork(moduleIndex);
}
window.addEventListener('hashchange', readLocation);
document.addEventListener('portfolio:selection', event => {
  const { slug, module, interest } = event.detail;
  const hash = slug ? module === 'life' ? slug : `project-${slug}` : interest ? `interest-${interest}` : module;
  history.replaceState(null, '', `/#${hash}`);
});
readLocation();
