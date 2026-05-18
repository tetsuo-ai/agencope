import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { AcpClient } from "../../server/acp/AcpClient";
import type { RpcChild } from "../../server/acp/JsonRpcStream";
import { loadConfig } from "../../server/config";

describe("AcpClient", () => {
  it("emits pending known permission requests and audits decisions", async () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: string[] = [];
    client.onUpdate((event) => events.push(event.type));

    child.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: "perm-1",
        method: "permission/request",
        params: { toolName: "x.ai/fs/write_file" }
      }) + "\n"
    );

    expect(events).toContain("permission_requested");
    await client.sendPermissionDecision("perm-1", "denied");
    expect(events).toContain("permission_audit");
    expect(child.writes.at(-1)).toContain('"decision":"denied"');
  });

  it("blocks unknown host requests", () => {
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child
      }
    });
    const events: string[] = [];
    client.onUpdate((event) => events.push(event.type));

    child.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: "r1",
        method: "x.ai/terminal/create",
        params: {}
      }) + "\n"
    );

    expect(events).toEqual(["unsupported_request", "permission_requested"]);
    expect(child.writes.at(-1)).toContain("Request blocked");
  });

  it("uses an extended timeout for prompt turns", async () => {
    vi.useFakeTimers();
    const child = fakeChild();
    const client = new AcpClient({
      config: loadConfig({}, process.cwd()),
      streamOptions: {
        childFactory: () => child,
        requestTimeoutMs: 10
      }
    });
    let rejected: Error | undefined;

    const promptPromise = client.prompt("session-1", "Summarize the repo.").catch((error) => {
      rejected = error;
    });

    await vi.advanceTimersByTimeAsync(11);
    await Promise.resolve();

    expect(rejected).toBeUndefined();
    const promptRequest = JSON.parse(child.writes[0]);
    expect(promptRequest).toMatchObject({
      method: "session/prompt",
      params: {
        sessionId: "session-1",
        prompt: [{ type: "text", text: "Summarize the repo." }]
      }
    });

    child.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: promptRequest.id, result: { ok: true } }) + "\n"
    );
    await expect(promptPromise).resolves.toBeUndefined();
    vi.useRealTimers();
  });
});

function fakeChild(): RpcChild & { writes: string[]; stdout: PassThrough } {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const writes: string[] = [];
  return {
    stdin: {
      write(chunk: string | Uint8Array): boolean {
        writes.push(String(chunk).trim());
        return true;
      }
    } as NodeJS.WritableStream,
    stdout,
    stderr,
    writes,
    kill: vi.fn(),
    on() {
      return this;
    }
  };
}
