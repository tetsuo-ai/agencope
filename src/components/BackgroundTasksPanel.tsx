import { summarizeBackgroundTasks, type BackgroundTaskSummary } from "../lib/backgroundTasks";
import type { ToolCallEvent } from "../lib/events";
import { ConfirmedActionButton } from "./ConfirmedActionButton";

export type BackgroundTaskUnsupportedAction = "kill-task" | "scheduler-list" | "scheduler-delete";

export function BackgroundTasksPanel({
  tools,
  onUnsupportedAction
}: {
  tools: ToolCallEvent[];
  onUnsupportedAction?: (action: BackgroundTaskUnsupportedAction, task: BackgroundTaskSummary) => void;
}) {
  const tasks = summarizeBackgroundTasks(tools);

  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Tasks</h2>
        <span className="badge">{tasks.length}</span>
      </div>
      {tasks.length === 0 ? (
        <p className="empty-state">Terminal, background, and scheduler task activity appears here.</p>
      ) : (
        <ol className="timeline task-queue">
          {tasks.map((task) => (
            <li key={task.id}>
              <div className="timeline-head">
                <strong>{task.name}</strong>
                <span className={`risk ${task.risk}`}>{task.active ? "active" : task.status}</span>
              </div>
              <div className="timeline-tags">
                <span>{task.category}</span>
                <span>{task.eventCount} events</span>
                <span>{task.outputPollState}</span>
                {task.outputHistory.length > 0 && <span>{task.outputHistory.length} output polls</span>}
                {task.taskId && <span>task {task.taskId}</span>}
                {task.nextFireAt && <span>next {task.nextFireAt}</span>}
              </div>
              {task.outputPreview !== undefined && (
                <pre className="tool-output">{task.outputPreview}</pre>
              )}
              {task.outputHistory.length > 1 && (
                <details>
                  <summary>Polled background output</summary>
                  <ol className="stack-list compact-list">
                    {task.outputHistory.map((output, index) => (
                      <li key={`${task.id}-output-${index}`}>
                        <pre className="tool-output">{output}</pre>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              {task.category === "scheduler" && onUnsupportedAction && (
                <div className="button-row">
                  <button
                    type="button"
                    onClick={() => onUnsupportedAction("scheduler-list", task)}
                  >
                    List schedules
                  </button>
                  <ConfirmedActionButton
                    label="Delete schedule"
                    warning="Deleting a schedule can stop future Grok-created work; AgentScope keeps this fail-closed until Grok exposes a safe scheduler control surface."
                    onConfirm={() => onUnsupportedAction("scheduler-delete", task)}
                  />
                </div>
              )}
              {task.active && onUnsupportedAction && (
                <div className="button-row">
                  <ConfirmedActionButton
                    label="Kill task"
                    warning="Killing a task can interrupt command output or leave partial side effects; AgentScope cannot undo it."
                    onConfirm={() => onUnsupportedAction("kill-task", task)}
                  />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
