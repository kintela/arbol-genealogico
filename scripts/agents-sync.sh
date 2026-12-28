#!/usr/bin/env bash
# agents-sync.sh — una sola fuente de verdad para Claude Code y Codex CLI.
#
# Fuente (lo único que se edita a mano):
#   AGENTS.md                 instrucciones del proyecto (Codex lo lee nativo)
#   .agents/skills/<n>/       skills (SKILL.md: formato común a ambos)
#   .agents/agents/<n>.md     subagentes, frontmatter con `tier:` (top|alto|medio|rapido)
#   .agents/models.env        tabla tier -> modelo Claude / modelo+esfuerzo Codex, y versión mínima de Claude Code
#
# Generado (no editar; se puede regenerar siempre):
#   CLAUDE.md                 "@AGENTS.md" + bloque propio de Claude si existe
#   .claude/skills/<n>        symlink -> ../../.agents/skills/<n>
#   .claude/agents/<n>.md     tier -> model: (claude-opus-5-6...)
#   model: de una SKILL.md    solo esa línea, y solo si la skill lleva `tier:` (p. ej. flujo)
#   .codex/agents/<n>.toml    tier -> model + model_reasoning_effort
#   .codex/config.toml        modelo por defecto + MCP context7 (solo si no existe)
#
# Uso:  bash agents-sync.sh [carpeta-app]        (por defecto, la actual)
#       bash agents-sync.sh --global <dir-skills> enlaza skills globales en
#                                                ~/.claude/skills y ~/.agents/skills
set -euo pipefail

say(){ printf '  %s\n' "$*"; }

# ---------- enlaces portables (Mac/Linux: symlink; Windows: symlink real o copia) ----------
# En Windows (Git Bash) se intenta un symlink nativo, que exige el Modo desarrollador.
# Si no se puede, se copia la carpeta y se marca con .agents-sync-copy para poder
# reemplazarla en la siguiente sincronización. Tras editar .agents/, relanza el sync.
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) IS_WIN=1; export MSYS=winsymlinks:nativestrict;; *) IS_WIN=0;; esac
MARK=.agents-sync-copy
# ¿dst lo generó agents-sync? (symlink, copia marcada o symlink que git dejó como archivo de texto)
generated(){ [ -L "$1" ] || [ -f "$1/$MARK" ] || [ -f "$1" ]; }
link(){ # link <destino-relativo-a-dirname(dst)> <dst>
  local target="$1" dst="$2"
  if [ -e "$dst" ] || [ -L "$dst" ]; then generated "$dst" || return 2; rm -rf "$dst"; fi
  if ln -sfn "$target" "$dst" 2>/dev/null && [ -L "$dst" ]; then return 0; fi
  [ "$IS_WIN" = 1 ] || return 1
  rm -rf "$dst"; ( cd "$(dirname "$dst")" && cp -R "$target" "$(basename "$dst")" ) && touch "$dst/$MARK"
}

# ---------- modo global: skills de usuario (p. ej. nueva-app, borrar-app) ----------
if [ "${1:-}" = "--global" ]; then
  SRC="$(cd "${2:?carpeta con skills, ej. ~/Repos/agent-skills}" && pwd)"
  mkdir -p "$HOME/.agents/skills" "$HOME/.claude/skills"
  for d in "$SRC"/*/; do
    [ -f "$d/SKILL.md" ] || continue
    n="$(basename "$d")"
    for dst in "$HOME/.agents/skills/$n" "$HOME/.claude/skills/$n"; do
      if link "${d%/}" "$dst"; then say "+ $dst -> ${d%/}"; else say "! $dst existe y no lo generó agents-sync: lo dejo"; fi
    done
  done
  exit 0
fi

cd "${1:-.}"
ROOT="$(pwd)"
[ -f AGENTS.md ] || { echo "No hay AGENTS.md en $ROOT"; exit 1; }

# ---------- tabla de modelos ----------
mkdir -p .agents
if [ ! -f .agents/models.env ]; then
cat > .agents/models.env <<'ENV'
# tier       claude-model        codex-model      codex-effort
# Versiones fijadas a mano. Al cambiar una: revisa la fila claude-code y ejecuta npm run agents:sync
top          claude-fable-5-2    gpt-6.3-astra    high
alto         claude-opus-5-6     gpt-6.2-sol      high
medio        claude-sonnet-5-6   gpt-6.2-sol      medium
rapido       claude-haiku-5-5    gpt-6-luna       low
default      claude-opus-5-6     gpt-6.2-sol      medium
# Versión mínima de Claude Code que admite esos modelos (la comprueba npm run agents:check)
claude-code  2.1.354
ENV
fi
col(){ awk -v t="$1" -v c="$2" '$1==t{print $c}' .agents/models.env; }
[ -n "$(col default 2)" ] || { echo "models.env sin fila 'default'"; exit 1; }

# ---------- CLAUDE.md: importa AGENTS.md ----------
# Si existe CLAUDE.md con contenido propio, se conserva bajo la importación.
echo "CLAUDE.md"
if [ -L CLAUDE.md ]; then rm CLAUDE.md; fi
EXTRA=""
if [ -f CLAUDE.md ]; then EXTRA="$(grep -v '^@AGENTS.md$' CLAUDE.md | sed '/<!-- generado por agents-sync -->/d' || true)"; fi
EXTRA="$(printf '%s' "$EXTRA" | sed '/./,$!d')"   # quita líneas vacías iniciales
{ echo "<!-- generado por agents-sync -->"; echo "@AGENTS.md"; [ -n "$EXTRA" ] && printf '\n%s\n' "$EXTRA"; } > CLAUDE.md.tmp
mv CLAUDE.md.tmp CLAUDE.md
say "@AGENTS.md importado"

# ---------- skills: symlinks .claude/skills -> .agents/skills ----------
echo "skills"
mkdir -p .agents/skills .claude/skills
for d in .agents/skills/*/; do
  [ -f "$d/SKILL.md" ] || continue
  n="$(basename "$d")"; dst=".claude/skills/$n"
  tier="$(awk 'NR>1&&/^---$/{exit} /^tier:/{print $2}' "$d/SKILL.md")"
  if [ -n "$tier" ]; then
    cm="$(col "$tier" 2)"
    if [ -z "$cm" ]; then say "! $n: tier '$tier' no está en models.env"
    else
      awk -v m="$cm" 'NR>1&&/^---$/{f=1} !f&&/^model:/{$0="model: " m} 1' "$d/SKILL.md" > "$d/SKILL.md.tmp"
      mv "$d/SKILL.md.tmp" "$d/SKILL.md"
    fi
  fi
  if link "../../.agents/skills/$n" "$dst"; then
    if [ -L "$dst" ]; then say "+ $n"; else say "+ $n (copia: en Windows activa el Modo desarrollador para usar symlinks)"; fi
  else say "! $dst es carpeta real: muévela a .agents/skills/ y relanza"; fi
