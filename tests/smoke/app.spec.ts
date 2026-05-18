import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    __agentScopeSockets?: WebSocket[];
  }
}

test("streams mocked Grok Build activity into the dashboard", async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (request) => {
    failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText}`);
  });
  await page.addInitScript(() => {
    const OriginalWebSocket = window.WebSocket;
    const sockets: WebSocket[] = [];
    Object.defineProperty(window, "__agentScopeSockets", {
      value: sockets,
      configurable: true
    });
    class TrackedWebSocket extends OriginalWebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        if (String(url).endsWith("/ws")) {
          sockets.push(this);
        }
      }
    }
    Object.defineProperties(TrackedWebSocket, {
      CONNECTING: { value: OriginalWebSocket.CONNECTING },
      OPEN: { value: OriginalWebSocket.OPEN },
      CLOSING: { value: OriginalWebSocket.CLOSING },
      CLOSED: { value: OriginalWebSocket.CLOSED }
    });
    window.WebSocket = TrackedWebSocket;
  });

  await page.goto("/");

  await expect(page.getByRole("heading", { name: /Grok Build ACP cockpit/i })).toBeVisible();
  await expect(page.getByLabel("Agent run timeline")).toBeVisible();
  await expect(page.getByLabel("Selected event inspector")).toBeVisible();
  await expect(page.getByLabel("Prompt dock")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
  await expect(page.getByText("connected").first()).toBeVisible();
  await expect(page.getByText("normalized", { exact: true })).toBeVisible();
  await expect(page.getByText(/Local history disabled/i)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__agentScopeSockets?.length ?? 0))
    .toBeGreaterThan(0);
  await page.evaluate(() => window.__agentScopeSockets?.[0]?.close());
  await expect
    .poll(() => page.evaluate(() => window.__agentScopeSockets?.length ?? 0))
    .toBeGreaterThan(1);

  await page.getByRole("button", { name: /send prompt/i }).click();

  await expect(page.getByText(/mocked Grok Build ACP events/i).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Assistant message/i }).first()).toBeVisible();
  await expect(page.getByText("x.ai/fs/list").first()).toBeVisible();
  await page.getByLabel(/search timeline/i).fill("x.ai/fs/list");
  await expect(page.getByText(/1 of \d+/).first()).toBeVisible();
  await page.getByLabel("tools").uncheck();
  await expect(page.getByText(/No matching activity/i)).toBeVisible();
  await page.getByLabel("tools").check();
  await page.getByRole("button", { name: /follow stream/i }).click();
  await expect(page.getByRole("button", { name: /follow stream/i })).toHaveAttribute("aria-pressed", "false");
  await expect
    .poll(() => page.evaluate(() => {
      const timeline = JSON.parse(localStorage.getItem("agentscope.browserState.v2") ?? "{}")?.ui?.timeline;
      return `${timeline?.query}:${timeline?.followStream}`;
    }))
    .toBe("x.ai/fs/list:false");
  await page.getByLabel(/search timeline/i).fill("");
  await page.getByRole("button", { name: /follow stream/i }).click();
  await page.getByRole("button", { name: /x\.ai\/fs\/list/i }).first().click();
  await expect(
    page.getByLabel("Selected event inspector").getByRole("heading", { name: "x.ai/fs/list" })
  ).toBeVisible();
  await expect(page.getByText("Read repository structure")).toBeVisible();
  await page.getByText("Thought Stream").click();
  await expect(page.getByText(/Inspecting repository context/i).first()).toBeVisible();

  await page.getByRole("button", { name: /search commands/i }).click();
  const palette = page.getByRole("dialog", { name: /command palette/i });
  await expect(palette).toBeVisible();
  await palette.getByLabel(/command search/i).fill("doctor");
  await expect(palette.getByRole("button", { name: /Refresh setup doctor/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();

  await page.getByLabel(/prompt text/i).fill("Trigger permission request.");
  await page.getByRole("button", { name: /send prompt/i }).click();
  await expect(page.getByText("x.ai/terminal/create", { exact: true })).toBeVisible();
  await expect(page.getByText("unsupported").first()).toBeVisible();

  await page.getByLabel(/prompt text/i).fill("/yolo");
  await page.getByRole("button", { name: /send prompt/i }).click();
  await expect(page.getByText("/yolo is not supported by AgentScope.").first()).toBeVisible();

  await page.getByLabel(/load session id/i).fill("existing-session-123");
  await page.getByRole("button", { name: /^load$/i }).click();
  await expect(page.getByText("existing-session-123").first()).toBeVisible();

  const screenshot = await page.screenshot();
  expect(screenshot.byteLength).toBeGreaterThan(10_000);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
