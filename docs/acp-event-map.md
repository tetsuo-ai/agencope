# ACP Event Map

AgentScope keeps raw ACP payloads out of React panels unless
`AGENTSCOPE_DEBUG_RAW=1`.

## Normalized Events

```ts
type AgentScopeEvent =
  | SessionReadyEvent
  | AgentMessageChunkEvent
  | AgentThoughtChunkEvent
  | ToolCallEvent
  | PlanUpdatedEvent
  | PermissionRequestedEvent
  | UnsupportedRequestEvent
  | ErrorEvent
  | RawAcpEvent;
```

## Mapping

| ACP payload | AgentScope event | UI panel |
| --- | --- | --- |
| `session/update` + `agent_message_chunk` | `AgentMessageChunkEvent` | Message stream |
| `session/update` + `agent_thought_chunk` | `AgentThoughtChunkEvent` | Thought stream |
| `session/update` + `tool_call` | `ToolCallEvent` | Tool timeline |
| `session/update` + `plan` | `PlanUpdatedEvent` | Plan panel |
| Unknown `session/update` | `RawAcpEvent` | Event log |
| Host JSON-RPC request | `UnsupportedRequestEvent` and `PermissionRequestedEvent` | Permission panel |

## Examples

Raw ACP message chunk:

```json
{
  "jsonrpc": "2.0",
  "method": "session/update",
  "params": {
    "sessionId": "s1",
    "update": {
      "type": "agent_message_chunk",
      "content": { "text": "Hello" }
    }
  }
}
```

Normalized event:

```json
{
  "type": "agent_message_chunk",
  "sessionId": "s1",
  "text": "Hello"
}
```

Tool risk labels start with `unknown`, `read`, `write`, `execute`, and
`network`. Classification is intentionally conservative and can be adapted by
forks.
