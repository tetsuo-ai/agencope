import type { DadState } from "../lib/featureFixtures";

export function DadPanel({ state }: { state: DadState }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>DAD</h2>
        <span className={`badge ${state.available ? "good" : "warn"}`}>
          {state.available ? "available" : "optional"}
        </span>
      </div>
      <p>{state.supervision}</p>
      <dl className="meta-list">
        <dt>Loops</dt>
        <dd>{state.loops.join(", ") || "none"}</dd>
        <dt>Watchdogs</dt>
        <dd>{state.watchdogs.join(", ") || "none"}</dd>
        <dt>Evidence gates</dt>
        <dd>{state.evidenceGates.join(", ") || "none"}</dd>
      </dl>
    </section>
  );
}
