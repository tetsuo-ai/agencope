import { spawn } from "node:child_process";
import { createInterface, type Interface } from "node:readline";
import type {
  JsonRpcErrorResponse,
  JsonRpcId,
  JsonRpcMessage,
  JsonRpcNotification,
  JsonRpcRequest,
  JsonRpcSuccessResponse
} from "./AcpTypes";

export interface RpcChild {
  stdin: NodeJS.WritableStream;
  stdout: NodeJS.ReadableStream;
  stderr: NodeJS.ReadableStream;
  kill(signal?: NodeJS.Signals | number): boolean | void;
  on(event: "exit", listener: (code: number | null, signal: NodeJS.Signals | null) => void): this;
  on(event: "error", listener: (error: Error) => void): this;
}

export interface JsonRpcStreamOptions {
  command: string;
  args: string[];
  cwd: string;
  requestTimeoutMs?: number;
  maxLineBytes?: number;
  childFactory?: (command: string, args: string[], cwd: string) => RpcChild;
  onStderr?: (line: string) => void;
}

interface PendingRequest {
  method: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
}

export interface JsonRpcRequestHandle {
  id: JsonRpcId;
  promise: Promise<unknown>;
  cancel: (reason?: string) => boolean;
}

type NotificationHandler = (message: JsonRpcNotification) => void;
type RequestHandler = (message: JsonRpcRequest) => void;
type ErrorHandler = (error: Error) => void;
type ExitHandler = (code: number | null, signal: NodeJS.Signals | null) => void;

export class JsonRpcStream {
  private readonly child: RpcChild;
  private readonly stdout: Interface;
  private readonly stderr: Interface;
  private readonly pending = new Map<JsonRpcId, PendingRequest>();
  private readonly notificationHandlers = new Set<NotificationHandler>();
  private readonly requestHandlers = new Set<RequestHandler>();
  private readonly errorHandlers = new Set<ErrorHandler>();
  private readonly exitHandlers = new Set<ExitHandler>();
  private readonly requestTimeoutMs: number;
  private readonly maxLineBytes: number;
  private readonly writeQueue: string[] = [];
  private nextId = 1;
  private disposed = false;
  private waitingForDrain = false;

  constructor(private readonly options: JsonRpcStreamOptions) {
    this.requestTimeoutMs = options.requestTimeoutMs ?? 30_000;
    this.maxLineBytes = options.maxLineBytes ?? 1024 * 1024;
    this.child =
      options.childFactory?.(options.command, options.args, options.cwd) ??
      spawn(options.command, options.args, {
        cwd: options.cwd,
        stdio: ["pipe", "pipe", "pipe"]
      });

    this.stdout = createInterface({ input: this.child.stdout });
    this.stderr = createInterface({ input: this.child.stderr });
    this.stdout.on("line", (line) => this.handleLine(line));
    this.stderr.on("line", (line) => options.onStderr?.(line));

    this.child.on("error", (error) => {
      this.rejectAll(error);
      this.emitError(error);
    });

    this.child.on("exit", (code, signal) => {
      const error = new Error(
        `Grok ACP process exited with code ${code ?? "null"} and signal ${
          signal ?? "null"
        }`
      );
      this.rejectAll(error);
      for (const handler of this.exitHandlers) {
        handler(code, signal);
      }
    });
  }

  request(method: string, params?: unknown, timeoutMs = this.requestTimeoutMs): Promise<unknown> {
    return this.requestHandle(method, params, timeoutMs).promise;
  }

