import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { JsonRpcStream, type RpcChild } from "../../server/acp/JsonRpcStream";

describe("JsonRpcStream", () => {
  it("writes JSON-RPC requests and resolves matching responses", async () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });

    const resultPromise = stream.request("initialize", { ok: true });
    const outbound = JSON.parse(child.writes[0]);
    expect(outbound).toMatchObject({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { ok: true }
    });

    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { ready: true } }) + "\n");
    await expect(resultPromise).resolves.toEqual({ ready: true });
  });

  it("rejects JSON-RPC errors", async () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });

    const resultPromise = stream.request("session/new");
    child.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32000, message: "no auth" }
      }) + "\n"
    );

    await expect(resultPromise).rejects.toThrow("no auth");
  });

  it("rejects on timeout", async () => {
    vi.useFakeTimers();
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child,
      requestTimeoutMs: 10
    });

    const resultPromise = stream.request("session/new").catch((error) => error);
    await vi.advanceTimersByTimeAsync(11);
    const error = await resultPromise;
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("timed out");
    vi.useRealTimers();
  });

  it("routes notifications and agent requests", () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });
    const notifications: string[] = [];
    const requests: string[] = [];
    stream.onNotification((message) => notifications.push(message.method));
    stream.onRequest((message) => requests.push(message.method));

    child.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", method: "session/update", params: {} }) + "\n"
    );
    child.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: "r1", method: "x.ai/terminal/create" }) + "\n"
    );

    expect(notifications).toEqual(["session/update"]);
    expect(requests).toEqual(["x.ai/terminal/create"]);
  });

  it("handles malformed JSON without crashing", () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });
    const errors: string[] = [];
    stream.onError((error) => errors.push(error.message));

    child.stdout.write("not json\n");

    expect(errors[0]).toContain("Malformed JSON-RPC line");
  });

  it("ignores unknown JSON-RPC responses without emitting fatal errors", () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });
    const errors: string[] = [];
    stream.onError((error) => errors.push(error.message));

    child.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: "skills-reload", result: { ok: true } }) + "\n"
    );

    expect(errors).toEqual([]);
  });
});

function fakeChild(): RpcChild & { writes: string[]; stdout: PassThrough } {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const writes: string[] = [];
  const listeners = new Map<string, Function[]>();
  const child: RpcChild & { writes: string[]; stdout: PassThrough } = {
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
    on(event: "exit" | "error", listener: Function) {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
      return this;
    }
  };
  return child;
}
