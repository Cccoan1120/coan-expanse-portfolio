import "./style.css";
import "./exhibits.css";
import "./personal.css";
import { openContact } from "./contact.js";
import { mountExhibit } from "./exhibits.js";
import { posts } from "./life-views.js";
import { categories, themes, profile } from "./content.js";
import { escapeHTML } from "./schema.js";
import { createIsland, getSecondarySites } from "./island.js";
import { ForestAudio } from "./audio.js";
import { mountMusic } from "./music.js";
import { PEAK, POOL, TAU, TRAIL, outlineRadius } from "./terrain.js";

const $ = (id) => document.getElementById(id),
  visited = new Set(),
  audio = new ForestAudio(),
  secondarySites = getSecondarySites();

const PANEL_BANNERS = {
  experience: "/assets/panel-experience.webp",
  creations: "/assets/panel-creations.webp",
  research: "/assets/panel-research.webp",
  life: "/assets/panel-life-radio.webp",
};

let island,
  active = -1,
  started = false,
  toastTimer,
  webglFailed = false,
  lastTrigger = null,
  previewDestination = -1,
  musicPlaying = false,
  allCelebrated = false;

document.title = `${profile.title} · ${profile.subtitle} | Coan Chen`;
document.querySelector(".brand-wordmark").alt = `${profile.title} ${profile.subtitle}`;
document.querySelector(".welcome h1").innerHTML =
  `欢迎来到<br /><span>${escapeHTML(profile.title)}<span class="title-dot">。</span></span>`;
