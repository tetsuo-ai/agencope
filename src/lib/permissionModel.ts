import type {
  PermissionDecisionScope,
  PermissionOperation,
  PermissionScopeSupport
} from "./events";

export const PERMISSION_OPERATIONS: PermissionOperation[] = [
  "read",
  "write",
  "execute",
  "network",
  "mcp",
  "terminal",
  "filesystem",
  "git",
  "worktree",
  "memory",
  "hook",
  "plugin",
  "unknown"
];

export const PERMISSION_DECISION_SCOPES: PermissionDecisionScope[] = [
  "one-time",
  "session",
  "workspace",
  "time-bounded"
];

export const SCOPED_PERMISSION_UNSUPPORTED_REASON =
  "Current ACP permission bridge only supports one-time approve or deny decisions.";

export const UNSUPPORTED_PERMISSION_REQUEST_REASON =
  "Unsupported permission request blocked by AgentScope fail-closed policy.";

export function classifyPermissionOperation(value: string): PermissionOperation {
  const normalized = value.toLowerCase();
  if (/(mcp|modelcontextprotocol)/.test(normalized)) {
    return "mcp";
  }
  if (/(terminal|shell|bash|exec|run|process|spawn|command)/.test(normalized)) {
    return "terminal";
  }
  if (/(worktree)/.test(normalized)) {
    return "worktree";
  }
  if (/(git|commit|branch|diff|status|stage|checkout|merge|rebase)/.test(normalized)) {
    return "git";
  }
  if (/(memory|remember|recall|forget|dream)/.test(normalized)) {
    return "memory";
  }
  if (/(hook|pretooluse|posttooluse|notification|stop)/.test(normalized)) {
    return "hook";
  }
  if (/(plugin|marketplace)/.test(normalized)) {
    return "plugin";
  }
  if (/(fs|file|filesystem|path|directory|read_file|write_file|edit_file|delete_file)/.test(normalized)) {
    return "filesystem";
  }
  if (/(fetch|http|network|web|url|oauth|browser)/.test(normalized)) {
    return "network";
  }
  if (/(write|edit|delete|remove|create|stage|commit|apply|move|rename|patch)/.test(normalized)) {
    return "write";
  }
  if (/(execute|exec|run|spawn|command|shell|bash)/.test(normalized)) {
    return "execute";
  }
  if (/(read|list|search|find|grep|rg|status|diff|index|open|exists|metadata)/.test(normalized)) {
    return "read";
  }
  return "unknown";
}

export function normalizePermissionOperation(
  value: unknown,
  fallbackText: string
): PermissionOperation {
  return typeof value === "string" && isPermissionOperation(value)
    ? value
    : classifyPermissionOperation(fallbackText);
}

export function oneTimePermissionScopeSupport(): PermissionScopeSupport[] {
  return PERMISSION_DECISION_SCOPES.map((scope) => ({
    scope,
    supported: scope === "one-time",
    reason: scope === "one-time"
      ? undefined
      : SCOPED_PERMISSION_UNSUPPORTED_REASON
  }));
}

export function unsupportedPermissionScopeSupport(): PermissionScopeSupport[] {
  return PERMISSION_DECISION_SCOPES.map((scope) => ({
    scope,
    supported: false,
    reason: UNSUPPORTED_PERMISSION_REQUEST_REASON
  }));
}

export function normalizePermissionScopeSupport(value: unknown): PermissionScopeSupport[] {
  if (!Array.isArray(value) || value.length === 0) {
    return oneTimePermissionScopeSupport();
  }

  const explicit = new Map<PermissionDecisionScope, PermissionScopeSupport>();
  for (const entry of value) {
    if (typeof entry === "string" && isPermissionDecisionScope(entry)) {
      explicit.set(entry, { scope: entry, supported: true });
      continue;
    }
    if (
      entry &&
      typeof entry === "object" &&
      "scope" in entry &&
      isPermissionDecisionScope(entry.scope)
    ) {
      explicit.set(entry.scope, {
        scope: entry.scope,
        supported: "supported" in entry ? entry.supported === true : true,
        reason: "reason" in entry && typeof entry.reason === "string"
          ? entry.reason
          : undefined
      });
    }
  }

  return PERMISSION_DECISION_SCOPES.map((scope) =>
    explicit.get(scope) ?? {
      scope,
      supported: false,
      reason: SCOPED_PERMISSION_UNSUPPORTED_REASON
    }
  );
}

export function isPermissionOperation(value: string): value is PermissionOperation {
  return PERMISSION_OPERATIONS.includes(value as PermissionOperation);
}

export function isPermissionDecisionScope(value: unknown): value is PermissionDecisionScope {
  return PERMISSION_DECISION_SCOPES.includes(String(value) as PermissionDecisionScope);
}
