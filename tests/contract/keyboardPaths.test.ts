import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const INTERACTIVE_SOURCE_FILES = [
  "src/App.tsx",
  ...readdirSync("src/components")
    .filter((entry) => entry.endsWith(".tsx"))
    .map((entry) => `src/components/${entry}`)
];

const KEYBOARD_NATIVE_CLICK_TAGS = new Set(["button"]);

describe("keyboard path contract", () => {
  it("keeps mouse click handlers on native keyboard-activatable controls", () => {
    const violations = INTERACTIVE_SOURCE_FILES.flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return clickHandlerTags(source).flatMap(({ tag, line }) =>
        KEYBOARD_NATIVE_CLICK_TAGS.has(tag) ? [] : [`${path}:${line} <${tag}> uses onClick without a native keyboard path.`]
      );
    });

    expect(violations).toEqual([]);
  });
});

function clickHandlerTags(source: string): Array<{ tag: string; line: number }> {
  const matches: Array<{ tag: string; line: number }> = [];
  let index = source.indexOf("onClick=");
  while (index !== -1) {
    const tag = openingTagNameBefore(source, index);
    if (tag) {
      matches.push({ tag, line: lineNumber(source, index) });
    }
    index = source.indexOf("onClick=", index + "onClick=".length);
  }
  return matches;
}

function openingTagNameBefore(source: string, index: number): string | null {
  const start = source.lastIndexOf("<", index);
  if (start === -1) {
    return null;
  }
  const match = /^<\s*([A-Za-z][\w.]*)/.exec(source.slice(start, index));
  return match?.[1] ?? null;
}

function lineNumber(source: string, index: number): number {
  return source.slice(0, index).split("\n").length;
}
