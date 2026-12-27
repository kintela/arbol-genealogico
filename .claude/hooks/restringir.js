#!/usr/bin/env node
// Hook PreToolUse de los subagentes del flujo multiagente.
// Uso: node restringir.js <modo>
//   specs   -> Edit/Write solo dentro de specs/** (planner)
//   lectura -> sin Edit/Write; Bash solo para validar: npm run build|test|test:coverage|test:mutation|quality|lint|typecheck, npx tsc|vitest, git diff|status|log|branch|show (reviewer)
//   sin-git -> Bash libre salvo git que escriba (commit, push, merge, checkout, reset, stash, rebase, tag, add) (implementer)
//   principal -> sesión principal (.claude/settings.json): solo la regla común
// Regla común a todos los modos: nadie salta los hooks de Husky (--no-verify, commit -n, HUSKY=0, core.hooksPath).
// Salida: código 0 permite; código 2 bloquea y el mensaje de stderr se le devuelve al agente.
const path = require('path');

const modo = process.argv[2];
let entrada = '';
process.stdin.on('data', (d) => (entrada += d));
process.stdin.on('end', () => {
  let evento;
  try {
    evento = JSON.parse(entrada);
  } catch {
    bloquear('No se pudo leer la entrada del hook.');
  }
  const herramienta = evento.tool_name;
  const datos = evento.tool_input || {};
  const raiz = process.env.CLAUDE_PROJECT_DIR || evento.cwd || process.cwd();

  if (herramienta === 'Edit' || herramienta === 'Write' || herramienta === 'NotebookEdit') {
    if (modo === 'lectura') bloquear('El revisor no puede modificar ficheros.');
    if (modo === 'specs') {
      const destino = path.resolve(raiz, datos.file_path || '');
      const permitido = path.resolve(raiz, 'specs') + path.sep;
      if (!destino.toLowerCase().startsWith(permitido.toLowerCase())) {
        bloquear('El planificador solo puede escribir dentro de specs/. Ruta rechazada: ' + datos.file_path);
      }
    }
    return;
  }

  if (herramienta === 'Bash' || herramienta === 'PowerShell') {
    const orden = (datos.command || '').trim();
    const saltaHooks = [
      /\bgit\b[^;&|]*\s--no-verify\b/,
      /\bgit\s+commit\b[^;&|]*\s-[a-zA-Z]*n[a-zA-Z]*\b/,
      /\bHUSKY=0\b/,
      /core\.hooksPath/i
    ];
    if (saltaHooks.some((r) => r.test(orden))) {
      bloquear('Prohibido saltar los quality gates de Husky (--no-verify, commit -n, HUSKY=0 o core.hooksPath). Corrige lo que falla. Si es una emergencia y el usuario lo autoriza, lo ejecuta él en su terminal. Orden rechazada: ' + orden);
    }
    if (modo === 'lectura') {
      const permitidas = [
        /^npm (test|run (build|test|test:coverage|test:mutation|quality|lint|lint:smells|typecheck))\b/,
        /^npx (tsc|vitest run)\b/,
        /^git (diff|status|log|branch|show)\b/,
        /^cd [^&;|]+ ?&& ?(npm (test|run (build|test|test:coverage|test:mutation|quality|lint|lint:smells|typecheck))|npx (tsc|vitest run))\b/
      ];
      const hayEncadenado = /[;|]|&&(?!\s*(npm|npx))|`|\$\(/.test(orden.replace(/^cd [^&;|]+ ?&& ?/, ''));
      if (hayEncadenado || !permitidas.some((r) => r.test(orden))) {
        bloquear('El revisor solo puede ejecutar npm test, npm run build|test:coverage|test:mutation|quality|lint|lint:smells|typecheck, npx tsc, npx vitest run y git diff/status/log/branch/show. Orden rechazada: ' + orden);
      }
    }
    if (modo === 'sin-git' && /\bgit\s+(commit|push|merge|checkout|switch|reset|stash|rebase|tag|add|cherry-pick|branch\s+-[dD])\b/.test(orden)) {
      bloquear('El implementador no puede escribir en Git (commit, push, merge, checkout, reset, stash...). El cierre lo hace el coordinador tras la validación del usuario.');
    }
  }
});

function bloquear(mensaje) {
  process.stderr.write(mensaje + '\n');
  process.exit(2);
}
