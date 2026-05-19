import { describe, expect, it, vi } from "vitest";
import {
  clearCommandRegistryForTests,
  createCoreCommandPaletteItems,
  createPanelCommandPaletteItems,
  createSkillCommandPaletteItems,
  getRegisteredCommandItems,
  registerCommandItem
} from "../../src/lib/commandRegistry";
import type { SkillMetadata } from "../../server/skillsAgents";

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

  it("creates skill command palette items for user-invocable skills", () => {
    const invokeSkill = vi.fn();
    const activeSkill = skill({
      id: "skill:local:review",
      name: "review",
      description: "Review the current project.",
      arguments: ["target"]
    });
    const blockedSkill = skill({
      id: "skill:user:review",
      name: "review",
      scope: "user",
      source: "user .grok/skills",
      active: false,
      overriddenBy: "skill:local:review",
      conflicts: ["skill:local:review"]
    });
    const hiddenSkill = skill({
      id: "skill:local:hidden",
      name: "hidden",
      userInvocable: false
    });

    const items = createSkillCommandPaletteItems([activeSkill, blockedSkill, hiddenSkill], { invokeSkill });
    items[0].onRun();
    items[1].onRun();

    expect(items).toHaveLength(2);
    expect(items.map((item) => item.label)).toEqual(["Skill: review", "Skill: review"]);
    expect(items[0]).toMatchObject({
      id: "skill-command:skill:local:review",
      shortcut: "/review",
      source: "local"
    });
    expect(items[0].description).toContain("Arguments: target.");
    expect(items[1].description).toContain("Inactive: overridden by skill:local:review.");
    expect(items[1].description).toContain("Conflicts: skill:local:review.");
    expect(invokeSkill).toHaveBeenNthCalledWith(1, activeSkill);
    expect(invokeSkill).toHaveBeenNthCalledWith(2, blockedSkill);
  });

  it("creates panel command palette items for cockpit surfaces", () => {
    const openPanel = vi.fn();
    const items = createPanelCommandPaletteItems({ openPanel });
    const memory = items.find((item) => item.id === "open-panel:memory");

    expect(items.map((item) => item.shortcut)).toEqual([
      "/workspace",
      "/sessions",
      "/templates",
      "/command-palette",
      "/setup-doctor",
      "/events",
      "/theme",
      "/mcps",
      "/hooks",
      "/plugins",
      "/memory",
      "/plan",
      "/terminal-setup"
    ]);
    expect(memory).toMatchObject({
      label: "Open memory browser",
      source: "panel"
    });
    memory?.onRun();
    expect(openPanel).toHaveBeenCalledWith("memory");
    expect(items.find((item) => item.id === "open-panel:setup-doctor")).toMatchObject({
      label: "Open setup doctor"
    });
  });
});

function skill(overrides: Partial<SkillMetadata>): SkillMetadata {
  return {
    id: "skill:local:default",
    name: "default",
    description: "",
    path: "/repo/.grok/skills/default/SKILL.md",
    scope: "local",
    priority: 50,
    active: true,
    overriddenBy: null,
    conflicts: [],
    arguments: [],
    allowedTools: [],
    userInvocable: true,
    pluginName: null,
    source: "local .grok/skills",
    contentPreviewAvailable: true,
    redacted: true,
    ...overrides
  };
}
