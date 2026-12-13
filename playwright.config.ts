import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4282/paulo-musica/",
    launchOptions: { executablePath: process.env.CHROME },
  },
  webServer: [
    { command: "node scripts/serve.mjs", port: 4282 },
    { command: "npm run estudio -- --port 4283 --strictPort", port: 4283 },
  ],
});
