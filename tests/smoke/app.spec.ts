import { expect, test } from "@playwright/test";

test("streams mocked Grok Build activity into the dashboard", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /Grok Build ACP cockpit/i })).toBeVisible();
  await expect(page.getByText("connected").first()).toBeVisible();

  await page.getByRole("button", { name: /send prompt/i }).click();

  await expect(page.getByText(/mocked Grok Build ACP events/i)).toBeVisible();
  await expect(page.getByText("x.ai/fs/list")).toBeVisible();
  await expect(page.getByText("Read repository structure")).toBeVisible();
  await page.getByText("Thought Stream").click();
  await expect(page.getByText(/Inspecting repository context/i)).toBeVisible();
});
