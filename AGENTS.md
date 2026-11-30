# AGENTS.md

This package is a Pi extension. It registers the `cursor` provider, lists models with `Cursor.models.list`, and streams a local `Agent.send` while keeping that agent for the Pi session.

## Contract

- `@cursor/sdk` is 1.5.0. Read the installed types before changing `Agent.create`, `agent.send`, `tools`, or `Cursor.models.list`.
- Local agents only. `local.fs` is `emptyFs()`, so the host workspace is not attached. `local.settingSources` is `[]`, so Cursor rules, plugins, and Cursor MCP config stay unloaded.
- When Pi has any active tools, `tools` is `["mcp"]` and that send passes every active Pi tool as `local.customTools`, extension tools such as `agent` included. With no active tools, `tools` is `[]`. A custom tool call returns to Pi as `toolUse`. Pi runs the tool. The next provider call resolves the parked call with the tool result. Escape rejects the parked call and cancels the run. One model step's text and tool calls share that message. Cursor starts the calls before the sentence finishes streaming, so the message stays open until `tool-requests-listed` reports every call, or until the step is quiet. A quiet step delivers the calls that have arrived even when the announced count is higher. A new call that arrives after that step was delivered settles as an error, so it cannot keep the run parked. A retry of a call Pi already has stays parked until its result arrives.
- A tool description gains ` Parameter names follow this schema exactly; the file location is "path".` when the tool's input schema declares a `path` property, countering Cursor-native `file_path` habits that otherwise drop the parameter.
- A `write` call that sends Cursor's `contents` and omits `content` is delivered with that string as `content`. When both are strings, Pi receives `content`. Cursor's file write names the body `contents`.
- An `edit` whose hunks carry a `path` is delivered as one edit per file. That path is the top-level `path`, and the hunks do not keep it. The schema Cursor sees includes `path` on each hunk. The description says to set that path to the file the hunk changes, and that a hunk that omits it uses the top-level path.
- A tool result whose JSON would exceed 12KB is shortened before it is returned to the Cursor agent. The full text is written under the host temp directory `pi-cursor-tool-output`, and the result names that path. Cursor otherwise spills the result onto an in-memory `/tmp/<uuid>.txt` that the host shell cannot open.
- With `PI_CURSOR_TOOL_ARGS_DEBUG` set to anything but `0`, `false`, `no`, or `off`, every custom tool call appends one JSON line to `PI_CURSOR_TOOL_ARGS_DEBUG_FILE` (default `/tmp/cursor-tool-args-debug.jsonl`, or that file in the Windows temp directory) holding the delivered and the translated arguments. Lines carry full tool arguments, so a failed write is swallowed and the log stays opt-in.
- With `PI_CURSOR_TURN_TRACE` set to anything but `0`, `false`, `no`, or `off`, each turn appends JSON lines to `PI_CURSOR_TURN_TRACE_FILE` (default `/tmp/pi-cursor-turn-trace.jsonl`, or that file in the Windows temp directory). A line carries `elapsedMs` from the stream open and `sinceMs` from the previous line. Milestones are open, create, steer, send, wait, SDK updates, tool execute, flush, and close. Text and thinking deltas collapse into a start line and, once the burst lasts, an end line with the count and span. The delta text stays out of the log. A failed write is swallowed and the log stays opt-in.
- One agent stays for a linear transcript. The first send is the transcript. Later sends are the new user text. A shorter transcript, or one whose earlier turns differ, disposes that agent and sends the transcript again. A user message that arrives while a tool call is parked is steered into that run. When the run does not take it, that run is cancelled and the same agent is sent only the new text. A replay writes each past tool call as "The <name> tool already ran with <arguments>." Do not write `[tool name]` lines. Dispose the agent on shutdown, abort, or a failed run.
- When Pi refreshes models without network, publish the last successful `Cursor.models.list` for the same API key. A failed model list publishes the last successful list for the same API key when one exists, and `grok-4.6` only otherwise, including a missing API key.
- Scrub the API key out of errors. Mute stderr, console, and plain stdout while the SDK call runs. Terminal redraws, which contain an escape character, pass through.
- When a catalog model has a `reasoning`, `reasoning_effort`, `effort`, or `thinking` parameter, publish `reasoning: true` and map Pi thinking levels onto the values that parameter lists. `off` uses `none`, `off`, or `false` when that value exists. Send the selected level as that parameter on `Agent.create` and `agent.send`. Models without that parameter stay `reasoning: false`.
- When the catalog lists a `fast` value of `false`, every request sends that value, at every thinking level.
- When the catalog lists a `context` value equal to the published window, send that value on `Agent.create` and `agent.send`.
- Publish the context windows that `CONTEXT_WINDOWS` in `src/cursor-models.ts` lists. An unknown id stays at 128000. Output stays 16384. Every model accepts images. Image parts go on the SDK message and stay out of the transcript text.
- Omit thinking text when the transcript is sent again. A `thinking-completed` update ends the open thinking block. The next `thinking-delta` starts another block, so a later segment is not appended to the earlier text.
- Keep the session's `JsonlLocalAgentStore` in a temporary directory and delete that directory after the agent is disposed.

## Changelog

Under each version heading in `CHANGELOG.md`, include only the sections that have entries, in this order: `New Features`, `Breaking Changes`, `Added`, `Changed`, `Fixed`, `Removed`. A New Features bullet starts with a bold title, states the user-visible outcome, and links to the doc when one exists. Every other bullet is one change: the behavior first, the reason second. A Fixed bullet starts with `Fixed`.

## Checks

`npm test`, `npm run typecheck`, and `npm run build`. The GitHub workflows run those commands.

The verify skill in `.agents/skills/verify/` drives this contract against real Cursor calls: tool forwarding, the model table, thinking, fast, agent reuse, and multi-call usage totals. Run `verify.sh prepare` and `verify.sh doctor`, then the drive for the behavior you changed.

A behavior change that the types do not settle needs one real Cursor call. Keep that call under $5. Use a short prompt, read `usage.cost.total` when the SDK reports it, and do not send a second prompt if the first call already reached the cap.
