import { Bookmark, List, Paperclip, RotateCw, Send, Shield, Square, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PROMPT_DRAFT_MAX_CHARS, type BrowserPromptHistoryEntry } from "../lib/browserStorage";
import type { PromptTemplate } from "../lib/promptTemplates";
import { SLASH_COMMANDS, slashCommandHints, type SlashCommandDefinition } from "../lib/slashCommands";

interface PromptComposerProps {
  templates: PromptTemplate[];
  disabled: boolean;
  running: boolean;
  safetyContext?: PromptSafetyContext;
  initialTemplateId?: string;
  initialText?: string;
  promptHistory?: BrowserPromptHistoryEntry[];
  slashCommands?: SlashCommandDefinition[];
  draftPersistenceWarning?: string;
  lastPrompt?: string;
  onDraftChange?: (draft: { templateId: string; text: string }) => void;
  onDraftClear?: () => void;
  onSubmit: (text: string, metadata?: { templateId: string }) => void;
  onCancel: () => void;
  onRetry?: () => void;
}

export interface PromptSafetyContext {
  workspace: string;
  localOnly: boolean;
  debugRaw: boolean;
  yoloWarning: boolean;
}

export function PromptComposer({
  templates,
  disabled,
  running,
  safetyContext = {
    workspace: "unknown",
    localOnly: true,
    debugRaw: false,
    yoloWarning: false
  },
  initialTemplateId,
  initialText,
  promptHistory = [],
  slashCommands = SLASH_COMMANDS,
  draftPersistenceWarning,
  lastPrompt,
  onDraftChange,
  onDraftClear,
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
  const [restorableDraft, setRestorableDraft] = useState(initialText ?? "");
  const [pasteWarning, setPasteWarning] = useState("");
  const [fileReference, setFileReference] = useState("");
  const [fileReferenceWarning, setFileReferenceWarning] = useState("");
  const slashHints = useMemo(() => slashCommandHints(text, slashCommands), [text, slashCommands]);

  const updateDraft = (nextTemplateId: string, nextText: string) => {
    onDraftChange?.({ templateId: nextTemplateId, text: nextText });
  };

  const canSubmit = !disabled && !running && text.trim().length > 0;
  const submitCurrentPrompt = () => {
    if (canSubmit) {
      onSubmit(promptTextForSubmit(text, planFirst), { templateId });
    }
  };
  const clearDraft = () => {
    if (text.length > 0) {
      setRestorableDraft(text);
    }
    setText("");
    setPasteWarning("");
    onDraftClear?.();
    textareaRef.current?.focus();
  };
  const restoreDraft = () => {
    setText(restorableDraft);
    setPasteWarning("");
    updateDraft(templateId, restorableDraft);
    textareaRef.current?.focus();
  };
  const addFileReference = () => {
    const normalized = normalizeFileReference(fileReference);
    if (!normalized) {
      setFileReferenceWarning("Enter a relative file reference such as src/App.tsx.");
      return;
    }
    const prefix = text.trim().length === 0 || text.endsWith("\n") ? "" : "\n";
    const nextText = `${text}${prefix}@${normalized}`;
    setText(nextText);
    updateDraft(templateId, nextText);
    setFileReference("");
    setFileReferenceWarning("Added text-only @file reference; AgenCope does not upload or read attachments yet.");
    textareaRef.current?.focus();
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
      <div className="dock-body">
        <div className="composer">
          <div className="composer-head">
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
          </div>

          <div className="prompt-mode-controls dock-chips" aria-label="Prompt mode controls">
            <button
              type="button"
              className={`chip ${planFirst ? "active" : ""}`}
              aria-pressed={planFirst}
              onClick={() => setPlanFirst(!planFirst)}
            >
              <List size={16} strokeWidth={1.8} aria-hidden="true" />
              Plan first
            </button>
            <button
              type="button"
              className={`chip ${readOnlyProfile ? "active" : ""}`}
              aria-pressed={readOnlyProfile}
              onClick={() => setReadOnlyProfile(!readOnlyProfile)}
            >
              <Shield size={16} strokeWidth={1.8} aria-hidden="true" />
              Read-only profile
            </button>
            {selected && (
              <button
                type="button"
                className="chip"
                onClick={() => {
                  const planTemplate = templates.find((template) => template.id.includes("plan")) ?? selected;
                  setTemplateId(planTemplate.id);
                  setText(planTemplate.body);
                  setPlanFirst(true);
                  updateDraft(planTemplate.id, planTemplate.body);
                }}
              >
                <Bookmark size={16} strokeWidth={1.8} aria-hidden="true" />
                Load plan
              </button>
            )}
          </div>

          <div className="file-reference-row composer-ref-row" aria-label="File reference controls">
            <Paperclip size={14} strokeWidth={1.8} aria-hidden="true" />
            <label>
              <span className="sr-only">File reference path</span>
              <input
                value={fileReference}
                onChange={(event) => setFileReference(event.target.value)}
                placeholder="src/App.tsx"
              />
            </label>
            <button type="button" className="btn subtle" onClick={addFileReference}>
              Add @file
            </button>
            <span className="muted">Text reference only</span>
          </div>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              updateDraft(templateId, event.target.value);
            }}
            onPaste={(event) => {
              const pasted = event.clipboardData.getData("text");
              if (pasted.length === 0) {
                return;
              }
              const start = event.currentTarget.selectionStart;
              const end = event.currentTarget.selectionEnd;
              const selectedChars = Math.max(0, end - start);
              const available = PROMPT_DRAFT_MAX_CHARS - (text.length - selectedChars);
              if (available >= pasted.length) {
                setPasteWarning("");
                return;
              }
              event.preventDefault();
              const inserted = pasted.slice(0, Math.max(0, available));
              const nextText = `${text.slice(0, start)}${inserted}${text.slice(end)}`;
              setText(nextText);
              updateDraft(templateId, nextText);
              setPasteWarning(`Large paste truncated to ${PROMPT_DRAFT_MAX_CHARS} characters for safe draft autosave.`);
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

          {promptHistory.length > 0 && (
            <div className="history-row">
              <label>
                <span className="sr-only">Prompt history</span>
                <select
                  aria-label="Prompt history"
                  value=""
                  onChange={(event) => {
                    const entry = promptHistory[Number(event.target.value)];
                    if (!entry) {
                      return;
                    }
                    setTemplateId(entry.templateId);
                    setText(entry.text);
                    updateDraft(entry.templateId, entry.text);
                    textareaRef.current?.focus();
                  }}
                >
                  <option value="">Recent prompts</option>
                  {promptHistory.map((entry, index) => (
                    <option key={`${entry.submittedAt}-${index}`} value={index}>
                      {formatPromptHistoryLabel(entry)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {fileReferenceWarning && <p className="inline-error">{fileReferenceWarning}</p>}
          {draftPersistenceWarning && <p className="inline-error">{draftPersistenceWarning}</p>}
          {pasteWarning && <p className="inline-error">{pasteWarning}</p>}
          <div className="safety-preview composer-foot" aria-label="Prompt safety preview">
            <span>Workspace: {safetyContext.workspace || "unknown"}</span>
            <span>Mode: {safetyContext.localOnly ? "local bridge" : "review bind"}</span>
            <span>Raw debug: {safetyContext.debugRaw ? "on" : "off"}</span>
            <span>Yolo: {safetyContext.yoloWarning ? "configured" : "off"}</span>
            <span>Likely risk: {readOnlyProfile && selected?.readOnly ? "read" : "write/tool caution"}</span>
            <span>
              Policy: {readOnlyProfile && selected?.readOnly
                ? "read-only guidance, not enforced"
                : "guarded local default, not enforced"}
            </span>
          </div>
        </div>

        <div className="button-row dock-actions">
          <button
            className="primary btn btn-primary"
            type="button"
            disabled={!canSubmit}
            onClick={submitCurrentPrompt}
          >
            <Send size={16} strokeWidth={1.8} aria-hidden="true" className="ico" />
            Send prompt
          </button>
          <button
            className={running ? "btn btn-stop" : "btn"}
            type="button"
            disabled={!running}
            onClick={onCancel}
          >
            <Square size={16} strokeWidth={1.8} aria-hidden="true" data-icon-role="stop" />
            Stop
          </button>
          <button
            className="btn subtle"
            type="button"
            disabled={disabled || running || !lastPrompt || !onRetry}
            onClick={onRetry}
          >
            <RotateCw size={16} strokeWidth={1.8} aria-hidden="true" data-icon-role="retry" />
            Retry
          </button>
          <button className="btn subtle" type="button" disabled={text.length === 0} onClick={clearDraft}>
            <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
            Clear draft
          </button>
          <button className="btn subtle" type="button" disabled={restorableDraft.length === 0 || restorableDraft === text} onClick={restoreDraft}>
            <RotateCw size={16} strokeWidth={1.8} aria-hidden="true" />
            Restore draft
          </button>
        </div>
      </div>
    </section>
  );
}

function formatPromptHistoryLabel(entry: BrowserPromptHistoryEntry): string {
  const firstLine = entry.text.trim().split(/\r?\n/, 1)[0] || "Prompt";
  const label = firstLine.length > 72 ? `${firstLine.slice(0, 69)}...` : firstLine;
  return `${label} - ${formatHistoryDate(entry.submittedAt)}`;
}

function formatHistoryDate(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return "saved";
  }
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric"
  });
}

function promptTextForSubmit(text: string, planFirst: boolean): string {
  const trimmed = text.trim();
  if (!planFirst || trimmed.startsWith("/")) {
    return text;
  }
  return `${text}\n\nPlan first: propose the plan, risks, and verification before implementation.`;
}

function normalizeFileReference(value: string): string | null {
  const trimmed = value.trim().replace(/^@+/, "");
  if (
    trimmed.length === 0 ||
    trimmed.length > 200 ||
    trimmed.includes("\n") ||
    trimmed.includes("\0") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("~") ||
    trimmed.includes("..")
  ) {
    return null;
  }
  return trimmed;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true']")
  );
}
