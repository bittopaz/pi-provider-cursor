#!/usr/bin/env bash
# Live before/after proof in Rex panes: one tab per issue, a [Before] pane that
# reproduces it, and after the fix an [After] pane in the same tab running the
# same command. Workflow: SKILL.md next to this script.
set -euo pipefail

repo_root=$(cd "$(dirname "$0")/../.." && pwd)
state_dir="${TMPDIR:-/tmp}/rex-live"
mkdir -p "$state_dir"

die() { echo "rex-live.sh: $*" >&2; exit 1; }

usage() {
  cat >&2 <<'EOF'
Usage:
  rex-live.sh before SLUG DESC [COMMAND]  new tab SLUG; pane labeled "[Before] DESC"; runs COMMAND in it
  rex-live.sh after SLUG DESC [COMMAND]   "[After] DESC" pane split right in that tab; COMMAND defaults to the recorded before command
  rex-live.sh capture SLUG [LINES]        print recent output of every pane in tab SLUG (default 25 lines)
  rex-live.sh close SLUG                  close tab SLUG
EOF
  exit 2
}

require_rex() {
  [[ -n "${REX_BLOCK:-}" ]] || die "not inside a Rex terminal (\$REX_BLOCK unset), so the user has nothing to watch"
}

window_of() { # SLUG -> window_id, fails when no tab has that label
  local out
  out=$(rex window ls --json | jq -r --arg slug "$1" '[.windows[] | select(.label == $slug)][0].window_id // empty')
  [[ -n "$out" ]] || return 1
  printf '%s\n' "$out"
}

before_block_of() { # WINDOW_ID -> block_id of the "[Before]" pane
  rex window ls --json | jq -r --arg w "$1" '
    [.windows[] | select(.window_id == $w)][0]
    | [.. | objects | select(.block_id? and .label?) | select(.label | startswith("[Before]"))]
    | .[0].block_id // empty'
}

panes_of() { # WINDOW_ID -> "block_id<TAB>label" lines, [Before] first, [After] second
  rex window ls --json | jq -r --arg w "$1" '
    [.windows[] | select(.window_id == $w)][0]
    | [.. | objects | select(.block_id? and .label?)]
    | unique_by(.block_id)
    | sort_by(if (.label | startswith("[Before]")) then 0
              elif (.label | startswith("[After]")) then 1
              else 2 end)
    | .[] | "\(.block_id)\t\(.label)"'
}

run_in_pane() { # BLOCK_ID COMMAND (empty COMMAND leaves the pane at its prompt)
  local block=$1 cmd=$2
  [[ -n "$cmd" ]] || return 0
  sleep 0.6 # let the pane's bash start reading the pty; input buffers meanwhile
  rex send -b "$block" "$cmd"
  rex send-key -b "$block" enter
}

open_before() { # SLUG DESC [COMMAND]
  require_rex
  local slug=$1 desc=$2 cmd=${3:-}
  if window_of "$slug" >/dev/null; then
    die "tab '$slug' already exists. Run 'after $slug ...' for the post-fix pane, or 'close $slug' first."
  fi
  local created block win
  created=$(rex run --label "[Before] $desc" -c "$repo_root" --json -- bash)
  block=$(printf '%s' "$created" | jq -er '.block_ids[0]')
  win=$(printf '%s' "$created" | jq -er '.window_id')
  rex window rename "$win" "$slug"
  if [[ -n "$cmd" ]]; then printf '%s\n' "$cmd" > "$state_dir/$slug.cmd"; fi
  run_in_pane "$block" "$cmd"
  printf 'tab=%s\nwindow_id=%s\nbefore_block=%s\n' "$slug" "$win" "$block"
}

open_after() { # SLUG DESC [COMMAND]
  require_rex
  local slug=$1 desc=$2 cmd=${3:-}
  local win before
  win=$(window_of "$slug") || die "no tab '$slug'. Run 'before $slug DESC [COMMAND]' first."
  before=$(before_block_of "$win")
  [[ -n "$before" ]] || die "no [Before] pane left in tab '$slug'"
  if [[ -z "$cmd" ]]; then
    cmd=$(cat "$state_dir/$slug.cmd" 2>/dev/null) || true
    [[ -n "$cmd" ]] || die "no recorded before command for '$slug'; pass COMMAND explicitly"
    echo "rex-live.sh: reusing before command: $cmd" >&2
  fi
  local created block
  created=$(rex split -b "$before" --split=right --label "[After] $desc" -c "$repo_root" --json -- bash)
  block=$(printf '%s' "$created" | jq -er '.block_ids[0]')
  run_in_pane "$block" "$cmd"
  printf 'tab=%s\nafter_block=%s\n' "$slug" "$block"
}

capture_panes() { # SLUG [LINES]
  require_rex
  local slug=$1 lines=${2:-25}
  local win
  win=$(window_of "$slug") || die "no tab '$slug'"
  local block label
  while IFS=$'\t' read -r block label; do
    echo "===== $label ($block) ====="
    rex capture -b "$block" --trim 2>/dev/null | tail -n "$lines" || true
    echo
  done < <(panes_of "$win")
}

close_tab() { # SLUG
  require_rex
  local slug=$1
  local win
  win=$(window_of "$slug") || die "no tab '$slug'"
  rex window close "$win"
  rm -f "$state_dir/$slug.cmd"
  echo "closed tab '$slug'"
}

case "${1:-}" in
  before)  shift; [[ $# -ge 2 && $# -le 3 ]] || usage; open_before "$@" ;;
  after)   shift; [[ $# -ge 2 && $# -le 3 ]] || usage; open_after "$@" ;;
  capture) shift; [[ $# -ge 1 && $# -le 2 ]] || usage; capture_panes "$@" ;;
  close)   shift; [[ $# -eq 1 ]] || usage; close_tab "$@" ;;
  *) usage ;;
esac
