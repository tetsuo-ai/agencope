import { describe, expect, it } from "vitest";
import {
  SLASH_COMMAND_ARG_MAX_CHARS,
  SLASH_COMMAND_NAME_MAX_CHARS,
  createSlashCommandDefinitions,
  parsePromptInput,
  slashCommandHints
} from "../../src/lib/slashCommands";
import type { SkillMetadata } from "../../server/skillsAgents";

describe("slash command parsing", () => {
  it("passes ordinary prompts and escaped slash prompts through", () => {
    expect(parsePromptInput("Summarize this repo.")).toEqual({
      kind: "prompt",
      text: "Summarize this repo."
    });
    expect(parsePromptInput("  //literal slash")).toEqual({
      kind: "prompt",
      text: "  /literal slash"
    });
  });

  it("routes supported slash commands", () => {
    expect(parsePromptInput("/new")).toEqual({ kind: "newSession" });
    expect(parsePromptInput("/load session-1")).toEqual({
      kind: "loadSession",
      sessionId: "session-1"
    });
    expect(parsePromptInput("/doctor")).toEqual({ kind: "refreshDoctor" });
    expect(parsePromptInput("/copy")).toEqual({ kind: "copySession" });
    expect(parsePromptInput("/copy-session")).toEqual({ kind: "copySession" });
    expect(parsePromptInput("/stop")).toEqual({ kind: "cancelPrompt" });
    expect(parsePromptInput("/cancel")).toEqual({ kind: "cancelPrompt" });
    expect(parsePromptInput("/memory")).toEqual({ kind: "openPanel", panel: "memory" });
    expect(parsePromptInput("/terminal-setup")).toEqual({
      kind: "openPanel",
      panel: "terminal-setup"
    });
  });

  it("fails closed for malformed and unsupported slash commands", () => {
    expect(parsePromptInput("/")).toEqual({
      kind: "unsupported",
      command: "/",
      reason: "Slash command is empty."
    });
    expect(parsePromptInput(`/${"x".repeat(SLASH_COMMAND_NAME_MAX_CHARS + 1)}`)).toEqual({
      kind: "unsupported",
      command: `/${"x".repeat(SLASH_COMMAND_NAME_MAX_CHARS)}`,
      reason: "Slash command name is too long."
    });
    expect(parsePromptInput("/load")).toEqual({
      kind: "unsupported",
      command: "/load",
      reason: "/load requires exactly one session ID."
    });
    expect(parsePromptInput(`/load ${"s".repeat(SLASH_COMMAND_ARG_MAX_CHARS + 1)}`)).toEqual({
      kind: "unsupported",
      command: "/load",
      reason: "Session ID is empty or too long."
    });
    expect(parsePromptInput("/new extra")).toEqual({
      kind: "unsupported",
      command: "/new",
      reason: "/new does not accept arguments."
    });
    expect(parsePromptInput("/yolo")).toEqual({
      kind: "unsupported",
      command: "/yolo",
      reason: "/yolo is not supported by AgentScope."
    });
    expect(parsePromptInput("/btw")).toEqual({
      kind: "unsupported",
      command: "/btw",
      reason: "/btw is not supported by AgentScope."
    });
  });

  it("offers bounded slash command suggestions", () => {
    expect(slashCommandHints("plain prompt")).toEqual([]);
    expect(slashCommandHints("//escaped")).toEqual([]);
    expect(slashCommandHints(`/${"x".repeat(SLASH_COMMAND_NAME_MAX_CHARS + 1)}`)).toEqual([]);
    expect(slashCommandHints("/co").map((command) => command.name)).toEqual(["copy-session"]);
    expect(slashCommandHints("/").map((command) => command.name)).toEqual([
      "new",
      "load",
      "doctor",
      "copy-session",
      "stop",
      "theme",
      "mcps",
      "hooks",
      "plugins",
      "memory",
      "plan",
      "terminal-setup"
    ]);
    expect(slashCommandHints("/load")[0]).toMatchObject({
      argumentHint: "<session-id>",
      sourceLabel: "AgentScope"
    });
  });

  it("offers skill slash command suggestions with source, arguments, and conflicts", () => {
    const commands = createSlashCommandDefinitions([
      skill({
        id: "skill:local:review",
        name: "review",
        description: "Review current changes.",
        arguments: ["target"]
      }),
      skill({
        id: "skill:user:review",
        name: "review",
        scope: "user",
        source: "user .grok/skills",
        active: false,
        overriddenBy: "skill:local:review",
        conflicts: ["skill:local:review"]
      }),
      skill({
        id: "skill:local:hidden",
        name: "hidden",
        userInvocable: false
      })
    ]);

    expect(slashCommandHints("/local:r", commands)).toEqual([
      expect.objectContaining({
        name: "local:review",
        usage: "/local:review <target>",
        argumentHint: "<target>",
        source: "skill",
        sourceLabel: "local skill"
      })
    ]);
    expect(slashCommandHints("/review", commands)).toEqual([
      expect.objectContaining({
        name: "review",
        conflict: expect.stringContaining("Use the qualified command /local:review")
      }),
      expect.objectContaining({
        name: "review",
        conflict: expect.stringContaining("overridden by skill:local:review")
      })
    ]);
    expect(slashCommandHints("/hidden", commands)).toEqual([]);

    expect(parsePromptInput("/local:review src/App.tsx", commands)).toMatchObject({
      kind: "unsupported",
      command: "/local:review",
      reason: expect.stringContaining("skill invocation fail-closed")
    });
    expect(parsePromptInput("/review", commands)).toMatchObject({
      kind: "unsupported",
      command: "/review",
      reason: expect.stringContaining("Use the qualified command /local:review")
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
