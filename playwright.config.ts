import { defineConfig } from "@playwright/test";
const rooms = process.env.ROOMS_URL;
export default defineConfig({
  testMatch: rooms ? "**/rooms.spec.ts" : undefined,
  testDir: "./e2e",
  timeout: 60000,
  use: {
    channel: "chrome",
    viewport: { width: 1152, height: 720 },
    baseURL: rooms ?? "http://127.0.0.1:4197",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: rooms
    ? undefined
    : {
        command:
          "wrangler dev --local --ip 127.0.0.1 --port 4197 --persist-to .tools/test-room --log-level error",
        url: "http://127.0.0.1:4197",
      },
});
