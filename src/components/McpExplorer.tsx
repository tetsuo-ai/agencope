import { Network, Plug, RefreshCw } from "lucide-react";
import type { McpServerConfig } from "../../server/acp/AcpTypes";

export type McpUnsupportedAction = "enable" | "disable" | "refresh-status" | "use-tool";

export function McpExplorer({
  servers,
  loading = false,
  error = "",
  onRefresh,
  onUnsupportedAction
}: {
  servers: McpServerConfig[];
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
  onUnsupportedAction?: (serverName: string, action: McpUnsupportedAction, toolName?: string) => void;
}) {
  return (
    <section className="panel">
      <div className="panel-title">
        <Network size={16} aria-hidden="true" data-icon-role="mcp" />
        <h2>MCP</h2>
        <span className="badge">{servers.length} servers</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" />
            Refresh
          </button>
        )}
      </div>
      {loading ? (
        <p className="empty-state">Loading MCP server config...</p>
      ) : error ? (
        <p className="inline-error">{error}</p>
      ) : servers.length === 0 ? (
        <p className="empty-state">No MCP servers configured. AgentScope starts with an empty allowlist.</p>
      ) : (
        <ul className="stack-list">
          {servers.map((server) => (
            <li key={server.name}>
              <div className="timeline-head">
                <strong>{server.name}</strong>
                <span className={`badge ${statusClass(server)}`}>
                  {formatRuntimeStatus(server)}
                </span>
              </div>
              <div className="timeline-tags">
                <span>{server.transport ?? "unknown"}</span>
                <span>{server.enabled ? "enabled" : "disabled"}</span>
                {server.source && <span>{server.source}</span>}
                {server.oauthStatus && <span>oauth {server.oauthStatus}</span>}
              </div>
              <p>{server.command ?? server.url ?? "local MCP server"}</p>
              {server.sourcePath && <p className="muted">source {server.sourcePath}</p>}
              {(server.startupTimeoutSec || server.toolTimeoutSec) && (
                <p className="muted">
                  startup {server.startupTimeoutSec ?? "default"}s / tool {server.toolTimeoutSec ?? "default"}s
                </p>
              )}
              {server.toolTimeouts && (
                <p className="muted">per-tool timeouts {formatToolTimeouts(server.toolTimeouts)}</p>
              )}
              {server.capabilities && (
                <p className="muted">capabilities {formatCapabilities(server.capabilities)}</p>
              )}
              {(server.env || server.headers) && (
                <p className="muted">
                  {server.env ? `${Object.keys(server.env).length} env values` : "0 env values"}
                  {" / "}
                  {server.headers ? `${Object.keys(server.headers).length} headers` : "0 headers"}
                </p>
              )}
              <p className="muted">env expansion {server.envExpansion ?? "unknown"}</p>
              <div className="button-row" aria-label={`${server.name} MCP actions`}>
                <button
                  type="button"
                  onClick={() => onUnsupportedAction?.(server.name, "enable")}
                >
                  Enable
                </button>
                <button
                  type="button"
                  onClick={() => onUnsupportedAction?.(server.name, "disable")}
                >
                  Disable
                </button>
                <button
                  type="button"
                  onClick={() => onUnsupportedAction?.(server.name, "refresh-status")}
                >
                  Refresh status
                </button>
              </div>
              <p className="muted">Live MCP actions are fail-closed until ACP exposes a safe control surface.</p>
              <ul className="compact-list">
                {(server.tools ?? []).map((tool) => (
                  <li key={tool.name}>
                    {tool.name} {tool.description && <span className="muted">{tool.description}</span>} {tool.risk && <span className="risk unknown">{tool.risk}</span>}
                    {tool.inputSchema && <span className="muted"> input {formatSchema(tool.inputSchema)}</span>}
                    {tool.outputSchema && <span className="muted"> output {formatSchema(tool.outputSchema)}</span>}
                    <button
                      type="button"
                      onClick={() => onUnsupportedAction?.(server.name, "use-tool", tool.name)}
                    >
                      <Plug size={14} aria-hidden="true" />
                      Use tool
                    </button>
                  </li>
                ))}
                {(server.resources ?? []).map((resource) => (
                  <li key={resource.uri}>
                    resource {resource.name ?? resource.uri} <span className="muted">{resource.mimeType ?? resource.uri}</span>
                  </li>
                ))}
                {(server.prompts ?? []).map((prompt) => (
                  <li key={prompt.name}>
                    prompt {prompt.name} {prompt.description && <span className="muted">{prompt.description}</span>}
                    {prompt.arguments && <span className="muted"> args {prompt.arguments.join(", ")}</span>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function formatToolTimeouts(timeouts: Record<string, number>): string {
  return Object.entries(timeouts)
    .map(([tool, timeout]) => `${tool} ${timeout}s`)
    .join(", ");
}

function formatCapabilities(capabilities: NonNullable<McpServerConfig["capabilities"]>): string {
  return Object.entries(capabilities)
    .filter(([, enabled]) => enabled !== undefined)
    .map(([name, enabled]) => `${name} ${enabled ? "on" : "off"}`)
    .join(", ");
}

function formatRuntimeStatus(server: McpServerConfig): string {
  return (server.status ?? (server.enabled ? "unknown" : "disabled")).replace("_", " ");
}

function statusClass(server: McpServerConfig): string {
  const status = server.status ?? (server.enabled ? "unknown" : "disabled");
  if (status === "running") {
    return "good";
  }
  if (status === "auth_error" || status === "crashed") {
    return "danger";
  }
  if (status === "stopped" || status === "unknown") {
    return "warn";
  }
  return "";
}

function formatSchema(schema: NonNullable<NonNullable<McpServerConfig["tools"]>[number]["inputSchema"]>): string {
  const parts = [
    schema.type ?? "unknown",
    schema.properties?.length ? `props ${schema.properties.join(", ")}` : "",
    schema.required?.length ? `required ${schema.required.join(", ")}` : ""
  ].filter(Boolean);
  return parts.join("; ");
}
