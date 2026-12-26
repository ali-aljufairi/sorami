#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
logs="${SORAMI_TEST_LOGS:-${TMPDIR:-/tmp}/sorami-test-stack}"
mkdir -p "$logs"
web_env="$root/lang-portal/frontend/.env.local"
value() { { grep "^$2=" "$1" || true; } | tail -1 | cut -d= -f2- | tr -d "\"'"; }

issuer="${SORAMI_TEST_CLERK_ISSUER:-https://$(value "$web_env" NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY | sed 's/^pk_test_//' | base64 -d 2>/dev/null | tr -d '$')}"
case "$issuer" in
  https://*.clerk.accounts.dev) ;;
  *) echo "The test stack needs a development Clerk key in $web_env" >&2; exit 1 ;;
esac

pids=()
cleanup() {
  trap - EXIT INT TERM
  for pid in "${pids[@]}"; do pkill -P "$pid" 2>/dev/null || true; kill "$pid" 2>/dev/null || true; done
  docker stop sorami-mobile-test >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

unset DATABASE_URL
export DB_HOST=127.0.0.1 DB_PORT=55432 DB_USER=postgres DB_PASSWORD=mobiletest DB_NAME=sorami
export DB_SSL_MODE=disable APP_ENV=development SENTRY_DSN= VALKEY_HOST=
docker run -d --rm --name sorami-mobile-test -p 127.0.0.1:55432:5432 \
  -e POSTGRES_PASSWORD="$DB_PASSWORD" -e POSTGRES_DB="$DB_NAME" pgvector/pgvector:pg17 >/dev/null
until docker exec sorami-mobile-test psql -h 127.0.0.1 -U postgres -d "$DB_NAME" -c 'select 1' >/dev/null 2>&1; do sleep 1; done

cd "$root/lang-portal"
go run cmd/migrate/main.go up >"$logs/migrate.log" 2>&1
go run ./cmd/seed -path "$PWD/data/cleaned_json/db" >"$logs/seed.log" 2>&1
go build -o "$logs/api" ./cmd/api
PORT=18080 "$logs/api" >"$logs/api.log" 2>&1 &
pids+=($!)

python_service() {
  cd "$root/$1"
  set -a; [ ! -f .env ] || . ./.env; set +a
  export OPENAI_API_KEY="${OPENAI_API_KEY:-$(value "$web_env" OPENAI_API_KEY)}"
  export GOOGLE_API_KEY="${GOOGLE_API_KEY:-$(value "$web_env" GEMINI_API_KEY)}"
  export CLERK_ISSUER="$issuer" CLERK_JWKS_URL= CLERK_AUDIENCE= GMAIL_USER= GMAIL_PASS=
  export GO_BACKEND_URL=http://127.0.0.1:18080 API_BASE_URL=http://127.0.0.1:18080
  export UV_PROJECT_ENVIRONMENT="$logs/venv-$1"
  exec uv run --frozen --no-dev uvicorn api:api --host 127.0.0.1 --port "$2"
}
(python_service writing-practice 18001) >"$logs/writing.log" 2>&1 &
pids+=($!)
(python_service agent 18002) >"$logs/agent.log" 2>&1 &
pids+=($!)

cd "$root/lang-portal/frontend"
GO_BACKEND_URL=http://127.0.0.1:18080 WRITING_SERVICE_URL=http://127.0.0.1:18001 \
  AGENT_SERVICE_URL=http://127.0.0.1:18002 NEXT_PUBLIC_SENTRY_DSN= SENTRY_DSN= NEXT_PUBLIC_POSTHOG_KEY= \
  pnpm exec next dev --turbopack -H 127.0.0.1 -p 3100 >"$logs/next.log" 2>&1 &
pids+=($!)
echo "Test stack ready at http://localhost:3100. Logs are in $logs."
wait
