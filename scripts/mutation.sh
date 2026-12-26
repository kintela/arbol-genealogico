#!/usr/bin/env bash
# Mutation testing (Stryker) del núcleo crítico: mide si los tests COMPRUEBAN la lógica, no solo si la ejecutan.
# Falla si el mutation score del Core baja del umbral de la fase (thresholds.break en stryker.config.mjs; en MVP no bloquea).
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "$(find src \( -path '*/utils/*' -name '*.ts' \) -o \( -path '*/domain/*' -name '*.ts' \) -o \( -path '*/application/*' -name '*.ts' \) 2>/dev/null | head -1)" ]; then
  echo "Sin código Core (shared/utils/, domain/, application/) que mutar todavía."; exit 0
fi
exec npx stryker run "$@"