  requestHandle(
    method: string,
    params?: unknown,
    timeoutMs = this.requestTimeoutMs
  ): JsonRpcRequestHandle {
    if (this.disposed) {
      const id = this.nextId;
      return {
        id,
        promise: Promise.reject(new Error("JSON-RPC stream is disposed")),
        cancel: () => false
      };
    }

    const id = this.nextId++;
    const message: JsonRpcRequest = {
      jsonrpc: "2.0",
      id,
      method,
      params
    };

    const promise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`JSON-RPC request timed out: ${method}`));
      }, timeoutMs);

      this.pending.set(id, { method, resolve, reject, timeout });
      this.write(message);
    });
    return {
      id,
      promise,
      cancel: (reason?: string) => this.cancelRequest(id, reason)
    };
  }

  cancelRequest(id: JsonRpcId, reason = "JSON-RPC request cancelled"): boolean {
    const pending = this.pending.get(id);
    if (!pending) {
      return false;
    }

    clearTimeout(pending.timeout);
    this.pending.delete(id);
    pending.reject(new Error(reason));
    return true;
  }

  notify(method: string, params?: unknown): void {
    this.write({ jsonrpc: "2.0", method, params });
  }

  respond(id: JsonRpcId, result: unknown): void {
    this.write({ jsonrpc: "2.0", id, result });
  }

  respondError(id: JsonRpcId, code: number, message: string, data?: unknown): void {
    this.write({
      jsonrpc: "2.0",
      id,
      error: { code, message, data }
    });
  }

  onNotification(handler: NotificationHandler): () => void {
    this.notificationHandlers.add(handler);
    return () => this.notificationHandlers.delete(handler);
  }

  onRequest(handler: RequestHandler): () => void {
    this.requestHandlers.add(handler);
    return () => this.requestHandlers.delete(handler);
  }

  onError(handler: ErrorHandler): () => void {
    this.errorHandlers.add(handler);
    return () => this.errorHandlers.delete(handler);
  }

  onExit(handler: ExitHandler): () => void {
    this.exitHandlers.add(handler);
    return () => this.exitHandlers.delete(handler);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.stdout.close();
    this.stderr.close();
    this.rejectAll(new Error("JSON-RPC stream disposed"));
    this.child.kill("SIGTERM");
  }

  private handleLine(line: string): void {
    if (!line.trim()) {
      return;
    }
    if (Buffer.byteLength(line, "utf8") > this.maxLineBytes) {
      this.emitError(new Error(`JSON-RPC line exceeded maximum size: ${this.maxLineBytes} bytes`));
      return;
    }

    let message: JsonRpcMessage;
    try {
      message = JSON.parse(line) as JsonRpcMessage;
    } catch (error) {
      this.emitError(new Error(`Malformed JSON-RPC line: ${(error as Error).message}`));
      return;
    }

    if ("id" in message && ("result" in message || "error" in message) && !("method" in message)) {
      this.handleResponse(message);
      return;
    }

    if ("method" in message && typeof message.method === "string" && "id" in message) {
      for (const handler of this.requestHandlers) {
        handler(message as JsonRpcRequest);
      }
      return;
    }

    if ("method" in message && typeof message.method === "string") {
      for (const handler of this.notificationHandlers) {
        handler(message as JsonRpcNotification);
      }
      return;
    }

    this.emitError(new Error("Unsupported JSON-RPC message shape"));
  }

  private handleResponse(message: JsonRpcSuccessResponse | JsonRpcErrorResponse): void {
    const pending = this.pending.get(message.id);
    if (!pending) {
      return;
    }

    clearTimeout(pending.timeout);
    this.pending.delete(message.id);

    if ("error" in message) {
      const error = new Error(
        `JSON-RPC request failed for ${pending.method}: ${message.error.message}`
      );
      error.name = String(message.error.code);
      pending.reject(error);
      return;
    }

    pending.resolve(message.result);
  }

  private write(message: JsonRpcMessage): void {
    const line = `${JSON.stringify(message)}\n`;
    if (this.waitingForDrain) {
      this.writeQueue.push(line);
      return;
    }

    this.writeLine(line);
  }

  private writeLine(line: string): void {
    const ready = this.child.stdin.write(line);
    if (ready) {
      return;
    }

    this.waitingForDrain = true;
    this.child.stdin.once?.("drain", () => this.flushWriteQueue());
  }

  private flushWriteQueue(): void {
    this.waitingForDrain = false;
    while (!this.waitingForDrain && this.writeQueue.length > 0) {
      this.writeLine(this.writeQueue.shift() as string);
    }
  }

  private rejectAll(error: Error): void {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(error);
    }
    this.pending.clear();
  }

  private emitError(error: Error): void {
    for (const handler of this.errorHandlers) {
      handler(error);
    }
  }
}
