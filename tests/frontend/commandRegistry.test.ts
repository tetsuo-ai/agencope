import { describe, expect, it, vi } from "vitest";
import {
  clearCommandRegistryForTests,
  createCoreCommandPaletteItems,
  getRegisteredCommandItems,
  registerCommandItem
} from "../../src/lib/commandRegistry";

describe("command registry", () => {
  it("creates core command palette items from app-owned actions", () => {
    const actions = {
      newSession: vi.fn(),
      refreshDoctor: vi.fn(),
      copySession: vi.fn()
    };

    const items = createCoreCommandPaletteItems(actions);
    items[0].onRun();
    items[1].onRun();
    items[2].onRun();

    expect(items.map((item) => item.id)).toEqual([
      "new-session",
      "refresh-doctor",
      "copy-session"
    ]);
    expect(actions.newSession).toHaveBeenCalledTimes(1);
    expect(actions.refreshDoctor).toHaveBeenCalledTimes(1);
    expect(actions.copySession).toHaveBeenCalledTimes(1);
  });

  it("registers fork commands and rejects duplicate ids", () => {
    clearCommandRegistryForTests();
    const item = {
      id: "review",
      label: "Review",
      description: "Open review workflow",
      onRun: vi.fn()
    };

    expect(registerCommandItem(item)).toEqual({ ok: true, item });
    expect(registerCommandItem(item)).toEqual({
      ok: false,
      error: "Command 'review' is already registered.",
      conflictId: "review"
    });
    expect(getRegisteredCommandItems()).toEqual([item]);
  });
});
