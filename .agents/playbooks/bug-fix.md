---
extends: bug-fix
when: A bug fix in this package, including one the user reports as abnormal behavior and asks to debug or fix.
---

Follow `.agents/skills/reproduce-and-fix/SKILL.md` when the user reports that behavior. The two changes below are that skill's Rex steps.

- **After** "Reproduce it yourself on the matching surface via the driver skill" show the bug in a normal interactive `pi` in a new Rex tab, before any edit. Record every prompt with `rex-live.sh prompt`.
- **Before** "Verify on the same surface." fix in a worktree, then run `rex-live.sh after` in that same tab. The right pane loads the worktree and receives the recorded prompts.
