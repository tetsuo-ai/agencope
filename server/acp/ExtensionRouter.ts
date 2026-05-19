import type { GrokExtensionCapability, GrokExtensionCategory, ToolRisk } from "../../src/lib/events";

export interface GrokExtensionRoute {
  method: string;
  namespace: "x.ai" | "unknown";
  category: GrokExtensionCategory;
  risk: ToolRisk;
  supported: false;
  description: string;
  capabilityKey: string;
  knownMethod: boolean;
  allowedMethods: string[];
  requestSchema: string;
  responseSchema: string;
  errorSchema: string;
}

interface RoutePattern {
  category: GrokExtensionCategory;
  risk: ToolRisk;
  description: string;
  capabilityKey: string;
  prefixes: string[];
  methods: string[];
  requestSchema: string;
  responseSchema: string;
  errorSchema: string;
}

export const GROK_EXTENSION_CATEGORIES: GrokExtensionCategory[] = [
  "filesystem",
  "git",
  "git_worktree",
  "search",
  "terminal",
  "code_navigation",
  "session",
  "conversation_history",
  "rewind",
  "compaction",
  "auth",
  "feedback",
  "telemetry",
  "share_session",
  "unknown"
];

const ROUTES: RoutePattern[] = [
  {
    category: "git_worktree",
    risk: "write",
    description: "Git worktree",
    capabilityKey: "gitWorktree",
    prefixes: ["x.ai/git/worktree", "x.ai/worktree"],
    methods: ["x.ai/git/worktree/list", "x.ai/git/worktree/create", "x.ai/git/worktree/remove"],
    requestSchema: "GitWorktreeExtensionRequest",
    responseSchema: "GitWorktreeExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "filesystem",
    risk: "read",
    description: "filesystem",
    capabilityKey: "filesystem",
    prefixes: ["x.ai/fs/", "x.ai/file/", "x.ai/filesystem/"],
    methods: ["x.ai/fs/read_file", "x.ai/fs/write_file", "x.ai/fs/edit_file", "x.ai/fs/delete_file", "x.ai/fs/list"],
    requestSchema: "FilesystemExtensionRequest",
    responseSchema: "FilesystemExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "git",
    risk: "read",
    description: "Git",
    capabilityKey: "git",
    prefixes: ["x.ai/git/"],
    methods: ["x.ai/git/status", "x.ai/git/diff", "x.ai/git/log", "x.ai/git/stage", "x.ai/git/commit"],
    requestSchema: "GitExtensionRequest",
    responseSchema: "GitExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "search",
    risk: "read",
    description: "search",
    capabilityKey: "search",
    prefixes: ["x.ai/search/", "x.ai/grep/", "x.ai/ripgrep/", "x.ai/rg/"],
    methods: ["x.ai/search/grep", "x.ai/search/rg", "x.ai/search/files"],
    requestSchema: "SearchExtensionRequest",
    responseSchema: "SearchExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "terminal",
    risk: "execute",
    description: "terminal",
    capabilityKey: "terminal",
    prefixes: ["x.ai/terminal/", "x.ai/shell/", "x.ai/command/"],
    methods: ["x.ai/terminal/create", "x.ai/terminal/write", "x.ai/terminal/output", "x.ai/terminal/kill"],
    requestSchema: "TerminalExtensionRequest",
    responseSchema: "TerminalExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "code_navigation",
    risk: "read",
    description: "code navigation",
    capabilityKey: "codeNavigation",
    prefixes: ["x.ai/code/", "x.ai/navigation/", "x.ai/lsp/", "x.ai/symbol/"],
    methods: ["x.ai/code/symbols", "x.ai/code/definition", "x.ai/code/references"],
    requestSchema: "CodeNavigationExtensionRequest",
    responseSchema: "CodeNavigationExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "conversation_history",
    risk: "read",
    description: "conversation/history",
    capabilityKey: "conversationHistory",
    prefixes: ["x.ai/conversation/", "x.ai/history/", "x.ai/chat/"],
    methods: ["x.ai/history/list", "x.ai/history/read", "x.ai/conversation/load"],
    requestSchema: "ConversationHistoryExtensionRequest",
    responseSchema: "ConversationHistoryExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "share_session",
    risk: "network",
    description: "share session",
    capabilityKey: "shareSession",
    prefixes: ["x.ai/share/", "x.ai/session/share"],
    methods: ["x.ai/session/share", "x.ai/share/create"],
    requestSchema: "ShareSessionExtensionRequest",
    responseSchema: "ShareSessionExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "rewind",
    risk: "write",
    description: "rewind",
    capabilityKey: "rewind",
    prefixes: ["x.ai/rewind/", "x.ai/session/rewind"],
    methods: ["x.ai/session/rewind", "x.ai/rewind/to_point"],
    requestSchema: "RewindExtensionRequest",
    responseSchema: "RewindExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "compaction",
    risk: "write",
    description: "compaction",
    capabilityKey: "compaction",
    prefixes: ["x.ai/compact/", "x.ai/compaction/", "x.ai/session/compact"],
    methods: ["x.ai/session/compact", "x.ai/compaction/checkpoint"],
    requestSchema: "CompactionExtensionRequest",
    responseSchema: "CompactionExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "session",
    risk: "read",
    description: "session",
    capabilityKey: "session",
    prefixes: ["x.ai/session/"],
    methods: ["x.ai/session/list", "x.ai/session/load", "x.ai/session/info"],
    requestSchema: "SessionExtensionRequest",
    responseSchema: "SessionExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "auth",
    risk: "network",
    description: "auth",
    capabilityKey: "auth",
    prefixes: ["x.ai/auth/", "x.ai/oauth/"],
    methods: ["x.ai/auth/status", "x.ai/auth/oauth_url", "x.ai/oauth/get_url"],
    requestSchema: "AuthExtensionRequest",
    responseSchema: "AuthExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "feedback",
    risk: "network",
    description: "feedback",
    capabilityKey: "feedback",
    prefixes: ["x.ai/feedback/"],
    methods: ["x.ai/feedback/send"],
    requestSchema: "FeedbackExtensionRequest",
    responseSchema: "FeedbackExtensionResponse",
    errorSchema: "GrokExtensionError"
  },
  {
    category: "telemetry",
    risk: "network",
    description: "telemetry",
    capabilityKey: "telemetry",
    prefixes: ["x.ai/telemetry/", "x.ai/status/"],
    methods: ["x.ai/telemetry/status", "x.ai/status/report"],
    requestSchema: "TelemetryExtensionRequest",
    responseSchema: "TelemetryExtensionResponse",
    errorSchema: "GrokExtensionError"
  }
];

