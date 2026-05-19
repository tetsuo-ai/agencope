import { Eye, GitBranch, Play, RefreshCcw, Sparkles, Trash2 } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type {
  AgentRoleMetadata,
  PersonaMetadata,
  SkillMetadata,
  SkillPreviewApiResponse,
  SkillsAgentsApiSnapshot
} from "../../server/skillsAgents";
import type { ToolCallEvent } from "../lib/events";
import { ConfirmedActionButton } from "./ConfirmedActionButton";

export type SkillsAgentsUnsupportedAction =
  | "invoke-skill"
  | "skillify"
  | "create-skill"
  | "spawn-subagent"
  | "resume-subagent"
  | "create-worktree"
  | "apply-worktree"
  | "remove-worktree";

export interface SubagentTaskNode {
  id: string;
  parentId: string | null;
  description: string;
  status: string;
  subagentType: string;
  persona: string | null;
  missingPersona: boolean;
  capabilityMode: string | null;
  model: string | null;
  forkContext: boolean | null;
  resumeFrom: string | null;
  childSessionId: string | null;
  worktree: string | null;
  outputPreview: string | null;
  depth: number;
  depthWarning: boolean;
  children: SubagentTaskNode[];
}

interface SubagentsPanelProps {
  snapshot: SkillsAgentsApiSnapshot | null;
  tools: ToolCallEvent[];
  previews: Record<string, SkillPreviewApiResponse>;
  previewLoadingId: string | null;
  previewErrors: Record<string, string>;
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
  onPreviewSkill?: (skill: SkillMetadata) => void;
  onUnsupportedAction?: (
    action: SkillsAgentsUnsupportedAction,
    target: SkillMetadata | AgentRoleMetadata | PersonaMetadata | SubagentTaskNode | null
  ) => void;
  onLoadSession?: (sessionId: string) => void;
}

