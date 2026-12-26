#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
key=$(grep '^NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=' ../lang-portal/frontend/.env.local | tail -1 | cut -d= -f2- | tr -d "\"'")
case "$key" in pk_test_*) ;; *) echo "The preview needs a development Clerk key" >&2; exit 1 ;; esac
EXPO_PUBLIC_SITE_URL="http://localhost:${PORT:-8090}" EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY="$key" \
  EXPO_PUBLIC_TEST_LEARNER="${EXPO_PUBLIC_TEST_LEARNER:-sorami-mobile+clerk_test@example.com}" \
  CI=1 pnpm exec expo export --platform web --output-dir dist-web --clear
[ "${1:-}" = "--build-only" ] || exec node scripts/web-server.mjs