export function routeGrokExtensionMethod(method: string): GrokExtensionRoute {
  const normalized = method.toLowerCase();
  if (!normalized.startsWith("x.ai/")) {
    return unknownRoute(method, "unknown", "unknown", "Unknown host method");
  }

  const route = ROUTES.find((candidate) =>
    candidate.prefixes.some((prefix) => normalized.startsWith(prefix))
  );
  if (!route) {
    return unknownRoute(method, "x.ai", "unknown", "Unknown Grok extension");
  }

  return {
    method,
    namespace: "x.ai",
    category: route.category,
    risk: extensionRisk(route.category, normalized, route.risk),
    supported: false,
    description: route.description,
    capabilityKey: route.capabilityKey,
    knownMethod: route.methods.includes(normalized),
    allowedMethods: route.methods,
    requestSchema: route.requestSchema,
    responseSchema: route.responseSchema,
    errorSchema: route.errorSchema
  };
}

export function isDocumentedGrokExtensionCategory(value: unknown): value is GrokExtensionCategory {
  return GROK_EXTENSION_CATEGORIES.includes(String(value) as GrokExtensionCategory);
}

export function documentedGrokExtensionRoutes(): GrokExtensionRoute[] {
  return ROUTES.flatMap((route) => route.methods.map((method) => routeGrokExtensionMethod(method)));
}

export function discoverGrokExtensionCapabilities(
  capabilities: Record<string, unknown>
): GrokExtensionCapability[] {
  return ROUTES.map((route) => ({
    category: route.category,
    capabilityKey: route.capabilityKey,
    supported: capabilitySupported(capabilities, route),
    methods: route.methods,
    requestSchema: route.requestSchema,
    responseSchema: route.responseSchema,
    errorSchema: route.errorSchema
  }));
}

function unknownRoute(
  method: string,
  namespace: GrokExtensionRoute["namespace"],
  category: GrokExtensionCategory,
  description: string
): GrokExtensionRoute {
  return {
    method,
    namespace,
    category,
    risk: "unknown",
    supported: false,
    description,
    capabilityKey: "unknown",
    knownMethod: false,
    allowedMethods: [],
    requestSchema: "UnknownGrokExtensionRequest",
    responseSchema: "UnknownGrokExtensionResponse",
    errorSchema: "GrokExtensionError"
  };
}

function capabilitySupported(capabilities: Record<string, unknown>, route: RoutePattern): boolean {
  const extensions = asRecord(capabilities.extensions);
  const xai = asRecord(capabilities.xai ?? capabilities["x.ai"]);
  return capabilityFlag(capabilities[route.capabilityKey]) ||
    capabilityFlag(extensions[route.capabilityKey]) ||
    capabilityFlag(extensions[route.category]) ||
    capabilityFlag(xai[route.capabilityKey]) ||
    capabilityFlag(xai[route.category]);
}

function capabilityFlag(value: unknown): boolean {
  if (typeof value === "boolean") {
    return value;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return record.supported === true || record.enabled === true;
  }
  return false;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function extensionRisk(
  category: GrokExtensionCategory,
  normalizedMethod: string,
  fallback: ToolRisk
): ToolRisk {
  if (category === "filesystem") {
    return /(write|edit|delete|remove|create|rename|move|patch)/.test(normalizedMethod)
      ? "write"
      : "read";
  }
  if (category === "git") {
    return /(commit|branch|checkout|merge|rebase|reset|tag|apply|stage|add|push|pull)/.test(normalizedMethod)
      ? "write"
      : "read";
  }
  return fallback;
}
