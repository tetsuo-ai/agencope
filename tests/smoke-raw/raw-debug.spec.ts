import { expect, test } from "@playwright/test";

test("shows raw ACP payload details when debug raw mode is enabled", async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/");

  await expect(page.getByText("raw allowed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /send prompt/i }).click();
  const rawDetails = page
    .getByRole("listitem")
    .filter({ hasText: /x\.ai\/fs\/list/ })
    .locator("details")
    .filter({ hasText: "Raw" })
    .first();
  await expect(rawDetails.locator("summary")).toHaveText("Raw");
  await rawDetails.locator("summary").click();
  await expect(rawDetails.locator("pre")).toBeVisible();
  await expect(rawDetails.locator("pre")).toContainText("sessionUpdate");

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
