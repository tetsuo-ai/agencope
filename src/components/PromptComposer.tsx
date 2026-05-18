import { CircleStop, Send } from "lucide-react";
import { useMemo, useState } from "react";
import type { PromptTemplate } from "../lib/promptTemplates";
import { slashCommandHints } from "../lib/slashCommands";

interface PromptComposerProps {
  templates: PromptTemplate[];
  disabled: boolean;
  running: boolean;
  initialTemplateId?: string;
  initialText?: string;
  draftPersistenceWarning?: string;
  onDraftChange?: (draft: { templateId: string; text: string }) => void;
  onSubmit: (text: string) => void;
  onCancel: () => void;
}

export function PromptComposer({
  templates,
  disabled,
  running,
  initialTemplateId,
  initialText,
  draftPersistenceWarning,
  onDraftChange,
  onSubmit,
  onCancel
}: PromptComposerProps) {
  const defaultTemplate = templates[0];
  const [templateId, setTemplateId] = useState(initialTemplateId ?? defaultTemplate?.id ?? "");
  const selected = useMemo(
    () => templates.find((template) => template.id === templateId) ?? defaultTemplate,
    [defaultTemplate, templateId, templates]
  );
  const [text, setText] = useState(initialText ?? selected?.body ?? "");
  const slashHints = useMemo(() => slashCommandHints(text), [text]);

  const updateDraft = (nextTemplateId: string, nextText: string) => {
    onDraftChange?.({ templateId: nextTemplateId, text: nextText });
  };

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
          const nextText = next?.body ?? "";
          setText(nextText);
          updateDraft(event.target.value, nextText);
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
        onChange={(event) => {
          setText(event.target.value);
          updateDraft(templateId, event.target.value);
        }}
        rows={7}
        aria-label="Prompt text"
      />
      {slashHints.length > 0 && (
        <div className="slash-hints" role="listbox" aria-label="Slash command suggestions">
          {slashHints.map((command) => (
            <button
              key={command.name}
              type="button"
              role="option"
              onClick={() => {
                setText(command.usage);
                updateDraft(templateId, command.usage);
              }}
            >
              <strong>{command.usage}</strong>
              <span>{command.description}</span>
            </button>
          ))}
        </div>
      )}
      {draftPersistenceWarning && <p className="inline-error">{draftPersistenceWarning}</p>}
      <div className="button-row">
        <button
          className="primary"
          type="button"
          disabled={disabled || running || text.trim().length === 0}
          onClick={() => onSubmit(text)}
        >
          <Send size={16} aria-hidden="true" />
          Send prompt
        </button>
        <button
          type="button"
          disabled={!running}
          onClick={onCancel}
        >
          <CircleStop size={16} aria-hidden="true" data-icon-role="stop" />
          Stop
        </button>
      </div>
    </section>
  );
}
