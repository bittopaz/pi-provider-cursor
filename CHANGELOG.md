# Changelog

## [Unreleased]

### Fixed

- Fixed a turn staying parked after the host lost its default route. The run stops with `Network is down; the run was cancelled.` A parked tool call still waits, because that wait is on Pi. A Cursor reconnect while the route is gone cancels the turn, so the run does not resume when the network returns.
- Fixed a session parking forever when Cursor holds the connection open but sends nothing. A turn with no Cursor activity for `timeoutMs`, ten minutes by default, now fails with `Cursor sent nothing for ...; the run was cancelled.`, and a parked tool call re-arms that watchdog.

- Fixed an `edit` of more than one file failing with `Could not find edits[N]` because every hunk was applied to the top-level path. Pi's edit schema names one file for the whole call, so the schema Cursor sees adds `path` on each hunk and the description says a hunk that omits it uses the top-level path.
- Fixed an assistant sentence that split around a tool result when Cursor starts the tool calls before the sentence finishes streaming. The toolUse message keeps the whole sentence and every tool call from that step.
- Fixed `write` calls that arrive with Cursor's `contents` argument and no `content` failing Pi validation before the file is written. The provider renames `contents` to `content`, and keeps `content` when both are present.
- Fixed a user message that arrives while a tool call is parked disposing the agent and resending the transcript. The message is steered into the active run. When that run does not take it, the same agent is sent only the new text.
- Fixed `edit` calls that put `path` on each hunk and omit the top-level `path` failing validation before any edit runs. Each file is delivered as its own edit with that path at the top level.

## [0.0.3] - 2026-11-29

### New Features

- **Tool-argument debug log**: set `PI_CURSOR_TOOL_ARGS_DEBUG` to append one JSON line per forwarded tool call, with the arguments as the Cursor agent delivered them and after the `file_path` to `path` translation.

### Added

- Setting `PI_CURSOR_TOOL_ARGS_DEBUG` to any value but `0`, `false`, `no`, or `off` appends one JSON line per forwarded tool call to `PI_CURSOR_TOOL_ARGS_DEBUG_FILE`, defaulting to `/tmp/cursor-tool-args-debug.jsonl` (the same name under the Windows temp directory). Each line records the arguments as the Cursor agent delivered them and after the `file_path` to `path` translation, so a model that omitted the file parameter can be told apart from a delivery that lost it after emission. The lines hold full tool arguments, so the log stays opt-in.

### Changed

- Tools whose input schema declares a `path` property carry a one-sentence reminder in their description that the file location parameter is `path`. Cursor's native tools name it `file_path`, and models trained on that convention sometimes drop the parameter from custom tool calls instead of translating it.

### Fixed

- Fixed footer token totals and catalog cost counting only the latest model call in a turn, which undercounted a tool loop. Every call in the turn is included. The context percentage still uses the latest call.
- Fixed tool results whose JSON exceeds Cursor's 12KB spill threshold coming back as an in-memory `/tmp/<uuid>.txt`, which the next shell command cannot open. The result is shortened before it returns to the agent, and the full text is written under the host temp directory `pi-cursor-tool-output` at the path the result names.

## [0.0.2] - 2026-11-28

### New Features

- **Third-party model cost**: Kimi, GLM, and DeepSeek turns show an estimated cost at the API list prices Cursor publishes, instead of $0.

### Added

- Third-party models report an estimated per-turn cost. Kimi, GLM, and DeepSeek models are priced at the API list prices Cursor publishes for third-party models, instead of falling back to $0.

### Changed

- `mise run release` dates the Unreleased entry and tags after the local checks. The tag triggers a workflow that reruns the checks on the tag, installs the tag the way Pi installs the package, and creates the GitHub Release.

## [0.0.1] - 2026-11-28

### New Features

- **Cursor provider**: lists models from the account catalog, keeps one local agent for the session, and streams its replies. See [Install](README.md#install) and [Agent behavior](README.md#agent-behavior).
- **Tools, thinking, and fast**: Pi's active tools are forwarded to the model, thinking levels map onto each model's reasoning parameter, and requests send `fast=false` when the catalog lists it. See [Tools](README.md#tools) and [Models, thinking, and fast](README.md#models-thinking-and-fast).
- **Side requests**: extensions can run one-off completions outside the chat stream. See [Side requests](README.md#side-requests).

### Added

- The provider lists Cursor models from the account's catalog, keeps one local agent for the session, and streams its replies.
- Pi's active tools are forwarded to the model.
- Thinking levels map onto each model's reasoning parameter.
- Requests send `fast=false` when the catalog lists it.
- Billed cost is reported per turn.
- Extensions can run one-off completions through the `pi-provider-cursor/side-request` export.
