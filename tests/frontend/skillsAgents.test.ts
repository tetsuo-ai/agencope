import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION,
  fetchSkillPreview,
  fetchSkillsAgentsSnapshot,
  validateSkillPreviewApiResponse,
  validateSkillsAgentsApiResponse
} from "../../src/lib/skillsAgents";

describe("skills/agents browser API client", () => {
  it("fetches and validates skill, agent, persona, and subagent metadata", async () => {
    const snapshot = skillsAgentsResponse();
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(snapshot), { status: 200 })) as unknown as typeof fetch;

    await expect(fetchSkillsAgentsSnapshot(fetchImpl, "ws://127.0.0.1:5179")).resolves.toEqual(snapshot);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:5179/api/skills-agents", {
      headers: { accept: "application/json" }
    });
    expect(validateSkillsAgentsApiResponse(snapshot)).toEqual({ ok: true, snapshot });
  });

  it("fetches and validates redacted skill previews", async () => {
    const preview = skillPreviewResponse();
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(preview), { status: 200 })) as unknown as typeof fetch;

    await expect(fetchSkillPreview("skill:local:review", fetchImpl, "ws://127.0.0.1:5179")).resolves.toEqual(preview);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:5179/api/skills-agents/skill-preview", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      },
      body: JSON.stringify({ skillId: "skill:local:review" })
    });
    expect(validateSkillPreviewApiResponse(preview)).toEqual({ ok: true, preview });
  });

  it("rejects unsupported metadata response shapes", () => {
    const base = skillsAgentsResponse();
    const malformed = [
      null,
      { ...base, extra: true },
      { ...base, schemaVersion: 2 },
      { ...base, skills: "bad" },
      { ...base, skills: [{ ...base.skills[0], extra: true }] },
      { ...base, skills: [{ ...base.skills[0], scope: "remote" }] },
      { ...base, skills: [{ ...base.skills[0], priority: -1 }] },
      { ...base, agents: "bad" },
      { ...base, agents: [{ ...base.agents[0], extra: true }] },
      { ...base, agents: [{ ...base.agents[0], scope: "remote" }] },
      { ...base, agents: [{ ...base.agents[0], agentsMd: "yes" }] },
      { ...base, personas: "bad" },
      { ...base, personas: [{ ...base.personas[0], extra: true }] },
      { ...base, personas: [{ ...base.personas[0], scope: "remote" }] },
      { ...base, settings: "bad" },
      { ...base, settings: { ...base.settings, extra: true } },
      { ...base, settings: { ...base.settings, skills: { ...base.settings.skills, configSources: [1] } } },
      { ...base, settings: { ...base.settings, subagents: { ...base.settings.subagents, env: "maybe" } } },
      { ...base, settings: { ...base.settings, subagents: { ...base.settings.subagents, toggles: { plan: "yes" } } } },
      { ...base, settings: { ...base.settings, subagents: { ...base.settings.subagents, modelOverrides: { plan: false } } } },
      { ...base, actions: { ...base.actions, invokeSkill: "open" } },
      { ...base, warnings: [1] }
    ];

    for (const value of malformed) {
      expect(validateSkillsAgentsApiResponse(value).ok).toBe(false);
    }
  });

  it("accepts every documented enum branch", () => {
    const base = skillsAgentsResponse();
    const variant = {
      ...base,
      skills: [
        base.skills[0],
        { ...base.skills[0], id: "repo", scope: "repo", active: false, overriddenBy: "local" },
        { ...base.skills[0], id: "user", scope: "user", pluginName: null },
        { ...base.skills[0], id: "claude", scope: "claude" },
        { ...base.skills[0], id: "plugin", scope: "plugin", pluginName: "Guard" },
        { ...base.skills[0], id: "bundled", scope: "bundled" },
        { ...base.skills[0], id: "extra", scope: "extra" }
      ],
      agents: [
        base.agents[0],
        { ...base.agents[0], id: "project", scope: "project", builtIn: false, agentsMd: false },
        { ...base.agents[0], id: "user", scope: "user", capabilityMode: null },
        { ...base.agents[0], id: "plugin", scope: "plugin", model: null },
        { ...base.agents[0], id: "config", scope: "config", promptFile: null, permissionMode: null, agentsMd: null }
      ],
      personas: [
        base.personas[0],
        { ...base.personas[0], id: "project", scope: "project", instructionsSource: ".grok/personas/test.toml" },
        { ...base.personas[0], id: "user", scope: "user" },
        { ...base.personas[0], id: "config", scope: "config" }
      ],
      settings: {
        skills: {
          configSources: ["~/.grok/config.toml"],
          extraSkillPaths: ["~/skills"],
          ignoredSkillPaths: ["~/skills/wip"]
        },
        subagents: {
          enabled: false,
          env: "disabled",
          configEnabled: false,
          defaultModel: null,
          depthLimit: null,
          toggles: {},
          modelOverrides: {},
          configSources: []
        }
      }
    };

    expect(validateSkillsAgentsApiResponse(variant)).toEqual({ ok: true, snapshot: variant });
  });

  it("rejects unsupported preview shapes and fetch failures", async () => {
    const preview = skillPreviewResponse();
    for (const value of [
      null,
      { ...preview, extra: true },
      { ...preview, schemaVersion: 2 },
      { ...preview, content: 1 },
      { ...preview, originalBytes: -1 },
      { ...preview, maxBytes: 0 }
    ]) {
      expect(validateSkillPreviewApiResponse(value).ok).toBe(false);
    }

    const failedFetch = vi.fn(async () => new Response("failed", { status: 500 })) as unknown as typeof fetch;
    await expect(fetchSkillsAgentsSnapshot(failedFetch)).rejects.toThrow("Skills/agents request failed with HTTP 500.");
    await expect(fetchSkillPreview("skill", failedFetch)).rejects.toThrow("Skill preview request failed with HTTP 500.");

    const badSnapshotFetch = vi.fn(async () => new Response(JSON.stringify({
      ...skillsAgentsResponse(),
      schemaVersion: 99
    }), { status: 200 })) as unknown as typeof fetch;
    await expect(fetchSkillsAgentsSnapshot(badSnapshotFetch)).rejects.toThrow("Skills/agents response schema is unsupported.");

    const badPreviewFetch = vi.fn(async () => new Response(JSON.stringify({
      ...skillPreviewResponse(),
      schemaVersion: 99
    }), { status: 200 })) as unknown as typeof fetch;
    await expect(fetchSkillPreview("skill", badPreviewFetch)).rejects.toThrow("Skill preview response schema is unsupported.");
  });
});

