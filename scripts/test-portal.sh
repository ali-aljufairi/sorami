#!/usr/bin/env bash
set -euo pipefail
# Pass packages to check only those, e.g. scripts/test-portal.sh ./internal/handlers/quiz/...
# Local runs reuse Go's test cache; CI runs every test again.
cd "$(dirname "$0")/../lang-portal"
packages=("${@:-./...}")
count=()
if [[ "${CI:-}" == "true" ]]; then count=(-count=1); fi
go build "${packages[@]}"
go vet "${packages[@]}"

POSTGRES_PASSWORD="$(openssl rand -hex 24)"
export POSTGRES_PASSWORD
container="$(docker run --pull=never --rm --detach --tmpfs /var/lib/postgresql/data \
  --publish 127.0.0.1::5432 --env POSTGRES_PASSWORD postgres:17-alpine)"
trap 'docker rm -f "$container" >/dev/null' EXIT
endpoint="$(docker port "$container" 5432/tcp)"
[[ "$endpoint" =~ ^127\.0\.0\.1:[0-9]+$ ]]
for _ in {1..60}; do
  if docker exec "$container" pg_isready -q -U postgres -h 127.0.0.1; then break; fi
  sleep 0.2
done
docker exec "$container" pg_isready -q -U postgres -h 127.0.0.1
export SORAMI_TEST_DSN="postgres://postgres:$POSTGRES_PASSWORD@$endpoint/postgres?sslmode=disable"
unset POSTGRES_PASSWORD
export SORAMI_DASHBOARD_TEST_DSN="$SORAMI_TEST_DSN"
go test ${count[@]+"${count[@]}"} "${packages[@]}"
if [[ $# -eq 0 || " $* " == *"internal/handlers/quiz"* ]]; then
  go test -tags=quiz_postgres ${count[@]+"${count[@]}"} ./internal/handlers/quiz
fi
