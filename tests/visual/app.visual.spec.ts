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
      .inspector-meta dd,
      .related-events span,
      .json-preview {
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
  await page.locator(".inspector-drawer-summary").focus();
  await expect(page.getByLabel("Selected event inspector").getByRole("heading", { name: "x.ai/fs/list" })).toBeVisible();
  expect(await responsiveLayoutIssues(page)).toEqual([]);

  await expect(page).toHaveScreenshot(`cockpit-${testInfo.project.name}.png`);

  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>(".palette-trigger")?.click();
  });
  await expect(page.getByRole("dialog", { name: /command palette/i })).toBeVisible();
  await expect(page).toHaveScreenshot(`command-palette-${testInfo.project.name}.png`);
});

async function responsiveLayoutIssues(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = [];
    const cockpit = document.querySelector(".cockpit-grid");
    const leftRail = document.querySelector(".left-rail");
    const runStage = document.querySelector(".run-stage");
    const inspectorRail = document.querySelector(".inspector-rail");
    const promptDock = document.querySelector(".prompt-dock");
    if (
      !(cockpit instanceof HTMLElement) ||
      !(leftRail instanceof HTMLElement) ||
      !(runStage instanceof HTMLElement) ||
      !(inspectorRail instanceof HTMLElement) ||
      !(promptDock instanceof HTMLElement)
    ) {
      return ["responsive regions missing"];
    }

    const columns = getComputedStyle(cockpit).gridTemplateColumns
      .split(/\s+/)
      .filter(Boolean);
    if (window.innerWidth > 1180 && columns.length < 3) {
      issues.push("desktop cockpit is not three columns");
    }
    if (window.innerWidth <= 1180 && window.innerWidth > 820) {
      if (columns.length !== 2) {
        issues.push("tablet cockpit is not collapsed to icon rail plus timeline");
      }
      if (getComputedStyle(inspectorRail).position !== "fixed") {
        issues.push("tablet inspector is not a drawer");
      }
      if (leftRail.getBoundingClientRect().width > 96) {
        issues.push("tablet left rail is not collapsed");
      }
    }
    if (window.innerWidth <= 820) {
      if (columns.length !== 1) {
        issues.push("mobile cockpit is not single-column");
      }
      if (Number(getComputedStyle(runStage).order) >= Number(getComputedStyle(leftRail).order)) {
        issues.push("mobile timeline is not first");
      }
      if (Math.abs(inspectorRail.getBoundingClientRect().width - document.documentElement.clientWidth) > 4) {
        issues.push("mobile inspector is not a full-width sheet");
      }
    }
    if (getComputedStyle(promptDock).position !== "sticky") {
      issues.push("prompt dock is not sticky");
    }
    return issues;
  });
}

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
