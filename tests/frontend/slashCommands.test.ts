import { describe, expect, it } from "vitest";
import {
  SLASH_COMMAND_ARG_MAX_CHARS,
  SLASH_COMMAND_NAME_MAX_CHARS,
  parsePromptInput,
  slashCommandHints
} from "../../src/lib/slashCommands";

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
      "stop"
    ]);
  });
});
