import { defineConfig } from "vite";
export default defineConfig({
  server: {
    host: "127.0.0.1",
    fs: {
      allow: [
        ".",
        "../../src",
        "../../node_modules",
        "../../modelo.json",
        "../../musica.schema.json",
      ],
    },
  },
});
