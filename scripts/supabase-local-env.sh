#!/usr/bin/env bash
# Se carga con `.` desde e2e.sh y db.sh, con Supabase local ya arrancado.
# Claves del stack local con los nombres que usa la app (exporta NEXT_PUBLIC_SUPABASE_URL, etc.)
eval "$(supabase status -o env \
  --override-name api.url=NEXT_PUBLIC_SUPABASE_URL \
  --override-name auth.anon_key=NEXT_PUBLIC_SUPABASE_ANON_KEY \
  --override-name auth.publishable_key=NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
  --override-name auth.service_role_key=SUPABASE_SERVICE_ROLE_KEY \
  --override-name auth.secret_key=SUPABASE_SECRET_KEY 2>/dev/null | grep -E '^[A-Z_]+=' | sed 's/^/export /')"
case "${NEXT_PUBLIC_SUPABASE_URL:-}" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "La URL de Supabase no es local ($NEXT_PUBLIC_SUPABASE_URL): paro aquí." >&2; exit 1 ;;
esac
