import { resolve } from "path";
import { defineConfig } from "vite";

// Content script 单独构建配置（IIFE 格式，无代码分割）
export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, "src/content-scripts/index.ts"),
      name: "ContentScript",
      formats: ["iife"],
      fileName: () => "content-script.js",
    },
    rollupOptions: {
      output: {
        extend: true,
      },
    },
    minify: "esbuild",
    sourcemap: false,
  },
});
