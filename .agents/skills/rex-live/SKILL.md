---
name: rex-live
description: "Show live proof in Rex panes the user can watch: a [Before] pane reproduces the bug, and after the fix an [After] pane in the same tab reruns the same command. Trigger only inside a Rex terminal ($REX_BLOCK set): use by default for every live repro or live verify in this repo, and whenever the user asks to see it in Rex."
---

# Rex live proof

Repro and verify happen where the user can watch: Rex panes side by side in one tab. One pane shows the failure, the other shows the same command after the fix. That pair is the default; the user should not have to ask for it.

This skill applies only when the agent runs inside a Rex terminal (`$REX_BLOCK` set). Outside Rex there is nothing to watch: do the repro and verify with a plain `pi -p` run instead.

## Run

```sh
.agents/skills/rex-live/rex-live.sh before SLUG DESC [COMMAND]  # new tab SLUG, pane titled "[Before] DESC", runs COMMAND
.agents/skills/rex-live/rex-live.sh after SLUG DESC [COMMAND]   # "[After] DESC" pane split right in that tab; reuses the before command when COMMAND is omitted
.agents/skills/rex-live/rex-live.sh capture SLUG [LINES]        # recent output of every pane in the tab
.agents/skills/rex-live/rex-live.sh close SLUG                   # close the tab
```

## Workflow

1. **Before.** When a bug needs reproducing, open the tab (`before`) and run the repro live in the pane. The command is usually a `.agents/skills/verify/verify.sh` drive, a one-shot `pi -p '...'`, or `pi` started so you can send the prompt into it next. Tell the user which tab to watch.
2. Fix the code.
3. **After.** Run `after` with the command omitted: it replays the recorded before command, so both panes show the same run. For an interactive `pi` repro, pass the same COMMAND explicitly instead.
4. `capture SLUG`, read both panes, and report what they show. The diff between the panes is the proof.

## Notes

- Panes run `bash` in the repo root. Keep driving either pane with `rex send -b <block> 'TEXT' && rex send-key -b <block> enter`, using the block id the script prints.
- The `[Before]` pane takes focus; `[After]` opens beside it in the same tab.
- Outside Rex (`$REX_BLOCK` unset) the script exits with that reason. Say the live view is unavailable and fall back to a plain `pi -p` run.
