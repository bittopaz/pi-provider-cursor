# Count every model call

Count every model call puts each model call in a tool turn on the final reply's input, output, cache, and cost. `totalTokens` on that reply stays the latest call, which is the figure the context percentage uses.

## Sub-features

- `usage-sum` makes the final reply's input, output, and cache add up to more than its `totalTokens`.
- `usage-once` keeps that same total when every assistant message in the turn is added, so tool-round messages are not counted a second time.

## How to get to it (user POV)

- Run `pi -e <repo> --model cursor/grok-4.6 --tools read` and ask it to read a file in the current directory, then reply with the file's text.
- In an interactive session with `read` enabled, ask the same question and read the footer after the reply. The token counters and the dollar figure include the tool round. The context percentage still follows the latest call.

## Driving it with verify.sh

Preconditions:

- `verify.sh doctor` printed `auth api_key` and `grok-4.6`.
- The scratch directory is the process working directory. The harness writes `marker.txt` there containing `verify-marker` before the prompt.

- **Ask for the file.** Run `.agents/skills/verify/verify.sh usage`. The command exits 0.
- **See the tool finish.** `evidence/usage/events.jsonl` contains a `tool_execution_end` event with `toolName` `read` and `isError` false, and the last assistant text contains `verify-marker`.
- **See every call in the final reply.** The last assistant `message_end` has `stopReason` `stop`. Its `input + output + cacheRead + cacheWrite` is greater than its `totalTokens`, and `totalTokens` is greater than 0. An earlier assistant `message_end` has `stopReason` `toolUse`.
- **See the calls once.** Adding `input + output + cacheRead + cacheWrite` across every assistant `message_end` equals that final sum. `usage.cost.total` is a number no greater than 5.

## Gotchas

- A reply that never calls `read` is one model call. The component sum then equals `totalTokens`, and this feature fails. Do not drop the inequality because the marker text looks right.
- `totalTokens` is the context figure. Do not assert that it equals the component sum. That equality is the old bug, where only the latest call was kept.
- Tool-round messages stay at zero usage. Their calls are included in the final reply. Stamping those messages as well makes the all-message sum larger than the final reply, and this feature fails.
- When Cursor returns `chargedCents`, `cost.total` is that bill rather than the catalog product of the summed tokens. The drive checks that a cost is present and is at most $5. It does not recompute the catalog rate.
- This drive bills one tool turn. Do not run it after a drive whose reported cost already exceeded $5.
