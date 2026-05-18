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
        <dt>Install status</dt>
        <dd>{state.installStatus}</dd>
        <dt>Commands</dt>
        <dd>{state.commands.join(", ") || "none"}</dd>
        <dt>Modes</dt>
        <dd>{state.modes.join(", ") || "none"}</dd>
        <dt>Loops</dt>
        <dd>{state.loops.join(", ") || "none"}</dd>
        <dt>Watchdogs</dt>
        <dd>{state.watchdogs.join(", ") || "none"}</dd>
        <dt>Evidence gates</dt>
        <dd>{state.evidenceGates.join(", ") || "none"}</dd>
        <dt>Controls</dt>
        <dd>{Object.entries(state.controls).map(([name, policy]) => `${name}: ${policy}`).join(", ")}</dd>
      </dl>
      <div className="two-column">
        <div>
          <h3>Doctor Checks</h3>
          <ul className="compact-list">
            {state.doctorChecks.map((check) => (
              <li key={check.id}>
                <span className={`badge ${check.status === "pass" ? "good" : check.status === "fail" ? "danger" : "warn"}`}>
                  {check.status}
                </span>
                <span>{check.id}</span>
                <span className="muted">{check.summary}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Runtime Data</h3>
          <ul className="compact-list">
            {state.runtimeData.map((item) => (
              <li key={item.label}>{item.label}: <span className="muted">{item.value}</span></li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Event Traces</h3>
          <ul className="compact-list">
            {state.eventTraces.length > 0
              ? state.eventTraces.map((trace) => <li key={trace}>{trace}</li>)
              : <li>no event traces</li>}
          </ul>
        </div>
        <div>
          <h3>Safety Boundaries</h3>
          <ul className="compact-list">
            {state.safetyBoundaries.map((boundary) => <li key={boundary}>{boundary}</li>)}
          </ul>
        </div>
      </div>
      <h3>Validation</h3>
      <ul className="compact-list">
        {state.validation.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </section>
  );
}
