import { defineConfig } from "@playwright/test";

export const productionUrl = "http://127.0.0.1:4191";
export const guestPreviewUrl = "http://127.0.0.1:4192";

export default defineConfig({
  testDir: "./tests/browser",
  forbidOnly: Boolean(process.env["CI"]),
  reporter: process.env["CI"] ? [["github"], ["list"]] : "list",
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: [
    {
      command: "node .output-verify/server/index.mjs",
      env: { HOST: "127.0.0.1", PORT: "4191" },
      url: `${productionUrl}/api/health`,
    },
    {
      command: "bun run dev --host 127.0.0.1 --port 4192 --strictPort",
      url: `${guestPreviewUrl}/api/health`,
    },
  ],
});
