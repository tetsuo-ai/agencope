import { expect, test } from "@playwright/test";
import { AGENCOPE_BROWSER_STORAGE_KEY } from "../../src/lib/browserStorage";
import {
  DOCTOR_CHECK_IDS,
  type DoctorCheck,
  type DoctorReport
} from "../../src/lib/setupDoctor";

declare global {
  interface Window {
    __agenCopeSockets?: WebSocket[];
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
    Object.defineProperty(window, "__agenCopeSockets", {
      value: sockets,
      configurable: true
    });
    class TrackedWebSocket extends OriginalWebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        if (new URL(String(url), window.location.href).pathname === "/ws") {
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

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const viewportWidth = page.viewportSize()?.width ?? await page.evaluate(() => window.innerWidth);
  const isTabletLayout = viewportWidth <= 1180 && viewportWidth > 820;

  expect(await page.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  const reducedMotionSpin = await page.evaluate(() => {
    const element = document.createElement("div");
    element.className = "spin";
    document.body.append(element);
    const animationName = getComputedStyle(element).animationName;
    element.remove();
    return animationName;
  });
  expect(reducedMotionSpin).toBe("none");
  const visualAccessibilityMediaIssues = await page.evaluate(() => {
    const cssText = [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((rule) => rule.cssText);
      } catch {
        return [];
      }
    }).join("\n");
    const requiredMedia = [
      "forced-colors: active",
      "pointer: coarse",
      "prefers-reduced-transparency: reduce",
      "max-width: 1180px",
      "max-width: 820px",
      "max-width: 640px"
    ];
    return requiredMedia.filter((media) => !cssText.includes(media));
  });
  expect(visualAccessibilityMediaIssues).toEqual([]);
  const printExportStyleIssues = await page.evaluate(() => {
    const cssText = [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((rule) => rule.cssText);
      } catch {
        return [];
      }
    }).join("\n");
    const requiredPrintExportStyles = [
      "@media print",
      ".markdown-transcript",
      ".transcript-export",
      ".static-replay pre",
      ".json-preview",
      "break-inside: avoid",
      "white-space: pre-wrap"
    ];
    return requiredPrintExportStyles.filter((style) => !cssText.includes(style));
  });
  expect(printExportStyleIssues).toEqual([]);
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  expect(await page.evaluate(() => window.matchMedia("(forced-colors: active)").matches)).toBe(true);
  const forcedColorIssues = await page.evaluate(() => {
    const panel = document.querySelector(".panel");
    const button = document.querySelector("button");
    if (!(panel instanceof HTMLElement) || !(button instanceof HTMLElement)) {
      return ["forced-colors probe target missing"];
    }
    const issues: string[] = [];
    if (getComputedStyle(panel).borderTopStyle === "none") {
      issues.push("forced-colors panel border is not visible");
    }
    if (getComputedStyle(button).borderTopStyle === "none") {
      issues.push("forced-colors button border is not visible");
    }
    return issues;
  });
  expect(forcedColorIssues).toEqual([]);
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "none" });
  const semanticTokenIssues = await page.evaluate(() => {
    const requiredTokens = [
      "--surface",
      "--surfaceRaised",
      "--border",
      "--text",
      "--muted",
      "--accent",
      "--success",
      "--warning",
      "--danger",
      "--info",
      "--unknown"
    ];
    const style = getComputedStyle(document.documentElement);
    return requiredTokens.filter((token) => !style.getPropertyValue(token).trim());
  });
  expect(semanticTokenIssues).toEqual([]);
  const semanticColorIssues = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const expectedHues = [
      ["--accent", [270, 285]],
      ["--success", [135, 160]],
      ["--warning", [10, 25]],
      ["--danger", [345, 360]],
      ["--unknown", [245, 270]]
    ] as const;
    const issues: string[] = [];
    for (const [token, [minimum, maximum]] of expectedHues) {
      const hue = hueFromHex(style.getPropertyValue(token).trim());
      if (hue === null || hue < minimum || hue > maximum) {
        issues.push(`${token} hue ${hue ?? "unknown"}`);
      }
    }
    return issues;

    function hueFromHex(value: string): number | null {
      const match = /^#([0-9a-f]{6})$/i.exec(value);
      if (!match) {
        return null;
      }
      const red = Number.parseInt(match[1].slice(0, 2), 16) / 255;
      const green = Number.parseInt(match[1].slice(2, 4), 16) / 255;
      const blue = Number.parseInt(match[1].slice(4, 6), 16) / 255;
      const max = Math.max(red, green, blue);
      const min = Math.min(red, green, blue);
      const delta = max - min;
      if (delta === 0) {
        return 0;
      }
      const rawHue = max === red
        ? ((green - blue) / delta) % 6
        : max === green
          ? (blue - red) / delta + 2
          : (red - green) / delta + 4;
      return Math.round((rawHue * 60 + 360) % 360);
    }
  });
  expect(semanticColorIssues).toEqual([]);
  const wcagContrastIssues = await page.evaluate(() => {
    const frame = document.querySelector(".app-frame");
    if (!(frame instanceof HTMLElement)) {
      return ["contrast probe target missing"];
    }
    const appFrame = frame;
    const probe = document.createElement("div");
    probe.className = "panel";
    probe.style.cssText = "position:absolute;left:-9999px;top:-9999px;";
    probe.innerHTML = `
      <p data-contrast="text">Readable text</p>
      <p class="muted" data-contrast="muted">Muted text</p>
      <button data-contrast="button">Plain button</button>
      <button class="primary" data-contrast="primary">Primary button</button>
      <span class="badge good" data-contrast="badge-good">safe</span>
      <span class="badge warn" data-contrast="badge-warn">warning</span>
      <span class="risk read" data-contrast="risk-read">read</span>
      <span class="risk write" data-contrast="risk-write">write</span>
      <span class="risk execute" data-contrast="risk-execute">execute</span>
      <span class="risk unknown" data-contrast="risk-unknown">unknown</span>
    `;
    appFrame.append(probe);
    const issues = [
      ...contrastIssuesForTheme("dark"),
      ...contrastIssuesForTheme("light")
    ];
    probe.remove();
    appFrame.classList.remove("theme-light");
    appFrame.classList.add("theme-dark");
    return issues;

    function contrastIssuesForTheme(theme: "dark" | "light"): string[] {
      appFrame.classList.toggle("theme-light", theme === "light");
      appFrame.classList.toggle("theme-dark", theme === "dark");
      const themeIssues: string[] = [];
      for (const element of probe.querySelectorAll<HTMLElement>("[data-contrast]")) {
        const foreground = textColor(element);
        const background = effectiveBackground(element);
        if (!foreground || !background) {
          themeIssues.push(
            `${theme} ${element.dataset.contrast} unparsed color ${getComputedStyle(element).color} / ${getComputedStyle(element).backgroundColor}`
          );
          continue;
        }
        const ratio = contrastRatio(foreground, background);
        if (ratio < 4.5) {
          themeIssues.push(`${theme} ${element.dataset.contrast} contrast ${ratio.toFixed(2)}`);
        }
      }
      return themeIssues;
    }

    function textColor(element: HTMLElement): Rgb | null {
      return parseColor(getComputedStyle(element).color);
    }

    function effectiveBackground(element: HTMLElement): Rgb {
      let current: HTMLElement | null = element;
      while (current) {
        const parsed = parseColor(getComputedStyle(current).backgroundColor);
        if (parsed) {
          return parsed;
        }
        current = current.parentElement;
      }
      return { red: 255, green: 255, blue: 255 };
    }

    function contrastRatio(foreground: Rgb, background: Rgb): number {
      const lighter = Math.max(luminance(foreground), luminance(background));
      const darker = Math.min(luminance(foreground), luminance(background));
      return (lighter + 0.05) / (darker + 0.05);
    }

    function luminance(color: Rgb): number {
      const channels = [color.red, color.green, color.blue].map((channel) => {
        const normalized = channel / 255;
        return normalized <= 0.03928
          ? normalized / 12.92
          : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    }

    function parseColor(value: string): Rgb | null {
      const rgb = /^rgba?\(\s*([\d.]+)(?:,|\s)\s*([\d.]+)(?:,|\s)\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?/.exec(value);
      if (rgb) {
        if (rgb[4] === "0" || rgb[4] === "0%") {
          return null;
        }
        return {
          red: Number(rgb[1]),
          green: Number(rgb[2]),
          blue: Number(rgb[3])
        };
      }
      const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(value);
      if (srgb) {
        return {
          red: Math.round(Number(srgb[1]) * 255),
          green: Math.round(Number(srgb[2]) * 255),
          blue: Math.round(Number(srgb[3]) * 255)
        };
      }
      return null;
    }

    interface Rgb {
      red: number;
      green: number;
      blue: number;
    }
  });
  expect(wcagContrastIssues).toEqual([]);
  const neutralCockpitIssues = await page.evaluate(() => {
    const issues: string[] = [];
    const cockpit = document.querySelector(".cockpit-grid");
    if (!cockpit) {
      return ["cockpit grid missing"];
    }
    const runStage = document.querySelector(".run-stage");
    const leftRail = document.querySelector(".left-rail");
    const inspectorRail = document.querySelector(".inspector-rail");
    const promptDock = document.querySelector(".prompt-dock");
    if (
      !(runStage instanceof HTMLElement) ||
      !(leftRail instanceof HTMLElement) ||
      !(inspectorRail instanceof HTMLElement) ||
      !(promptDock instanceof HTMLElement)
    ) {
      return ["responsive cockpit regions missing"];
    }
    const columns = getComputedStyle(cockpit).gridTemplateColumns
      .split(/\s+/)
      .filter(Boolean);
    if (window.innerWidth > 1180 && columns.length < 3) {
      issues.push("desktop cockpit is not a three-pane layout");
    }
    if (window.innerWidth <= 1180 && window.innerWidth > 820 && columns.length !== 2) {
      issues.push("tablet cockpit is not a collapsed-rail two-column layout");
    }
    if (window.innerWidth <= 820 && columns.length !== 1) {
      issues.push("mobile cockpit is not a single timeline-first column");
    }
    if (window.innerWidth <= 820) {
      const runOrder = Number(getComputedStyle(runStage).order);
      const leftOrder = Number(getComputedStyle(leftRail).order);
      if (runOrder >= leftOrder) {
        issues.push("mobile timeline is not ordered before secondary panels");
      }
      const inspectorRect = inspectorRail.getBoundingClientRect();
      if (Math.abs(inspectorRect.width - document.documentElement.clientWidth) > 4) {
        issues.push("mobile inspector is not a full-width sheet");
      }
    }
    if (getComputedStyle(promptDock).position !== "sticky") {
      issues.push("prompt dock is not sticky");
    }

    for (const selector of [
      "body",
      ".top-bar",
      ".left-rail",
      ".run-stage",
      ".inspector-rail",
      ".panel",
      ".inspector-panel",
      ".prompt-dock",
      ".status-bar"
    ]) {
      for (const element of document.querySelectorAll(selector)) {
        const color = parseRgb(getComputedStyle(element).backgroundColor);
        if (!color) {
          continue;
        }
        const hsl = rgbToHsl(color.red, color.green, color.blue);
        if (hsl.lightness > 0.22) {
          issues.push(`${selector} background is too light for neutral dark cockpit`);
        }
        if (hsl.hue >= 20 && hsl.hue <= 45 && hsl.saturation > 0.18) {
          issues.push(`${selector} background is brown/orange instead of neutral`);
        }
      }
    }
    return issues;

    function parseRgb(value: string): { red: number; green: number; blue: number } | null {
      const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value);
      if (!match || value.endsWith(", 0)")) {
        return null;
      }
      return {
        red: Number(match[1]),
        green: Number(match[2]),
        blue: Number(match[3])
      };
    }

    function rgbToHsl(red: number, green: number, blue: number) {
      const r = red / 255;
      const g = green / 255;
      const b = blue / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      const lightness = (max + min) / 2;
      const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
      const rawHue = delta === 0
        ? 0
        : max === r
          ? ((g - b) / delta) % 6
          : max === g
            ? (b - r) / delta + 2
            : (r - g) / delta + 4;
      return {
        hue: Math.round((rawHue * 60 + 360) % 360),
        saturation,
        lightness
      };
    }
  });
  expect(neutralCockpitIssues).toEqual([]);
  const lightThemeIssues = await page.evaluate(() => {
    const frame = document.querySelector(".app-frame");
    if (!(frame instanceof HTMLElement)) {
      return ["theme probe target missing"];
    }

    frame.classList.remove("theme-dark");
    frame.classList.add("theme-light");
    const issues: string[] = [];
    for (const selector of [
      ".app-frame",
      ".top-bar",
      ".left-rail",
      ".run-stage",
      ".inspector-rail",
      ".panel",
      ".inspector-panel",
      ".prompt-dock"
    ]) {
      const element = document.querySelector(selector);
      const color = element ? parseRgb(getComputedStyle(element).backgroundColor) : null;
      if (!color) {
        issues.push(`${selector} light theme background missing`);
        continue;
      }
      const lightness = rgbLightness(color.red, color.green, color.blue);
      if (lightness < 0.74) {
        issues.push(`${selector} background is not light in GrokDay theme`);
      }
    }
    const text = parseRgb(getComputedStyle(frame).color);
    if (!text || rgbLightness(text.red, text.green, text.blue) > 0.28) {
      issues.push("light theme text is not dark enough");
    }
    frame.classList.remove("theme-light");
    frame.classList.add("theme-dark");
    return issues;

    function parseRgb(value: string): { red: number; green: number; blue: number } | null {
      const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value);
      if (!match || value.endsWith(", 0)")) {
        return null;
      }
      return {
        red: Number(match[1]),
        green: Number(match[2]),
        blue: Number(match[3])
      };
    }

    function rgbLightness(red: number, green: number, blue: number) {
      const r = red / 255;
      const g = green / 255;
      const b = blue / 255;
      return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
    }
  });
  expect(lightThemeIssues).toEqual([]);
  const visualDisciplineIssues = await page.evaluate(() => {
    const issues: string[] = [];
    const cssRules = [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((rule) => rule.cssText);
      } catch {
        return [];
      }
    });
    const decorativeGradientRules = cssRules.filter((rule) => {
      if (!/(linear|radial|conic)-gradient|decorative blob|decorative orb/i.test(rule)) {
        return false;
      }
      return !/--brand-gradient|\.brand-layer/.test(rule);
    });
    if (decorativeGradientRules.length > 0) {
      issues.push("decorative gradient/blob/orb CSS detected");
    }

    const borderedSelectors = [
      ".panel",
      ".inspector-panel",
      ".top-bar",
      ".status-row",
      ".prompt-dock",
      ".left-rail",
      ".inspector-rail",
      ".palette-popover"
    ];
    for (const selector of borderedSelectors) {
      for (const element of document.querySelectorAll(selector)) {
        const style = getComputedStyle(element);
        const widths = [
          style.borderTopWidth,
          style.borderRightWidth,
          style.borderBottomWidth,
          style.borderLeftWidth
        ].map((value) => Number.parseFloat(value) || 0);
        if (Math.max(...widths) > 1) {
          issues.push(`${selector} border wider than 1px`);
        }
      }
    }

    for (const element of document.querySelectorAll(".panel, .inspector-panel, .session-header, .prompt-dock, .left-rail, .run-stage, .inspector-rail")) {
      const style = getComputedStyle(element);
      const padding = [
        style.paddingTop,
        style.paddingRight,
        style.paddingBottom,
        style.paddingLeft
      ].map((value) => Number.parseFloat(value) || 0);
      if (Math.max(...padding) > 18) {
        issues.push(`${element.className} padding exceeds dense spacing`);
      }
    }

    for (const element of document.querySelectorAll("body *")) {
      const shadow = getComputedStyle(element).boxShadow;
      if (shadow === "none") {
        continue;
      }
      const pixelValues = [...shadow.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((match) => Number(match[1]));
      const blur = pixelValues[2] ?? 0;
      const spread = pixelValues[3] ?? 0;
      const allowedGlow = element.matches(
        ".rail-nav-button.active, .template-quick-action.active, .nav-item.active, .tpl-card.active, .timeline-item.selected, .chip.active, .btn-primary, button.primary"
      );
      if (allowedGlow ? blur > 58 || spread > 2 : blur > 32 || spread > 0) {
        issues.push(`${element.className || element.tagName} shadow is not restrained`);
      }
    }

    const h1Size = Number.parseFloat(getComputedStyle(document.querySelector("h1") as Element).fontSize);
    const h2Size = Number.parseFloat(getComputedStyle(document.querySelector("h2") as Element).fontSize);
    if (!(h1Size > h2Size)) {
      issues.push("heading hierarchy is not stronger at h1 than h2");
    }
    return issues;
  });
  expect(visualDisciplineIssues).toEqual([]);
  const requiredLucideIconIssues = await page.evaluate(() => {
    const roles = [
      "tools",
      "plans",
      "permissions",
      "sessions",
      "memory",
      "mcp",
      "terminal",
      "plugins",
      "hooks",
      "sandbox",
      "errors",
      "search",
      "copy",
      "stop",
      "retry",
      "settings",
      "export"
    ];
    return roles.filter((role) => {
      const icon = document.querySelector(`[data-icon-role="${role}"]`);
      return !(icon instanceof SVGElement) || !icon.classList.contains("lucide");
    });
  });
  expect(requiredLucideIconIssues).toEqual([]);
  const monospaceIssues = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;left:-9999px;top:-9999px;visibility:hidden;";
    probe.innerHTML = `
      <code data-font-probe="code">const value = 1;</code>
      <kbd data-font-probe="kbd">Ctrl K</kbd>
      <pre data-font-probe="pre">json log diff</pre>
      <pre class="stream-text" data-font-probe="stream">assistant prose</pre>
      <div class="code-block" data-font-probe="command">grok -p "inspect"</div>
      <pre class="json-preview" data-font-probe="json">{"schemaVersion":1}</pre>
      <pre class="tool-output" data-font-probe="tool-output">stdout log</pre>
      <ol class="event-log"><li data-font-probe="event-log"><span>event log</span></li></ol>
    `;
    document.body.append(probe);
    const issues: string[] = [];
    const isMono = (element: Element | null) =>
      Boolean(element && /mono|Menlo|Consolas|Courier/i.test(getComputedStyle(element).fontFamily));
    const requireMono = (selector: string, label: string) => {
      if (!isMono(document.querySelector(selector))) {
        issues.push(`${label} is not monospace`);
      }
    };
    const requireSans = (selector: string, label: string) => {
      if (isMono(document.querySelector(selector))) {
        issues.push(`${label} should not be monospace`);
      }
    };

    requireMono(".workspace-path", "workspace path");
    requireMono("[data-font-probe='code']", "code");
    requireMono("[data-font-probe='kbd']", "keyboard shortcut");
    requireMono("[data-font-probe='pre']", "preformatted JSON/log/diff");
    requireMono("[data-font-probe='command']", "command preview");
    requireMono("[data-font-probe='json']", "JSON preview");
    requireMono("[data-font-probe='tool-output']", "tool output log");
    requireMono("[data-font-probe='event-log']", "event log");
    requireSans("body", "body text");
    requireSans("h1", "heading text");
    requireSans("button", "button text");
    requireSans("[data-font-probe='stream']", "assistant prose stream");

    probe.remove();
    return issues;
  });
  expect(monospaceIssues).toEqual([]);
  const syntaxHighlightIssues = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;left:-9999px;top:-9999px;visibility:hidden;";
    probe.innerHTML = `
      <div class="code-block syntax-block" data-syntax-probe="code">
        <span class="syntax-keyword">const</span>
        <span class="syntax-property">schemaVersion</span>
        <span class="syntax-number">1</span>
        <span class="syntax-string">"ready"</span>
        <span class="syntax-comment"># redacted</span>
      </div>
      <div class="code-block diff-block" data-syntax-probe="diff">
        <span class="diff-line diff-add" data-syntax-probe="diff-add">+ added line</span>
        <span class="diff-line diff-remove" data-syntax-probe="diff-remove">- removed line</span>
        <span class="diff-line diff-context" data-syntax-probe="diff-context">  context line</span>
      </div>
    `;
    document.body.append(probe);
    const issues: string[] = [];
    const color = (selector: string) =>
      getComputedStyle(document.querySelector(selector) as Element).color;
    const background = (selector: string) =>
      getComputedStyle(document.querySelector(selector) as Element).backgroundColor;
    const border = (selector: string) =>
      getComputedStyle(document.querySelector(selector) as Element).borderLeftColor;

    const keyword = color(".syntax-keyword");
    if (new Set([
      keyword,
      color(".syntax-property"),
      color(".syntax-number"),
      color(".syntax-string"),
      color(".syntax-comment")
    ]).size < 5) {
      issues.push("syntax token colors are not distinct");
    }
    if (background("[data-syntax-probe='diff-add']") === background("[data-syntax-probe='diff-remove']")) {
      issues.push("diff add/remove backgrounds are not distinct");
    }
    if (border("[data-syntax-probe='diff-add']") === border("[data-syntax-probe='diff-remove']")) {
      issues.push("diff add/remove borders are not distinct");
    }
    if (color("[data-syntax-probe='diff-context']") === color("[data-syntax-probe='diff-add']")) {
      issues.push("diff context is not visually separate from additions");
    }
    probe.remove();
    return issues;
  });
  expect(syntaxHighlightIssues).toEqual([]);
  const compactDensityIssues = await page.evaluate(() => {
    const frame = document.querySelector(".app-frame");
    const panel = document.querySelector(".panel");
    const button = document.querySelector("button");
    if (!(frame instanceof HTMLElement) || !(panel instanceof HTMLElement) || !(button instanceof HTMLElement)) {
      return ["compact density probe target missing"];
    }

    const numericStyle = (element: Element, property: string) =>
      Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0;
    const comfortablePanelPadding = numericStyle(panel, "padding-top");
    const comfortableButtonHeight = numericStyle(button, "min-height");

    frame.classList.remove("density-comfortable");
    frame.classList.add("density-compact");
    const compactPanelPadding = numericStyle(panel, "padding-top");
    const compactButtonHeight = numericStyle(button, "min-height");
    frame.classList.remove("density-compact");
    frame.classList.add("density-comfortable");

    const issues: string[] = [];
    if (!(compactPanelPadding < comfortablePanelPadding)) {
      issues.push("compact density does not reduce panel padding");
    }
    if (!(compactButtonHeight < comfortableButtonHeight)) {
      issues.push("compact density does not reduce control height");
    }
    return issues;
  });
  expect(compactDensityIssues).toEqual([]);
  const originalViewport = page.viewportSize();
  await page.setViewportSize({ width: 640, height: 720 });
  const zoomReflowIssues = await page.evaluate(() => {
    const issues: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth - root.clientWidth > 4) {
      const offenders = Array.from(document.body.querySelectorAll<HTMLElement>("*"))
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName.toLowerCase(),
            className: String(element.getAttribute("class") ?? ""),
            id: element.id,
            width: Math.round(rect.width),
            right: Math.round(rect.right),
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth
          };
        })
        .filter((entry) => entry.right - root.clientWidth > 4 || entry.scrollWidth - entry.clientWidth > 4)
        .slice(0, 5);
      issues.push(`zoom-equivalent viewport has horizontal document overflow: ${JSON.stringify(offenders)}`);
    }
    const cockpit = document.querySelector(".cockpit-grid");
    const columns = cockpit
      ? getComputedStyle(cockpit).gridTemplateColumns.split(/\s+/).filter(Boolean)
      : [];
    if (columns.length !== 1) {
      issues.push("zoom-equivalent viewport does not reflow to one column");
    }

    const probe = document.createElement("pre");
    probe.className = "code-block";
    probe.textContent = "const longIdentifier = 'abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz';";
    document.querySelector(".run-stage")?.append(probe);
    const style = getComputedStyle(probe);
    const rect = probe.getBoundingClientRect();
    if (rect.width > root.clientWidth) {
      issues.push("small-screen code block exceeds viewport width");
    }
    if (style.whiteSpace !== "pre-wrap") {
      issues.push("small-screen code block does not wrap preserved whitespace");
    }
    if (style.overflowWrap !== "anywhere") {
      issues.push("small-screen code block does not allow long-token wrapping");
    }
    probe.remove();
    return issues;
  });
  expect(zoomReflowIssues).toEqual([]);
  if (originalViewport) {
    await page.setViewportSize(originalViewport);
  }
  const touchTargetIssues = await page.evaluate(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) {
      return [];
    }

    return [...document.querySelectorAll("button")].flatMap((button) => {
      const rect = button.getBoundingClientRect();
      const visible = rect.width > 0 && rect.height > 0;
      return visible && (rect.width < 44 || rect.height < 44)
        ? [`${button.textContent?.trim() || button.getAttribute("aria-label") || "button"} below 44px touch target`]
        : [];
    });
  });
  expect(touchTargetIssues).toEqual([]);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("navigation", { name: /AgenCope navigation and setup/i })).toBeVisible();
  await expect(page.getByRole("main", { name: /Agent run timeline/i })).toBeVisible();
  await expect(page.getByRole("complementary", { name: /Selected event inspector/i })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.locator(".status-bar")).toHaveAttribute("aria-live", "polite");
  await expect(page.getByRole("heading", { name: /Grok Build ACP cockpit/i })).toBeVisible();
  await expect(page.getByLabel("Agent run timeline")).toBeVisible();
  await expect(page.getByLabel("Selected event inspector")).toBeVisible();
  await expect(page.getByLabel("Prompt dock")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
  await expect(page.getByText("connected").first()).toBeVisible();
  await expect(page.getByText("AgenCope v0.0.0").first()).toBeVisible();
  await expect(page.getByText("build development").first()).toBeVisible();
  await expect(page.getByText("ACP 1").first()).toBeVisible();
  await expect(page.getByText("Grok 0.0.0").first()).toBeVisible();
  await expect(page.getByText("normalized", { exact: true })).toBeVisible();
  if (isTabletLayout) {
    await expect(page.getByRole("button", { name: /Sessions/i })).toBeVisible();
  } else {
    await expect(page.getByText(/Local history disabled/i)).toBeVisible();
  }
  await expect
    .poll(() => page.evaluate(() => window.__agenCopeSockets?.length ?? 0))
    .toBeGreaterThan(0);
  await page.evaluate(() => window.__agenCopeSockets?.[0]?.close());
  await expect
    .poll(() => page.evaluate(() => window.__agenCopeSockets?.length ?? 0))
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
    .poll(() => page.evaluate((storageKey) => {
      const timeline = JSON.parse(localStorage.getItem(storageKey) ?? "{}")?.ui?.timeline;
      return `${timeline?.query}:${timeline?.followStream}`;
    }, AGENCOPE_BROWSER_STORAGE_KEY))
    .toBe("x.ai/fs/list:false");
  await page.getByLabel(/search timeline/i).fill("");
  await page.getByRole("button", { name: /follow stream/i }).click();
  await page.getByRole("button", { name: /x\.ai\/fs\/list/i }).first().click();
  await expect(
    page.getByLabel("Selected event inspector").getByRole("heading", { name: "x.ai/fs/list" })
  ).toBeVisible();
  const riskLabels = (await page.locator(".risk").allTextContents())
    .map((label) => label.trim())
    .filter(Boolean);
  expect(riskLabels).toContain("read");
  expect(riskLabels.every((label) => label.length > 0)).toBe(true);
  await expect(page.getByText("Read repository structure")).toBeVisible();
  const thoughtSummary = page.locator("summary").filter({ hasText: "Thought Stream" });
  await thoughtSummary.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Inspecting repository context/i).first()).toBeVisible();

  const commandSearchButton = page.getByRole("button", { name: /search commands/i });
  const hoverBorderBefore = await commandSearchButton.evaluate((element) => getComputedStyle(element).borderColor);
  await commandSearchButton.hover();
  const hoverBorderAfter = await commandSearchButton.evaluate((element) => getComputedStyle(element).borderColor);
  expect(hoverBorderAfter).not.toBe(hoverBorderBefore);
  await commandSearchButton.focus();
  await expect(commandSearchButton).toBeFocused();
  const focusOutline = await commandSearchButton.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      style: style.outlineStyle,
      width: Number.parseFloat(style.outlineWidth)
    };
  });
  expect(focusOutline.style).not.toBe("none");
  expect(focusOutline.width).toBeGreaterThan(0);
  const visualStateIssues = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;left:-9999px;top:-9999px;visibility:hidden;";
    probe.innerHTML = `
      <button data-state-probe="disabled" disabled>Disabled action</button>
      <button class="timeline-item" data-state-probe="plain">Plain item</button>
      <button class="timeline-item selected" data-state-probe="selected">Selected item</button>
      <p class="empty-state" data-state-probe="empty">Empty state</p>
      <p class="inline-error" data-state-probe="error">Error state</p>
      <span class="badge" data-state-probe="loading">loading</span>
      <span class="spin" data-state-probe="spinner"></span>
    `;
    document.body.append(probe);
    const issues: string[] = [];
    const styleFor = (selector: string) =>
      getComputedStyle(document.querySelector(selector) as Element);
    const disabled = styleFor("[data-state-probe='disabled']");
    if (Number.parseFloat(disabled.opacity) >= 1) {
      issues.push("disabled state is not visually muted");
    }
    const plain = styleFor("[data-state-probe='plain']");
    const selected = styleFor("[data-state-probe='selected']");
    if (selected.borderColor === plain.borderColor || selected.backgroundColor === plain.backgroundColor) {
      issues.push("selected state does not differ from default timeline item");
    }
    const empty = styleFor("[data-state-probe='empty']");
    const error = styleFor("[data-state-probe='error']");
    if (error.color === empty.color) {
      issues.push("error state does not differ from empty state");
    }
    const loadingText = document.querySelector("[data-state-probe='loading']")?.textContent?.trim();
    if (loadingText !== "loading") {
      issues.push("loading text state missing");
    }
    if (!document.querySelector("[data-state-probe='spinner']")?.classList.contains("spin")) {
      issues.push("loading spinner state missing");
    }
    probe.remove();
    return issues;
  });
  expect(visualStateIssues).toEqual([]);
  await page.keyboard.press("Enter");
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
  await expect(page.getByText("/yolo is not supported by AgenCope.").first()).toBeVisible();

  if (!isTabletLayout) {
    await page.getByLabel(/load session id/i).fill("existing-session-123");
    await page.getByRole("button", { name: /^load existing session id$/i }).click();
    await expect(page.getByText("existing-session-123").first()).toBeVisible();
  }

  const accessibilityIssues = await page.evaluate(() => {
    const issues: string[] = [];
    for (const button of document.querySelectorAll("button")) {
      const name = [
        button.getAttribute("aria-label"),
        button.getAttribute("title"),
        button.textContent
      ].find((value) => value?.trim());
      if (!name) {
        issues.push("button without accessible name");
      }
    }
    for (const control of document.querySelectorAll("input, select, textarea")) {
      const labeledControl = control as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      const labels = labeledControl.labels?.length ?? 0;
      const name = control.getAttribute("aria-label") || control.getAttribute("aria-labelledby");
      if (!labels && !name) {
        issues.push(`${control.tagName.toLowerCase()} without accessible name`);
      }
    }
    return issues;
  });
  expect(accessibilityIssues).toEqual([]);

  const iconButtonIssues = await page.evaluate(() => {
    const issues: string[] = [];
    for (const button of document.querySelectorAll<HTMLButtonElement>(".icon-button")) {
      if (!button.getAttribute("aria-label")?.trim()) {
        issues.push("icon button without aria-label");
      }
      if (!button.getAttribute("title")?.trim()) {
        issues.push("icon button without title tooltip");
      }
    }
    return issues;
  });
  expect(iconButtonIssues).toEqual([]);

  const radiusIssues = await page.evaluate(() => {
    const issues: string[] = [];
    const selectors = [
      ".panel",
      ".inspector-panel",
      ".timeline-item",
      ".stack-list > li",
      ".timeline > li",
      ".plan-list > li",
      ".palette-popover"
    ].join(",");
    for (const element of document.querySelectorAll<HTMLElement>(selectors)) {
      const style = getComputedStyle(element);
      const maxRadius = Math.max(
        Number.parseFloat(style.borderTopLeftRadius),
        Number.parseFloat(style.borderTopRightRadius),
        Number.parseFloat(style.borderBottomRightRadius),
        Number.parseFloat(style.borderBottomLeftRadius)
      );
      if (maxRadius > 8) {
        issues.push(`${element.className || element.tagName} radius ${maxRadius}px`);
      }
    }
    return issues;
  });
  expect(radiusIssues).toEqual([]);

  const screenshot = await page.screenshot();
  expect(screenshot.byteLength).toBeGreaterThan(10_000);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});

