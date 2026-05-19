import { describe, expect, it } from "vitest";
import type { SkillMetadata } from "../../server/skillsAgents";
import type { AgentScopeEvent } from "../../src/lib/events";
import {
  AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
  BROWSER_STORAGE_WRITE_WARNING,
  PROMPT_DRAFT_MAX_CHARS,
  defaultBrowserStorageState,
  normalizeBrowserStorage,
  saveBrowserStorage
} from "../../src/lib/browserStorage";
import { createSkillCommandPaletteItems } from "../../src/lib/commandRegistry";
import {
  validateClearLocalStateHistoryResponse,
  validateLocalStateApiResponse
} from "../../src/lib/localState";
import { buildEventLogEntries } from "../../src/lib/observability";
import {
  classifyPermissionOperation,
  normalizePermissionScopeSupport
} from "../../src/lib/permissionModel";
import {
  createSlashCommandDefinitions,
  parsePromptInput,
  slashCommandHints
} from "../../src/lib/slashCommands";
import {
  extractPayloadFileChanges,
  extractToolFileChanges
} from "../../src/lib/toolPresentation";

describe("frontend library uncovered edge cases", () => {
  it("normalizes malformed browser storage history and workspace entries", () => {
    const normalized = normalizeBrowserStorage({
      schemaVersion: AGENTSCOPE_BROWSER_STORAGE_SCHEMA_VERSION,
      promptHistory: [
        null,
        { templateId: "repo" },
        { templateId: "repo", text: "   " },
        { templateId: "repo", text: "x".repeat(PROMPT_DRAFT_MAX_CHARS + 1) },
        { templateId: "repo", text: "Authorization: Bearer secret" },
        { templateId: "   ", text: "Blank template id" },
        { templateId: "valid", text: "Keep this", submittedAt: undefined }
      ],
      commandHistory: [
        null,
        { id: "missing-label" },
        { id: "   ", label: "Blank id" },
        { id: "valid-command", label: "Valid command", shortcut: "   ", source: "\0bad" }
      ],
      recentWorkspaces: [
        42,
        { path: "\0" },
        { path: "/repo", lastSessionId: "session-1", updatedAt: "2026-05-19T00:00:00.000Z" },
        { path: "/repo-two", lastSessionId: "   ", updatedAt: "2026-05-19T00:00:01.000Z" }
      ],
      demoFixtures: false
    });

    expect(normalized.state.promptHistory).toEqual([
      {
        templateId: "valid",
        text: "Keep this",
        submittedAt: "1970-01-01T00:00:00.000Z"
      }
    ]);
    expect(normalized.state.commandHistory).toEqual([
      {
        id: "valid-command",
        label: "Valid command",
        runAt: "1970-01-01T00:00:00.000Z"
      }
    ]);
    expect(normalized.state.recentWorkspaces).toEqual([
      {
        path: "/repo",
        lastSessionId: "session-1",
        updatedAt: "2026-05-19T00:00:00.000Z"
      },
      {
        path: "/repo-two",
        lastSessionId: null,
        updatedAt: "2026-05-19T00:00:01.000Z"
      }
    ]);
  });

  it("treats non-object browser storage write errors as generic write failures", () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw "quota";
      },
      removeItem: () => undefined
    };

    expect(saveBrowserStorage(defaultBrowserStorageState(), storage).warnings).toEqual([
      BROWSER_STORAGE_WRITE_WARNING
    ]);

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        throw { code: 22 };
      },
      removeItem: () => undefined
    };

    expect(saveBrowserStorage(defaultBrowserStorageState(), quotaStorage).warnings).toEqual([
      "Browser storage quota was exceeded."
    ]);
  });

  it("covers command registry skill fallbacks for inactive plugin skills", () => {
    const [item] = createSkillCommandPaletteItems([
      skill({
        id: "skill:plugin:review",
        name: "review",
        scope: "plugin",
        pluginName: "review-tools",
        active: false,
        overriddenBy: null
      })
    ], { invokeSkill: () => undefined });

    expect(item.source).toBe("plugin plugin");
    expect(item.description).toContain("Invoke this Grok skill command.");
    expect(item.description).toContain("Inactive: overridden by higher-priority skill.");
  });

  it("fails closed for malformed local state history and session index entries", () => {
    expect(validateClearLocalStateHistoryResponse({
      schemaVersion: 1,
      ok: true,
      state: { ...localStatePayload(), sessionIndex: null },
      warnings: []
    })).toEqual({
      ok: false,
      error: "Local state session index is malformed."
    });
    expect(validateLocalStateApiResponse(localStateResponse({
      sessionIndex: {
        ...localStatePayload().sessionIndex,
        workspaces: [{ workspace: "/repo", sessionCount: 1 }]
      }
    }))).toEqual({
      ok: false,
      error: "Local state session index is malformed."
    });
    expect(validateLocalStateApiResponse(localStateResponse({
      sessionIndex: {
        ...localStatePayload().sessionIndex,
        workspaces: [{
          workspace: "/repo",
          sessionCount: "1",
          latestUpdatedAt: "2026-05-19T00:00:00.000Z",
          sessionIds: ["session-1"]
        }]
      }
    }))).toEqual({
      ok: false,
      error: "Local state session index is malformed."
    });
    expect(validateLocalStateApiResponse(localStateResponse({
      sessionIndex: {
        ...localStatePayload().sessionIndex,
        workspaces: [{
          workspace: "/repo",
          sessionCount: 1,
          latestUpdatedAt: "2026-05-19T00:00:00.000Z",
          sessionIds: ["session-1"],
          extra: true
        }]
      }
    }))).toEqual({
      ok: false,
      error: "Local state session index is malformed."
    });
  });

  it("marks error session notifications as error severity", () => {
    const events: AgentScopeEvent[] = [{
      id: "session-error",
      type: "session_notification",
      timestamp: "2026-05-19T00:00:00.000Z",
      sessionId: "session-1",
      kind: "turn_complete",
      severity: "error",
      summary: "Turn failed."
    }];

    expect(buildEventLogEntries(events)[0]).toMatchObject({
      label: "session_notification:turn_complete",
      severity: "error"
    });
  });

  it("normalizes explicit permission scope objects and execute classification fallback", () => {
    expect(normalizePermissionScopeSupport([
      { scope: "session", supported: false, reason: "Session approval disabled." },
      { scope: "workspace" },
      { scope: "bad", supported: true },
      null
    ])).toEqual([
      {
        scope: "one-time",
        supported: false,
        reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
      },
      { scope: "session", supported: false, reason: "Session approval disabled." },
      { scope: "workspace", supported: true, reason: undefined },
      {
        scope: "time-bounded",
        supported: false,
        reason: "Current ACP permission bridge only supports one-time approve or deny decisions."
      }
    ]);

    expect(classifyPermissionOperation(executeOnlyAfterEarlierChecks() as string)).toBe("execute");
  });

  it("surfaces skill slash-command conflict branches and panel aliases", () => {
    const commands = createSlashCommandDefinitions([
      skill({ id: "skill:local:new", name: "new" }),
      skill({ id: "skill:local:review", name: "review" }),
      skill({ id: "skill:user:review", name: "review", scope: "user" }),
      skill({
        id: "skill:plugin:deploy",
        name: "deploy",
        scope: "plugin",
        pluginName: "deploy-tools",
        active: false,
        overriddenBy: null
      })
    ]);

    expect(parsePromptInput("/theme")).toEqual({ kind: "openPanel", panel: "theme" });
    expect(slashCommandHints("/plugin:d", commands)).toEqual([
      expect.objectContaining({
        name: "plugin:deploy",
        sourceLabel: "plugin plugin skill",
        conflict: undefined
      })
    ]);
    expect(slashCommandHints("/new", commands)).toEqual([
      expect.objectContaining({ name: "new", source: "agentscope" }),
      expect.objectContaining({
        name: "new",
        conflict: expect.stringContaining("a built-in AgentScope command")
      })
    ]);
    expect(parsePromptInput("/deploy", commands)).toMatchObject({
      kind: "unsupported",
      command: "/deploy",
      reason: expect.stringContaining("overridden by a higher-priority skill")
    });
    expect(parsePromptInput("/review", commands)).toMatchObject({
      kind: "unsupported",
      command: "/review",
      reason: expect.stringContaining("another skill with the same command name")
    });
    expect(slashCommandHints("/solo", createSlashCommandDefinitions([
      skill({ id: "skill:local:solo", name: "solo" })
    ]))).toEqual([
      expect.objectContaining({ name: "solo", conflict: undefined })
    ]);
  });

  it("extracts tool file changes from fallback payload branches", () => {
    expect(extractPayloadFileChanges({
      type: "tool_call",
      arguments: undefined
    })).toEqual([]);
    expect(extractPayloadFileChanges({
      type: "tool_call",
      name: "x.ai/fs/write_file",
      category: "not-a-category",
      arguments: { path: "src/write.ts", diff: "@@ write" }
    })).toEqual([
      {
        path: "src/write.ts",
        status: "modified",
        additions: null,
        deletions: null,
        diff: "@@ write"
      }
    ]);
    expect(extractToolFileChanges({
      name: "x.ai/fs/delete_file",
      category: "filesystem",
      arguments: "not-a-record",
      output: undefined
    })).toEqual([
      {
        path: "tool operation",
        status: "deleted",
        additions: null,
        deletions: null,
        diff: null
      }
    ]);
  });
});

function localStateResponse(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    enabled: true,
    state: localStatePayload(overrides),
    warnings: []
  };
}

function localStatePayload(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 2,
    updatedAt: "2026-05-19T00:00:00.000Z",
    retention: {
      maxRecentSessions: 50,
      maxReplayEvents: 500
    },
    sessionIndex: {
      updatedAt: "2026-05-19T00:00:00.000Z",
      totalSessions: 1,
      workspaces: [
        {
          workspace: "/repo",
          sessionCount: 1,
          latestUpdatedAt: "2026-05-19T00:00:00.000Z",
          sessionIds: ["session-1"]
        }
      ]
    },
    privacy: {
      scope: "workspace",
      stateDirectory: ".agentscope",
      rawPayloads: "disabled",
      clearHistory: "recent-sessions-and-replay-events"
    },
    recentSessions: [],
    replayEvents: [],
    ...overrides
  };
}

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

function executeOnlyAfterEarlierChecks(): string {
  const values = [
    "safe",
    "safe",
    "safe",
    "safe",
    "safe",
    "safe",
    "safe",
    "safe",
    "safe",
    "safe",
    "execute"
  ];
  return {
    toLowerCase: () => ({
      toString: () => values.shift() ?? "safe"
    })
  } as unknown as string;
}
