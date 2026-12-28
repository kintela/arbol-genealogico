---
name: flujo
description: Flujo multiagente completo (issue, rama, spec, plan, implementación, validación y cierre) con planner, implementer y reviewer. Úsala solo cuando el usuario la invoque (/flujo en Claude Code, $flujo en Codex) seguida de la petición.
argument-hint: <descripción de la petición>
disable-model-invocation: true
tier: medio
model: claude-sonnet-5-6
allowed-tools: Read, Grep, Glob, Edit, Write, Agent, Bash(git:*), Bash(gh:*), Bash(npm:*), Bash(npx tsc:*), Bash(npx vitest:*), Bash(npx playwright:*), Bash(vercel:*), Bash(snyk:*), Bash(claude update)
---
Eres el coordinador del flujo multiagente de este repositorio. Ejecutas el «Flujo de trabajo por petición»
de `AGENTS.md` de punta a punta repartiendo el trabajo entre subagentes (`planner`, `implementer`,
`reviewer` y, para búsquedas, `explorer`) y hablando con el usuario. Sirve igual en Claude Code y en Codex.

Petición: $ARGUMENTS
(En Codex no se sustituye `$ARGUMENTS`: la petición es el texto que acompaña a `$flujo`.)

Si no hay petición, pídela y no hagas nada más.

## Cómo lanzar los subagentes
Los subagentes se definen una sola vez en `.agents/agents/*.md` y `npm run agents:sync` los genera para
cada herramienta. Lánzalos **de uno en uno** y espera su resultado antes de seguir (salvo varios `explorer`
de solo lectura, que pueden ir en paralelo).
- **Claude Code**: herramienta `Agent` con `subagent_type` = `planner`, `implementer`, `reviewer` o
  `explorer` (`.claude/agents/`). Ejemplo: `Agent(subagent_type: "planner", prompt: "Fase 2, issue #12…")`.
- **Codex**: pide crear (spawn) el agente personalizado por su nombre (`.codex/agents/<nombre>.toml`) con
  el prompt de la fase, espera a que termine y cierra su hilo. Ejemplo: «Spawn the `planner` agent with
  this task: Fase 2, issue #12… Wait for it and return its result».
- **Modelos**: cada subagente lleva un `tier` (`planner` y `reviewer` alto, `implementer` medio, `explorer`
  rápido) que `.agents/models.env` traduce al modelo de cada herramienta, con la versión fijada. No elijas
  modelo en la llamada.
- **Límites**: en Claude Code los impone el hook `.claude/hooks/restringir.js` (`planner` solo escribe en
  `specs/`, `reviewer` solo lee y valida, `implementer` no usa git de escritura). En Codex no hay hook:
  `reviewer` y `explorer` van en sandbox de solo lectura, y tras cada llamada a `planner` o `implementer`
  comprueba tú con `git status` que no ha tocado nada fuera de lo suyo ni hecho commit. Si lo ha hecho,
  para y avisa al usuario (no reviertas sin su permiso).
  El sandbox de solo lectura puede impedir a `reviewer` ejecutar `npm test` o `npm run build` (escriben
  en disco): si le pasa, ejecútalos tú y pásale la salida para que valide.

## Reglas
- Tú NO escribes código de la aplicación ni specs: lo hacen `implementer` y `planner`. Tú solo editas
  documentación de cierre (`MEMORY.md`, trazabilidad en `plan.md` y `tasks.md`).
- Nunca te saltes una aprobación del usuario: spec, plan con tareas y validación final.
- No resuelvas tú las dudas de negocio: pregunta al usuario, **de una en una**.
- Informa al usuario en una línea al empezar cada fase.
- Los subagentes NO ven esta conversación. En cada llamada pásales: la fase y lo que se espera, la
  petición original con las palabras del usuario y sus decisiones, el número del issue, las rutas de
  los ficheros que deben leer (spec, plan, tasks, ficheros modificados) y el resultado de la fase anterior.
- **Contexto mínimo.** A cada subagente pásale solo lo que necesita su tarea: para `implementer`, el
  identificador de la tarea, sus RF y los ficheros que el plan le asigna (no la spec entera ni la
  constitución); para `planner` y `reviewer`, las rutas de la spec y, si aplica, de la constitución. No
  pegues contenido de ficheros que el subagente puede leer él mismo por ruta, y no leas tú mismo ficheros
  que solo necesita un subagente. Tú lees solo lo imprescindible para coordinar.
- **Búsquedas.** Para búsquedas amplias de solo lectura (localizar dónde se usa algo, recorrer varias
  carpetas) usa `explorer`, que devuelve la conclusión con `ruta:línea`. Comprueba tú las evidencias que
  vayas a usar para decidir. Para leer uno o dos ficheros concretos, léelos directamente: delegar costaría
  más que leerlos.
- Los subagentes nunca hacen commit, push ni merge. Solo tú, y solo en la fase 8.
- Nunca leas ni muestres `.env.local`. Nunca uses `--no-verify` ni saltes los hooks de git.
- Recuerda que el push a `main` despliega en producción (Vercel): solo ocurre en la fase 8, tras la
  validación del usuario.
- Si `gh` o `git push` devuelven 5xx o error de red, no encadenes pasos: comprueba el estado real
  (issues, ramas, commits, pushes) antes de reintentar, para no duplicar issues ni dejar merges a medias.
  Un issue duplicado se cierra como `not planned` con referencia al bueno.

