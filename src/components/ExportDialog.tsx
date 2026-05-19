import { Clipboard, FileJson, FileText, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import type { AgentScopeEvent, AgentScopeState, ToolRisk } from "../lib/events";
import {
  createMarkdownTranscriptExport,
  createReplayBundle,
  createStaticReplayHtml,
  replayEventsFromBundle,
  validateReplayBundleText
} from "../lib/observability";
import type { SafetyAuditAction, SafetyAuditStatus } from "../lib/security";
import { ConfirmedActionButton } from "./ConfirmedActionButton";

interface ExportDialogProps {
  events: AgentScopeEvent[];
  debugRaw: boolean;
  state: AgentScopeState;
  onCopyExport?: (label: string, value: string) => void;
  onReplayImport?: (events: AgentScopeEvent[]) => void;
  onAudit?: (
    action: SafetyAuditAction,
    target: string,
    status: SafetyAuditStatus,
    summary: string,
    risk?: ToolRisk
  ) => void;
}

export function ExportDialog({
  events,
  debugRaw,
  state,
  onCopyExport,
  onReplayImport,
  onAudit
}: ExportDialogProps) {
  const [importText, setImportText] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [restorableImportText, setRestorableImportText] = useState("");

  const copyMarkdown = () => {
    onCopyExport?.("markdown transcript", createMarkdownTranscriptExport(events, state).markdown);
    onAudit?.("export", "markdown transcript", "copied", "Copied Markdown transcript export.", "read");
  };
  const copyReplayBundle = () => {
    onCopyExport?.("JSON replay bundle", JSON.stringify(createReplayBundle(events, state, debugRaw), null, 2));
    onAudit?.("export", "JSON replay bundle", "copied", "Copied JSON replay bundle export.", "read");
  };
  const copyStaticReplay = () => {
    onCopyExport?.("static replay HTML", createStaticReplayHtml(createReplayBundle(events, state, false)));
    onAudit?.("export", "static replay HTML", "copied", "Copied static replay HTML export.", "read");
  };
  const validateImport = () => {
    const parsed = validateReplayBundleText(importText);
    if (!parsed.ok) {
      setImportMessage(parsed.error);
      onAudit?.("replay_import", "JSON replay bundle", "blocked", parsed.error, "read");
      return;
    }
    const replayEvents = replayEventsFromBundle(parsed.bundle);
    onReplayImport?.(replayEvents);
    const summary = `${onReplayImport ? "Replay bundle imported" : "Replay bundle valid"}: ${replayEvents.length} events${parsed.warnings.length ? ` / ${parsed.warnings.join(", ")}` : ""}`;
    setImportMessage(summary);
    onAudit?.("replay_import", "JSON replay bundle", "validated", summary, "read");
  };
  const discardImportDraft = () => {
    setRestorableImportText(importText);
    setImportText("");
    setImportMessage("Replay import draft discarded.");
    onAudit?.("replay_import", "JSON replay draft", "deleted", "Discarded replay import draft.", "write");
  };
  const restoreImportDraft = () => {
    setImportText(restorableImportText);
    setImportMessage("Replay import draft restored.");
    onAudit?.("replay_import", "JSON replay draft", "validated", "Restored replay import draft.", "read");
  };

  return (
    <div className="export-dialog" aria-label="Export dialog">
      <div className="button-row">
        <button type="button" onClick={copyMarkdown}>
          <FileText size={15} />
          Copy Markdown
        </button>
        <button type="button" onClick={copyReplayBundle}>
          <FileJson size={15} aria-hidden="true" data-icon-role="export" />
          Copy replay JSON
        </button>
        <button type="button" onClick={copyStaticReplay}>
          <Clipboard size={15} aria-hidden="true" data-icon-role="copy" />
          Copy static replay
        </button>
      </div>
      <label className="field-label" htmlFor="replay-import">Import replay bundle</label>
      <textarea
        id="replay-import"
        value={importText}
        onChange={(event) => setImportText(event.target.value)}
        placeholder="Paste AgentScope replay JSON"
      />
      <div className="button-row">
        <button type="button" onClick={validateImport}>Import replay</button>
        <ConfirmedActionButton
          label="Discard import draft"
          disabled={importText.length === 0}
          warning="Discarding this replay import draft clears only the browser textarea; restore remains available until another draft is discarded."
          icon={<Trash2 size={15} aria-hidden="true" />}
          onConfirm={discardImportDraft}
        />
        <button type="button" disabled={restorableImportText.length === 0} onClick={restoreImportDraft}>
          <RotateCcw size={15} aria-hidden="true" />
          Restore import draft
        </button>
      </div>
      {importMessage && <p className="muted">{importMessage}</p>}
    </div>
  );
}
