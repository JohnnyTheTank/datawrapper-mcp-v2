#!/usr/bin/env bash
# Checks that a running HTTP server answers sensibly. Used after every deploy (deploy.yml) and on
# the Docker image in CI (ci.yml):
#
#   scripts/smoke-test.sh <base-url> [expected-version]
#
# With an expected version it first waits (up to a minute) until /healthz reports that version, so
# a blue-green deploy is checked on the new machine. /mcp is called without a token: initialize and
# tools/list must answer 401 with a WWW-Authenticate header that points to the resource metadata.
set -euo pipefail

base="${1:?usage: smoke-test.sh <base-url> [expected-version]}"
base="${base%/}"
want="${2:-}"

fail() {
  echo "::error::smoke test: $*" >&2
  exit 1
}

got=""
for i in $(seq 1 12); do
  got=$(curl -fsS --max-time 10 "$base/healthz" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p' || true)
  if [ -n "$got" ] && { [ -z "$want" ] || [ "$got" = "$want" ]; }; then break; fi
  echo "healthz reports '${got:-nothing}', waiting for ${want:-an answer} ($i/12)…"
  sleep 5
done
[ -n "$got" ] || fail "$base/healthz does not answer"
[ -z "$want" ] || [ "$got" = "$want" ] || fail "$base/healthz reports $got, expected $want"
echo "ok   healthz $got"

curl -fsS --max-time 10 "$base/.well-known/oauth-protected-resource/mcp" | grep -q '"resource"' ||
  fail "protected resource metadata"
curl -fsS --max-time 10 "$base/.well-known/oauth-authorization-server" | grep -q '"issuer"' ||
  fail "authorization server metadata"
curl -fsS --max-time 10 -o /dev/null "$base/privacy" || fail "/privacy"
echo "ok   OAuth metadata, /privacy"

if [[ "$base" == https://* ]]; then
  curl -fsS --max-time 10 -o /dev/null -D - "$base/" | grep -qi '^strict-transport-security: max-age=' ||
    fail "no Strict-Transport-Security header"
  echo "ok   HSTS"
fi

metadata="$base/.well-known/oauth-protected-resource/mcp"
initialize='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke-test","version":"1"}}}'
list='{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
for body in "$initialize" "$list"; do
  method=$(echo "$body" | sed -n 's/.*"method":"\([^"]*\)".*/\1/p')
  headers=$(curl -sS --max-time 10 -o /dev/null -D - -X POST "$base/mcp" \
    -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' --data "$body")
  status=$(echo "$headers" | head -1 | awk '{print $2}')
  [ "$status" = "401" ] || fail "/mcp $method without a token answered $status, expected 401"
  echo "$headers" | grep -i '^www-authenticate:' | grep -qF "resource_metadata=\"$metadata\"" ||
    fail "/mcp $method: WWW-Authenticate does not name $metadata"
  echo "ok   /mcp $method → 401 with resource metadata"
done
