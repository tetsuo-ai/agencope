import type { GrokExtensionCategory, ToolRisk } from "../../src/lib/events";

export interface GrokExtensionRoute {
  method: string;
  namespace: "x.ai" | "unknown";
  category: GrokExtensionCategory;
  risk: ToolRisk;
  supported: false;
  description: string;
}

interface RoutePattern {
  category: GrokExtensionCategory;
  risk: ToolRisk;
  description: string;
  prefixes: string[];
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
    prefixes: ["x.ai/git/worktree", "x.ai/worktree"]
  },
  {
    category: "filesystem",
    risk: "read",
    description: "filesystem",
    prefixes: ["x.ai/fs/", "x.ai/file/", "x.ai/filesystem/"]
  },
  {
    category: "git",
    risk: "read",
    description: "Git",
    prefixes: ["x.ai/git/"]
  },
  {
    category: "search",
    risk: "read",
    description: "search",
    prefixes: ["x.ai/search/", "x.ai/grep/", "x.ai/ripgrep/", "x.ai/rg/"]
  },
  {
    category: "terminal",
    risk: "execute",
    description: "terminal",
    prefixes: ["x.ai/terminal/", "x.ai/shell/", "x.ai/command/"]
  },
  {
    category: "code_navigation",
    risk: "read",
    description: "code navigation",
    prefixes: ["x.ai/code/", "x.ai/navigation/", "x.ai/lsp/", "x.ai/symbol/"]
  },
  {
    category: "conversation_history",
    risk: "read",
    description: "conversation/history",
    prefixes: ["x.ai/conversation/", "x.ai/history/", "x.ai/chat/"]
  },
  {
    category: "share_session",
    risk: "network",
    description: "share session",
    prefixes: ["x.ai/share/", "x.ai/session/share"]
  },
  {
    category: "rewind",
    risk: "write",
    description: "rewind",
    prefixes: ["x.ai/rewind/", "x.ai/session/rewind"]
  },
  {
    category: "compaction",
    risk: "write",
    description: "compaction",
    prefixes: ["x.ai/compact/", "x.ai/compaction/", "x.ai/session/compact"]
  },
  {
    category: "session",
    risk: "read",
    description: "session",
    prefixes: ["x.ai/session/"]
  },
  {
    category: "auth",
    risk: "network",
    description: "auth",
    prefixes: ["x.ai/auth/", "x.ai/oauth/"]
  },
  {
    category: "feedback",
    risk: "network",
    description: "feedback",
    prefixes: ["x.ai/feedback/"]
  },
  {
    category: "telemetry",
    risk: "network",
    description: "telemetry",
    prefixes: ["x.ai/telemetry/", "x.ai/status/"]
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
    description: route.description
  };
}

export function isDocumentedGrokExtensionCategory(value: unknown): value is GrokExtensionCategory {
  return GROK_EXTENSION_CATEGORIES.includes(String(value) as GrokExtensionCategory);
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
    description
  };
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
