---
name: reproduce-and-fix
description: "Answer an abnormal Pi or provider report, then fix it only after a live repro. Use when the user points at something that looks wrong, asks why it happened, asks whether it is a bug, or asks to debug and fix it."
---

# Reproduce and fix

The user sees something that looks wrong, such as a footer percent, a compact, or a turn that stays on Working. They ask why, then whether it is a bug, then to fix it. Do these steps in order.

## Answer first

Explain the cause from the session and the code. Put the number they saw next to the check that disagreed with it. If it is not a bug, stop. A why question by itself is only this step.

## Show the bug before any edit

Start this step when they ask to fix it, including "if it is a bug, fix it". Do it before the first edit, without waiting to be asked.

Inside Rex (`$REX_BLOCK` set):

1. Tell them the tab name.
2. Run `.agents/skills/rex-live/rex-live.sh before SLUG DESC` with a normal interactive `pi`. Omit `--agent-dir`, so the pane loads the package in their usual settings.
3. Send each prompt that produces the symptom with `rex-live.sh prompt SLUG`. A prompt with no text reads stdin. A raw `rex send` is not replayed.

The left pane has to show the bug. Leave it up.

## Fix in a worktree

Use a sibling git worktree. Leave the main checkout unchanged, because the left pane loaded it. Symlink `node_modules` from the main checkout when the worktree has none. Do not commit unless they ask.

## Show the same prompts after the fix

In that same tab, run `rex-live.sh after SLUG DESC COMMAND`.

`COMMAND` starts a new `pi` with `--agent-dir` and a fresh `--session-dir`. In that agent dir, keep their other packages and point this repo's package entry at the worktree. `after` then sends the recorded prompts. Give it several minutes. Read both panes with `rex-live.sh capture SLUG`.

The left pane still shows the bug. The right pane runs the same prompts without it.

Outside Rex, say the live panes are unavailable. Run the repro with `pi -p`, fix in the worktree, then run `pi -p` again with the same prompts and an agent dir that loads the worktree.

Pane commands, the wait between prompts, and `rex-live.test.sh` are in `.agents/skills/rex-live/SKILL.md`.
