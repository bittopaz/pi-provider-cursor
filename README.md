# pi-provider-cursor

This package is a [Pi](https://github.com/earendil-works/pi) provider for the models on your Cursor account. It lists those models, keeps one local Cursor agent for the session, and streams that agent's replies.

## Install

```sh
pi install git:github.com/bittopaz/pi-provider-cursor
```

For one run, load it without installing.

```sh
pi -e git:github.com/bittopaz/pi-provider-cursor
```

Append `@v0.0.4` to that address to pin this release. In a checkout of this repo, run `pi -e .`.

## Choose a model

Set `CURSOR_API_KEY`, or run `/login` in Pi and choose Cursor.

```sh
pi --model cursor/grok-4.6
```

The id after `cursor/` comes from your account's catalog. With no API key, or with nothing saved, the only model is `grok-4.6`. When a list is saved, Pi uses it if the network is off or the list call fails.

## What a session does

The agent sees an empty file tree. Your workspace, your Cursor rules, and your Cursor plugins stay out. Pi passes every active tool, including extension tools such as `agent`. Each call runs in Pi, and the result goes back to the model. With no active tools, the agent receives none. Escape rejects a waiting tool call and cancels the run.

The same agent stays across turns that only append. The first turn sends the transcript. Later turns send only the new user text. A shorter transcript, or one whose earlier turns differ, replaces that agent and sends the transcript again. That agent writes each past tool call as "The read tool already ran with ...". It leaves thinking text out.

Images go on the model request and stay out of the transcript text.

## Models

Cursor does not report a context window, so this package publishes one. Output is 16,384 tokens. An id missing from the table is 128,000 tokens.

| Context tokens | Model ids |
| --- | --- |
| 200,000 | `composer-2.5`, `default`, `glm-5.2` |
| 256,000 | `grok-4.5`, `grok-4.6` |
| 262,144 | `kimi-k2.7-code` |
| 500,000 | `grok-4.7` |
| 1,000,000 | `glm-5p3`, `glm-5p3-flash` |
| 1,048,576 | `deepseek-v41-flash-1017`, `kimi-k3` |

When the catalog has a `context` value equal to that window, the request sends it.

If the catalog lists `reasoning`, `reasoning_effort`, `effort`, or `thinking`, the thinking picker uses that parameter's values. Off sends the first of `off`, `none`, and `false` that the catalog lists. A model with none of those parameters has thinking off.

When the catalog lists `fast` as `false`, every request sends `fast=false`, at every thinking level.

## Side requests

An extension can run one completion outside the chat.

```ts
import { completeCursorSideRequest } from "pi-provider-cursor/side-request";

const result = await completeCursorSideRequest({
	model: { id: "grok-4.6" },
	prompt: "Name this session in five words.",
});
```

You get `{ text, stopReason }`. A failure returns `{ stopReason: "error", errorMessage }` and does not throw, including a missing API key. `systemPrompt` works only on accounts with that entitlement.

## Develop

On Node 24, use 24.22.3 or newer. Node 26 and later need 26.13.1 or newer. Node 25 is outside the supported range. With [mise](https://mise.jdx.dev), `mise install` installs the pinned Node.

```sh
npm test
npm run typecheck
npm run build
```

Commit a non-empty `## [Unreleased]` section in `CHANGELOG.md` first. Match the sections already in that file. Run `mise run release 0.0.5` with the version you are shipping. The task dates that entry, bumps the version, runs the checks, tags, and pushes `main` and the tag. The tag push creates the GitHub Release.

This package is a renamed fork of [pi-cursor-sdk](https://github.com/fitchmultz/pi-cursor-sdk).
