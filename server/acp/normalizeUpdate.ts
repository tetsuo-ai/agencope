import type {
  AgentMessageChunkEvent,
  AgentScopeEventSource,
  AgentScopeEvent,
  AgentThoughtChunkEvent,
  BaseAgentScopeEvent,
  ErrorEvent,
  HookFailureEvent,
  MemoryRuntimeEvent,
  MemoryRuntimeEventKind,
  MemoryRuntimeEventStatus,
  PermissionRequestedEvent,
  PermissionStatus,
  PlanEntry,
  PlanUpdatedEvent,
  RawAcpEvent,
  RuntimeActivityEvent,
  RuntimeActivityKind,
  RuntimeActivityStatus,
  SessionNotificationEvent,
  SessionNotificationKind,
  SessionNotificationSeverity,
  ToolCallAnnotation,
  ToolCallEvent,
  ToolCategory,
  ToolRisk,
  UnsupportedRequestEvent
} from "../../src/lib/events";
import { makeEventId } from "../../src/lib/events";
import {
  normalizePermissionOperation,
  normalizePermissionScopeSupport
} from "../../src/lib/permissionModel";
import { redactSecrets, sanitizeForDisplay } from "../config";
import type { JsonRpcNotification, JsonRpcRequest } from "./AcpTypes";
import { routeGrokExtensionMethod } from "./ExtensionRouter";

export interface NormalizeOptions {
  debugRaw: boolean;
  workspace: string;
}

type AcpEventMetadata = Pick<
  BaseAgentScopeEvent,
  "sequence" | "correlationId" | "parentId" | "targetClientId" | "source"
> & {
  sessionId?: string;
};

export function normalizeUpdate(
  message: JsonRpcNotification,
  options: NormalizeOptions
): AgentScopeEvent[] {
  if (isSessionNotification(message.method)) {
    const params = asRecord(message.params);
    const notification = asRecord(params.notification ?? params.update ?? params);
    const updateType = String(
      notification.type ??
        notification.kind ??
        notification.event ??
        notification.notificationType ??
        "session_notification"
    );
    const sessionId = stringOrUndefined(params.sessionId ?? notification.sessionId);
    const metadata = eventMetadata(params, notification, sessionId, "acp");
    return [sessionNotification(notification, updateType, metadata, options)];
  }

  if (!isSessionUpdate(message.method)) {
    return [
      rawEvent(
        "raw_acp_notification",
        message.method,
        message.params,
        options,
        requestMetadata(message.params, "acp")
      )
    ];
  }

  const params = asRecord(message.params);
  const update = asRecord(params.update ?? params.sessionUpdate ?? params);
  const updateType = String(
    update.type ?? update.kind ?? update.sessionUpdate ?? update.sessionUpdateType ?? "unknown"
  );
  const sessionId = stringOrUndefined(params.sessionId ?? update.sessionId);
  const metadata = eventMetadata(params, update, sessionId, "acp");

  switch (updateType) {
    case "agent_message_chunk":
      return [messageChunk(update, metadata, options)];
    case "agent_thought_chunk":
      return [thoughtChunk(update, metadata, options)];
    case "tool_call":
    case "tool_call_update":
      return [toolCall(update, metadata, options)];
    case "permission_request":
    case "permission_requested":
    case "request_permission":
    case "session_request_permission":
      return [permissionRequested(update, metadata, options)];
    case "error":
    case "agent_error":
    case "session_error":
      return [errorUpdate(update, updateType, metadata, options)];
    case "session_notification":
    case "notification":
    case "available_commands_update":
    case "session_ready":
    case "turn_complete":
    case "approval_required":
    case "task_complete":
    case "diff_review":
    case "retry_state":
    case "auto_compact":
      return [sessionNotification(update, updateType, metadata, options)];
    case "hook_error":
    case "hook_failure":
    case "hook_failed":
      return [hookFailure(update, metadata, options)];
    case "memory_status":
    case "memory_state":
    case "memory_toggle":
    case "memory_enabled":
    case "memory_disabled":
    case "memory_initial_injection":
    case "memory_first_turn_injection":
    case "memory_post_compaction_search":
    case "memory_compaction_search":
    case "memory_flush":
    case "memory_dream":
      return [memoryRuntime(update, updateType, metadata, options)];
    case "file_change":
    case "file_changed":
    case "file_created":
    case "file_updated":
    case "file_deleted":
    case "file_renamed":
    case "diff":
    case "git_diff":
    case "patch":
    case "apply_patch":
    case "terminal_task":
    case "terminal_task_update":
    case "terminal_output":
    case "terminal_status":
    case "terminal_command":
    case "background_task":
    case "background_task_update":
    case "background_output":
    case "monitor":
    case "monitor_event":
    case "monitor_update":
    case "volume_stop":
    case "volume_warning":
    case "loop":
    case "loop_task":
    case "scheduler_task":
    case "scheduler_create":
    case "scheduler_list":
    case "scheduler_delete":
    case "scheduled_task":
    case "mcp_tool":
    case "mcp_tool_call":
    case "mcp_tool_result":
    case "mcp_server_status":
    case "hook_event":
    case "hook_update":
    case "hook_result":
    case "plugin_event":
    case "plugin_update":
    case "plugin_status":
    case "subagent_event":
    case "subagent_update":
    case "subagent_status":
    case "model_change":
    case "model_update":
    case "compaction":
    case "compaction_checkpoint":
    case "rewind":
    case "rewind_point":
    case "share":
    case "share_session":
    case "telemetry":
    case "telemetry_status":
    case "status":
      return [runtimeActivity(update, updateType, metadata, options)];
    case "plan":
      return [planUpdated(update, metadata, options)];
    default:
      return [rawEvent(`unknown session/update: ${updateType}`, message.method, message, options, metadata)];
  }
}