export function SubagentsPanel({
  snapshot,
  tools,
  previews,
  previewLoadingId,
  previewErrors,
  loading = false,
  error = "",
  onRefresh,
  onPreviewSkill,
  onUnsupportedAction,
  onLoadSession
}: SubagentsPanelProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const tasks = useMemo(
    () => subagentTasksFromTools(
      tools,
      new Set((snapshot?.personas ?? []).map((persona) => persona.name)),
      snapshot?.settings.subagents.depthLimit ?? null
    ),
    [tools, snapshot]
  );
  const visibleSkills = (snapshot?.skills ?? []).filter((skill) => matchesSkill(skill, normalizedQuery));
  const visibleAgents = (snapshot?.agents ?? []).filter((agent) => matchesAgent(agent, normalizedQuery));
  const visiblePersonas = (snapshot?.personas ?? []).filter((persona) => matchesPersona(persona, normalizedQuery));
  const visibleTasks = filterTasks(tasks, normalizedQuery);

  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Skills & Subagents</h2>
        <span className="badge">{snapshot?.skills.length ?? 0} skills</span>
        <span className="badge">{tasks.length} tasks</span>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading}>
            <RefreshCcw size={15} />
            Refresh
          </button>
        )}
      </div>
      {snapshot && (
        <div className="timeline-tags">
          <span>{snapshot.settings.subagents.enabled ? "subagents enabled" : "subagents disabled"}</span>
          <span>{snapshot.settings.subagents.env}</span>
          <span>depth {snapshot.settings.subagents.depthLimit ?? "default"}</span>
          <span>model {snapshot.settings.subagents.defaultModel ?? "inherit"}</span>
        </div>
      )}
      <p className="muted">Skill previews are redacted on demand; subagent spawning and worktree creation stay fail-closed from AgentScope.</p>
      <label className="field-label" htmlFor={searchId}>Search skills, roles, personas, and tasks</label>
      <input
        id={searchId}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search skill, persona, task, or role"
      />
      {loading ? (
        <p className="empty-state">Loading skill and subagent metadata...</p>
      ) : error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : !snapshot ? (
        <p className="empty-state">Skill and subagent metadata has not loaded yet.</p>
      ) : (
        <>
          {snapshot.warnings.map((warning) => (
            <p className="inline-error" role="alert" key={warning}>{warning}</p>
          ))}
          <div className="button-row" aria-label="Skill and subagent actions">
            <button type="button" onClick={() => onUnsupportedAction?.("skillify", null)}>
              <Sparkles size={15} />
              /skillify
            </button>
            <button type="button" onClick={() => onUnsupportedAction?.("create-skill", null)}>
              <Sparkles size={15} />
              /create-skill
            </button>
            <button type="button" onClick={() => onUnsupportedAction?.("spawn-subagent", null)}>
              <Play size={15} />
              Spawn
            </button>
            <button type="button" onClick={() => onUnsupportedAction?.("create-worktree", null)}>
              <GitBranch size={15} />
              Worktree
            </button>
          </div>
          {visibleSkills.length > 0 && (
            <ul className="stack-list" aria-label="Discovered skills">
              {visibleSkills.map((skill) => (
                <li key={skill.id}>
                  <div className="timeline-head">
                    <strong>{skill.name}</strong>
                    <span className={`badge ${skill.active ? "good" : "warn"}`}>
                      {skill.active ? "active" : "overridden"}
                    </span>
                  </div>
                  <div className="timeline-tags">
                    <span>{skill.scope}</span>
                    <span>priority {skill.priority}</span>
                    {skill.userInvocable && <span>/{skill.name}</span>}
                    {skill.pluginName && <span>plugin {skill.pluginName}</span>}
                    {skill.redacted && <span>redacted</span>}
                  </div>
                  {skill.description && <p>{skill.description}</p>}
                  <p className="muted">{skill.path}</p>
                  <p>Arguments: {formatList(skill.arguments)}</p>
                  <p>Allowed tools: {formatList(skill.allowedTools)}</p>
                  {skill.conflicts.length > 0 && <p className="inline-error">Conflicts: {formatList(skill.conflicts)}</p>}
                  {skill.overriddenBy && <p className="muted">Overridden by {skill.overriddenBy}</p>}
                  <div className="button-row" aria-label={`${skill.name} skill actions`}>
                    <button
                      type="button"
                      disabled={!skill.contentPreviewAvailable || previewLoadingId === skill.id}
                      onClick={() => onPreviewSkill?.(skill)}
                    >
                      <Eye size={15} />
                      Preview
                    </button>
                    <button type="button" onClick={() => onUnsupportedAction?.("invoke-skill", skill)}>
                      <Play size={15} />
                      Invoke
                    </button>
                  </div>
                  {previewErrors[skill.id] && <p className="inline-error" role="alert">{previewErrors[skill.id]}</p>}
                  {previews[skill.id] && (
                    <pre className="tool-output" aria-label={`${skill.name} skill preview`}>
                      {previews[skill.id].content}
                    </pre>
                  )}
                </li>
              ))}
            </ul>
          )}
          {visibleAgents.length > 0 && (
            <ul className="compact-list" aria-label="Discovered agent roles">
              {visibleAgents.map((agent) => (
                <li key={agent.id}>
                  <strong>{agent.name}</strong>{" "}
                  <span className="muted">
                    {agent.scope} / {agent.capabilityMode ?? "default capability"} / {agent.model ?? "inherit"}
                  </span>
                  {agent.description && <span> - {agent.description}</span>}
                  {agent.conflicts.length > 0 && <span className="inline-error"> conflicts: {formatList(agent.conflicts)}</span>}
                </li>
              ))}
            </ul>
          )}
          {visiblePersonas.length > 0 && (
            <ul className="compact-list" aria-label="Discovered personas">
              {visiblePersonas.map((persona) => (
                <li key={persona.id}>
                  <strong>{persona.name}</strong>{" "}
                  <span className="muted">{persona.scope} / {persona.instructionsSource ?? "inline"}</span>
                  {persona.description && <span> - {persona.description}</span>}
                  {persona.conflicts.length > 0 && <span className="inline-error"> conflicts: {formatList(persona.conflicts)}</span>}
                </li>
              ))}
            </ul>
          )}
          {visibleTasks.length > 0 ? (
            <ol className="timeline task-queue" aria-label="Subagent task tree">
              {visibleTasks.map((task) => (
                <SubagentTaskItem
                  key={task.id}
                  task={task}
                  onUnsupportedAction={onUnsupportedAction}
                  onLoadSession={onLoadSession}
                />
              ))}
            </ol>
          ) : (
            <p className="empty-state">No subagent task activity matches this view.</p>
          )}
          {visibleSkills.length === 0 && visibleAgents.length === 0 && visiblePersonas.length === 0 && visibleTasks.length === 0 && (
            <p className="empty-state">No skill, persona, role, or subagent metadata matches this search.</p>
          )}
        </>
      )}
    </section>
  );
}

