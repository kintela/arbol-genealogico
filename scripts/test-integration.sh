#!/usr/bin/env bash
# Tests de integración (test/integration) contra Supabase LOCAL en Docker, nunca contra el remoto.
# Resetea la BD local (migraciones + seed.sql) antes de empezar.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "$(find test/integration -name '*.test.ts' | head -1)" ]; then
  echo "Sin tests de integración todavía."; exit 0
fi
docker info >/dev/null 2>&1 || { echo "Docker no está arrancado: ábrelo y vuelve a ejecutar." >&2; exit 1; }
supabase status >/dev/null 2>&1 || supabase start
supabase db reset >/dev/null
. scripts/supabase-local-env.sh
exec npx vitest run --config vitest.integration.config.mts "$@"
