#!/bin/sh
# Starts the built app against a THROWAWAY database and runs every end-to-end suite.
# The suites write and delete data: never point DATABASE_URL at a real instance.
# Usage: DATABASE_URL=postgresql://...@localhost:5432/scratch sh scripts/ci-e2e.sh
# Needs `npm run build` first. Used by .github/workflows/ci.yml.
set -eu
case "${DATABASE_URL:-}" in
  *@localhost:*/*scratch*|*@127.0.0.1:*/*scratch*) ;;
  *) echo "DATABASE_URL must be a local database with 'scratch' in its name"; exit 1 ;;
esac
PORT="${PORT:-3092}"
BASE="http://localhost:$PORT"

# Test identities, as documented at the top of test-key-tiers.mjs. Not secrets.
export FLUXION_API_KEY=legacy-test-key
export FLUXION_AGENT_KEYS='{"Full@test":"k-full","Fionn@test":"k-fionn","Gateway@test":"k-gw","Reader@test":"k-reader","Writer@test":"k-writer","Closer@test":"k-closer","Bad@test":"k-bad"}'
export FLUXION_AGENT_ACCESS='{"Fionn@test":{"tier":"full","personal":true},"Gateway@test":{"tier":"read","personal":true},"Reader@test":{"tier":"read"},"Writer@test":{"tier":"write"},"Closer@test":{"tier":"close"},"Bad@test":{"tier":"admin"}}'
FLUXION_OPERATOR_PASSWORD_HASH=$(printf 'correct horse battery\ncorrect horse battery\n' | node scripts/set-operator-password.mjs | cut -d= -f2)
export FLUXION_OPERATOR_PASSWORD_HASH

npx prisma db push --skip-generate
node scripts/ci-seed.mjs
LOG=$(mktemp)
node_modules/.bin/next start -H 127.0.0.1 -p "$PORT" >"$LOG" 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for i in $(seq 1 60); do
  curl -sf -o /dev/null "$BASE/login" && break
  [ "$i" = 60 ] && { cat "$LOG"; echo "server did not start"; exit 1; }
  sleep 1
done

failed=""
for suite in test-mcp-tools test-mcp-sessions test-trail-sync test-key-tiers test-dashboard-login test-mcp-session-auth; do
  echo "=== $suite"
  node "scripts/$suite.mjs" "$BASE" || failed="$failed $suite"
done
echo "=== verify-hardening"
sh scripts/verify-hardening.sh "$BASE" || failed="$failed verify-hardening"

if [ -n "$failed" ]; then echo "FAILED:$failed"; echo "--- server log"; tail -50 "$LOG"; exit 1; fi
echo "ALL SUITES PASSED"
