import { expect, type Page, test } from "@playwright/test";

const FIXED_TIME = "2026-01-02T12:00:00.000Z";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await installDeterministicDoctor(page);
  await expect.poll(async () => {
    const response = await page.request.get("http://127.0.0.1:6379/health");
    const body = await response.json() as { grokConnected?: boolean };
    return body.grokConnected === true;
  }).toBe(true);
  await page.goto("/");
  await page.addStyleTag({
    content: `
      *,
      *::before,
      *::after {
        animation: none !important;
        caret-color: transparent !important;
        transition: none !important;
      }

      time,
      .inspector-meta dd {
        color: transparent !important;
        text-shadow: none !important;
      }
    `
  });
});

test("matches deterministic cockpit visual baselines", async ({ page }, testInfo) => {
  await expect(page.getByText("connected").first()).toBeVisible();
  await page.getByLabel(/prompt text/i).fill("Create a read-only architecture summary.");
  await page.getByRole("button", { name: /send prompt/i }).click();
  await expect(page.getByText(/mocked Grok Build ACP events/i).first()).toBeVisible();
  const toolItem = page.getByRole("button", { name: /x\.ai\/fs\/list/i }).first();
  await toolItem.click();
  await toolItem.scrollIntoViewIfNeeded();
  await expect(page.getByLabel("Selected event inspector").getByRole("heading", { name: "x.ai/fs/list" })).toBeVisible();

  await expect(page).toHaveScreenshot(`cockpit-${testInfo.project.name}.png`);

  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>(".palette-trigger")?.click();
  });
  await expect(page.getByRole("dialog", { name: /command palette/i })).toBeVisible();
  await expect(page).toHaveScreenshot(`command-palette-${testInfo.project.name}.png`);
});

async function installDeterministicDoctor(page: Page): Promise<void> {
  await page.route("**/api/doctor", async (route) => {
    await route.fulfill({
      json: {
        schemaVersion: 1,
        ok: true,
        generatedAt: FIXED_TIME,
        checks: [
          {
            id: "node-version",
            ok: true,
            severity: "error",
            message: "Node 20 LTS or newer is available."
          },
          {
            id: "grok-stdio-startup",
            ok: true,
            severity: "warning",
            message: "Mock Grok stdio initialized for deterministic visual capture."
          },
          {
            id: "raw-debug",
            ok: true,
            severity: "error",
            message: "Raw ACP payload debug mode is disabled."
          }
        ]
      }
    });
  });
}
