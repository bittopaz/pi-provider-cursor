---
name: rex-live
description: "Show a bug live in Rex, then verify the fix in the same tab. Inside a Rex terminal ($REX_BLOCK set), use this for every bug fix in this repo and whenever the user asks to see it in Rex."
---

# Rex live proof

Inside Rex, a bug fix uses one tab. The left pane reproduces the bug. After the fix, the right pane runs the same command and the same follow-up prompts. Do this without being asked. Outside Rex, use a plain `pi -p` run for both the repro and the verify.

## Commands

```sh
.agents/skills/rex-live/rex-live.sh before SLUG DESC [COMMAND]
.agents/skills/rex-live/rex-live.sh prompt SLUG [TEXT]
.agents/skills/rex-live/rex-live.sh after SLUG DESC [COMMAND]
.agents/skills/rex-live/rex-live.sh replay SLUG
.agents/skills/rex-live/rex-live.sh capture SLUG [LINES]
.agents/skills/rex-live/rex-live.sh close SLUG
```

`prompt` with no TEXT reads stdin. That is how a long prompt is recorded.

## Steps

1. Run `before`. Tell the user the tab name.
2. Send every later prompt with `prompt`. A raw `rex send` is not replayed.
3. Fix the code.
4. Run `after`. It splits the right pane, starts the recorded command, and sends the recorded prompts after each turn settles.
5. Run `capture`. Report what the two panes show.

`replay` sends the recorded prompts again if `after` stopped early. Record every prompt before `after`. A prompt recorded later is sent to the left pane.

The left pane takes focus. The right pane opens beside it. `after` waits for each turn, so give that command several minutes when prompts were recorded.

After a change to `rex-live.sh`, run `.agents/skills/rex-live/rex-live.test.sh`.