export function normalizeUnsupportedRequest(
  request: JsonRpcRequest,
  options: NormalizeOptions
): UnsupportedRequestEvent {
  const route = routeGrokExtensionMethod(request.method);
  const risk = route.risk === "unknown" ? classifyToolRisk(request.method) : route.risk;
  const metadata = requestMetadata(request.params, "acp");
  return {
    id: makeEventId("unsupported"),
    type: "unsupported_request",
    timestamp: new Date().toISOString(),
    requestId: request.id,
    method: request.method,
    summary: route.namespace === "x.ai"
      ? `Agent requested Grok ${route.description} extension method "${request.method}". AgentScope blocks unsupported host requests by default.`
      : `Agent requested host method "${request.method}". AgentScope blocks unsupported host requests by default.`,
    workspace: options.workspace,
    risk,
    extensionCategory: route.namespace === "x.ai" ? route.category : undefined,
    ...metadata,
    raw: options.debugRaw ? sanitizeForDisplay(request) : undefined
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

export function classifyToolCategory(name: string): ToolCategory {
  const normalized = name.toLowerCase();
  if (/(scheduler|scheduled)/.test(normalized)) {
    return "scheduler";
  }
  if (/(background|monitor|queue|loop)/.test(normalized)) {
    return "background";
  }
  if (/(terminal|shell|bash|exec|run|process|spawn|command)/.test(normalized)) {
    return "terminal";
  }
  if (/(mcp)/.test(normalized)) {
    return "mcp";
  }
  if (/(memory|remember|recall|forget)/.test(normalized)) {
    return "memory";
  }
  if (/(todo|plan)/.test(normalized)) {
    return "todo";
  }
  if (/(task|subagent|agent)/.test(normalized)) {
    return "task";
  }
  if (/(git|commit|branch|diff|status|worktree)/.test(normalized)) {
    return "git";
  }
  if (/(grep|search|find|ripgrep|rg)/.test(normalized)) {
    return "search";
  }
  if (/(fetch|http|network|web|url|oauth|browser)/.test(normalized)) {
    return "web";
  }
  if (/(fs|file|read|write|edit|delete|remove|create|patch|rename|move|list|open|exists)/.test(normalized)) {
    return "filesystem";
  }
  return "unknown";
}

const ANSI_ESCAPE_PATTERN =
  /[\u001B\u009B][[\]()#;?]*(?:(?:(?:[a-zA-Z\d]*(?:;[a-zA-Z\d]*)*)?\u0007)|(?:(?:\d{1,4}(?:;\d{0,4})*)?[\dA-PR-TZcf-nq-uy=><~]))/g;
const DISPLAY_CONTROL_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const LONG_OUTPUT_LINE_CHARS = 2_000;

function messageChunk(
  update: Record<string, unknown>,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): AgentMessageChunkEvent {
  return {
    id: makeEventId("message"),
    type: "agent_message_chunk",
    timestamp: new Date().toISOString(),
    ...metadata,
    text: redactEventText(extractText(update)),
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function thoughtChunk(
  update: Record<string, unknown>,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): AgentThoughtChunkEvent {
  return {
    id: makeEventId("thought"),
    type: "agent_thought_chunk",
    timestamp: new Date().toISOString(),
    ...metadata,
    text: redactEventText(extractText(update)),
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function toolCall(
  update: Record<string, unknown>,
  metadata: AcpEventMetadata,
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
  const output = update.output ?? update.result ?? update.stdout ?? update.stderr ?? asRecord(update.call).output;
  const category = classifyToolCategory(name);
  const annotations = extractToolAnnotations(update);

  return {
    id: makeEventId("tool"),
    type: "tool_call",
    timestamp: new Date().toISOString(),
    ...metadata,
    name: redactEventText(name),
    status: redactEventText(status),
    arguments: sanitizeForDisplay(args),
    risk: classifyToolRisk(name),
    category,
    taskId: extractTaskId(update, args, category),
    output: output === undefined ? undefined : sanitizeForDisplay(sanitizeToolOutput(output)),
    annotations: annotations.length > 0 ? annotations : undefined,
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function permissionRequested(
  update: Record<string, unknown>,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): PermissionRequestedEvent {
  const request = asRecord(update.request);
  const permission = asRecord(update.permission);
  const method = redactEventText(String(
    update.method ??
      update.toolName ??
      update.tool ??
      request.method ??
      request.toolName ??
      request.tool ??
      permission.method ??
      permission.toolName ??
      permission.tool ??
      "unknown"
  ));
  const reason = redactEventTextOrUndefined(
    update.reason ??
      request.reason ??
      permission.reason
  );
  const explicitSummary = stringOrUndefined(
    update.summary ??
      update.message ??
      update.text ??
      request.summary ??
      request.message ??
      permission.summary ??
      permission.message
  );
  const scopeSupport = normalizePermissionScopeSupport(
    update.scopeSupport ??
      update.supportedScopes ??
      update.scopes ??
      request.scopeSupport ??
      request.supportedScopes ??
      request.scopes ??
      permission.scopeSupport ??
      permission.supportedScopes ??
      permission.scopes
  );
  const operation = normalizePermissionOperation(
    update.operation ?? request.operation ?? permission.operation,
    method
  );

  return {
    id: makeEventId("permission"),
    type: "permission_requested",
    timestamp: new Date().toISOString(),
    ...metadata,
    requestId: requestIdOrNull(
      update.requestId ??
        update.request_id ??
        update.id ??
        request.requestId ??
        request.id ??
        permission.requestId ??
        permission.id
    ),
    method,
    status: permissionStatus(update.status ?? update.state ?? request.status ?? permission.status),
    operation,
    scopeSupport,
    summary: redactEventText(
      explicitSummary ?? `Grok requested permission for ${method}. Review before choosing approve or deny.`
    ),
    workspace: options.workspace,
    risk: classifyToolRisk(method),
    reason,
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function errorUpdate(
  update: Record<string, unknown>,
  updateType: string,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): ErrorEvent {
  const error = asRecord(update.error);
  const message = stringOrUndefined(
    update.message ??
      update.summary ??
      update.text ??
      error.message ??
      error.summary
  ) ?? "Grok reported an ACP session error.";
  const code = stringOrUndefined(
    update.code ??
      update.errorCode ??
      update.error_code ??
      error.code
  ) ?? updateType.toUpperCase();

  return {
    id: makeEventId("error"),
    type: "error",
    timestamp: new Date().toISOString(),
    ...metadata,
    message: redactEventText(message),
    code: redactEventText(code),
    recoverable: isRecoverableError(update, error),
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function sessionNotification(
  update: Record<string, unknown>,
  updateType: string,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): SessionNotificationEvent {
  const kind = sessionNotificationKind(updateType, update);
  const severity = sessionNotificationSeverity(update, kind);
  const summary = sessionNotificationSummary(kind, update);
  const details = sessionNotificationDetails(kind, update);

  return {
    id: makeEventId("session-notification"),
    type: "session_notification",
    timestamp: new Date().toISOString(),
    ...metadata,
    kind,
    severity,
    summary,
    details,
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function extractToolAnnotations(update: Record<string, unknown>): ToolCallAnnotation[] {
  const values = [
    ...annotationValues(update.hookAnnotations, "hook"),
    ...annotationValues(update.hook_annotations, "hook"),
    ...annotationValues(update.annotations, "hook"),
    ...annotationValues(asRecord(update.call).annotations, "hook")
  ];
  return values.slice(0, 12);
}

function annotationValues(value: unknown, fallbackSource: ToolCallAnnotation["source"]): ToolCallAnnotation[] {
  const values = Array.isArray(value) ? value : value === undefined ? [] : [value];
  return values.flatMap((entry) => {
    const annotation = annotationFromUnknown(entry, fallbackSource);
    return annotation ? [annotation] : [];
  });
}

function annotationFromUnknown(
  value: unknown,
  fallbackSource: ToolCallAnnotation["source"]
): ToolCallAnnotation | null {
  if (typeof value === "string") {
    const label = annotationText(value);
    return label ? { source: fallbackSource, label } : null;
  }

  const record = asRecord(value);
  if (Object.keys(record).length === 0) {
    return null;
  }

  const source = annotationSource(record.source ?? record.kind ?? record.type, fallbackSource);
  const label = annotationText(
    record.label ??
      record.title ??
      record.name ??
      record.hookName ??
      record.hook ??
      record.message ??
      record.text ??
      source
  );
  if (!label) {
    return null;
  }

  const status = annotationText(record.status ?? record.decision ?? record.result ?? record.outcome);
  const output = annotationText(record.output ?? record.stdout ?? record.stderr);

  return {
    source,
    label,
    status,
    output
  };
}

function annotationSource(
  value: unknown,
  fallbackSource: ToolCallAnnotation["source"]
): ToolCallAnnotation["source"] {
  const source = stringOrUndefined(value)?.toLowerCase();
  if (!source) {
    return fallbackSource;
  }
  if (source.includes("hook")) {
    return "hook";
  }
  if (source.includes("plugin")) {
    return "plugin";
  }
  if (source.includes("agent")) {
    return "agent";
  }
  return "unknown";
}

function annotationText(value: unknown): string | undefined {
  const text = stringOrUndefined(value);
  if (!text) {
    return undefined;
  }
  return redactEventText(sanitizeToolOutputText(text));
}

function hookFailure(
  update: Record<string, unknown>,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): HookFailureEvent {
  const hookName = stringOrUndefined(
    update.hookName ??
      update.hook ??
      update.name ??
      asRecord(update.hook).name
  );
  const hookEvent = stringOrUndefined(
    update.hookEvent ??
      update.hook_event ??
      update.event ??
      update.eventName
  );
  const message = stringOrUndefined(
    update.message ??
      update.error ??
      update.reason ??
      update.stderr ??
      update.stdout
  );
  const output = update.output ?? update.result ?? update.stdout ?? update.stderr;
  const label = hookName ?? hookEvent ?? "Hook";
  const summary = redactEventText(`${label} failed open${message ? `: ${message}` : "."}`);

  return {
    id: makeEventId("hook"),
    type: "hook_failure",
    timestamp: new Date().toISOString(),
    ...metadata,
    hookName: hookName ? redactEventText(hookName) : undefined,
    hookEvent: hookEvent ? redactEventText(hookEvent) : undefined,
    status: "fail-open",
    summary,
    failOpen: true,
    output: output === undefined ? undefined : sanitizeForDisplay(sanitizeToolOutput(output)),
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function memoryRuntime(
  update: Record<string, unknown>,
  updateType: string,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): MemoryRuntimeEvent {
  const kind = memoryRuntimeKind(updateType, update);
  const status = memoryRuntimeStatus(update, updateType, kind);
  const path = redactEventTextOrUndefined(
    update.path ??
      update.outputPath ??
      update.output_path ??
      update.file ??
      update.filePath ??
      update.file_path ??
      asRecord(update.output).path ??
      asRecord(update.result).path
  );
  const resultCount = numberOrUndefined(
    update.resultCount ??
      update.result_count ??
      update.matches ??
      update.matchCount ??
      update.match_count ??
      asRecord(update.result).count
  );
  const explicitSummary = stringOrUndefined(
    update.summary ??
      update.message ??
      update.notification ??
      update.text
  );

  return {
    id: makeEventId("memory"),
    type: "memory_runtime",
    timestamp: new Date().toISOString(),
    ...metadata,
    kind,
    status,
    summary: redactEventText(explicitSummary ?? memoryRuntimeSummary(kind, status, path, resultCount)),
    path,
    resultCount,
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function runtimeActivity(
  update: Record<string, unknown>,
  updateType: string,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): RuntimeActivityEvent {
  const kind = runtimeActivityKind(updateType, update);
  const label = runtimeActivityLabel(kind, update);
  const status = runtimeActivityStatus(update);
  const target = runtimeActivityTarget(update);
  const details = runtimeActivityDetails(update);
  const summary = runtimeActivitySummary(update, label, status, target);

  return {
    id: makeEventId("runtime"),
    type: "runtime_activity",
    timestamp: new Date().toISOString(),
    ...metadata,
    kind,
    status,
    label,
    summary,
    target,
    risk: runtimeActivityRisk(kind, label, target),
    taskId: runtimeActivityTaskId(update),
    details,
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function memoryRuntimeKind(
  updateType: string,
  update: Record<string, unknown>
): MemoryRuntimeEventKind {
  const value = `${updateType} ${String(update.action ?? update.command ?? "")}`.toLowerCase();
  if (value.includes("initial") || value.includes("first_turn")) {
    return "first_turn_injection";
  }
  if (value.includes("compaction") || value.includes("compact")) {
    return "post_compaction_search";
  }
  if (value.includes("flush")) {
    return "flush";
  }
  if (value.includes("dream")) {
    return "dream";
  }
  return "status";
}

function memoryRuntimeStatus(
  update: Record<string, unknown>,
  updateType: string,
  kind: MemoryRuntimeEventKind
): MemoryRuntimeEventStatus {
  const enabled = booleanOrUndefined(update.enabled);
  if (enabled === true) {
    return "enabled";
  }
  if (enabled === false) {
    return "disabled";
  }

  const typeValue = updateType.toLowerCase();
  if (typeValue.includes("enabled")) {
    return "enabled";
  }
  if (typeValue.includes("disabled")) {
    return "disabled";
  }

  const value = String(update.status ?? update.state ?? update.outcome ?? "").toLowerCase();
  if (["enabled", "on", "active"].includes(value)) {
    return "enabled";
  }
  if (["disabled", "off", "inactive"].includes(value)) {
    return "disabled";
  }
  if (["running", "started", "pending"].includes(value)) {
    return "running";
  }
  if (["completed", "complete", "done", "success"].includes(value)) {
    return kind === "flush" || kind === "dream" ? "saved" : "completed";
  }
  if (["saved", "written"].includes(value)) {
    return "saved";
  }
  if (["failed", "error"].includes(value)) {
    return "failed";
  }
  if (["skipped", "skip"].includes(value)) {
    return "skipped";
  }
  if (kind === "flush" || kind === "dream") {
    return "saved";
  }
  return "unknown";
}

function memoryRuntimeSummary(
  kind: MemoryRuntimeEventKind,
  status: MemoryRuntimeEventStatus,
  path: string | undefined,
  resultCount: number | undefined
): string {
  const pathSuffix = path ? ` -> ${path}` : "";
  const resultSuffix = resultCount === undefined ? "" : ` (${resultCount} results)`;
  switch (kind) {
    case "status":
      return `Memory runtime is ${status}.`;
    case "first_turn_injection":
      return `First-turn memory injection ${status}${resultSuffix}.`;
    case "post_compaction_search":
      return `Post-compaction memory search ${status}${resultSuffix}.`;
    case "flush":
      return `Memory saved by /flush${pathSuffix}.`;
    case "dream":
      return `Memory consolidated by /dream${pathSuffix}.`;
  }
}

function runtimeActivityKind(
  updateType: string,
  update: Record<string, unknown>
): RuntimeActivityKind {
  const value = [
    updateType,
    update.kind,
    update.type,
    update.event,
    update.eventType,
    update.category,
    update.action,
    update.method,
    update.name,
    update.toolName
  ].map((entry) => String(entry ?? "").toLowerCase()).join(" ");

  if (
    value.includes("volume_stop") ||
    value.includes("volume stop") ||
    value.includes("volume_warning") ||
    value.includes("volume-warning") ||
    value.includes("volume warning")
  ) {
    return "volume_stop";
  }
  if (value.includes("monitor")) {
    return "monitor";
  }
  if (value.includes("loop")) {
    return "loop";
  }
  if (value.includes("scheduler") || value.includes("scheduled")) {
    return "scheduler";
  }
  if (value.includes("file") || value.includes("rename") || value.includes("create") || value.includes("delete")) {
    return "file_change";
  }
  if (value.includes("diff") || value.includes("patch")) {
    return "diff";
  }
  if (value.includes("terminal") || value.includes("shell") || value.includes("command")) {
    return "terminal_task";
  }
  if (value.includes("background")) {
    return "background_task";
  }
  if (value.includes("mcp")) {
    return "mcp_tool";
  }
  if (value.includes("hook")) {
    return "hook";
  }
  if (value.includes("plugin")) {
    return "plugin";
  }
  if (value.includes("subagent") || value.includes("child agent") || value.includes("agent_task")) {
    return "subagent";
  }
  if (value.includes("model")) {
    return "model_change";
  }
  if (value.includes("compact")) {
    return "compaction";
  }
  if (value.includes("rewind")) {
    return "rewind";
  }
  if (value.includes("share")) {
    return "sharing";
  }
  return "telemetry_status";
}

function runtimeActivityStatus(update: Record<string, unknown>): RuntimeActivityStatus {
  const value = String(update.status ?? update.state ?? update.phase ?? update.outcome ?? "").toLowerCase();
  if (["pending", "queued", "created", "requested", "waiting", "scheduled"].includes(value)) {
    return "pending";
  }
  if (["running", "started", "in_progress", "active", "streaming"].includes(value)) {
    return "running";
  }
  if (["completed", "complete", "done", "success", "succeeded", "ready"].includes(value)) {
    return "completed";
  }
  if (["failed", "error", "errored", "crashed", "fatal", "timeout", "timed_out"].includes(value)) {
    return "failed";
  }
  if (["cancelled", "canceled", "aborted", "stopped"].includes(value)) {
    return "cancelled";
  }
  if (["blocked", "denied", "rejected", "unsupported"].includes(value)) {
    return "blocked";
  }
  return "unknown";
}

function runtimeActivityLabel(kind: RuntimeActivityKind, update: Record<string, unknown>): string {
  const label = stringOrUndefined(
    update.label ??
      update.title ??
      update.name ??
      update.method ??
      update.toolName ??
      update.command ??
      update.action
  ) ?? runtimeActivityDefaultLabel(kind);
  return redactEventText(label);
}

function runtimeActivityDefaultLabel(kind: RuntimeActivityKind): string {
  switch (kind) {
    case "file_change":
      return "File change";
    case "diff":
      return "Diff";
    case "terminal_task":
      return "Terminal task";
    case "background_task":
      return "Background task";
    case "monitor":
      return "Monitor event";
    case "volume_stop":
      return "Volume-stop warning";
    case "loop":
      return "/loop task";
    case "scheduler":
      return "Scheduler task";
    case "mcp_tool":
      return "MCP tool";
    case "hook":
      return "Hook event";
    case "plugin":
      return "Plugin event";
    case "subagent":
      return "Subagent event";
    case "model_change":
      return "Model change";
    case "compaction":
      return "Compaction";
    case "rewind":
      return "Rewind";
    case "sharing":
      return "Share session";
    case "telemetry_status":
      return "Telemetry status";
  }
}

function runtimeActivityTarget(update: Record<string, unknown>): string | undefined {
  return redactEventTextOrUndefined(
    update.target ??
      update.path ??
      update.file ??
      update.filePath ??
      update.file_path ??
      update.model ??
      update.modelId ??
      update.model_id ??
      update.command ??
      update.taskId ??
      update.task_id ??
      update.monitorId ??
      update.monitor_id ??
      update.schedulerId ??
      update.scheduler_id ??
      update.loopId ??
      update.loop_id ??
      update.sessionId ??
      update.url
  );
}

function runtimeActivityTaskId(update: Record<string, unknown>): string | undefined {
  return stringOrUndefined(
    update.taskId ??
      update.task_id ??
      update.jobId ??
      update.job_id ??
      update.backgroundTaskId ??
      update.background_task_id ??
      update.monitorId ??
      update.monitor_id ??
      update.schedulerId ??
      update.scheduler_id ??
      update.loopId ??
      update.loop_id ??
      update.terminalId ??
      update.terminal_id ??
      update.subagentId ??
      update.subagent_id
  );
}

function runtimeActivityDetails(update: Record<string, unknown>): unknown {
  const details = update.details ??
    update.data ??
    update.payload ??
    update.result ??
    update.output ??
    update.changes ??
    update.files ??
    update.diff;
  return details === undefined ? undefined : sanitizeForDisplay(details);
}

function runtimeActivitySummary(
  update: Record<string, unknown>,
  label: string,
  status: RuntimeActivityStatus,
  target: string | undefined
): string {
  const explicitSummary = stringOrUndefined(update.summary ?? update.message ?? update.text ?? update.content);
  if (explicitSummary) {
    return redactEventText(explicitSummary);
  }
  const targetSuffix = target ? ` for ${target}` : "";
  return redactEventText(`${label} ${status}${targetSuffix}.`);
}

function runtimeActivityRisk(
  kind: RuntimeActivityKind,
  label: string,
  target: string | undefined
): ToolRisk {
  const explicitRisk = classifyToolRisk(`${label} ${target ?? ""}`);
  if (explicitRisk !== "unknown") {
    return explicitRisk;
  }
  switch (kind) {
    case "file_change":
    case "diff":
    case "compaction":
    case "rewind":
      return "write";
    case "terminal_task":
    case "background_task":
    case "monitor":
    case "volume_stop":
    case "loop":
    case "scheduler":
    case "hook":
    case "plugin":
    case "subagent":
      return "execute";
    case "sharing":
    case "telemetry_status":
      return "network";
    case "mcp_tool":
    case "model_change":
      return "unknown";
  }
}

function permissionStatus(value: unknown): PermissionStatus {
  const normalized = stringOrUndefined(value)?.toLowerCase();
  if (
    normalized === "pending" ||
    normalized === "blocked" ||
    normalized === "approved" ||
    normalized === "denied" ||
    normalized === "expired" ||
    normalized === "unsupported"
  ) {
    return normalized;
  }
  return "pending";
}

function requestIdOrNull(value: unknown): string | number | null {
  return typeof value === "string" || typeof value === "number" ? value : null;
}

function isRecoverableError(
  update: Record<string, unknown>,
  error: Record<string, unknown>
): boolean {
  const recoverable = booleanOrUndefined(update.recoverable ?? error.recoverable);
  if (recoverable !== undefined) {
    return recoverable;
  }
  const fatal = booleanOrUndefined(update.fatal ?? error.fatal);
  if (fatal !== undefined) {
    return !fatal;
  }
  const severity = String(update.severity ?? update.level ?? error.severity ?? error.level ?? "").toLowerCase();
  return !["fatal", "panic", "crash", "crashed"].includes(severity);
}

function sessionNotificationKind(
  updateType: string,
  update: Record<string, unknown>
): SessionNotificationKind {
  const value = [
    updateType,
    update.kind,
    update.type,
    update.event,
    update.eventType,
    update.notificationType,
    update.category
  ].map((entry) => String(entry ?? "").toLowerCase()).join(" ");

  if (value.includes("available_commands")) {
    return "available_commands";
  }
  if (value.includes("approval_required") || value.includes("approval required")) {
    return "approval_required";
  }
  if (value.includes("turn_complete") || value.includes("turn complete")) {
    return "turn_complete";
  }
  if (value.includes("task_complete") || value.includes("task complete")) {
    return "task_complete";
  }
  if (value.includes("agent_error") || value.includes("agent error")) {
    return "agent_error";
  }
  if (value.includes("diff")) {
    return "diff_review";
  }
  if (value.includes("retry")) {
    return "retry_state";
  }
  if (value.includes("compact")) {
    return "auto_compact";
  }
  if (value.includes("session_ready") || value.includes("session ready")) {
    return "session_ready";
  }
  if (value.includes("notification")) {
    return "notification";
  }
  return "unknown";
}

function sessionNotificationSeverity(
  update: Record<string, unknown>,
  kind: SessionNotificationKind
): SessionNotificationSeverity {
  const value = String(update.severity ?? update.level ?? update.status ?? update.state ?? kind).toLowerCase();
  if (value.includes("error") || value.includes("fatal") || value.includes("failed")) {
    return "error";
  }
  if (value.includes("warn") || value.includes("approval") || value.includes("required")) {
    return "warning";
  }
  if (kind === "approval_required") {
    return "warning";
  }
  if (kind === "agent_error") {
    return "error";
  }
  return "info";
}

function sessionNotificationSummary(
  kind: SessionNotificationKind,
  update: Record<string, unknown>
): string {
  const title = stringOrUndefined(update.title ?? update.name ?? update.heading);
  const message = stringOrUndefined(update.summary ?? update.message ?? update.text ?? update.content);
  if (title && message && title !== message) {
    return redactEventText(`${title}: ${message}`);
  }
  if (message) {
    return redactEventText(message);
  }
  if (title) {
    return redactEventText(title);
  }
  if (kind === "available_commands") {
    const count = availableCommandCount(update);
    return count === 1
      ? "1 available command updated."
      : `${count} available commands updated.`;
  }
  switch (kind) {
    case "session_ready":
      return "Session is ready.";
    case "turn_complete":
      return "Turn completed.";
    case "approval_required":
      return "Approval is required.";
    case "task_complete":
      return "Task completed.";
    case "agent_error":
      return "Agent reported an error.";
    case "diff_review":
      return "Diff review state changed.";
    case "retry_state":
      return "Retry state changed.";
    case "auto_compact":
      return "Auto-compaction state changed.";
    case "notification":
      return "Session notification received.";
    case "unknown":
      return "Session notification received.";
  }
}

function sessionNotificationDetails(
  kind: SessionNotificationKind,
  update: Record<string, unknown>
): unknown {
  const explicitDetails = update.details ?? update.data ?? update.payload;
  if (explicitDetails !== undefined) {
    return sanitizeForDisplay(explicitDetails);
  }
  if (kind === "available_commands") {
    return sanitizeForDisplay({ commandCount: availableCommandCount(update) });
  }
  return undefined;
}

function availableCommandCount(update: Record<string, unknown>): number {
  const commands = update.availableCommands ?? update.available_commands ?? update.commands;
  return Array.isArray(commands) ? commands.length : 0;
}

function sanitizeToolOutput(value: unknown): unknown {
  if (typeof value === "string") {
    return sanitizeToolOutputText(value);
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeToolOutput);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [key, sanitizeToolOutput(nested)])
    );
  }
  return value;
}

function sanitizeToolOutputText(value: string): string {
  const withoutAnsi = value.replace(ANSI_ESCAPE_PATTERN, "");
  if (isBinaryLookingText(withoutAnsi)) {
    return "[binary-looking output redacted]";
  }
  return truncateLongOutputLines(withoutAnsi.replace(DISPLAY_CONTROL_PATTERN, ""));
}

function isBinaryLookingText(value: string): boolean {
  return value.includes("\u0000");
}

function truncateLongOutputLines(value: string): string {
  return value
    .split(/\r?\n/)
    .map((line) => line.length > LONG_OUTPUT_LINE_CHARS
      ? `${line.slice(0, LONG_OUTPUT_LINE_CHARS)} ... [line truncated]`
      : line)
    .join("\n");
}

function extractTaskId(
  update: Record<string, unknown>,
  args: unknown,
  category: ToolCategory
): string | undefined {
  if (!["background", "scheduler", "terminal", "task"].includes(category)) {
    return undefined;
  }
  const argRecord = asRecord(args);
  return stringOrUndefined(
    update.taskId ??
      update.task_id ??
      update.backgroundTaskId ??
      update.schedulerId ??
      argRecord.taskId ??
      argRecord.task_id ??
      argRecord.id
  );
}

function planUpdated(
  update: Record<string, unknown>,
  metadata: AcpEventMetadata,
  options: NormalizeOptions
): PlanUpdatedEvent {
  const rawEntries: unknown[] = Array.isArray(update.entries)
    ? update.entries
    : Array.isArray(asRecord(update.plan).entries)
      ? (asRecord(update.plan).entries as unknown[])
      : [];

  const entries: PlanEntry[] = rawEntries.map((entry, index) => {
    if (typeof entry === "string") {
      return { id: String(index), text: redactEventText(entry) };
    }

    const record = asRecord(entry);
    return {
      id: String(record.id ?? index),
      text: redactEventText(String(record.text ?? record.content ?? record.title ?? "")),
      status: redactEventTextOrUndefined(record.status ?? record.state)
    };
  });

  return {
    id: makeEventId("plan"),
    type: "plan_updated",
    timestamp: new Date().toISOString(),
    ...metadata,
    entries,
    raw: options.debugRaw ? sanitizeForDisplay(update) : undefined
  };
}

function rawEvent(
  label: string,
  method: string | undefined,
  payload: unknown,
  options: NormalizeOptions,
  metadata: Pick<
    BaseAgentScopeEvent,
    "sequence" | "correlationId" | "parentId" | "targetClientId" | "source"
  > & { sessionId?: string } = { source: "acp" }
): RawAcpEvent {
  const { sequence, correlationId, parentId, targetClientId, source, sessionId } = metadata;
  return {
    id: makeEventId("raw"),
    type: "raw_acp_event",
    timestamp: new Date().toISOString(),
    sessionId,
    method,
    label,
    sequence,
    correlationId,
    parentId,
    targetClientId,
    source,
    payload: options.debugRaw ? sanitizeForDisplay(payload) : undefined,
    raw: options.debugRaw ? sanitizeForDisplay(payload) : undefined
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

function redactEventText(value: string): string {
  return redactSecrets(value);
}

function redactEventTextOrUndefined(value: unknown): string | undefined {
  const text = stringOrUndefined(value);
  return text ? redactEventText(text) : undefined;
}

function isSessionUpdate(method: string): boolean {
  return method === "session/update" || method === "x.ai/session/update";
}

function isSessionNotification(method: string): boolean {
  return method === "x.ai/session_notification";
}

function eventMetadata(
  params: Record<string, unknown>,
  update: Record<string, unknown>,
  sessionId: string | undefined,
  source: AgentScopeEventSource
): AcpEventMetadata {
  const paramsMeta = asRecord(params._meta);
  const updateMeta = asRecord(update._meta);
  return {
    sessionId,
    sequence: numberOrUndefined(update.sequence ?? params.sequence ?? updateMeta.sequence ?? paramsMeta.sequence),
    correlationId: stringOrUndefined(
      update.correlationId ?? params.correlationId ?? updateMeta.correlationId ?? paramsMeta.correlationId
    ),
    parentId: stringOrUndefined(update.parentId ?? params.parentId ?? updateMeta.parentId ?? paramsMeta.parentId),
    targetClientId: stringOrUndefined(
      update.targetClientId ?? params.targetClientId ?? updateMeta.targetClientId ?? paramsMeta.targetClientId
    ),
    source
  };
}

function requestMetadata(
  params: unknown,
  source: AgentScopeEventSource
): Pick<BaseAgentScopeEvent, "correlationId" | "parentId" | "targetClientId" | "source"> {
  const requestParams = asRecord(params);
  const meta = asRecord(requestParams._meta);
  return {
    correlationId: stringOrUndefined(requestParams.correlationId ?? meta.correlationId),
    parentId: stringOrUndefined(requestParams.parentId ?? meta.parentId),
    targetClientId: stringOrUndefined(requestParams.targetClientId ?? meta.targetClientId),
    source
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberOrUndefined(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function booleanOrUndefined(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}
