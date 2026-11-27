import { defineConfig } from "vite";
export default defineConfig({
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
