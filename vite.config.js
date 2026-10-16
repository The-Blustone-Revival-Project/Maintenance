import { defineConfig } from "vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const localizedPages = Object.freeze({
  en: "Maintenance",
  ja: "メンテナンス",
  ko: "점검",
  "zh-CN": "维护",
  "zh-TW": "維護",
});

const emitLocalizedPages = () => ({
  name: "emit-localized-pages",
  apply: "build",
  async closeBundle() {
    const rootDocument = await readFile(path.resolve("dist", "index.html"), "utf8");
    await Promise.all(Object.entries(localizedPages).map(async ([language, title]) => {
      const directory = path.resolve("dist", language);
      await mkdir(directory, { recursive: true });
      const localizedDocument = rootDocument
        .replace('<html lang="en">', `<html lang="${language}">`)
        .replace("<title>Maintenance</title>", `<title>${title}</title>`);
      await writeFile(path.join(directory, "index.html"), localizedDocument, "utf8");
    }));
  },
});

export default defineConfig({
  plugins: [emitLocalizedPages()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsDir: "assets",
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});