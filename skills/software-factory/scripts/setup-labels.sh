#!/usr/bin/env bash
# Creates the factory's labels in the current repo (from github/labels.tsv), skipping ones that exist.
# Usage: setup-labels.sh [--dry-run] [extra-area ...]   e.g. setup-labels.sh area:web area:api
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
dry=0; if [[ "${1:-}" == --dry-run ]]; then dry=1; shift; fi
existing=$(gh label list --limit 500 --json name --jq '.[].name')
create() {
  if grep -qxF "$1" <<<"$existing"; then echo "exists  $1"; return; fi
  if ((dry)); then echo "would create  $1"; else gh label create "$1" --color "$2" --description "$3" >/dev/null && echo "created $1"; fi
}
while IFS=$'\t' read -r name color desc; do create "$name" "$color" "$desc"; done <"$here/github/labels.tsv"
for a in "$@"; do
  [[ "$a" =~ ^area:[a-z0-9][a-z0-9-]*$ ]] || { echo "skip bad area label: $a" >&2; continue; }
  create "$a" "BFD4F2" "Product area, used to keep parallel lanes apart"
done
