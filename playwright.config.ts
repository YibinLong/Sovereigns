import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  timeout: 60000,
  use: {
    channel: "chrome",
    viewport: { width: 1152, height: 720 },
    baseURL: "http://127.0.0.1:4197",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4197 --strictPort",
    url: "http://127.0.0.1:4197",
  },
});
