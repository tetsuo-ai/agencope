import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/smoke",
  timeout: 30_000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:6173",
    trace: "retain-on-failure"
  },
  webServer: [
    {
      command:
        "AGENTSCOPE_PORT=6179 AGENTSCOPE_GROK_BIN=node AGENTSCOPE_GROK_ARGS=tests/fixtures/mock-grok-agent.mjs npm run dev:server",
      url: "http://127.0.0.1:6179/health",
      reuseExistingServer: false,
      timeout: 30_000
    },
    {
      command:
        "VITE_AGENTSCOPE_WS_URL=ws://127.0.0.1:6179/ws npm run dev:web -- --port 6173 --strictPort",
      url: "http://127.0.0.1:6173",
      reuseExistingServer: false,
      timeout: 30_000
    }
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    },
    {
      name: "tablet-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 900, height: 1100 }
      }
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 5"] }
    }
  ]
});