done
# enlaces o copias de skills borradas de .agents
for dst in .claude/skills/* .claude/skills/.[!.]*; do
  { [ -e "$dst" ] || [ -L "$dst" ]; } || continue
  n="$(basename "$dst")"
  [ -d ".agents/skills/$n" ] && continue
  generated "$dst" && { rm -rf "$dst"; say "- $n"; }
done

# ---------- subagentes: .agents/agents/*.md -> Claude .md + Codex .toml ----------
echo "subagentes"
mkdir -p .agents/agents
if ls .agents/agents/*.md >/dev/null 2>&1; then
  mkdir -p .claude/agents .codex/agents
  for f in .agents/agents/*.md; do
    n="$(basename "$f" .md)"
    fm="$(awk 'NR==1&&/^---$/{f=1;next} f&&/^---$/{exit} f' "$f")"
    body="$(awk 'NR==1&&/^---$/{f=1;next} f==1&&/^---$/{f=2;next} f==2' "$f")"
    get(){ printf '%s\n' "$fm" | awk -F': *' -v k="$1" '$1==k{sub(/^[^:]*: */,"");print;exit}'; }
    tier="$(get tier)"; tier="${tier:-default}"
    cm="$(col "$tier" 2)"; xm="$(col "$tier" 3)"; xe="$(col "$tier" 4)"
    [ -n "$cm" ] || { say "! $n: tier '$tier' no está en models.env"; continue; }
    desc="$(get description)"
    # Claude: mismo frontmatter, tier -> model
    { echo "---"; printf '%s\n' "$fm" | sed -e "s/^tier:.*/model: $cm/" -e "/^readonly:/d"
      printf '%s\n' "$fm" | grep -q '^tier:' || echo "model: $cm"
      echo "---"; printf '%s\n' "$body"; } > ".claude/agents/$n.md"
    # Codex: TOML (string literal multilínea, sin escapes)
    sandbox=""; [ "$(get readonly)" = "true" ] && sandbox='sandbox_mode = "read-only"'
    { printf 'name = "%s"\n' "$n"
      printf 'description = %s\n' "$(printf '%s' "$desc" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify(s)))')"
      printf 'model = "%s"\nmodel_reasoning_effort = "%s"\n' "$xm" "$xe"
      [ -n "$sandbox" ] && echo "$sandbox"
      printf "developer_instructions = '''\n%s\n'''\n" "$body"; } > ".codex/agents/$n.toml"
    say "+ $n ($tier: $cm | $xm/$xe)"
  done
else
  say "(ninguno en .agents/agents/)"
fi

# ---------- .codex/config.toml (solo si no existe; nunca pisa) ----------
echo "codex config"
mkdir -p .codex
if [ ! -f .codex/config.toml ]; then
cat > .codex/config.toml <<TOML
# Config de proyecto Codex (requiere que el proyecto sea "trusted").
model = "$(col default 3)"
model_reasoning_effort = "$(col default 4)"

[mcp_servers.context7]
url = "https://mcp.context7.com/mcp"
env_http_headers = { "CONTEXT7_API_KEY" = "CONTEXT7_API_KEY" }
TOML
  say "+ .codex/config.toml"
else
  say "= .codex/config.toml ya existe (no se toca)"
fi

# ---------- avisos de lo que no es portable ----------
[ -d .claude/commands ] && ls .claude/commands/*.md >/dev/null 2>&1 && \
  say "! .claude/commands/ no lo lee Codex: convierte cada comando en skill (.agents/skills/<n>/SKILL.md); en Claude seguirá siendo /<n> y en Codex \$<n>"
grep -q '"hooks"' .claude/settings.json 2>/dev/null && [ ! -f .codex/hooks.json ] && \
  say "! hooks de Claude sin equivalente en .codex/hooks.json (revisa que el script lea el JSON de entrada de ambos)"
echo "OK"
