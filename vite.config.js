import { defineConfig } from "vite";
import { sharePages } from "./src/page-metadata.js";
import { escapeHTML } from "./src/schema.js";

function renderMetadata(html, page) {
  const lines = [
    `<title>${escapeHTML(page.title)}</title>`,
    `<link rel="canonical" href="${escapeHTML(page.url)}" />`,
    `<meta name="description" content="${escapeHTML(page.description)}" />`,
    ...["title", "description", "url", "image"].map((key) =>
      `<meta property="og:${key}" content="${escapeHTML(page[key])}" />`),
  ];
  return html.replace(/<!-- page metadata -->[\s\S]*?<!-- \/page metadata -->/,
    () => ["<!-- page metadata -->", ...lines, "<!-- /page metadata -->"].join("\n    "));
}

export default defineConfig({
  plugins: [{
    name: "portfolio-share-pages",
    enforce: "post",
    transformIndexHtml(html, context) {
      const path = new URL(context.originalUrl || context.path, "http://localhost").pathname;
      return renderMetadata(html, sharePages.get(path.replace(/\/$/, "")) || sharePages.get("/"));
    },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const html = bundle["index.html"].source;
        for (const [path, page] of sharePages) {
          if (path === "/") continue;
          this.emitFile({ type: "asset", fileName: `${path.slice(1)}.html`, source: renderMetadata(html, page) });
        }
      },
    },
  }],
  server: { watch: { ignored: ["**/analysis/**"] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three/examples/jsm")) return "three-addons";
          if (id.includes("node_modules/three")) return "three";
        },
      },
    },
  },
});
