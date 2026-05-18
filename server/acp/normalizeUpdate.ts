import type {
  AgentMessageChunkEvent,
  AgentScopeEvent,
  AgentThoughtChunkEvent,
  PlanEntry,
  PlanUpdatedEvent,
  RawAcpEvent,
  ToolCallEvent,
  ToolRisk,
  UnsupportedRequestEvent
} from "../../src/lib/events";
import { makeEventId } from "../../src/lib/events";
import { redactSecrets } from "../config";
import type { JsonRpcNotification, JsonRpcRequest } from "./AcpTypes";

export interface NormalizeOptions {
  debugRaw: boolean;
  workspace: string;
}

export function normalizeUpdate(
  message: JsonRpcNotification,
  options: NormalizeOptions
): AgentScopeEvent[] {
  if (!isSessionUpdate(message.method)) {
    return [
      rawEvent("raw_acp_notification", message.method, message.params, options)
    ];
  }

  const params = asRecord(message.params);
  const update = asRecord(params.update ?? params.sessionUpdate ?? params);
  const updateType = String(
    update.type ?? update.kind ?? update.sessionUpdate ?? update.sessionUpdateType ?? "unknown"
  );
  const sessionId = stringOrUndefined(params.sessionId ?? update.sessionId);

  switch (updateType) {
    case "agent_message_chunk":
      return [messageChunk(update, sessionId, options)];
    case "agent_thought_chunk":
      return [thoughtChunk(update, sessionId, options)];
    case "tool_call":
      return [toolCall(update, sessionId, options)];
    case "plan":
      return [planUpdated(update, sessionId, options)];
    default:
      return [rawEvent(`unknown session/update: ${updateType}`, message.method, message, options)];
  }
}

export function normalizeUnsupportedRequest(
  request: JsonRpcRequest,
  options: NormalizeOptions
): UnsupportedRequestEvent {
  const risk = classifyToolRisk(request.method);
  return {
    id: makeEventId("unsupported"),
    type: "unsupported_request",
    timestamp: new Date().toISOString(),
    requestId: request.id,
    method: request.method,
    summary: `Agent requested host method "${request.method}". AgentScope blocks unsupported host requests by default.`,
    workspace: options.workspace,
    risk,
    raw: options.debugRaw ? redactSecrets(request) : undefined
  };
}

export function classifyToolRisk(name: string): ToolRisk {
  const normalized = name.toLowerCase();
  if (/(fetch|http|network|web|url|oauth)/.test(normalized)) {
    return "network";
  }
  if (/(terminal|shell|bash|exec|run|process|spawn|command)/.test(normalized)) {
    return "execute";
  }
  if (/(write|edit|delete|remove|create|stage|commit|apply|move|rename|patch)/.test(normalized)) {
    return "write";
  }
  if (/(read|list|search|find|status|diff|index|open|exists|metadata)/.test(normalized)) {
    return "read";
  }
  return "unknown";
}

function messageChunk(
  update: Record<string, unknown>,
  sessionId: string | undefined,
  options: NormalizeOptions
): AgentMessageChunkEvent {
  return {
    id: makeEventId("message"),
    type: "agent_message_chunk",
    timestamp: new Date().toISOString(),
    sessionId,
    text: extractText(update),
    raw: options.debugRaw ? redactSecrets(update) : undefined
  };
}

function thoughtChunk(
  update: Record<string, unknown>,
  sessionId: string | undefined,
  options: NormalizeOptions
): AgentThoughtChunkEvent {
  return {
    id: makeEventId("thought"),
    type: "agent_thought_chunk",
    timestamp: new Date().toISOString(),
    sessionId,
    text: extractText(update),
    raw: options.debugRaw ? redactSecrets(update) : undefined
  };
}

function toolCall(
  update: Record<string, unknown>,
  sessionId: string | undefined,
  options: NormalizeOptions
): ToolCallEvent {
  const name = String(
    update.name ??
      update.toolName ??
      stringOrUndefined(update.tool) ??
      asRecord(update.tool).name ??
      asRecord(update.call).name ??
      "unknown"
  );
  const args =
    update.arguments ?? update.args ?? update.input ?? asRecord(update.call).arguments;
  const status = String(update.status ?? update.state ?? "unknown");

  return {
    id: makeEventId("tool"),
    type: "tool_call",
    timestamp: new Date().toISOString(),
    sessionId,
    name,
    status,
    arguments: options.debugRaw ? redactSecrets(args) : args,
    risk: classifyToolRisk(name),
    raw: options.debugRaw ? redactSecrets(update) : undefined
  };
}

function planUpdated(
  update: Record<string, unknown>,
  sessionId: string | undefined,
  options: NormalizeOptions
): PlanUpdatedEvent {
  const rawEntries: unknown[] = Array.isArray(update.entries)
    ? update.entries
    : Array.isArray(asRecord(update.plan).entries)
      ? (asRecord(update.plan).entries as unknown[])
      : [];

  const entries: PlanEntry[] = rawEntries.map((entry, index) => {
    if (typeof entry === "string") {
      return { id: String(index), text: entry };
    }

    const record = asRecord(entry);
    return {
      id: String(record.id ?? index),
      text: String(record.text ?? record.content ?? record.title ?? ""),
      status: stringOrUndefined(record.status ?? record.state)
    };
  });

  return {
    id: makeEventId("plan"),
    type: "plan_updated",
    timestamp: new Date().toISOString(),
    sessionId,
    entries,
    raw: options.debugRaw ? redactSecrets(update) : undefined
  };
}

function rawEvent(
  label: string,
  method: string | undefined,
  payload: unknown,
  options: NormalizeOptions
): RawAcpEvent {
  return {
    id: makeEventId("raw"),
    type: "raw_acp_event",
    timestamp: new Date().toISOString(),
    method,
    label,
    payload: options.debugRaw ? redactSecrets(payload) : undefined,
    raw: options.debugRaw ? redactSecrets(payload) : undefined
  };
}

function extractText(update: Record<string, unknown>): string {
  const content = update.content;
  if (typeof update.text === "string") {
    return update.text;
  }
  if (typeof content === "string") {
    return content;
  }
  if (content && typeof content === "object") {
    const record = content as Record<string, unknown>;
    if (typeof record.text === "string") {
      return record.text;
    }
  }
  return "";
}

function isSessionUpdate(method: string): boolean {
  return method === "session/update" || method === "x.ai/session/update";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
