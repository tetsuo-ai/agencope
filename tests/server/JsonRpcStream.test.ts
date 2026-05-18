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

  it("keeps request IDs distinct when responses arrive out of order", async () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });

    const first = stream.request("first");
    const second = stream.request("second");

    expect(JSON.parse(child.writes[0])).toMatchObject({ id: 1, method: "first" });
    expect(JSON.parse(child.writes[1])).toMatchObject({ id: 2, method: "second" });

    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 2, result: "two" }) + "\n");
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "one" }) + "\n");

    await expect(first).resolves.toBe("one");
    await expect(second).resolves.toBe("two");
  });

  it("ignores late responses after request timeout", async () => {
    vi.useFakeTimers();
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child,
      requestTimeoutMs: 10
    });
    const errors: string[] = [];
    stream.onError((error) => errors.push(error.message));

    const resultPromise = stream.request("session/new").catch((error) => error);
    await vi.advanceTimersByTimeAsync(11);
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { late: true } }) + "\n");

    expect(await resultPromise).toBeInstanceOf(Error);
    expect(errors).toEqual([]);
    vi.useRealTimers();
  });

  it("cancels pending requests and ignores their late responses", async () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });
    const errors: string[] = [];
    stream.onError((error) => errors.push(error.message));

    const resultPromise = stream.request("session/prompt").catch((error) => error);
    const requestId = JSON.parse(child.writes[0]).id as number;

    expect(stream.cancelRequest(requestId, "user cancelled")).toBe(true);
    expect(stream.cancelRequest(requestId)).toBe(false);
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: requestId, result: { late: true } }) + "\n");

    await expect(resultPromise).resolves.toMatchObject({ message: "user cancelled" });
    expect(errors).toEqual([]);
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

  it("writes notifications and response messages", () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });

    stream.notify("client/ready", { ok: true });
    stream.respond("host-1", { decision: "approved" });
    stream.respondError("host-2", -32601, "unsupported", { method: "x.ai/unknown" });

    expect(child.writes.map((write) => JSON.parse(write))).toEqual([
      { jsonrpc: "2.0", method: "client/ready", params: { ok: true } },
      { jsonrpc: "2.0", id: "host-1", result: { decision: "approved" } },
      {
        jsonrpc: "2.0",
        id: "host-2",
        error: { code: -32601, message: "unsupported", data: { method: "x.ai/unknown" } }
      }
    ]);
  });

  it("queues writes while child stdin is applying backpressure", () => {
    const child = fakeChild({ backpressureWrites: 1 });
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });

    stream.notify("first");
    stream.notify("second");

    expect(child.writes.map((write) => JSON.parse(write).method)).toEqual(["first"]);
    child.emitStdinDrain();
    expect(child.writes.map((write) => JSON.parse(write).method)).toEqual(["first", "second"]);
  });

  it("handles empty, malformed, and unsupported JSON without crashing", () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });
    const errors: string[] = [];
    stream.onError((error) => errors.push(error.message));

    child.stdout.write("   \n");
    child.stdout.write("not json\n");
    child.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null }) + "\n");

    expect(errors[0]).toContain("Malformed JSON-RPC line");
    expect(errors[1]).toBe("Unsupported JSON-RPC message shape");
  });

  it("handles split JSON lines and non-UTF-looking stdout without crashing", async () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });
    const errors: string[] = [];
    stream.onError((error) => errors.push(error.message));

    const resultPromise = stream.request("initialize");
    const response = JSON.stringify({ jsonrpc: "2.0", id: 1, result: { ready: true } });
    child.stdout.write(response.slice(0, 12));
    expect(errors).toEqual([]);
    child.stdout.write(`${response.slice(12)}\n`);

    await expect(resultPromise).resolves.toEqual({ ready: true });
    child.stdout.write(Buffer.from([0xff, 0xfe, 0xfd, 0x0a]));

    expect(errors[0]).toContain("Malformed JSON-RPC line");
  });

  it("rejects oversized JSON-RPC lines before parsing", () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child,
      maxLineBytes: 8
    });
    const errors: string[] = [];
    stream.onError((error) => errors.push(error.message));

    child.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", method: "session/update" })}\n`);

    expect(errors).toEqual(["JSON-RPC line exceeded maximum size: 8 bytes"]);
  });

  it("forwards stderr lines", () => {
    const child = fakeChild();
    const stderr = vi.fn();
    new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child,
      onStderr: stderr
    });

    child.stderr.write("auth warning\n");

    expect(stderr).toHaveBeenCalledWith("auth warning");
  });

  it("rejects pending requests on child process errors and exits", async () => {
    const errorChild = fakeChild();
    const errorStream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => errorChild
    });
    const streamErrors: string[] = [];
    errorStream.onError((error) => streamErrors.push(error.message));
    const pendingError = errorStream.request("initialize").catch((error) => error);

    errorChild.emit("error", new Error("spawn failed"));

    expect(await pendingError).toBeInstanceOf(Error);
    expect(streamErrors).toEqual(["spawn failed"]);

    const exitChild = fakeChild();
    const exitStream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => exitChild
    });
    const exits: Array<number | null> = [];
    exitStream.onExit((code) => exits.push(code));
    const pendingExit = exitStream.request("initialize").catch((error) => error);

    exitChild.emit("exit", null, "SIGTERM");

    expect(await pendingExit).toBeInstanceOf(Error);
    expect(exits).toEqual([null]);
  });

  it("rejects pending requests and kills the child when disposed", async () => {
    const child = fakeChild();
    const stream = new JsonRpcStream({
      command: "grok",
      args: ["agent", "stdio"],
      cwd: process.cwd(),
      childFactory: () => child
    });
    const pending = stream.request("initialize").catch((error) => error);

    stream.dispose();
    stream.dispose();

    expect(await pending).toBeInstanceOf(Error);
    expect(child.kill).toHaveBeenCalledWith("SIGTERM");
    await expect(stream.request("after-dispose")).rejects.toThrow("disposed");
    const disposedHandle = stream.requestHandle("after-dispose-handle");
    expect(disposedHandle.cancel()).toBe(false);
    await expect(disposedHandle.promise).rejects.toThrow("disposed");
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

function fakeChild(options: { backpressureWrites?: number } = {}): RpcChild & {
  writes: string[];
  stdout: PassThrough;
  stderr: PassThrough;
  emit: (event: "exit" | "error", ...args: unknown[]) => void;
  emitStdinDrain: () => void;
  kill: ReturnType<typeof vi.fn>;
} {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const writes: string[] = [];
  const listeners = new Map<string, Function[]>();
  const stdinListeners = new Map<string, Function[]>();
  let backpressureWrites = options.backpressureWrites ?? 0;
  const child: RpcChild & {
    writes: string[];
    stdout: PassThrough;
    stderr: PassThrough;
    emit: (event: "exit" | "error", ...args: unknown[]) => void;
    emitStdinDrain: () => void;
    kill: ReturnType<typeof vi.fn>;
  } = {
    stdin: {
      write(chunk: string | Uint8Array): boolean {
        writes.push(String(chunk).trim());
        if (backpressureWrites > 0) {
          backpressureWrites -= 1;
          return false;
        }
        return true;
      },
      once(event: string, listener: Function) {
        stdinListeners.set(event, [...(stdinListeners.get(event) ?? []), listener]);
        return this;
      }
    } as NodeJS.WritableStream,
    stdout,
    stderr,
    writes,
    kill: vi.fn(),
    on(event: "exit" | "error", listener: Function) {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
      return this;
    },
    emit(event: "exit" | "error", ...args: unknown[]) {
      for (const listener of listeners.get(event) ?? []) {
        listener(...args);
      }
    },
    emitStdinDrain() {
      const drainListeners = stdinListeners.get("drain") ?? [];
      stdinListeners.delete("drain");
      for (const listener of drainListeners) {
        listener();
      }
    }
  };
  return child;
}
