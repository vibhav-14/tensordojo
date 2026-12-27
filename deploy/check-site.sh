#!/usr/bin/env bash
# Asks a running site for what a visitor needs, and fails if any of it is missing:
#   bash deploy/check-site.sh https://site.example
set -euo pipefail
site=${1:?Give the address of the site}
site=${site%/}

get() { curl -fsS --max-time 30 --retry 8 --retry-delay 5 --retry-all-errors "$site$1"; }
expect() { # what it is, path, text it must hold
  # Read whole before searching: grep -q would close the pipe early.
  local body
  body=$(get "$2")
  if ! grep -qF -- "$3" <<<"$body"; then
    echo "FAILED: $1 ($2) does not hold: $3" >&2
    exit 1
  fi
  echo "ok: $1"
}

expect "the home page" / "TensorDojo"
expect "the problem list" /problems "/problems/sigmoid"
expect "a lesson's course" /learn "/learn/"
expect "the catalogue, for the browser" /data/catalogue.json '"slug"'
expect "the Python runner" /python/python.worker.js "PYODIDE_VERSION"
# Through the Worker and the API to the database, which may have been asleep.
expect "the API and its database" "/api/problems?pageSize=1" '"total"'
expect "who is signed in: nobody" /api/session '"status":"success"'
status=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$site/problems/no-such-problem")
[ "$status" = 404 ] || { echo "FAILED: an unknown page answers $status" >&2; exit 1; }
echo "ok: an unknown page is a 404"
