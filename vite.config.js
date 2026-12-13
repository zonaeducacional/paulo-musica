import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  publicDir: ".generated",
  server: { host: "127.0.0.1" },
  build: { outDir: process.env.DEMO ? "dist-demo" : "dist" },
});
