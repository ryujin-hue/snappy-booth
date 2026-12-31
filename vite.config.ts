import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { copyFileSync } from "node:fs";

/** Preserve Cloudflare Pages `_headers` in the static output directory. */
function pagesHeaders(): Plugin {
  return {
    name: "pages-headers",
    closeBundle() {
      copyFileSync("_headers", "dist/_headers");
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [viteSingleFile(), pagesHeaders()],
  build: {
    target: "es2022",
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
  },
});
