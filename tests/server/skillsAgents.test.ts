import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../server/config";
import {
  inspectSkillsAgents,
  parseSkillsAgentsToml,
  previewSkillContent,
  SKILL_PREVIEW_MAX_BYTES
} from "../../server/skillsAgents";

describe("skills, agents, subagents, and personas inspection", () => {
  it("parses skill and subagent TOML config", () => {
    expect(parseSkillsAgentsToml(`
      [skills]
      paths = ["~/team-skills", "/opt/skills"] # comment
      ignore = ["~/team-skills/wip"]

      [subagents]
      enabled = false
      default_model = "grok-build"
      depth_limit = 2

      [subagents.toggle]
      plan = false
      explore = true

      [subagents.models]
      explore = "grok-mini"

      [subagents.roles.researcher]
      description = "Deep research"
      default_capability_mode = "read-only"
      model = "grok-build"
      prompt_file = ".grok/prompts/researcher.md"

      [subagents.personas.concise]
      description = "Brief output"
      instructions_file = ".grok/personas/concise.md"
    `, "~/.grok/config.toml", "/home/dev")).toMatchObject({
      skills: {
        paths: ["/home/dev/team-skills", "/opt/skills"],
        ignore: ["/home/dev/team-skills/wip"],
        sources: ["~/.grok/config.toml"]
      },
      subagents: {
        enabled: false,
        defaultModel: "grok-build",
        depthLimit: 2,
        toggles: { plan: false, explore: true },
        models: { explore: "grok-mini" },
        roles: [
          expect.objectContaining({
            name: "researcher",
            description: "Deep research",
            capabilityMode: "read-only",
            model: "grok-build",
            promptFile: ".grok/prompts/researcher.md"
          })
        ],
        personas: [
          expect.objectContaining({
            name: "concise",
            description: "Brief output",
            instructionsSource: ".grok/personas/concise.md"
          })
        ]
      }
    });
  });

  it("discovers prioritized skills, roles, personas, plugin metadata, and redacted previews", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-skills-agents-"));
    const home = join(root, "home");
    const repo = join(root, "repo");
    const workspace = join(repo, "packages", "app");
    const teamSkills = join(home, "team-skills");
    const cliPlugin = join(root, "cli-plugin");
    const projectPlugin = join(workspace, ".grok", "plugins", "guard");
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "skills", "duplicate"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "skills", "ignored-skill"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "skills", "draft.tmp"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "skills", "plain"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "skills", "long-preview"), { recursive: true });
    mkdirSync(join(repo, ".grok", "skills", "duplicate"), { recursive: true });
    mkdirSync(join(home, ".grok", "skills", "duplicate"), { recursive: true });
    mkdirSync(join(home, ".claude", "skills", "claude-only"), { recursive: true });
    mkdirSync(join(home, ".grok", "bundled", "skills", "bundled-skill"), { recursive: true });
    mkdirSync(join(teamSkills, "team-skill"), { recursive: true });
    mkdirSync(join(teamSkills, "wip"), { recursive: true });
    mkdirSync(join(home, ".grok", "bundled", "agents"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "agents"), { recursive: true });
    mkdirSync(join(home, ".grok", "agents"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "personas"), { recursive: true });
    mkdirSync(join(projectPlugin, "skills", "plugin-skill"), { recursive: true });
    mkdirSync(join(projectPlugin, "agents"), { recursive: true });
    mkdirSync(join(projectPlugin, ".claude-plugin"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "plugins", "metadata-only"), { recursive: true });
    mkdirSync(join(home, ".grok", "plugins", "fallback-name", "skills", "fallback-skill"), { recursive: true });
    mkdirSync(join(cliPlugin, "skills", "cli-skill"), { recursive: true });

    writeFileSync(join(repo, ".gitignore"), "ignored-skill/\n*.tmp\n/\n");
    writeFileSync(join(home, ".grok", "config.toml"), `
      [skills]
      paths = ["~/team-skills"]
      ignore = ["~/team-skills/wip"]
      [plugins]
      paths = ["${projectPlugin}"]
      [subagents]
      enabled = false
      default_model = "grok-build"
      depth_limit = 2
      [subagents.toggle]
      plan = false
      [subagents.models]
      explore = "grok-mini"
      [subagents.roles.config-reviewer]
      description = "Review from config"
      default_capability_mode = "read-only"
      model = "grok-build"
      prompt_file = ".grok/prompts/reviewer.md"
      [subagents.personas.concise]
      description = "Brief output"
      instructions_file = ".grok/personas/concise.md"
      [subagents.personas.inline]
      description = "Inline output"
      instructions = "Be short"
    `);
    writeSkill(join(workspace, ".grok", "skills", "duplicate", "SKILL.md"), {
      name: "duplicate",
      description: `Use ${workspace} without leaking sk-secret.`,
      allowedTools: ["read_file", "grep"],
      args: ["target"]
    }, `Read ${workspace} and token sk-secret.`);
    writeSkill(join(workspace, ".grok", "skills", "ignored-skill", "SKILL.md"), {
      name: "ignored-skill",
      description: "Should not render."
    });
    writeSkill(join(workspace, ".grok", "skills", "draft.tmp", "SKILL.md"), {
      name: "draft.tmp",
      description: "Should not render because of glob ignore."
    });
    writeFileSync(join(workspace, ".grok", "skills", "plain", "SKILL.md"), "No frontmatter body.");
    writeSkill(join(workspace, ".grok", "skills", "long-preview", "SKILL.md"), {
      name: "long-preview",
      description: "Long preview."
    }, "x".repeat(SKILL_PREVIEW_MAX_BYTES + 5));
    writeSkill(join(repo, ".grok", "skills", "duplicate", "SKILL.md"), {
      name: "duplicate",
      description: "Repo duplicate."
    });
    writeSkill(join(home, ".grok", "skills", "duplicate", "SKILL.md"), {
      name: "duplicate",
      description: "User duplicate."
    });
    writeSkill(join(home, ".claude", "skills", "claude-only", "SKILL.md"), {
      name: "claude-only",
      description: "Claude-compatible skill."
    });
    writeSkill(join(home, ".grok", "bundled", "skills", "bundled-skill", "SKILL.md"), {
      name: "bundled-skill",
      description: "Bundled skill."
    });
    writeSkill(join(teamSkills, "team-skill", "SKILL.md"), {
      name: "team-skill",
      description: "Extra skill.",
      allowedTools: ["run_terminal_cmd"]
    });
    writeSkill(join(teamSkills, "wip", "SKILL.md"), {
      name: "wip",
      description: "Ignored by config."
    });
    writeSkill(join(projectPlugin, "skills", "plugin-skill", "SKILL.md"), {
      name: "plugin-skill",
      description: "Plugin skill."
    });
    writeSkill(join(cliPlugin, "skills", "cli-skill", "SKILL.md"), {
      name: "cli-skill",
      description: "CLI plugin skill."
    });
    writeFileSync(join(projectPlugin, ".claude-plugin", "plugin.json"), JSON.stringify({
      name: "guard",
      description: "Guard plugin"
    }));
    writeFileSync(join(projectPlugin, "agents", "plugin-agent.md"), agentMarkdown("plugin-agent", "Plugin agent"));
    writeFileSync(join(workspace, ".grok", "plugins", "metadata-only", "plugin.json"), JSON.stringify({ name: "metadata-only" }));
    writeFileSync(join(home, ".grok", "plugins", "fallback-name", "package.json"), "[]");
    writeSkill(join(home, ".grok", "plugins", "fallback-name", "skills", "fallback-skill", "SKILL.md"), {
      name: "fallback-skill",
      description: "Fallback plugin name."
    });
    writeFileSync(join(cliPlugin, "plugin.json"), JSON.stringify({ name: "cli-pack" }));
    writeFileSync(join(home, ".grok", "bundled", "agents", "general-purpose.md"), agentMarkdown("general-purpose", "Built in", "all"));
    writeFileSync(join(workspace, ".grok", "agents", "local-agent.md"), agentMarkdown("local-agent", "Local agent", "read-only"));
    writeFileSync(join(workspace, ".grok", "agents", "quiet-agent.md"), agentMarkdown("quiet-agent", "Quiet agent", undefined, false));
    writeFileSync(join(workspace, ".grok", "agents", "quoted-agent.md"), `---
name: "quoted-agent"
description: 'Quoted agent'
---
Body
`);
    writeFileSync(join(home, ".grok", "agents", "user-agent.md"), agentMarkdown("user-agent", "User agent"));
    mkdirSync(join(workspace, ".grok", "agents", "bad.md"), { recursive: true });
    writeFileSync(join(workspace, ".grok", "personas", "custom.toml"), "description = \"fallback persona\"\n");

    try {
      const config = loadConfig(
        {
          HOME: home,
          GROK_SUBAGENTS: "0",
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: `agent stdio --plugin-dir ${cliPlugin}`
        },
        workspace
      );
      const snapshot = inspectSkillsAgents(config, { HOME: home, GROK_SUBAGENTS: "0" });

      expect(snapshot).toMatchObject({
        schemaVersion: 1,
        settings: {
          skills: {
            extraSkillPaths: ["~/team-skills"],
            ignoredSkillPaths: ["~/team-skills/wip"]
          },
          subagents: {
            enabled: false,
            env: "disabled",
            configEnabled: false,
            defaultModel: "grok-build",
            depthLimit: 2,
            toggles: { plan: false },
            modelOverrides: { explore: "grok-mini" }
          }
        },
        actions: {
          previewSkill: "redacted-preview",
          spawnSubagent: "fail-closed",
          createWorktree: "fail-closed"
        }
      });
      expect(snapshot.skills.map((skill) => skill.name)).not.toContain("ignored-skill");
      expect(snapshot.skills.map((skill) => skill.name)).not.toContain("wip");
      expect(snapshot.skills.map((skill) => skill.name)).not.toContain("draft.tmp");
      expect(snapshot.skills).toEqual(expect.arrayContaining([
        expect.objectContaining({
          name: "duplicate",
          scope: "local",
          active: true,
          userInvocable: true,
          arguments: ["target"],
          allowedTools: ["read_file", "grep"],
          conflicts: expect.arrayContaining([
            expect.stringContaining("repo:"),
            expect.stringContaining("user:")
          ])
        }),
        expect.objectContaining({
          name: "duplicate",
          scope: "repo",
          active: false,
          userInvocable: false,
          overriddenBy: expect.stringContaining("skill:local:duplicate")
        }),
        expect.objectContaining({ name: "claude-only", scope: "claude" }),
        expect.objectContaining({ name: "bundled-skill", scope: "bundled" }),
        expect.objectContaining({ name: "team-skill", scope: "extra" }),
        expect.objectContaining({ name: "plugin-skill", scope: "plugin", pluginName: "guard" }),
        expect.objectContaining({ name: "fallback-skill", scope: "plugin", pluginName: "fallback-name" }),
        expect.objectContaining({ name: "plain", description: "", userInvocable: true }),
        expect.objectContaining({ name: "cli-skill", scope: "plugin", pluginName: "cli-pack" })
      ]));
      expect(snapshot.agents).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: "general-purpose", builtIn: true, capabilityMode: "all", model: "inherit" }),
        expect.objectContaining({ name: "local-agent", scope: "project", capabilityMode: "read-only" }),
        expect.objectContaining({ name: "quiet-agent", agentsMd: false }),
        expect.objectContaining({ name: "quoted-agent", description: "Quoted agent" }),
        expect.objectContaining({ name: "bad", description: "" }),
        expect.objectContaining({ name: "user-agent", scope: "user" }),
        expect.objectContaining({ name: "plugin-agent", scope: "plugin" }),
        expect.objectContaining({ name: "config-reviewer", scope: "config", promptFile: ".grok/prompts/reviewer.md" })
      ]));
      expect(snapshot.personas).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: "implementer", scope: "built-in" }),
        expect.objectContaining({ name: "concise", scope: "config", instructionsSource: ".grok/personas/concise.md" }),
        expect.objectContaining({ name: "inline", scope: "config", instructionsSource: expect.stringContaining("config.toml") }),
        expect.objectContaining({ name: "custom", scope: "project" })
      ]));

      const localSkill = snapshot.skills.find((skill) => skill.name === "duplicate" && skill.scope === "local");
      expect(localSkill).toBeTruthy();
      const preview = previewSkillContent(config, localSkill?.id ?? "", { HOME: home });
      expect(preview).toMatchObject({
        schemaVersion: 1,
        skillId: localSkill?.id,
        redacted: true,
        truncated: false,
        maxBytes: SKILL_PREVIEW_MAX_BYTES
      });
      expect(preview?.content).not.toContain("sk-secret");
      expect(preview?.content).not.toContain(workspace);
      expect(previewSkillContent(config, localSkill?.id ?? "", { USERPROFILE: home })?.title).toBe("duplicate");
      expect(previewSkillContent(config, localSkill?.id ?? "", {})?.title).toBe("duplicate");
      expect(previewSkillContent(config, "missing", { HOME: home })).toBeNull();
      const longSkill = snapshot.skills.find((skill) => skill.name === "long-preview");
      const longPreview = previewSkillContent(config, longSkill?.id ?? "", { HOME: home });
      expect(longPreview).toMatchObject({
        truncated: true
      });
      expect(longPreview?.originalBytes).toBeGreaterThan(SKILL_PREVIEW_MAX_BYTES);
      expect(longPreview?.content.length).toBe(SKILL_PREVIEW_MAX_BYTES);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("surfaces malformed plugin metadata and missing home safely", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-skills-agents-bad-"));
    const workspace = join(root, "repo");
    const plugin = join(workspace, ".grok", "plugins", "bad-plugin");
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(join(plugin, "skills", "bad"), { recursive: true });
    writeFileSync(join(plugin, "plugin.json"), "{");
    writeSkill(join(plugin, "skills", "bad", "SKILL.md"), {
      name: "bad",
      description: "Bad manifest still exposes safe skill metadata."
    });

    try {
      const config = loadConfig(
        {
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        workspace
      );
      const snapshot = inspectSkillsAgents(config, {});
      expect(snapshot.skills).toEqual([
        expect.objectContaining({ name: "bad", pluginName: "bad-plugin" })
      ]);
      expect(snapshot.settings.subagents).toMatchObject({
        enabled: true,
        env: "unset",
        configEnabled: null
      });
      expect(snapshot.warnings).toEqual(expect.arrayContaining([
        expect.stringContaining("Could not parse JSON metadata")
      ]));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("handles missing repo roots, unreadable config paths, and unreadable plugin roots", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-skills-agents-edge-"));
    const home = join(root, "home");
    const workspace = join(root, "workspace");
    const pluginFile = join(root, "not-a-plugin-dir");
    const closedPluginRoot = join(root, "closed-plugins");
    mkdirSync(join(home, ".grok", "config.toml"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "skills"), { recursive: true });
    mkdirSync(join(workspace, ".grok"), { recursive: true });
    mkdirSync(closedPluginRoot, { recursive: true });
    writeFileSync(pluginFile, "not a directory");
    writeFileSync(join(workspace, ".grok", "config.toml"), `
      [plugins]
      paths = ["${pluginFile}", "${closedPluginRoot}"]
    `);
    symlinkSync(join(root, "missing-skill"), join(workspace, ".grok", "skills", "broken-link"));
    chmodSync(closedPluginRoot, 0o000);

    try {
      const config = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        workspace
      );
      const snapshot = inspectSkillsAgents(config, { HOME: home, GROK_SUBAGENTS: "1" });
      expect(snapshot.settings.subagents).toMatchObject({
        enabled: true,
        env: "enabled"
      });
      expect(snapshot.warnings).toEqual(expect.arrayContaining([
        expect.stringContaining("Could not read"),
        expect.stringContaining("Plugin path is not a directory")
      ]));
    } finally {
      chmodSync(closedPluginRoot, 0o700);
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("surfaces unreadable gitignore files without dropping skill discovery", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-skills-agents-gitignore-"));
    const workspace = join(root, "repo");
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".gitignore"), { recursive: true });
    mkdirSync(join(workspace, ".grok", "skills", "safe"), { recursive: true });
    writeSkill(join(workspace, ".grok", "skills", "safe", "SKILL.md"), {
      name: "safe",
      description: "Safe skill."
    });

    try {
      const config = loadConfig({ AGENTSCOPE_WORKSPACE: workspace }, workspace);
      const snapshot = inspectSkillsAgents(config, {});
      expect(snapshot.skills).toEqual([
        expect.objectContaining({ name: "safe" })
      ]);
      expect(snapshot.warnings).toEqual(expect.arrayContaining([
        expect.stringContaining("Could not read")
      ]));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

function writeSkill(
  path: string,
  frontmatter: { name: string; description: string; allowedTools?: string[]; args?: string[] },
  body = "Body"
): void {
  writeFileSync(path, `---
name: ${frontmatter.name}
description: >
  ${frontmatter.description}
allowed-tools: [${(frontmatter.allowedTools ?? []).join(", ")}]
arguments:
${(frontmatter.args ?? []).map((entry) => `  - ${entry}`).join("\n")}
---
${body}
`);
}

function agentMarkdown(
  name: string,
  description: string,
  capabilityMode?: string,
  agentsMd = true
): string {
  return `---
name: ${name}
description: ${description}
${capabilityMode ? `default_capability_mode: ${capabilityMode}` : ""}
model: inherit
agents_md: ${agentsMd ? "true" : "false"}
---
Body
`;
}