function SubagentTaskItem({
  task,
  onUnsupportedAction,
  onLoadSession
}: {
  task: SubagentTaskNode;
  onUnsupportedAction?: SubagentsPanelProps["onUnsupportedAction"];
  onLoadSession?: (sessionId: string) => void;
}) {
  return (
    <li>
      <div className="timeline-head">
        <strong>{task.description}</strong>
        <span className={`badge ${task.status === "completed" ? "good" : task.status === "failed" ? "danger" : "warn"}`}>
          {task.status}
        </span>
      </div>
      <div className="timeline-tags">
        <span>{task.subagentType}</span>
        <span>depth {task.depth}</span>
        {task.capabilityMode && <span>{task.capabilityMode}</span>}
        {task.model && <span>{task.model}</span>}
        {task.persona && <span>persona {task.persona}</span>}
        {task.forkContext !== null && <span>{task.forkContext ? "forked context" : "fresh context"}</span>}
        {task.resumeFrom && <span>resume {task.resumeFrom}</span>}
        {task.worktree && <span>worktree {task.worktree}</span>}
      </div>
      {task.missingPersona && (
        <p className="inline-error" role="alert">Requested persona is missing; future spawns must fail closed.</p>
      )}
      {task.depthWarning && (
        <p className="inline-error" role="alert">Subagent depth is at or beyond the configured limit.</p>
      )}
      {task.outputPreview && <pre className="tool-output">{task.outputPreview}</pre>}
      <div className="button-row">
        {task.childSessionId && (
          <button type="button" onClick={() => onLoadSession?.(task.childSessionId as string)}>
            Load child session
          </button>
        )}
        <button type="button" onClick={() => onUnsupportedAction?.("resume-subagent", task)}>
          Resume
        </button>
        {task.worktree && (
          <>
            <ConfirmedActionButton
              label="Apply worktree"
              warning="Applying a worktree can overwrite local files and cannot be undone by AgentScope."
              icon={<GitBranch size={15} aria-hidden="true" />}
              onConfirm={() => onUnsupportedAction?.("apply-worktree", task)}
            />
            <ConfirmedActionButton
              label="Remove worktree"
              warning="Removing a worktree can discard files and cannot be undone by AgentScope."
              icon={<Trash2 size={15} aria-hidden="true" />}
              onConfirm={() => onUnsupportedAction?.("remove-worktree", task)}
            />
          </>
        )}
      </div>
      {task.children.length > 0 && (
        <ol className="timeline task-queue" aria-label={`${task.description} child tasks`}>
          {task.children.map((child) => (
            <SubagentTaskItem
              key={child.id}
              task={child}
              onUnsupportedAction={onUnsupportedAction}
              onLoadSession={onLoadSession}
            />
          ))}
        </ol>
      )}
    </li>
  );
}

export function subagentTasksFromTools(
  tools: ToolCallEvent[],
  knownPersonas: Set<string>,
  configuredDepthLimit: number | null
): SubagentTaskNode[] {
  const depthLimit = configuredDepthLimit ?? 3;
  const nodes = tools
    .filter((tool) => tool.category === "task" || /(?:task|subagent|agent)/i.test(tool.name))
    .map((tool) => nodeFromTool(tool, knownPersonas));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const roots: SubagentTaskNode[] = [];

  for (const node of nodes) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)?.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const assignDepth = (node: SubagentTaskNode, depth: number) => {
    node.depth = depth;
    node.depthWarning = depth >= depthLimit;
    for (const child of node.children) {
      assignDepth(child, depth + 1);
    }
  };
  for (const root of roots) {
    assignDepth(root, 0);
  }
  return roots;
}

