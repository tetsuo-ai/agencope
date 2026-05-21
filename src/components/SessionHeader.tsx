import {
  Check,
  Command,
  Copy,
  Database,
  ExternalLink,
  LoaderCircle,
  Search,
  Settings,
  Shield,
  WifiOff
} from "lucide-react";
import type { AgenCopeState } from "../lib/events";
import agencMark from "../assets/agenc-mark.svg";
import agencWordmark from "../assets/agenc-wordmark.svg";

interface SessionHeaderProps {
  state: AgenCopeState;
  copied: boolean;
  onCopySession: () => void;
}

export function SessionHeader({ state, copied, onCopySession }: SessionHeaderProps) {
  const connected = state.connection === "connected";
  const openCommandPalette = () => {
    document.querySelector<HTMLButtonElement>(".palette-trigger")?.click();
  };

  return (
    <div className="session-header cp-header">
      <div className="cp-brand-block">
        <div className="cp-brand" aria-label="AgenC AgenCope">
          <img src={agencMark} className="cp-mark" alt="" />
          <img src={agencWordmark} className="cp-wordmark" alt="agenc" />
        </div>
        <span className="cp-brand-sep" aria-hidden="true" />
        <div className="cp-breadcrumb" aria-label="Workspace breadcrumb">
          <h1 className="crumb active">Grok Build ACP cockpit</h1>
          <span className="slash" aria-hidden="true">/</span>
          <span className="crumb">AgenCope</span>
          <span className="slash" aria-hidden="true">·</span>
          <span className="sid">{state.session.sessionId ?? "new session"}</span>
        </div>
      </div>
      <div className="header-meta">
        <span className={`badge ${connected ? "good" : "warn"}`}>
          {connected ? <Check size={14} strokeWidth={1.8} /> : <WifiOff size={14} strokeWidth={1.8} />}
          {state.connection}
        </span>
        <span className="badge">
          {state.promptStatus === "running" && <LoaderCircle size={14} strokeWidth={1.8} className="spin" />}
          prompt {state.promptStatus}
        </span>
        <span className="badge">
          <Shield size={14} strokeWidth={1.8} />
          {state.localOnly ? "local" : "non-local"}
        </span>
        <span className="badge">
          <Database size={14} strokeWidth={1.8} />
          memory observed
        </span>
        <span className={`badge ${state.debugRaw ? "warn" : ""}`}>
          raw {state.debugRaw ? "on" : "off"}
        </span>
        <span className="badge">
          AgenCope v{state.release.version}
        </span>
        <span className="badge">
          build {state.release.buildMode}
        </span>
        <span className="badge">
          ACP {state.release.acpProtocolVersion ?? "unknown"}
        </span>
        <span className="badge">
          Grok {state.release.grokVersion ?? "unknown"}
        </span>
        <span className={`badge ${state.yoloWarning ? "warn" : "good"}`}>
          {state.yoloWarning ? "yolo" : "guarded"}
        </span>
        <span className="badge">
          model {state.session.model ?? "default"}
        </span>
        <span className="badge">
          {state.session.sessionId ?? "new session"}
        </span>
        <span className="workspace-path" title={state.session.workspace}>
          {state.session.workspace}
        </span>
        <button
          className="cp-search"
          type="button"
          onClick={openCommandPalette}
          aria-label="Open command palette"
          title="Open command palette"
        >
          <Search size={13} strokeWidth={1.8} aria-hidden="true" />
          <span>Search session</span>
          <span className="kbd"><Command size={11} strokeWidth={1.8} aria-hidden="true" />K</span>
        </button>
        <button
          className="icon-button"
          type="button"
          onClick={onCopySession}
          disabled={!state.session.sessionId}
          aria-label="Copy session ID"
          title="Copy session ID"
        >
          {copied ? <Check size={16} strokeWidth={1.8} /> : <Copy size={16} strokeWidth={1.8} />}
        </button>
        <button
          className="icon-button header-secondary-action"
          type="button"
          aria-label="Open diagnostics in event log"
          title="Open diagnostics in event log"
          onClick={openCommandPalette}
        >
          <ExternalLink size={15} strokeWidth={1.8} />
        </button>
        <button
          className="icon-button header-secondary-action"
          type="button"
          aria-label="Open settings command"
          title="Open settings command"
          onClick={openCommandPalette}
        >
          <Settings size={15} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
