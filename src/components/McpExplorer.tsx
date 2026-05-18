import type { McpServerConfig } from "../../server/acp/AcpTypes";

export function McpExplorer({ servers }: { servers: McpServerConfig[] }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>MCP</h2>
        <span className="badge">{servers.length} servers</span>
      </div>
      {servers.length === 0 ? (
        <p className="empty-state">No MCP servers configured. AgentScope starts with an empty allowlist.</p>
      ) : (
        <ul className="stack-list">
          {servers.map((server) => (
            <li key={server.name}>
              <div className="timeline-head">
                <strong>{server.name}</strong>
                <span className="badge">{server.status ?? (server.enabled ? "unknown" : "disabled")}</span>
              </div>
              <p>{server.command ?? server.url ?? "local MCP server"}</p>
              <ul className="compact-list">
                {(server.tools ?? []).map((tool) => (
                  <li key={tool.name}>
                    {tool.name} {tool.risk && <span className="risk unknown">{tool.risk}</span>}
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
