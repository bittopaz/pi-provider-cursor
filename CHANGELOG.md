# Changelog

## [Unreleased]

A turn that makes several model calls counts every call in the footer token totals and catalog cost. The context percentage still uses the latest call.

Setting `PI_CURSOR_TOOL_ARGS_DEBUG` to any value but `0`, `false`, `no`, or `off` appends one JSON line per forwarded tool call to `PI_CURSOR_TOOL_ARGS_DEBUG_FILE`, defaulting to `/tmp/cursor-tool-args-debug.jsonl`. Each line records the arguments as the Cursor agent delivered them and after the `file_path` to `path` translation, the pair needed to tell a model that omitted the file parameter from a delivery that lost it after emission. The lines hold full tool arguments, so the log stays opt-in.

Tools whose input schema declares a `path` property carry a one-sentence reminder in their description that the file location parameter is `path`. Cursor's native tools name it `file_path`, and models trained on that convention sometimes drop the parameter from custom tool calls instead of translating it.

## [0.0.2] - 2026-11-28

Third-party models report an estimated per-turn cost: Kimi, GLM, and DeepSeek models are priced at the API list prices Cursor publishes, instead of falling back to $0.

Changed how releases are cut: `mise run release` dates the Unreleased entry and tags after the local checks, and the tag triggers a workflow that reruns the checks on the tag, installs the tag the way Pi installs the package, and creates the GitHub Release.

## [0.0.1] - 2026-11-28

First release. The provider lists Cursor models from the account's catalog, keeps one local agent for the session and streams its replies, forwards Pi's active tools to the model, maps thinking levels onto each model's reasoning parameter, sends `fast=false` when the catalog lists it, and reports billed cost per turn. Extensions can run one-off completions through the `pi-provider-cursor/side-request` export.
