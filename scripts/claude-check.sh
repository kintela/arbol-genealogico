#!/usr/bin/env bash
# claude-check.sh — ¿esta versión de Claude Code admite los modelos de .agents/models.env?
#
# Compara la instalada con la mínima de la fila `claude-code`. Si es anterior, sale con 1 y
# ofrece `claude update` (solo pregunta en una terminal; a un agente le deja el aviso).
#
# Uso:  npm run agents:check
set -euo pipefail
cd "$(dirname "$0")/.."

minima="$(awk '$1=="claude-code"{print $2}' .agents/models.env)"
[ -n "$minima" ] || { echo "models.env sin fila 'claude-code'"; exit 2; }

# Dentro de Claude Code se mira el binario en uso, que puede no ser el del PATH (app de escritorio).
claude="${CLAUDE_CODE_EXECPATH:-claude}"
command -v "$claude" >/dev/null 2>&1 || { echo "Claude Code no está instalado: no hay nada que comprobar."; exit 0; }
instalada="$("$claude" --version | awk '{print $1}')"

if [ "$(printf '%s\n%s\n' "$minima" "$instalada" | sort -V | head -n 1)" = "$minima" ]; then
  echo "Claude Code $instalada: admite los modelos de models.env (mínimo $minima)."
  exit 0
fi

echo "Claude Code $instalada no admite los modelos de models.env: hace falta la $minima o posterior."
if [ -t 0 ] && [ -t 1 ]; then
  read -r -p "¿Actualizar ahora con 'claude update'? [s/N] " respuesta
  case "$respuesta" in
    [sS]*) claude update; echo "Cierra y vuelve a abrir Claude Code para usar la versión nueva."; exit 0;;
  esac
fi
echo "Para actualizar: claude update (en la app de escritorio, actualiza la app). Después, reinicia Claude Code."
exit 1