document.querySelector(".welcome-story").innerHTML = (
  profile.welcomeParagraphs || [profile.intro]
)
  .map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`)
  .join("");
document.querySelector(".welcome-identity").textContent = profile.identity;
document.querySelector(".brand-slogan").textContent = profile.slogan;
document.querySelector(".brand-slogan-english").textContent = profile.sloganEnglish;
document.querySelector(".brand-signature").textContent = profile.signature;
document.querySelector('meta[name="description"]').content = profile.intro.replace(/\s+/g, " ");
$("world").setAttribute("aria-label", `${profile.title}三维浮岛场景`);
$("camp-total").textContent = String(categories.length).padStart(2, "0");
$("channel").innerHTML = '先来认识我 <span aria-hidden="true">↗</span>';

// Render SVG topographic contour map of the floating island inside the minimap.
function renderMinimapContour() {
  const svg = $("map-contour");
  if (!svg) return;
  const pts = (scale = 1) => {
    const out = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU,
        r = outlineRadius(a) * scale;
      out.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`);
    }
    return `M ${out.join(" L ")} Z`;
  };
  const trailPath = TRAIL.filter((_, i) => i % 4 === 0)
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)},${p.z.toFixed(2)}`)
    .join(" ");
  svg.innerHTML = `
    <path class="contour-land" d="${pts(1)}" />
    <path class="contour-ring" d="${pts(0.76)}" />
    <circle class="contour-peak" cx="${PEAK.x}" cy="${PEAK.z}" r="${PEAK.base * 0.86}" />
    <circle class="contour-peak-inner" cx="${PEAK.x}" cy="${PEAK.z}" r="${PEAK.flat * 1.15}" />
    <path class="contour-trail" d="${trailPath}" />
    <circle class="contour-pool" cx="${POOL.x}" cy="${POOL.z}" r="${POOL.r * 1.2}" />
  `;
}
renderMinimapContour();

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
  dot.style.left = `${50 + (c.arrival[0] / 30) * 100}%`;
  dot.style.top = `${50 + (c.arrival[1] / 30) * 100}%`;
  dot.setAttribute("aria-label", `地图：${escapeHTML(c.name)}`);
  $("map-sites").append(dot);
});

secondarySites.forEach((sec, sIdx) => {
  const label = document.createElement("button");
  label.className = "landmark-label";
  label.dataset.secondary = sIdx;
  label.setAttribute("aria-label", `走向${escapeHTML(sec.name)}`);
  label.innerHTML = `<span>✦</span>${escapeHTML(sec.short)}<i></i>`;
  label.addEventListener("click", (event) => {
    lastTrigger = event.currentTarget;
    begin();
    closeWork(false);
    previewDestination = -1;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (webglFailed || event.detail === 0 || reduced) {
      openWork(sec.categoryIndex, sec.slug);
      return;
    }
    island?.travelToSecondary(sIdx);
    $("walk-status").textContent = `正在走向 · ${sec.short}`;
  });
  $("camp-labels").append(label);

  const dot = document.createElement("button");
  dot.className = "map-site-secondary";
  dot.dataset.secondary = sIdx;
  dot.style.left = `${50 + (sec.arrival[0] / 30) * 100}%`;
  dot.style.top = `${50 + (sec.arrival[1] / 30) * 100}%`;
  dot.setAttribute("aria-label", `地图：${escapeHTML(sec.name)}`);
  dot.addEventListener("click", (event) => {
    lastTrigger = event.currentTarget;
    begin();
    closeWork(false);
    previewDestination = -1;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (webglFailed || event.detail === 0 || reduced) {
      openWork(sec.categoryIndex, sec.slug);
      return;
    }
    island?.travelToSecondary(sIdx);
    $("walk-status").textContent = `正在走向 · ${sec.short}`;
  });
  $("map-sites").append(dot);
});

function toast(text) {
  clearTimeout(toastTimer);
  $("toast").textContent = text;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3800);
}

function syncOnAir() {
  island?.setOnAir(musicPlaying || audio.enabled);
}

function syncSound(enabled) {
  $("sound").setAttribute("aria-pressed", String(enabled));
  $("sound").setAttribute("aria-label", enabled ? "关闭环境音" : "开启环境音");
  $("sound-waves").setAttribute(
    "d",
    enabled ? "M15 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14" : "m16 9 5 6m0-6-5 6",
  );
  syncOnAir();
}

const music = mountMusic({
  beforeLoad: () => {
    if (audio.enabled) audio.stop();
    syncSound(false);
  },
  onOpen: () => island?.stop(),
  onPlayChange: (playing) => {
    musicPlaying = playing;
    syncOnAir();
  },
});

let danceToggle = false;
document.querySelectorAll("[data-avatar-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const type = button.dataset.avatarAction;
    if (type === "hiphop") {
      island?.performAction(danceToggle ? "dance" : "hiphop");
      danceToggle = !danceToggle;
      return;
    }
    island?.performAction(type);
  });
});

const hatToggle = $("hat-toggle");
if (hatToggle) {
  hatToggle.addEventListener("click", () => {
    const on = island?.toggleHat();
    hatToggle.setAttribute("aria-pressed", String(Boolean(on)));
    toast(on ? "戴上锡林郭勒的牛仔帽！" : "摘下牛仔帽，轻装上阵。");
  });
}

function updatePanelBanner(categoryId) {
  const banner = $("panel-banner");
  if (!banner) return;
  const src = PANEL_BANNERS[categoryId];
  if (!src) {
    banner.hidden = true;
    return;
  }
  banner.onerror = () => {
    banner.hidden = true;
  };
  banner.onload = () => {
    banner.hidden = false;
  };
  if (banner.getAttribute("src") !== src) banner.src = src;
  else if (banner.complete && banner.naturalWidth > 0) banner.hidden = false;
}

function updateBadges() {
  $("visited-count").textContent = String(visited.size).padStart(2, "0");
  document.querySelectorAll("#badge-pips i").forEach((pip, idx) => {
    pip.classList.toggle("collected", visited.has(idx));
  });
  if (!allCelebrated && visited.size === categories.length) {
    allCelebrated = true;
    island?.celebrateAllVisited?.();
    toast("✦ 已集齐全部 4 枚足迹徽章！山顶云海为你亮起日出微光。");
  }
}

function begin() {
  started = true;
  document.body.classList.add("exploring");
  $("welcome").setAttribute("inert", "");
  $("walk-status").textContent =
    "点击地面行走 · 拖动环顾 · 点击工作台悬浮图标可直达作品";
}

function closeWork(restoreFocus = true) {
  const wasOpen = !$("work").hidden;
  $("work")
    .querySelectorAll("video")
    .forEach((video) => video.pause());
  active = -1;
  $("work").hidden = true;
  document.body.classList.remove("panel-open");
  document.querySelectorAll("#category-nav button").forEach((b) => {
    b.classList.remove("active");
    b.removeAttribute("aria-current");
  });
  if (wasOpen && restoreFocus) {
    if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
    else document.querySelector("#world canvas")?.focus({ preventScroll: true });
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
  updatePanelBanner(c.id);
  mountExhibit($("work-sections"), c.id, slug, { entering: true });
  $("work").dataset.category = c.id;
  ($("work-scroll") || $("work")).scrollTop = 0;
  updateBadges();
  document.querySelectorAll("[data-camp]").forEach((b) => {
    const idx = Number(b.dataset.camp);
    b.classList.toggle("visited", visited.has(idx));
    b.classList.toggle("active", idx === i);
    if (idx === i) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  });
  island?.focusLandmark(i);
  $("walk-status").textContent = keepWalking
    ? `正在走向 · ${c.short}`
    : `已抵达 · ${c.short}`;
  requestAnimationFrame(() =>
    ($("blog-title") || $("work-title")).focus({ preventScroll: true }),
  );
  const hash = slug
    ? `#${c.id === "life" ? slug : `project-${slug}`}`
    : `#${c.id === "creations" ? "projects" : c.id}`;
  history.replaceState(null, "", `/${hash}`);
}