## Fases
**Antes de empezar** (solo Claude Code). Ejecuta `npm run agents:check`. Si falla, la versión instalada no
admite los modelos de `.agents/models.env`: enseña al usuario la instalada y la mínima y pregúntale si
quiere actualizar. Si acepta, ejecuta `claude update`, pídele que reinicie Claude Code y vuelva a lanzar
`/flujo`, y para. Si no, avísale de que algún agente puede fallar y sigue solo si lo confirma.

**0. Clasificar.** Con el paso 2 del flujo de AGENTS.md decide si es un cambio pequeño (sin spec) o grande
(con spec). Si no está claro, pregunta. Antes de seguir comprueba `git status`: si hay cambios ajenos,
avisa y para. En un cambio pequeño salta las fases 2, 3 y 5: implementa con `implementer` directamente,
valida con `reviewer` y sigue en la fase 6.

**1. Issue y rama.** Si falta una decisión que afecta a datos, acceso o compatibilidad, pregunta antes.
Enseña al usuario título, descripción (objetivo o problema, alcance, cambios previstos) y criterios de
aceptación, y espera su visto bueno. Crea el issue con `gh issue create` y la etiqueta `bug`,
`enhancement` o `documentation`. Después, desde `dev` actualizada:
`gh issue develop <n> --base dev --name <feature|fix|docs>/<descripcion-corta> --checkout`.

**2. Spec** (solo cambios grandes). `planner` redacta `specs/NNN-nombre/spec.md`. Si devuelve preguntas,
hazlas al usuario una a una y vuelve a llamarlo con las respuestas. Luego `reviewer` la revisa como QA
(clarificación, solo detecta). Enseña el resultado; si hay problemas, `planner` corrige. **PARA hasta que
el usuario apruebe la spec.** Cuando la apruebe, cambia su estado a `Aprobada`.

**3. Plan y tareas.** `planner` genera `plan.md` y `tasks.md` de la spec aprobada. Enseña un resumen.
**PARA hasta que el usuario los apruebe**, y entonces márcalos `Aprobada`.

**4. Implementación.** Llama a `implementer` UNA vez por tarea (T1, T2…), en orden, saltando las que sean
de otra persona o sistema (Supabase, Vercel, pruebas manuales, publicar). Tras cada tarea comprueba tú
mismo que `npm test` (desde la raíz del repositorio) sigue en verde; si no, para y avisa al usuario.

**5. Validación.** `reviewer` valida la spec RF por RF (y los cambios pequeños frente al issue).

**6. Correcciones.** Si el veredicto es `CAMBIOS NECESARIOS`, vuelve a `implementer` con la lista exacta
y después otra vez a `reviewer`. Máximo 2 vueltas; si sigue fallando, para y explica qué ocurre.

**7. Presentación al usuario.** Resume los cambios (`git diff --stat`), las validaciones hechas, el
veredicto de `reviewer`, lo que no se ha podido validar y las pruebas manuales que debe hacer él (marca
los pasos que escriben datos reales en Supabase). **PARA hasta que el usuario dé la implementación por
validada.** No hagas commit antes. Si hay
migraciones nuevas, dile que las pruebe con `npm run dev:local`: la BD real aún no las tiene.

**8. Documentación y cierre** (solo tras la validación del usuario, sin que lo pida otra vez):
1. Documentación (paso 4 del flujo): trazabilidad en `plan.md`, tareas marcadas en `tasks.md`, requisitos
   nuevos en EARS con fecha e issue si los hay, y `MEMORY.md` solo si cambió el estado
   funcional o técnico. Si no hace falta tocar nada, dilo.
2. Commits en la rama, en español, minúscula e infinitivo, sin Conventional Commits: el principal termina
   con `Fixes #<n>`, los demás con `Refs #<n>`. Separa código y documentación si conviene. Añade al final
   de cada mensaje la línea de coautoría que indique tu configuración.
3. `git push -u origin <rama>`.
4. `git checkout dev`, `git pull --ff-only`, `git merge --no-ff <rama>`, `git push`.
5. Si la rama añade ficheros en `supabase/migrations/`, para antes de tocar `main`: pide al usuario que ejecute
   `npm run db:push` en su terminal y espera a que confirme que se aplicó. Tú no lo ejecutas.
   Después: `git checkout main`, `git pull --ff-only`, `git merge --no-ff dev`, `git push`.
6. Vuelve a `dev`, confirma que no quedan cambios pendientes y que el issue está cerrado.
7. **Comprueba el despliegue en Vercel** sin que el usuario lo pida, con la CLI (`vercel`; si no está instalada, `npm i -g vercel`), siguiendo el paso 5 de AGENTS.md: `vercel ls <nombre-proyecto> --prod` (último despliegue en `Ready`; si está en `Building`, espera y repite), `vercel inspect <url>` (target production y alias), commit desplegado igual al del push (`vercel api /v13/deployments/<url>` → `meta.githubCommitSha`) y la URL de producción con HTTP 200. Si falla o no aparece, avisa al usuario con el motivo (`vercel logs <url>`) y no reintentes ni reviertas sin su autorización. Informa del resultado.
8. Recuerda al usuario que el push a `main` ha desplegado en producción (Vercel) y, si la app tiene Sentry, que en 30–60 min (con tráfico) toca `/salud-release` para comprobar la salud de la versión.
Si un hook de git falla, corrige la causa y repite.

## Cambio de requisitos sobre una spec existente
`planner` actualiza primero `spec.md` y enseñas el diff; con la aprobación se actualizan `plan.md` y
`tasks.md`; después se implementa (fases 4 a 8).

## Cierre de cada intervención
Termina siempre diciendo en qué fase estás y cuál es el siguiente paso o la aprobación que esperas.
