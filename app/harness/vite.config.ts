import { resolve } from "node:path";
import { defineConfig } from "vite";
export default defineConfig({
  root: resolve(import.meta.dirname),
  server: { port: 5199, fs: { allow: [resolve(import.meta.dirname, "../..")] } },
});
