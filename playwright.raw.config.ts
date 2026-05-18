import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/smoke-raw",
  timeout: 30_000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:6273",
    trace: "retain-on-failure"
  },
  webServer: [
    {
      command:
        "AGENTSCOPE_PORT=6279 AGENTSCOPE_DEBUG_RAW=1 AGENTSCOPE_GROK_BIN=node AGENTSCOPE_GROK_ARGS=tests/fixtures/mock-grok-agent.mjs npm run dev:server",
      url: "http://127.0.0.1:6279/health",
      reuseExistingServer: false,
      timeout: 30_000
    },
    {
      command:
        "VITE_AGENTSCOPE_WS_URL=ws://127.0.0.1:6279/ws npm run dev:web -- --port 6273",
      url: "http://127.0.0.1:6273",
      reuseExistingServer: false,
      timeout: 30_000
    }
  ],
  projects: [
    {
      name: "raw-debug-chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ]
});
