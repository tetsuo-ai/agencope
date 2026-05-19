import { describe, expect, it, vi } from "vitest";
import { loadConfig } from "../../server/config";
import {
  runHeadlessCommand,
  runHeadlessProcess,
  validateHeadlessRunRequest,
  type HeadlessProcessRunner
} from "../../server/headlessRun";
import { defaultHeadlessOptions } from "../../src/lib/headlessLab";

describe("headless safe runs", () => {
  it("validates structured run-safe command options", () => {
    const valid = { ...defaultHeadlessOptions(), executionMode: "run-safe" };

    expect(validateHeadlessRunRequest(valid).ok).toBe(true);
    for (const value of [
      null,
      { ...valid, extra: true },
      { ...valid, prompt: 1 },
      { ...valid, outputFormat: "xml" },
      { ...valid, sessionMode: "fork" },
      { ...valid, maxTurns: -1 },
      { ...valid, effort: "extreme" },
      { ...valid, yolo: "yes" },
      { ...valid, executionMode: "shell" }
    ]) {
      expect(validateHeadlessRunRequest(value).ok).toBe(false);
    }
  });

  it("runs only read-risk structured headless commands in the configured workspace", async () => {
    const config = loadConfig(
      {
        AGENTSCOPE_WORKSPACE: process.cwd(),
        AGENTSCOPE_GROK_BIN: "grok-test"
      },
      process.cwd()
    );
    const runner = vi.fn<HeadlessProcessRunner>().mockResolvedValue({
      exitCode: 0,
      stdout: JSON.stringify({ text: "safe summary", sessionId: "session-1" }),
      stderr: "",
      timedOut: false
    });

    await expect(runHeadlessCommand(config, {
      ...defaultHeadlessOptions(),
      executionMode: "run-safe"
    }, runner)).resolves.toMatchObject({
      ok: true,
      response: {
        schemaVersion: 1,
        ok: true,
        exitCode: 0,
        timedOut: false,
        summary: {
          ok: true,
          output: {
            text: "safe summary",
            sessionId: "session-1"
          }
        }
      }
    });
    expect(runner).toHaveBeenCalledWith(
      "grok-test",
      expect.arrayContaining(["-p", defaultHeadlessOptions().prompt]),
      expect.objectContaining({ cwd: process.cwd() })
    );
  });

  it("blocks non-run-safe, yolo, write-capable, and cross-workspace runs before spawn", async () => {
    const config = loadConfig({ AGENTSCOPE_WORKSPACE: process.cwd() }, process.cwd());
    const runner = vi.fn<HeadlessProcessRunner>();

    for (const options of [
      { ...defaultHeadlessOptions(), executionMode: "copy-only" as const },
      { ...defaultHeadlessOptions(), executionMode: "run-safe" as const, yolo: true },
      { ...defaultHeadlessOptions(), executionMode: "run-safe" as const, allowRules: "Bash(npm*)" },
      { ...defaultHeadlessOptions(), executionMode: "run-safe" as const, workspace: "/tmp" }
    ]) {
      await expect(runHeadlessCommand(config, options, runner)).resolves.toMatchObject({ ok: false });
    }
    expect(runner).not.toHaveBeenCalled();
  });

  it("captures process output, spawn failures, and timeouts", async () => {
    const options = {
      cwd: process.cwd(),
      timeoutMs: 1_000,
      env: process.env
    };

    await expect(runHeadlessProcess(process.execPath, [
      "-e",
      "process.stdout.write('ok'); process.stderr.write('warn')"
    ], options)).resolves.toMatchObject({
      exitCode: 0,
      stdout: "ok",
      stderr: "warn",
      timedOut: false
    });

    await expect(runHeadlessProcess("agentscope-missing-grok-bin", [], options)).resolves.toMatchObject({
      exitCode: 127,
      stdout: "",
      timedOut: false
    });

    await expect(runHeadlessProcess(process.execPath, [
      "-e",
      "setTimeout(() => undefined, 1000)"
    ], { ...options, timeoutMs: 20 })).resolves.toMatchObject({
      exitCode: 124,
      timedOut: true
    });

    await expect(runHeadlessProcess(process.execPath, [
      "-e",
      "process.kill(process.pid, 'SIGTERM')"
    ], options)).resolves.toMatchObject({
      exitCode: 1,
      timedOut: false
    });
  });
});