function navigate(i, event) {
  lastTrigger = event?.currentTarget || document.activeElement;
  begin();
  closeWork(false);
  previewDestination = -1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (event?.currentTarget?.closest("#category-nav")) {
    const keepWalking = !webglFailed && !reduced;
    if (keepWalking) previewDestination = i;
    openWork(i, undefined, { keepWalking });
    if (keepWalking) island?.travelTo(i, { source: "navigation", focus: true });
    return;
  }
  if (webglFailed || event?.detail === 0 || reduced) {
    openWork(i);
    return;
  }
  island?.travelTo(i, { source: "scene", focus: true });
  $("walk-status").textContent = `正在走向 · ${categories[i].short}`;
}

document
  .querySelectorAll("[data-camp]")
  .forEach((b) =>
    b.addEventListener("click", (event) =>
      navigate(Number(b.dataset.camp), event),
    ),
  );

$("explore").addEventListener("click", () => {
  begin();
  document.querySelector("#world canvas")?.focus();
});
$("close-work").addEventListener("click", () => closeWork());
$("continue").addEventListener("click", () => closeWork());
$("overview").addEventListener("click", () => {
  previewDestination = -1;
  island?.stop();
  closeWork(false);
  island?.overview();
  $("walk-status").textContent = `全岛视角 · ${categories.length} 处地标与盘山小路，随心出发`;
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
  history.replaceState(null, "", "/");
});

function showAbout() {
  previewDestination = -1;
  island?.stop();
  openContact();
}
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
  if (e.key === "Escape" && !document.querySelector("dialog[open]")) closeWork();
});

document.querySelectorAll(".theme-picker button").forEach((b) =>
  b.addEventListener("click", () => {
    const id = b.dataset.theme;
    if (!themes[id]) return;
    document.body.dataset.theme = id;
    document.documentElement.style.setProperty("--accent", themes[id].accent);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && themes[id].themeColor) metaTheme.content = themes[id].themeColor;
    document
      .querySelectorAll(".theme-picker button")
      .forEach((btn) => btn.setAttribute("aria-pressed", String(btn === b)));
    $("theme-english").textContent = themes[id].english;
    $("theme-caption").textContent = themes[id].caption;
    const art = $("panel-art");
    const drawings = {
      dawn: '<path d="M18 96q36-18 72-4t72-8 60 12M48 92l58-56 54 56M106 36v56"/><circle cx="182" cy="30" r="13"/>',
      dusk: '<path d="M12 96q48-26 96-6t120-6M36 90l52-48 56 48"/><circle cx="176" cy="54" r="18"/><path d="M142 74h68"/>',
      night:
        '<path d="M22 96l66-62 60 62M118 96l34-34 38 34M12 96h216"/><circle cx="188" cy="28" r="11"/><path d="M46 28v8m-4-4h8M78 18v6m-3-3h6M148 22v6m-3-3h6"/>',
    };
    art.innerHTML = `<g stroke="currentColor" stroke-width="1.5" fill="none">${drawings[id]}</g>`;
    island?.setTheme(id);
    audio.setNight(id === "night");
  }),
);

