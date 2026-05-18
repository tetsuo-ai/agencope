import { CircleStop, ListChecks, RotateCcw, Send, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PromptTemplate } from "../lib/promptTemplates";
import { SLASH_COMMANDS, slashCommandHints, type SlashCommandDefinition } from "../lib/slashCommands";

interface PromptComposerProps {
  templates: PromptTemplate[];
  disabled: boolean;
  running: boolean;
  initialTemplateId?: string;
  initialText?: string;
  slashCommands?: SlashCommandDefinition[];
  draftPersistenceWarning?: string;
  lastPrompt?: string;
  onDraftChange?: (draft: { templateId: string; text: string }) => void;
  onSubmit: (text: string) => void;
  onCancel: () => void;
  onRetry?: () => void;
}

export function PromptComposer({
  templates,
  disabled,
  running,
  initialTemplateId,
  initialText,
  slashCommands = SLASH_COMMANDS,
  draftPersistenceWarning,
  lastPrompt,
  onDraftChange,
  onSubmit,
  onCancel,
  onRetry
}: PromptComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const defaultTemplate = templates[0];
  const [templateId, setTemplateId] = useState(initialTemplateId ?? defaultTemplate?.id ?? "");
  const [planFirst, setPlanFirst] = useState(false);
  const [readOnlyProfile, setReadOnlyProfile] = useState(true);
  const selected = useMemo(
    () => templates.find((template) => template.id === templateId) ?? defaultTemplate,
    [defaultTemplate, templateId, templates]
  );
  const [text, setText] = useState(initialText ?? selected?.body ?? "");
  const slashHints = useMemo(() => slashCommandHints(text, slashCommands), [text, slashCommands]);

  const updateDraft = (nextTemplateId: string, nextText: string) => {
    onDraftChange?.({ templateId: nextTemplateId, text: nextText });
  };

  const canSubmit = !disabled && !running && text.trim().length > 0;
  const submitCurrentPrompt = () => {
    if (canSubmit) {
      onSubmit(promptTextForSubmit(text, planFirst));
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        isEditableTarget(event.target)
      ) {
        return;
      }

      event.preventDefault();
      textareaRef.current?.focus();
      if (text.trim().length === 0) {
        setText("/");
        updateDraft(templateId, "/");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [templateId, text, onDraftChange]);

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
      <div className="prompt-mode-controls" aria-label="Prompt mode controls">
        <button
          type="button"
          className={planFirst ? "active" : ""}
          aria-pressed={planFirst}
          onClick={() => setPlanFirst(!planFirst)}
        >
          <ListChecks size={16} aria-hidden="true" />
          Plan first
        </button>
        <button
          type="button"
          className={readOnlyProfile ? "active" : ""}
          aria-pressed={readOnlyProfile}
          onClick={() => setReadOnlyProfile(!readOnlyProfile)}
        >
          <ShieldCheck size={16} aria-hidden="true" />
          Read-only profile
        </button>
        {selected && (
          <button
            type="button"
            onClick={() => {
              const planTemplate = templates.find((template) => template.id.includes("plan")) ?? selected;
              setTemplateId(planTemplate.id);
              setText(planTemplate.body);
              setPlanFirst(true);
              updateDraft(planTemplate.id, planTemplate.body);
            }}
          >
            <ListChecks size={16} aria-hidden="true" />
            Load plan
          </button>
        )}
      </div>
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          updateDraft(templateId, event.target.value);
        }}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            submitCurrentPrompt();
          }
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
              <small>{command.argumentHint}</small>
              <small>{command.sourceLabel}</small>
              {command.conflict && <small className="inline-error">{command.conflict}</small>}
            </button>
          ))}
        </div>
      )}
      {draftPersistenceWarning && <p className="inline-error">{draftPersistenceWarning}</p>}
      <div className="button-row">
        <button
          className="primary"
          type="button"
          disabled={!canSubmit}
          onClick={submitCurrentPrompt}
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
        <button
          type="button"
          disabled={disabled || running || !lastPrompt || !onRetry}
          onClick={onRetry}
        >
          <RotateCcw size={16} aria-hidden="true" data-icon-role="retry" />
          Retry
        </button>
      </div>
      <p className="muted">
        Safety profile: {readOnlyProfile ? "read-only prompt guidance" : "guarded local default"}.
      </p>
    </section>
  );
}

function promptTextForSubmit(text: string, planFirst: boolean): string {
  const trimmed = text.trim();
  if (!planFirst || trimmed.startsWith("/")) {
    return text;
  }
  return `${text}\n\nPlan first: propose the plan, risks, and verification before implementation.`;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true']")
  );
}
