import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_HEADLESS_LAB_SCHEMA_VERSION,
  buildHeadlessCommand,
  defaultHeadlessOptions,
  isHeadlessRunApiResponse,
  parseHeadlessJsonOutput,
  parseStreamingHeadlessOutput,
  runSafeHeadlessCommand,
  summarizeHeadlessExit
} from "../../src/lib/headlessLab";

describe("headless lab command builder", () => {
  it("builds copy-only grok -p commands from structured fields", () => {
    const preview = buildHeadlessCommand({
      ...defaultHeadlessOptions(),
      prompt: "Review Bob's repo",
      workspace: "/repo",
      outputFormat: "json",
      sessionMode: "session-id",
      sessionId: "pr-123",
      tools: "read_file, grep, list_dir",
      disallowedTools: "run_terminal_cmd, search_replace, Agent",
      maxTurns: 3,
      effort: "high",
      permissionMode: "confirm",
      allowRules: "Read(**)\nGrep(**)",
      denyRules: "Bash(rm*)\nWrite(**)"
    });

    expect(preview.schemaVersion).toBe(AGENTSCOPE_HEADLESS_LAB_SCHEMA_VERSION);
    expect(preview.args).toEqual([
      "grok",
      "-p",
      "Review Bob's repo",
      "--model",
      "grok-build",
      "--cwd",
      "/repo",
      "--output-format",
      "json",
      "--session-id",
      "pr-123",
      "--tools",
      "read_file,grep,list_dir",
      "--disallowed-tools",
      "run_terminal_cmd,search_replace,Agent",
      "--max-turns",
      "3",
      "--effort",
      "high",
      "--permission-mode",
      "confirm",
      "--allow",
      "Read(**)",
      "--allow",
      "Grep(**)",
      "--deny",
      "Bash(rm*)",
      "--deny",
      "Write(**)"
    ]);
    expect(preview.shellCommand).toContain("'Review Bob'\\''s repo'");
    expect(preview.confirmationRequired).toBe(false);
    expect(preview.riskLevel).toBe("read");
    expect(preview.sessionExample).toContain("jq -r '.sessionId'");
    expect(preview.ciExample).toContain("jq -r '.text'");
    expect(preview.outputExample).toContain('"sessionId"');
  });

  it("warns for yolo and execute-capable commands", () => {
    const yolo = buildHeadlessCommand({
      ...defaultHeadlessOptions(),
      sessionMode: "resume",
      sessionId: "existing-session",
      disallowedTools: "",
      allowRules: "Bash(npm*)",
      yolo: true,
      outputFormat: "plain"
    });
    const continued = buildHeadlessCommand({
      ...defaultHeadlessOptions(),
      sessionMode: "continue",
      outputFormat: "streaming-json",
      executionMode: "dry-run",
      maxTurns: 0,
      permissionMode: "default"
    });

    expect(yolo.args).toContain("--resume");
    expect(yolo.args).toContain("--yolo");
    expect(yolo.confirmationRequired).toBe(true);
    expect(yolo.riskLevel).toBe("yolo");
    expect(yolo.warnings.join(" ")).toMatch(/auto-approves/i);
    expect(yolo.outputExample).toBe("Repository summary...");
    expect(continued.args).toContain("--continue");
    expect(continued.args).not.toContain("--max-turns");
    expect(continued.args).not.toContain("--permission-mode");
    expect(continued.executionMode).toBe("dry-run");
    expect(continued.outputExample).toContain('"type":"text"');
    expect(buildHeadlessCommand({ ...defaultHeadlessOptions(), executionMode: "run-safe" }).warnings.join(" "))
      .toMatch(/structured read-risk/i);
    expect(buildHeadlessCommand({ ...defaultHeadlessOptions(), prompt: "   " }).args[2]).toBe(defaultHeadlessOptions().prompt);
  });

  it("parses json, streaming json, malformed output, and nonzero exits", () => {
    expect(parseHeadlessJsonOutput(JSON.stringify({
      text: "ok",
      stopReason: "EndTurn",
      sessionId: "abc",
      requestId: "req"
    }))).toEqual({
      ok: true,
      text: "ok",
      stopReason: "EndTurn",
      sessionId: "abc",
      requestId: "req",
      error: null
    });
    expect(parseHeadlessJsonOutput("{}")).toMatchObject({
      ok: false,
      error: "Headless JSON output is missing text."
    });
    expect(parseHeadlessJsonOutput("{bad")).toMatchObject({
      ok: false,
      error: "Headless JSON output is malformed."
    });

    const stream = parseStreamingHeadlessOutput([
      JSON.stringify({ type: "text", data: "hello" }),
      JSON.stringify({ type: "thought", data: "thinking" }),
      JSON.stringify({ other: true }),
      "{bad",
      JSON.stringify({ type: "end", sessionId: "stream-session" })
    ].join("\n"));
    expect(stream).toMatchObject({
      ok: false,
      text: "hello",
      thoughts: ["thinking"],
      sessionId: "stream-session",
      malformedLines: ["{bad"]
    });
    expect(stream.events).toEqual(expect.arrayContaining([
      { type: "unknown", data: "", sessionId: null }
    ]));

    expect(summarizeHeadlessExit(2, "{}", "denied", "json")).toMatchObject({
      ok: false,
      message: "Headless command exited with code 2: denied"
    });
    expect(summarizeHeadlessExit(3, "", "", "plain")).toMatchObject({
      ok: false,
      message: "Headless command exited with code 3: no stderr"
    });
    expect(summarizeHeadlessExit(0, "plain text", "", "plain")).toEqual({
      ok: true,
      message: "Headless output parsed.",
      output: { text: "plain text" }
    });
    expect(summarizeHeadlessExit(0, "{bad", "", "json")).toMatchObject({
      ok: false,
      message: "Headless output could not be parsed."
    });
  });

  it("redacts secret-looking headless stdout, stderr, events, and malformed lines", () => {
    expect(parseHeadlessJsonOutput(JSON.stringify({
      text: "Bearer secret-token",
      sessionId: "token=secret-token"
    }))).toMatchObject({
      text: "[redacted]",
      sessionId: "[redacted]"
    });
    expect(parseStreamingHeadlessOutput([
      JSON.stringify({ type: "text", data: "sk-secret-token" }),
      "{bad token=secret-token"
    ].join("\n"))).toMatchObject({
      text: "[redacted]",
      malformedLines: ["{bad [redacted]"]
    });
    expect(summarizeHeadlessExit(2, "password=secret-token", "authorization=secret-token", "plain")).toMatchObject({
      message: "Headless command exited with code 2: [redacted]",
      output: { text: "[redacted]" }
    });
  });

  it("fetches and validates safe headless run responses", async () => {
    const preview = buildHeadlessCommand({ ...defaultHeadlessOptions(), executionMode: "run-safe" });
    const response = {
      schemaVersion: AGENTSCOPE_HEADLESS_LAB_SCHEMA_VERSION,
      ok: true,
      preview,
      exitCode: 0,
      stdoutBytes: 18,
      stderrBytes: 0,
      timedOut: false,
      summary: summarizeHeadlessExit(0, JSON.stringify({ text: "safe", sessionId: "s1" }), "", "json")
    };
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(response));

    await expect(runSafeHeadlessCommand(
      { ...defaultHeadlessOptions(), executionMode: "run-safe" },
      fetchImpl,
      "ws://127.0.0.1:5179/ws"
    )).resolves.toEqual(response);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:5179/api/headless/run", expect.objectContaining({
      method: "POST"
    }));
    expect(isHeadlessRunApiResponse(response)).toBe(true);
    expect(isHeadlessRunApiResponse({ ...response, preview: { ...preview, riskLevel: "root" } })).toBe(false);
    expect(isHeadlessRunApiResponse({
      ...response,
      summary: {
        ok: true,
        message: "Headless output parsed.",
        output: { text: "plain safe" }
      }
    })).toBe(true);
    expect(isHeadlessRunApiResponse({
      ...response,
      summary: {
        ok: true,
        message: "Headless output parsed.",
        output: {
          ok: true,
          events: [{ type: "text", data: "stream safe", sessionId: null }],
          text: "stream safe",
          thoughts: [],
          sessionId: null,
          malformedLines: []
        }
      }
    })).toBe(true);
    expect(isHeadlessRunApiResponse({
      ...response,
      summary: {
        ok: true,
        message: "Headless output parsed.",
        output: {
          ok: true,
          events: [{ type: "text", data: 1, sessionId: null }],
          text: "stream safe",
          thoughts: [],
          sessionId: null,
          malformedLines: []
        }
      }
    })).toBe(false);
    await expect(runSafeHeadlessCommand(
      { ...defaultHeadlessOptions(), executionMode: "run-safe" },
      vi.fn().mockResolvedValue(new Response("blocked", { status: 403 }))
    )).rejects.toThrow("HTTP 403");
    await expect(runSafeHeadlessCommand(
      { ...defaultHeadlessOptions(), executionMode: "run-safe" },
      vi.fn().mockResolvedValue(jsonResponse({ ...response, exitCode: -1 }))
    )).rejects.toThrow("unsupported shape");
  });
});

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}