$("sound").addEventListener("click", async () => {
  try {
    if (!audio.enabled)
      music.stop("开启环境音时已停止音乐，点击加载可以重新听。");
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
      setTimeout(() => ($("loading").hidden = true), 850);
    },
    onArrive: (i) => {
      if (previewDestination >= 0) {
        if (i !== previewDestination) return;
        previewDestination = -1;
        island?.stop();
        $("walk-status").textContent = `已抵达 · ${categories[i].short}`;
        return;
      }
      openWork(i);
    },
    onArriveSecondary: (sec) => {
      previewDestination = -1;
      openWork(sec.categoryIndex, sec.slug);
      $("walk-status").textContent = `聚光灯亮起 · ${sec.short}`;
    },
    onSelectProject: (catIndex, slug) => {
      previewDestination = -1;
      openWork(catIndex, slug);
      $("walk-status").textContent = `已打开作品 · ${slug}`;
    },
    onLeave: () => {
      if (active >= 0 && previewDestination < 0) closeWork(false);
    },
    onMove: (source) => {
      if (source === "navigation") return;
      begin();
      previewDestination = -1;
      closeWork(false);
    },
    onBoundary: toast,
    onAction: (type, reduced) => {
      begin();
      previewDestination = -1;
      closeWork(false);
      const messages = {
        wave: "你好呀，向你敬个礼！欢迎来到云海之上的好奇心小岛！",
        jump: "起跳！继续探索小岛。",
        stretch: "伸个懒腰，活动一下筋骨～",
        hiphop: "街舞节奏起！来一段 Hip-hop～",
        dance: "再来一段即兴摇摆街舞！",
        sad: "偶尔也会有点小 emo，吹吹山顶的风就好啦。",
        sit: "坐在浮岛边上，吹着风看看云海～",
      };
      toast(
        reduced
          ? messages.wave
          : messages[type] || "起跳！继续探索小岛。",
      );
    },
  });
} catch (error) {
  console.info("三维场景不可用，已启用内容阅读模式。");
  webglFailed = true;
  $("loading").hidden = true;
  $("fallback").hidden = false;
  $("camp-labels").hidden = true;
  document.querySelector(".avatar-actions").hidden = true;
}

function readLocation() {
  let hash;
  try {
    hash = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }
  const path = location.pathname.replace(/\/$/, "");
  if (path === "/projects") hash = "projects";
  else if (path.startsWith("/projects/")) hash = `project-${path.slice(10)}`;
  else if (path === "/life" && !hash) hash = "life";
  if (hash === "contact" || hash === "about") {
    showAbout();
    return;
  }
  if (hash === "home") {
    $("home").click();
    return;
  }
  if (
    hash.startsWith("blog-") &&
    posts.some((post) => `blog-${post.slug}` === hash)
  ) {
    openWork(
      categories.findIndex((c) => c.id === "life"),
      hash,
    );
    return;
  }
  const slug = hash.startsWith("project-") ? hash.slice(8) : hash;
  if (hash === "blog" || hash === "interest-blog") hash = "interest-journal";
  if (hash.startsWith("interest-")) {
    const life = categories.findIndex((c) => c.id === "life");
    if (life >= 0) {
      openWork(life);
      const index = categories[life].interests?.findIndex(
        (interest) => interest.id === hash.slice(9),
      );
      if (index >= 0)
        $("work-sections")
          .querySelector(`[data-pick="interest"][data-index="${index}"]`)
          ?.click();
      return;
    }
  }
  const index = categories.findIndex((c) =>
    c.items.some((item) => item.slug === slug),
  );
  if (index >= 0) {
    openWork(index, slug);
    return;
  }
  const category = hash === "projects" ? "creations" : hash;
  const moduleIndex = categories.findIndex((c) => c.id === category);
  if (moduleIndex >= 0) openWork(moduleIndex);
}
window.addEventListener("hashchange", readLocation);
document.addEventListener("portfolio:selection", (event) => {
  const { slug, module, interest } = event.detail;
  const hash = slug
    ? module === "life"
      ? slug
      : `project-${slug}`
    : interest
      ? `interest-${interest}`
      : module;
  history.replaceState(null, "", `/#${hash}`);
});
readLocation();
