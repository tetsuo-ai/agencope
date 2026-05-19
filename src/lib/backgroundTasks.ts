import type { ToolCallEvent, ToolCategory, ToolRisk } from "./events";

export interface BackgroundTaskSummary {
  id: string;
  taskId: string | null;
  name: string;
  category: ToolCategory;
  status: string;
  risk: ToolRisk;
  eventCount: number;
  active: boolean;
  latestTimestamp: string;
  outputPollState: "no-output" | "polling" | "complete";
  outputHistory: string[];
  nextFireAt?: string;
  outputPreview?: string;
}

const TASK_CATEGORIES: ToolCategory[] = ["terminal", "background", "scheduler", "task"];

export function summarizeBackgroundTasks(tools: ToolCallEvent[]): BackgroundTaskSummary[] {
  const groups = new Map<string, ToolCallEvent[]>();
  for (const tool of tools) {
    if (!isTaskToolEvent(tool)) {
      continue;
    }
    const key = tool.taskId ?? tool.id;
    groups.set(key, [...(groups.get(key) ?? []), tool]);
  }

  return [...groups.entries()]
    .map(([id, events]) => summarizeTaskGroup(id, events))
    .sort((left, right) => right.latestTimestamp.localeCompare(left.latestTimestamp));
}

export function isTaskToolEvent(tool: ToolCallEvent): boolean {
  return TASK_CATEGORIES.includes(tool.category) || tool.taskId !== undefined;
}

function summarizeTaskGroup(id: string, events: ToolCallEvent[]): BackgroundTaskSummary {
  const latest = events.at(-1) as ToolCallEvent;
  const outputHistory = events
    .map((event) => event.output)
    .filter((output): output is Exclude<ToolCallEvent["output"], undefined> => output !== undefined)
    .map(formatTaskDisplayValue);
  const active = isActiveTaskStatus(latest.status);
  return {
    id,
    taskId: latest.taskId ?? null,
    name: latest.name,
    category: latest.category,
    status: latest.status,
    risk: latest.risk,
    eventCount: events.length,
    active,
    latestTimestamp: latest.timestamp,
    outputPollState: outputHistory.length === 0 ? "no-output" : active ? "polling" : "complete",
    outputHistory,
    nextFireAt: readStringField(latest.arguments, "nextFireAt") ?? readStringField(latest.output, "nextFireAt"),
    outputPreview: outputHistory.at(-1)
  };
}

function isActiveTaskStatus(status: string): boolean {
  return /pending|queued|running|started|scheduled|monitoring|active/i.test(status);
}

function readStringField(value: unknown, field: string): string | undefined {
  if (isRecord(value) && typeof value[field] === "string") {
    return value[field];
  }
  return undefined;
}

function formatTaskDisplayValue(value: unknown): string {
  if (isTruncatedDisplayValue(value)) {
    return value.preview;
  }
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value, null, 2) ?? "";
}

function isTruncatedDisplayValue(value: unknown): value is { truncated: true; preview: string } {
  return Boolean(value) &&
    typeof value === "object" &&
    (value as { truncated?: unknown }).truncated === true &&
    typeof (value as { preview?: unknown }).preview === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
