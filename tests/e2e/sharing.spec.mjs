import { test, expect } from "@playwright/test";
import { categories } from "../../src/content.js";

test("Shared project URLs expose their own preview without JavaScript", async ({ browser, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The server returns the same metadata on mobile.");
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    const projects = categories.find((category) => category.id === "creations");
    const pages = [
      ["/projects", projects.name, projects.intro, "/assets/panel-creations.webp"],
      ...projects.items.map((item) => [`/projects/${item.slug}`, item.title, item.summary, item.image]),
    ];
    for (const [path, title, summary, image] of pages) {
      const response = await page.goto(path);
      expect(response.status()).toBe(200);
      expect(await page.title()).toContain(title);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", await page.title());
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", summary);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `https://www.chenxiaohan.cn${image}`);
      const canonical = `https://www.chenxiaohan.cn${path}`;
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
      expect((await context.request.head(image)).headers()["content-type"]).toMatch(/^image\//);
    }
  } finally {
    await context.close();
  }
});
