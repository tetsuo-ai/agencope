# Surface State Contract

AgentScope treats every component under `src/components/*.tsx` as a user-visible
surface unless the contract is updated. The executable inventory is
`src/lib/surfaceStates.ts`, and the gate is:

```bash
npm run check:surface-states
```

Each surface must define these states:

- Loading: pending data, refresh, subprocess, or action state.
- Empty: valid no-data state without implying private files were read.
- Success: validated data, ready metadata, copied state, or completed action.
- Error: contained visible failure without crashing the cockpit shell.
- Disconnected: bridge, WebSocket, local process, or Grok unavailable state.
- Permission denied: blocked, disabled, audited, or confirmation-required action.
- Unsupported: fail-closed ACP, extension, schema, capability, or action state.
- Raw debug off: redacted default rendering with raw payloads hidden.

The checker fails if a component file has no contract row, if a contract row is
stale, if any required state lacks concrete behavior/evidence text, or if mapped
test and documentation files are missing.

Manual verification for this row is to inspect the cockpit with mocked connected
and disconnected states, raw debug disabled, raw debug enabled, denied actions,
unsupported actions, and empty metadata panels before marking a user-facing
surface complete.
