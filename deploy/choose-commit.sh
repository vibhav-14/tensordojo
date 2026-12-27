#!/usr/bin/env bash
# Prints the commit to publish, or nothing when this run must not publish. Asks the site which commit
# is online (version.txt, written by the release).
#
#   EVENT=schedule REF=<commit> SITE_URL=https://site.example bash deploy/choose-commit.sh
#
# At night: the commit that is online, built again. It passed its checks, and a version somebody went
# back to stays. After a merge: that commit, unless something newer is online already, as when an old
# CI run is started again. By hand: always the commit given.
set -euo pipefail
: "${EVENT:?}" "${REF:?}" "${SITE_URL:?}"

live=$(curl -fsS --max-time 30 --retry 3 --retry-all-errors "${SITE_URL%/}/version.txt" 2>/dev/null || true)
[[ $live =~ ^[0-9a-f]{40}$ ]] || live=""
# A commit this repository does not know is not part of it either.
contains() { git merge-base --is-ancestor "$2" "$1" 2>/dev/null; }

case "$EVENT" in
  schedule)
    if [ -z "$live" ]; then
      echo "Nothing is online yet, so there is nothing to build again." >&2
    elif ! contains "$REF" "$live"; then
      echo "What is online ($live) is not part of main." >&2
    else
      echo "$live"
    fi
    ;;
  workflow_run)
    if [ -n "$live" ] && ! contains "$REF" "$live"; then
      echo "What is online ($live) is not part of $REF. To publish it all the same, start Deploy by hand." >&2
    else
      echo "$REF"
    fi
    ;;
  *) echo "$REF" ;;
esac
