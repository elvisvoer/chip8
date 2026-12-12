import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  use: {
    baseURL: "http://127.0.0.1:5189/chip8/",
    browserName: "chromium",
  },
  webServer: {
    command:
      "npm run dev -- --host 127.0.0.1 --port 5189 --strictPort --bypass-lock",
    url: "http://127.0.0.1:5189/chip8/",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
