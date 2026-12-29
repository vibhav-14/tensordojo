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

answer=$(mktemp)
trap 'rm -f "$answer"' EXIT
failed=0
status=$(curl -sS --max-time 30 --retry 5 -o "$answer" -w '%{http_code}' "${SITE_URL%/}/version.txt") || failed=$?
live=""
unknown_host=6
if [ "$status" = 200 ]; then
  live=$(cat "$answer")
  [[ $live =~ ^[0-9a-f]{40}$ ]] || { echo "version.txt does not hold a commit." >&2 && exit 1; }
elif [ "$status" != 404 ] && [ $failed != $unknown_host ]; then
  # Nothing online yet looks different. Going on could put an old version online.
  if [ "$EVENT" != workflow_dispatch ]; then
    echo "The site did not say which commit is online (status $status, curl $failed)." >&2
    echo "To publish all the same, start Deploy by hand." >&2
    exit 1
  fi
fi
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
