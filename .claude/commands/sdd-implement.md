---
description: SDD · Implementa UNA tarea con TDD Rojo-Verde-Refactor (uso - /sdd-implement NNN-nombre T3)
argument-hint: <NNN o NNN-nombre de la spec> <identificador de tarea, p. ej. T3>
allowed-tools: Read, Grep, Glob, Write, Edit, Bash(npm:*), Bash(npx tsc:*), Bash(git status:*), Bash(git branch:*), Bash(git diff:*)
---
Implementa EXCLUSIVAMENTE la tarea $2 definida en `specs/$1*/tasks.md`. Usa la skill sdd
(`.claude/skills/sdd/SKILL.md`). Todos los comandos de npm se ejecutan desde la raíz del repositorio.

## Comprobación previa obligatoria
Antes de escribir o modificar archivos. Si alguna falla, DETENTE y avísame:
- `$1` identifica una única spec, y spec y plan tienen `Estado: Aprobada`. Solo yo los apruebo.
- `$2` identifica exactamente una tarea existente en `tasks.md`. Si no existe o es ambiguo, pide el identificador correcto.
- Si la tarea ya está hecha (`[x]`, o «Hecha» en la columna Estado de las tablas antiguas), no repitas su
  implementación ni cambies su estado; infórmame.
- Si está pendiente, sus dependencias anteriores deben estar hechas. Si no, di cuáles faltan; no las implementes.
- Si la tarea es de otra persona o sistema (infraestructura de Supabase o Vercel, pruebas manuales o publicar),
  no es de este comando: dímelo y no hagas nada.
- La rama actual (`git branch --show-current`) es la del issue, no `dev` ni `main`, y `git status`
  no trae cambios ajenos a la tarea.
- Trata las demás tareas, sobre todo las ya hechas, como fuera de alcance. No las reabras ni modifiques sus
  ficheros salvo que sea imprescindible; en ese caso, detente y explica el bloqueo antes de editar.

Antes de modificar código lee `spec.md`, `plan.md`, `tasks.md`, `docs/constitution.md` y `AGENTS.md`, e identifica
los RF que cubre la tarea y los ficheros que el plan le asigna.

## Proceso
1. Implementa SOLO la tarea $2. No adelantes trabajo de tareas posteriores.
2. TDD estricto (sección «TDD» de la skill `testing`). Recorre los `Tests (en orden)` de la tarea, UNO a UNO:
   - **Rojo**: escribe solo ese test (lo mínimo para que falle). Ejecútalo con `npx vitest run <ruta>` y
     comprueba que falla por la razón esperada (`is not defined`, o la aserción con el valor esperado), no
     por un error de sintaxis, import o configuración. Si pasa sin tocar código, el test no aporta: corrígelo.
   - **Verde**: escribe el código MÍNIMO para que pase. En el primer caso vale *Fake It* (devolver el valor
     fijo). No añadas lógica que ningún test exija.
   - **Triangula**: el siguiente test de la lista, con otro valor, debe romper el hardcoded y obligar a
     generalizar. Repite Rojo-Verde.
   - **Refactor**: con todo en verde, limpia según la skill `code-quality` (números mágicos, duplicación,
     parámetros, funciones grandes, extraer funciones puras, separar efectos como Supabase o `localStorage`)
     y la skill `design-patterns` (SOLID; un patrón solo si aparece su señal, p. ej. el tercer caso de un
     `switch`) sin cambiar comportamiento; vuelve a ejecutar los tests y `npm run quality`.
   - Ni una línea de producción sin un test en rojo que la pida. Si al implementar descubres un caso que
     falta, añádelo como test nuevo en rojo; si cambia el alcance, para y avisa.
   - Niveles y estilo de los tests según la skill `testing` (unit en `domain/` y `application/`, integración user-centric,
     E2E solo en flujos críticos). Sintéticos, sin credenciales ni servicios productivos.
   - Profundidad según la sección 3a del plan (skill `observability`): en una funcionalidad OBSERVAR, solo el
     test del happy path; la instrumentación del plan se implementa también con TDD (test que comprueba la
     llamada al helper de `track.ts` con su nombre y atributos).
   - Solo se salta el ciclo en cambios sin lógica comprobable (estilos, textos, configuración, docs): dilo.
3. Respeta las reglas del repo (AGENTS.md, «Reglas de trabajo para agentes»): cambios mínimos, el estilo y
   el patrón del código cercano, sin secretos ni claves privilegiadas en el cliente, sin leer `.env.local`,
   sin cambiar dependencias, esquema, políticas ni configuración remota salvo que el plan lo apruebe, y sin
   reformatear código ajeno.
   Si el plan incluye un cambio de esquema: `npm run db:new <nombre>`, escribe el SQL y ejecuta
   `npm run db:reset && npm run db:types`. Nunca `db:push` ni `db:link`: son del usuario.
4. Valida con los comandos del repo (no uses `node --test`):
   - Los tests afectados, y `npm test` completo si la tarea toca lógica compartida.
   - `npm run quality` (lint + SonarJS, knip, jscpd) y `npm run typecheck`.
   - `npm run build` si la tarea toca rutas, configuración o componentes de servidor.
   - `npm run test:coverage` antes de dar por terminada una tarea de código, y `npm run test:mutation` si
     toca el Core (`domain/`, `application/`).
   Si no puedes ejecutar alguna validación, dilo explícitamente.
5. Si una validación falla, sigue el «Protocolo ante un fallo» de la skill `testing` (leer `results.json` y
   `error-context.md` antes de relanzar) y corrige solo lo relacionado con $2.
6. Cuando todo pase, marca solo $2 como hecha en `tasks.md`: `[x]` en las casillas nuevas, o «Hecha (fecha)»
   en la columna Estado de las tablas antiguas, anotando la validación. Indica los RF que cubre si faltaban.
7. Informa brevemente: tarea implementada, ficheros creados o modificados, RF cubiertos, resultado de
   cada validación y la traza TDD: por test, el motivo del rojo (línea del error), si se usó Fake It y qué
   se cambió en el refactor.

## Restricciones
- NO implementes otra tarea ni adelantes código de tareas posteriores.
- NO cambies la arquitectura del `plan.md` ni añadas funcionalidad que no respalde `spec.md`.
- Si hace falta tocar algo fuera del alcance de la tarea, o si los tests no pueden escribirse o ejecutarse,
  DETENTE y explica el bloqueo.
- NO marques la tarea como hecha si falla una validación requerida.
- NO hagas commit, push ni merge: el cierre es mío (AGENTS.md, «Flujo de trabajo por petición»).
- NO uses `--no-verify` ni saltes los hooks de git.

Tras completar $2, PÁRATE. No empieces la siguiente tarea.