function skillsAgentsResponse() {
  return {
    schemaVersion: AGENTSCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION,
    skills: [
      {
        id: "skill:local:review",
        name: "review",
        description: "Review code.",
        path: "/repo/.grok/skills/review/SKILL.md",
        scope: "local",
        priority: 60,
        active: true,
        overriddenBy: null,
        conflicts: [],
        arguments: ["target"],
        allowedTools: ["read_file"],
        userInvocable: true,
        pluginName: null,
        source: "local .grok/skills",
        contentPreviewAvailable: true,
        redacted: true
      }
    ],
    agents: [
      {
        id: "agent:built-in:general-purpose",
        name: "general-purpose",
        description: "General worker.",
        path: "~/.grok/bundled/agents/general-purpose.md",
        scope: "built-in",
        builtIn: true,
        enabled: true,
        capabilityMode: "all",
        model: "inherit",
        promptFile: ".grok/prompts/general.md",
        permissionMode: "default",
        agentsMd: true,
        source: "bundled agents",
        redacted: true,
        conflicts: []
      }
    ],
    personas: [
      {
        id: "persona:built-in:reviewer",
        name: "reviewer",
        description: "Review code.",
        path: "built-in",
        scope: "built-in",
        enabled: true,
        instructionsSource: null,
        source: "built-in personas",
        redacted: true,
        conflicts: []
      }
    ],
    settings: {
      skills: {
        configSources: [],
        extraSkillPaths: [],
        ignoredSkillPaths: []
      },
      subagents: {
        enabled: true,
        env: "unset",
        configEnabled: null,
        defaultModel: "grok-build",
        depthLimit: 3,
        toggles: { explore: true },
        modelOverrides: { explore: "grok-mini" },
        configSources: ["~/.grok/config.toml"]
      }
    },
    actions: {
      previewSkill: "redacted-preview",
      invokeSkill: "fail-closed",
      skillify: "fail-closed",
      createSkill: "fail-closed",
      spawnSubagent: "fail-closed",
      resumeSubagent: "fail-closed",
      createWorktree: "fail-closed",
      applyWorktree: "fail-closed"
    },
    warnings: []
  };
}

function skillPreviewResponse() {
  return {
    schemaVersion: AGENTSCOPE_SKILLS_AGENTS_API_SCHEMA_VERSION,
    skillId: "skill:local:review",
    title: "review",
    sourcePath: "/repo/.grok/skills/review/SKILL.md",
    content: "---\nname: review\n---\nSafe content",
    redacted: true,
    truncated: false,
    originalBytes: 32,
    maxBytes: 12288
  };
}
