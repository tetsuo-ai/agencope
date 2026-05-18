import type { McpServerConfig } from "../../server/acp/AcpTypes";

export function McpExplorer({
  servers,
  loading = false,
  error = "",
  onRefresh
}: {
  servers: McpServerConfig[];
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
}) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>MCP</h2>
        <span className="badge">{servers.length} servers</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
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
                <span className="badge">{server.status ?? (server.enabled ? "unknown" : "disabled")}</span>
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
              {(server.env || server.headers) && (
                <p className="muted">
                  {server.env ? `${Object.keys(server.env).length} env values` : "0 env values"}
                  {" / "}
                  {server.headers ? `${Object.keys(server.headers).length} headers` : "0 headers"}
                </p>
              )}
              <ul className="compact-list">
                {(server.tools ?? []).map((tool) => (
                  <li key={tool.name}>
                    {tool.name} {tool.description && <span className="muted">{tool.description}</span>} {tool.risk && <span className="risk unknown">{tool.risk}</span>}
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
