import { summarizeBackgroundTasks } from "../lib/backgroundTasks";
import type { ToolCallEvent } from "../lib/events";

export function BackgroundTasksPanel({ tools }: { tools: ToolCallEvent[] }) {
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
                {task.taskId && <span>task {task.taskId}</span>}
                {task.nextFireAt && <span>next {task.nextFireAt}</span>}
              </div>
              {task.outputPreview !== undefined && (
                <pre className="tool-output">{task.outputPreview}</pre>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
