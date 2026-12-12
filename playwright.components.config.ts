import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./component-tests",
  testMatch: "**/*.component.ts",
  outputDir: "./component-test-results",
  use: {
    baseURL: "http://127.0.0.1:6199/",
    browserName: "chromium",
  },
  webServer: {
    command:
      "storybook dev --host 127.0.0.1 --port 6199 --exact-port --ci --disable-telemetry --no-version-updates",
    url: "http://127.0.0.1:6199/index.json",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