function nodeFromTool(tool: ToolCallEvent, knownPersonas: Set<string>): SubagentTaskNode {
  const args = asRecord(tool.arguments);
  const output = asRecord(tool.output);
  const persona = stringField(args, "persona");
  return {
    id: tool.taskId ?? stringField(args, "taskId") ?? stringField(args, "task_id") ?? tool.id,
    parentId: stringField(args, "parentTaskId") ?? stringField(args, "parent_task_id") ?? tool.parentId ?? null,
    description: stringField(args, "description") ?? stringField(args, "prompt") ?? tool.name,
    status: tool.status,
    subagentType: stringField(args, "subagent_type") ?? stringField(args, "subagentType") ?? "general-purpose",
    persona,
    missingPersona: Boolean(persona && !knownPersonas.has(persona)),
    capabilityMode: stringField(args, "capability_mode") ?? stringField(args, "capabilityMode"),
    model: stringField(args, "model"),
    forkContext: booleanField(args, "fork_context") ?? booleanField(args, "forkContext"),
    resumeFrom: stringField(args, "resume_from") ?? stringField(args, "resumeFrom"),
    childSessionId: stringField(output, "sessionId") ?? stringField(output, "session_id") ?? stringField(args, "sessionId"),
    worktree: stringField(args, "worktree") ?? stringField(output, "worktree"),
    outputPreview: outputPreview(tool.output),
    depth: 0,
    depthWarning: false,
    children: []
  };
}

function filterTasks(tasks: SubagentTaskNode[], query: string): SubagentTaskNode[] {
  if (!query) {
    return tasks;
  }
  return tasks
    .map((task) => ({
      ...task,
      children: filterTasks(task.children, query)
    }))
    .filter((task) => matchesTask(task, query) || task.children.length > 0);
}

function matchesSkill(skill: SkillMetadata, query: string): boolean {
  return !query || [
    skill.name,
    skill.description,
    skill.scope,
    skill.path,
    skill.pluginName ?? "",
    ...skill.arguments,
    ...skill.allowedTools,
    ...skill.conflicts
  ].some((value) => value.toLowerCase().includes(query));
}

function matchesAgent(agent: AgentRoleMetadata, query: string): boolean {
  return !query || [
    agent.name,
    agent.description,
    agent.scope,
    agent.path,
    agent.capabilityMode ?? "",
    agent.model ?? "",
    agent.promptFile ?? "",
    ...agent.conflicts
  ].some((value) => value.toLowerCase().includes(query));
}

function matchesPersona(persona: PersonaMetadata, query: string): boolean {
  return !query || [
    persona.name,
    persona.description,
    persona.scope,
    persona.path,
    persona.instructionsSource ?? "",
    ...persona.conflicts
  ].some((value) => value.toLowerCase().includes(query));
}

function matchesTask(task: SubagentTaskNode, query: string): boolean {
  return [
    task.id,
    task.description,
    task.status,
    task.subagentType,
    task.persona ?? "",
    task.capabilityMode ?? "",
    task.model ?? "",
    task.resumeFrom ?? "",
    task.childSessionId ?? "",
    task.worktree ?? "",
    task.outputPreview ?? ""
  ].some((value) => value.toLowerCase().includes(query));
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringField(record: Record<string, unknown>, key: string): string | null {
  return typeof record[key] === "string" ? record[key] : null;
}

function booleanField(record: Record<string, unknown>, key: string): boolean | null {
  return typeof record[key] === "boolean" ? record[key] : null;
}

function outputPreview(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }
  if (!value || typeof value !== "object") {
    return null;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return null;
  }
}

function formatList(items: string[]): string {
  return items.length > 0 ? items.join(", ") : "none";
}
