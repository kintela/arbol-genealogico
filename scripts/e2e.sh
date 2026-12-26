#!/usr/bin/env bash
# E2E contra Supabase LOCAL (Docker), nunca contra el proyecto remoto:
#   1. comprueba Docker, 2. arranca Supabase local si no está, 3. resetea la BD
#   (migraciones de supabase/migrations + supabase/seed.sql), 4. lanza Playwright con
#   las claves locales (tienen prioridad sobre .env.local) en el puerto E2E_PORT.
# Uso: npm run test:e2e [-- <argumentos de playwright>]   (p. ej. -- --project=chromium)
set -euo pipefail
cd "$(dirname "$0")/.."

docker info >/dev/null 2>&1 || {
  echo "Docker no está arrancado: abre Docker Desktop (u OrbStack) y vuelve a ejecutar." >&2; exit 1; }
supabase status >/dev/null 2>&1 || supabase start
# db reset actúa sobre la BD local por defecto (el remoto exige --linked/--remote)
[ "${E2E_SKIP_DB_RESET:-0}" = 1 ] || supabase db reset >/dev/null

. scripts/supabase-local-env.sh
export E2E_PORT="${E2E_PORT:-3100}"

exec npx playwright test "$@"
