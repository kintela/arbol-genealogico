#!/usr/bin/env bash
# Migraciones de Supabase (ver «Flujo de migraciones» en AGENTS.md). Uso:
#   npm run db:new <nombre>   crea supabase/migrations/<fecha>_<nombre>.sql
#   npm run db:reset          recrea la BD LOCAL con las migraciones y seed.sql (la arranca si hace falta)
#   npm run dev:local         next dev contra la BD LOCAL, con las migraciones pendientes aplicadas (no borra datos)
#   npm run db:types          genera src/lib/supabase/database.types.ts desde la BD LOCAL
#   npm run db:link           enlaza el repo con el proyecto remoto (una vez por equipo)
#   npm run db:push           enseña las migraciones pendientes, pide confirmación y las aplica en el REMOTO
set -euo pipefail
cd "$(dirname "$0")/.."

TYPES=src/lib/supabase/database.types.ts
fail(){ echo "❌ $*" >&2; exit 1; }
# Valor de una clave de .env.local, sin cargar el resto del fichero
env_local(){ [ -f .env.local ] && sed -n "s/^$1=//p" .env.local | tail -1 | tr -d "\"'\r" || true; }
start_local(){
  docker info >/dev/null 2>&1 || fail "Docker no está arrancado: ábrelo y repite."
  supabase status >/dev/null 2>&1 || supabase start
}
# La CLI 3 cambió los flags: el remoto es --remote y lo local va por defecto; en la 2 son --linked y --local
is_v3(){ supabase db push --help 2>/dev/null | grep -q -- '--remote'; }
use_db_password(){
  local pass; pass="${SUPABASE_DB_PASSWORD:-$(env_local SUPABASE_DB_PASSWORD)}"
  if [ -n "$pass" ]; then export SUPABASE_DB_PASSWORD="$pass"; fi
}

case "${1:-}" in
  new)
    [ -n "${2:-}" ] || fail "Falta el nombre: npm run db:new crear_facturas"
    supabase migration new "$2" </dev/null >/dev/null
    FILE="$(ls supabase/migrations/*.sql | tail -1)"
    printf -- '-- Motivo:\n-- Efecto sobre los datos existentes:\n-- Cómo revertir:\n\n' > "$FILE"
    echo "✅ $FILE"
    echo "   Escribe el SQL y pruébalo: npm run db:reset && npm run db:types"
    ;;
  reset)
    start_local
    supabase db reset
    ;;
  dev)
    start_local
    supabase migration up </dev/null || fail "Una migración falla en local. Si editaste una que ya habías probado: npm run db:reset"
    . scripts/supabase-local-env.sh
    echo "🧪 App contra Supabase LOCAL ($NEXT_PUBLIC_SUPABASE_URL). Datos: http://127.0.0.1:54323"
    shift
    exec npx next dev "$@"
    ;;
  types)
    start_local
    LOCAL=(--local); if is_v3; then LOCAL=(); fi
    TMP="$(mktemp)"; trap 'rm -f "$TMP"' EXIT
    # La CLI lee .env.local y usaría la contraseña remota: la local es siempre «postgres», solo para este comando
    SUPABASE_DB_PASSWORD=postgres supabase gen types typescript ${LOCAL[@]+"${LOCAL[@]}"} --schema public --agent no > "$TMP"
    grep -q 'export type Database' "$TMP" || fail "La CLI no devolvió tipos: $TYPES se queda como estaba."
    cat "$TMP" > "$TYPES"
    echo "✅ $TYPES actualizado"
    ;;
  link)
    REF="${SUPABASE_PROJECT_REF:-$(env_local SUPABASE_PROJECT_REF)}"
    [ -n "$REF" ] || fail "Falta SUPABASE_PROJECT_REF en .env.local (Supabase > Project Settings > General)."
    use_db_password
    supabase link --project-ref "$REF"
    ;;
  push)
    # Solo una persona en su terminal: los agentes no tocan la base de datos remota
    { [ -t 0 ] && [ -t 1 ]; } || fail "db:push cambia la base de datos real: ejecútalo tú en tu terminal."
    [ -z "$(git status --porcelain -- supabase/migrations)" ] || fail "Hay migraciones sin commitear: haz commit antes de aplicarlas."
    TARGET=--linked; if is_v3; then TARGET=--remote; fi
    use_db_password
    echo "🔍 Migraciones pendientes en la base de datos REAL:"
    PLAN="$(supabase db push "$TARGET" --dry-run --agent no 2>&1)" || { echo "$PLAN"; fail "No pude consultarla. ¿Repo sin enlazar? npm run db:link"; }
    echo "$PLAN"
    if echo "$PLAN" | grep -qi 'up to date'; then exit 0; fi
    read -r -p "¿Aplicarlas en la base de datos REAL? Escribe si: " OK
    case "$OK" in si|sí|SI|SÍ) ;; *) echo "Cancelado: no se ha aplicado nada."; exit 1 ;; esac
    supabase db push "$TARGET" --yes --agent no
    ;;
  *) fail "Uso: scripts/db.sh new <nombre> | reset | dev | types | link | push" ;;
esac
