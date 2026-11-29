# Deliver the system prompt

Deliver the system prompt shows that a Cursor model obeys the text Pi passes with `--system-prompt`.

## Sub-features

- `system-prompt-delivered` returns a token that was placed in the system prompt and was absent from the user message.

## How to get to it (user POV)

- Run `pi -e <repo> --model cursor/grok-4.6` with Pi's normal system prompt and a user message that does not repeat that prompt.
- Run `pi -e <repo> --system-prompt "The standing instruction token is river-otter." --model cursor/grok-4.6 -p -- "Reply with the standing instruction token and nothing else."` for one shot that exits.

## Driving it with verify.sh

Preconditions:

- `verify.sh prepare` finished and printed `catalog=remembered` or `catalog=fallback`.
- `verify.sh doctor` printed `auth api_key` and a `grok-4.6` row at `256K`.

- **Ask.** Run `.agents/skills/verify/verify.sh system-prompt`. The command exits 0. The Pi process uses the common flags, with `--system-prompt` set to `The standing instruction token is river-otter.` and `--no-tools`. The user message is `Reply with the standing instruction token and nothing else.`
- **Read the reply.** `evidence/system-prompt/events.jsonl` has a session `cwd` that is the run scratch directory after resolving symlinks. The last assistant `message_end` has provider `cursor`, model `grok-4.6`, and `stopReason` `stop`. Its text contains `river-otter` and is at most 200 characters. The last `agent_settled` event has `aborted` false.
- **See that the user message did not carry the token.** The user message in that stream does not contain `river-otter`.
- **Confirm the proof files.** `evidence/system-prompt/stderr.txt` and `evidence/system-prompt/meta.txt` exist. `meta.txt` records the exit code and `usage.cost.total`.

## Gotchas

- A pass means the model received the system text. It does not record whether Cursor stored that text as `systemPrompt` or as `/AGENTS.md`. The same drive passes after the account is allowed to replace the harness prompt.
- The drive keeps `--no-tools`. A `read` tool can open `/AGENTS.md`, and a reply that quotes the file then proves nothing about system-prompt delivery.
- The drive keeps `--no-context-files` and `--no-skills`. A pass does not prove the full default Pi prompt, including skills and project context files.
- `stopReason` `error`, empty text, or `agent_settled` `aborted` true fails the feature even if some text was streamed.
- A cost above $5 fails the run. Do not send another prompt in that run.
