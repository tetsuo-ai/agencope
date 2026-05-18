import { CircleStop, Send } from "lucide-react";
import { useMemo, useState } from "react";
import type { PromptTemplate } from "../lib/promptTemplates";

interface PromptComposerProps {
  templates: PromptTemplate[];
  disabled: boolean;
  running: boolean;
  onSubmit: (text: string) => void;
  onCancel: () => void;
}

export function PromptComposer({ templates, disabled, running, onSubmit, onCancel }: PromptComposerProps) {
  const defaultTemplate = templates[0];
  const [templateId, setTemplateId] = useState(defaultTemplate?.id ?? "");
  const selected = useMemo(
    () => templates.find((template) => template.id === templateId) ?? defaultTemplate,
    [defaultTemplate, templateId, templates]
  );
  const [text, setText] = useState(selected?.body ?? "");

  return (
    <section className="panel prompt-panel">
      <div className="panel-title">
        <h2>Prompt</h2>
        {selected?.readOnly && <span className="badge good">Read-only prompt recommended</span>}
      </div>
      <select
        aria-label="Prompt template"
        value={templateId}
        onChange={(event) => {
          const next = templates.find((template) => template.id === event.target.value);
          setTemplateId(event.target.value);
          setText(next?.body ?? "");
        }}
      >
        {templates.map((template) => (
          <option key={template.id} value={template.id}>
            {template.label}
          </option>
        ))}
      </select>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={7}
        aria-label="Prompt text"
      />
      <div className="button-row">
        <button
          className="primary"
          type="button"
          disabled={disabled || running || text.trim().length === 0}
          onClick={() => onSubmit(text)}
        >
          <Send size={16} />
          Send prompt
        </button>
        <button
          type="button"
          disabled={!running}
          onClick={onCancel}
        >
          <CircleStop size={16} />
          Stop
        </button>
      </div>
    </section>
  );
}
