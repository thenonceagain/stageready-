#!/usr/bin/env bash
set -euo pipefail
: "${PREVIEW_PASSWORD:?Set PREVIEW_PASSWORD}"
base=http://localhost:8081
jar=$(mktemp)
trap 'rm -f "$jar"' EXIT
user="smoke_$(openssl rand -hex 6)"
test "$(curl -sS -o /dev/null -w '%{http_code}' "$base/")" = 401
curl -fsS "$base/api/health"
curl -fsS -u "preview:$PREVIEW_PASSWORD" "$base/" | grep -q '<title>StageReady | Practice. Prepare. Perform.</title>'
test "$(curl -sS -u "preview:$PREVIEW_PASSWORD" -o /dev/null -w '%{http_code}' "$base/api/songs")" = 401
curl -fsS -u "preview:$PREVIEW_PASSWORD" -c "$jar" \
  -H 'Content-Type: application/json' -H 'X-StageReady-Request: 1' \
  -d "{\"username\":\"$user\",\"password\":\"$(openssl rand -hex 16)\"}" "$base/api/auth/register" >/dev/null
# curl treats http://localhost as secure for cookies.
# Check secure cookie attributes and that the cookie authenticates the API.
awk -F '\t' '$6 == "stageready_session" && $4 == "TRUE" {found=1} END {exit !found}' "$jar"
curl -fsS -u "preview:$PREVIEW_PASSWORD" -b "$jar" "$base/api/songs" | grep -q '^\[\]'
curl -fsS -u "preview:$PREVIEW_PASSWORD" -b "$jar" -H 'X-StageReady-Request: 1' -X POST "$base/api/auth/logout" >/dev/null
test "$(curl -sS -u "preview:$PREVIEW_PASSWORD" -b "$jar" -o /dev/null -w '%{http_code}' "$base/api/songs")" = 401
printf '\nCloud preview smoke checks passed.\n'
