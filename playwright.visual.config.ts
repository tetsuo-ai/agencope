import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/visual",
  timeout: 30_000,
  workers: 1,
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      maxDiffPixelRatio: 0.01
    }
  },
  use: {
    baseURL: "http://127.0.0.1:6373",
    trace: "retain-on-failure"
  },
  webServer: [
    {
      command:
        "AGENTSCOPE_PORT=6379 AGENTSCOPE_WORKSPACE=/tmp AGENTSCOPE_GROK_BIN=node AGENTSCOPE_GROK_ARGS=$PWD/tests/fixtures/mock-grok-agent.mjs tsx server/index.ts",
      url: "http://127.0.0.1:6379/health",
      reuseExistingServer: false,
      timeout: 30_000
    },
    {
      command:
        "VITE_AGENTSCOPE_WS_URL=ws://127.0.0.1:6379/ws npm run dev:web -- --port 6373 --strictPort",
      url: "http://127.0.0.1:6373",
      reuseExistingServer: false,
      timeout: 30_000
    }
  ],
  projects: [
    {
      name: "visual-desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 980 }
      }
    },
    {
      name: "visual-tablet",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 900, height: 1100 }
      }
    },
    {
      name: "visual-mobile",
      use: {
        ...devices["Pixel 5"]
      }
    }
  ]
});
