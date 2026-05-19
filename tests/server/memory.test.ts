import { chmodSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../server/config";
import { inspectMemory, parseMemoryToml, previewMemoryContent } from "../../server/memory";

describe("memory metadata inspection", () => {
  it("parses memory config TOML settings", () => {
    expect(parseMemoryToml(`
      [memory]
      enabled = true # comment
      [memory.watcher]
      enabled = false
      [memory.initial_injection]
      enabled = true
      [memory.search]
      max_results = 8
      [memory.retention]
      days = 14
      ignored = "safe"
      not an assignment
    `)).toEqual({
      enabled: true,
      watcherEnabled: false,
      initialInjectionEnabled: true,
      searchMaxResults: 8,
      retentionDays: 14
    });
  });

  it("discovers memory metadata without reading memory contents", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-memory-"));
    const home = join(root, "home");
    const workspace = join(root, "repo", "app");
    const memoryRoot = join(home, ".grok", "memory");
    const projectMemory = join(memoryRoot, "project-12345678");
    const sessions = join(projectMemory, "sessions");
    mkdirSync(sessions, { recursive: true });
    mkdirSync(join(workspace, ".git"), { recursive: true });
    mkdirSync(join(home, ".grok"), { recursive: true });
    writeFileSync(
      join(home, ".grok", "config.toml"),
      "[memory]\nenabled = true\n[memory.search]\nmax_results = 5\n[memory.retention]\ndays = 30\n"
    );
    writeFileSync(join(memoryRoot, "MEMORY.md"), "token=secret global memory");
    writeFileSync(join(projectMemory, "MEMORY.md"), "secret workspace memory");
    writeFileSync(join(sessions, "2026-05-18.md"), "secret session memory");
    writeFileSync(join(sessions, "broken.tmp"), "not parsed");
    writeFileSync(join(memoryRoot, "memory.sqlite"), "index");
    utimesSync(join(projectMemory, "MEMORY.md"), new Date("2026-01-01T00:00:00.000Z"), new Date("2026-01-01T00:00:00.000Z"));

    try {
      const config = loadConfig(
        {
          HOME: home,
          GROK_MEMORY: "1",
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio --experimental-memory"
        },
        workspace
      );
      const snapshot = inspectMemory(config, { HOME: home, GROK_MEMORY: "1" });

      expect(snapshot).toMatchObject({
        schemaVersion: 1,
        enabled: true,
        status: "enabled",
        root: "~/.grok/memory",
        enabledReasons: ["--experimental-memory", "GROK_MEMORY=1", "config.toml [memory].enabled"],
        disabledReasons: [],
        warnings: ["Malformed session log metadata in project-12345678: broken.tmp"],
        settings: {
          env: "enabled",
          cli: "enabled",
          configEnabled: true,
          searchMaxResults: 5,
          retentionDays: 30,
          configSources: ["~/.grok/config.toml"]
        },
        states: {
          disabledByPolicy: false,
          disabledByPolicyReasons: [],
          retention: "configured",
          retentionDays: 30,
          staleIndex: "current"
        },
        actions: {
          open: "redacted-preview",
          edit: "fail-closed",
          clear: "fail-closed",
          export: "metadata-json",
          import: "fail-closed",
          rebuildIndex: "fail-closed"
        }
      });
      expect(snapshot.items).toEqual(expect.arrayContaining([
        expect.objectContaining({
          id: "global-memory",
          title: "Global MEMORY.md",
          path: "~/.grok/memory/MEMORY.md",
          exists: true,
          redacted: true,
          previewAvailable: true
        }),
        expect.objectContaining({
          id: "workspace-project-12345678",
          title: "project-12345678 MEMORY.md",
          exists: true,
          stale: true,
          staleReason: "Memory metadata is older than 30 days."
        }),
        expect.objectContaining({
          id: "sessions-project-12345678",
          title: "project-12345678 session summaries",
          entries: 2
        }),
        expect.objectContaining({
          id: "index-memory.sqlite",
          title: "memory.sqlite"
        })
      ]));
      expect(JSON.stringify(snapshot)).not.toContain("secret");
      const preview = previewMemoryContent(config, "global-memory", { HOME: home, GROK_MEMORY: "1" });
      expect(preview).toMatchObject({
        schemaVersion: 1,
        itemId: "global-memory",
        title: "Global MEMORY.md",
        sourcePath: "~/.grok/memory/MEMORY.md",
        redacted: true,
        truncated: false,
        originalBytes: 26
      });
      expect(preview?.content).not.toContain("token=secret");
      expect(preview?.content).toContain("[redacted]");
      expect(previewMemoryContent(config, "sessions-project-12345678", { HOME: home })).toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("uses nested project memory config paths and keeps contents hidden", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-memory-nested-"));
    const home = join(root, "home");
    const repo = join(root, "repo");
    const workspace = join(repo, "packages", "app");
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(join(workspace, ".grok"), { recursive: true });
    mkdirSync(join(home, ".grok", "memory", "empty-workspace"), { recursive: true });
    writeFileSync(join(home, ".grok", "config.toml"), "[memory.search]\nmax_results = 4\n");
    writeFileSync(join(workspace, ".grok", "config.toml"), "[memory]\nenabled = true\n[memory.watcher]\nenabled = true\n");

    try {
      const config = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        workspace
      );
      const snapshot = inspectMemory(config, { HOME: home });

      expect(snapshot).toMatchObject({
        enabled: true,
        status: "enabled",
        enabledReasons: ["config.toml [memory].enabled"],
        settings: {
          configEnabled: true,
          watcherEnabled: true,
          searchMaxResults: 4,
          retentionDays: null,
          configSources: ["~/.grok/config.toml", join(workspace, ".grok", "config.toml")]
        },
        states: {
          retention: "default",
          retentionDays: null,
          staleIndex: "missing"
        }
      });
      expect(snapshot.items).toEqual(expect.arrayContaining([
        expect.objectContaining({
          id: "workspace-empty-workspace",
          exists: false,
          bytes: null,
          modifiedAt: null
        }),
        expect.objectContaining({
          id: "sessions-empty-workspace",
          exists: false,
          entries: null
        })
      ]));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("surfaces disabled and missing-home states", () => {
    const config = loadConfig(
      {
        AGENTSCOPE_GROK_ARGS: "agent stdio --no-memory"
      },
      process.cwd()
    );

    expect(inspectMemory(config, { GROK_MEMORY: "0" })).toMatchObject({
      enabled: false,
      status: "disabled",
      root: null,
      disabledReasons: ["--no-memory", "GROK_MEMORY=0"],
      warnings: ["Home directory is unavailable; Grok memory metadata cannot be inspected."],
      states: {
        disabledByPolicy: true,
        disabledByPolicyReasons: ["--no-memory", "GROK_MEMORY=0"],
        retention: "unknown",
        retentionDays: null,
        staleIndex: "missing"
      },
      items: []
    });
  });

  it("detects memory enablement from true/false env values and config disablement", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-memory-enable-sources-"));
    const home = join(root, "home");
    const workspace = join(root, "repo");
    mkdirSync(join(home, ".grok"), { recursive: true });
    mkdirSync(join(workspace, ".git"), { recursive: true });
    writeFileSync(join(home, ".grok", "config.toml"), "[memory]\nenabled = false\n");

    try {
      const baseConfig = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        workspace
      );
      expect(inspectMemory(baseConfig, { HOME: home, GROK_MEMORY: "true" })).toMatchObject({
        enabled: true,
        status: "enabled",
        enabledReasons: ["GROK_MEMORY=1"],
        disabledReasons: [],
        settings: {
          env: "enabled",
          configEnabled: false
        },
        states: {
          disabledByPolicy: false
        }
      });
      expect(inspectMemory(baseConfig, { HOME: home, GROK_MEMORY: "false" })).toMatchObject({
        enabled: false,
        status: "disabled",
        disabledReasons: ["GROK_MEMORY=0"],
        settings: {
          env: "disabled"
        },
        states: {
          disabledByPolicy: true,
          disabledByPolicyReasons: ["GROK_MEMORY=0"]
        }
      });
      expect(inspectMemory(baseConfig, { HOME: home })).toMatchObject({
        enabled: false,
        status: "disabled",
        disabledReasons: ["config.toml [memory].enabled=false"],
        settings: {
          env: "unset",
          configEnabled: false
        },
        states: {
          disabledByPolicy: true,
          disabledByPolicyReasons: ["config.toml [memory].enabled=false"]
        }
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("falls back when a workspace has no git root", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-memory-no-git-"));
    const home = join(root, "home");
    const workspace = join(root, "workspace", "child");
    mkdirSync(home, { recursive: true });
    mkdirSync(workspace, { recursive: true });

    try {
      const config = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        workspace
      );
      expect(inspectMemory(config, { HOME: home })).toMatchObject({
        enabled: false,
        status: "unknown",
        warnings: ["Grok memory directory is not present."],
        states: {
          retention: "default",
          staleIndex: "missing"
        }
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("survives a memory root that is not a directory", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-memory-file-root-"));
    const home = join(root, "home");
    mkdirSync(join(home, ".grok"), { recursive: true });
    writeFileSync(join(home, ".grok", "memory"), "not a directory");

    try {
      const config = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        process.cwd()
      );
      expect(inspectMemory(config, { HOME: home })).toMatchObject({
        root: "~/.grok/memory",
        items: [
          expect.objectContaining({ id: "global-memory", exists: false })
        ]
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("surfaces an unknown state when no memory source is enabled", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-memory-missing-"));
    const home = join(root, "home");
    mkdirSync(home, { recursive: true });

    try {
      const config = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        process.cwd()
      );
      expect(inspectMemory(config, { HOME: home })).toMatchObject({
        enabled: false,
        status: "unknown",
        root: "~/.grok/memory",
        warnings: ["Grok memory directory is not present."],
        states: {
          disabledByPolicy: false,
          retention: "default",
          staleIndex: "missing"
        },
        items: []
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("returns null when a redacted preview file cannot be opened", () => {
    const root = mkdtempSync(join(tmpdir(), "agentscope-memory-read-failure-"));
    const home = join(root, "home");
    const workspace = join(root, "repo");
    const memoryPath = join(home, ".grok", "memory", "MEMORY.md");
    mkdirSync(join(home, ".grok", "memory"), { recursive: true });
    mkdirSync(join(workspace, ".git"), { recursive: true });
    writeFileSync(memoryPath, "memory content");
    chmodSync(memoryPath, 0o000);

    try {
      const config = loadConfig(
        {
          HOME: home,
          AGENTSCOPE_WORKSPACE: workspace,
          AGENTSCOPE_GROK_ARGS: "agent stdio"
        },
        workspace
      );
      expect(previewMemoryContent(config, "global-memory", { HOME: home })).toBeNull();
    } finally {
      chmodSync(memoryPath, 0o600);
      rmSync(root, { recursive: true, force: true });
    }
  });
});
