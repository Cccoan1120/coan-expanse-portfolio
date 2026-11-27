import { categories, profile } from "./content.js";

const siteOrigin = "https://www.chenxiaohan.cn";
const homeTitle = `${profile.title} · ${profile.subtitle} | Coan Chen`;
const projects = categories.find((category) => category.id === "creations");

export const sharePages = new Map();
function addPage(path, title, description, image) {
  sharePages.set(path, {
    title,
    description,
    url: new URL(path, siteOrigin).href,
    image: new URL(image, siteOrigin).href,
  });
}
addPage("/", homeTitle, profile.intro.replace(/\s+/g, " "), "/assets/og-island.webp");
addPage("/projects", `${projects.name} · ${homeTitle}`, projects.intro, "/assets/panel-creations.webp");
for (const item of projects.items) {
  addPage(`/projects/${item.slug}`, `${item.title} · ${homeTitle}`, item.summary, item.image || "/assets/panel-creations.webp");
}

if (typeof document !== "undefined") {
  document.addEventListener("portfolio:route", () => {
    const page = sharePages.get(location.pathname.replace(/\/$/, "")) || sharePages.get("/");
    document.title = page.title;
    document.querySelector('meta[name="description"]').content = page.description;
    document.querySelector('link[rel="canonical"]').href = page.url;
    for (const key of ["title", "description", "url", "image"]) {
      document.querySelector(`meta[property="og:${key}"]`).content = page[key];
    }
  });
}