test("renders every setup doctor outcome in the browser", async ({ page }) => {
  await page.route("**/api/doctor", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(allDoctorOutcomeReport())
    });
  });

  await page.goto("/");

  if ((page.viewportSize()?.width ?? 0) <= 1180 && (page.viewportSize()?.width ?? 0) > 820) {
    await expect(page.getByRole("button", { name: /Setup doctor attention/i })).toBeVisible();
    return;
  }

  await expect(page.getByRole("heading", { name: "Setup Doctor" })).toBeVisible();
  await expect(page.getByText("needs attention").first()).toBeVisible();
  for (const id of DOCTOR_CHECK_IDS) {
    await expect(page.getByText(id, { exact: true }).first()).toBeVisible();
  }
  await expect(page.locator("input[value='npm run doctor']").first()).toBeVisible();
  await expect(page.getByText("docs/safety.md").first()).toBeVisible();
});

function allDoctorOutcomeReport(): DoctorReport {
  return {
    schemaVersion: 1,
    ok: false,
    generatedAt: "2026-05-18T00:00:00.000Z",
    checks: DOCTOR_CHECK_IDS.map((id, index): DoctorCheck => ({
      id,
      ok: index === 0,
      severity: index % 3 === 0 ? "error" : index % 3 === 1 ? "warning" : "info",
      message: `${id} browser coverage outcome.`,
      remediation: index === 0
        ? undefined
        : {
            label: `Resolve ${id}.`,
            command: index === 1 ? "npm run doctor" : undefined,
            docs: "docs/safety.md"
          }
    }))
  };
}
