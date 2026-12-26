---
description: SDD · Crea o actualiza tareas pequeñas y verificables
argument-hint: <NNN o NNN-nombre de la spec>
allowed-tools: Read, Grep, Glob, Write, Edit, Bash(git status:*), Bash(git branch:*)
---
Usa la skill sdd (`.claude/skills/sdd/SKILL.md`). Lee `docs/constitution.md`, `AGENTS.md`, `MEMORY.md`,
`specs/$1*/spec.md`, `specs/$1*/plan.md` y, si existe, `specs/$1*/tasks.md`.
Si `$1` no identifica una única spec, dímelo y no sigas.

Comprobaciones previas. Si alguna falla, detente y avísame; no generes ni actualices tareas:
- La spec y el plan deben tener `Estado: Aprobada` (o posterior). Solo yo los apruebo; no los apruebes tú.
- No deben tener dudas abiertas que impidan determinar el comportamiento ni contradecir una fuente de
  mayor autoridad (constitución → AGENTS.md → memoria).
- La rama actual (`git branch --show-current`) debe ser la del issue, no `dev` ni `main`.

Comprueba si `specs/$1*/tasks.md` ya existe:
- Si no existe, créalo con el desglose completo derivado de la spec y el plan aprobados.
- Si existe, actualiza ese mismo archivo, conservando su formato (las specs antiguas usan una tabla con
  columna Estado; no la conviertas). No crees otro fichero ni lo reemplaces a ciegas. Conserva secciones,
  tareas válidas, identificadores y estado. Añade las tareas necesarias para requisitos o cambios nuevos del
  plan, con identificadores consecutivos posteriores al último. No dupliques tareas ya cubiertas. Si una tarea
  completada quedó obsoleta por un cambio aprobado de alcance, consérvala como registro y añade una tarea
  nueva para el trabajo pendiente; no la desmarques ni la reescribas. Ajusta las incompletas solo si es
  necesario para alinearlas con los documentos aprobados.

Formato de un `tasks.md` nuevo:
- Título `# Tareas — NNN <nombre>` y cabecera con enlace al plan y issue.
- Una casilla por tarea: `- [ ] T1 — <qué se hace> · Plan: <sección> · RF: <requisitos que cubre>`
  seguida de `Tests (en orden):` con los tests de la lista del plan que la tarea debe escribir (primero el
  caso simple, luego los que triangulan y los límites) y de una línea `Hecho cuando: <criterio verificable>`
  que incluya esos tests en verde tras el refactor. Cada tarea de código es uno o varios ciclos TDD
  Rojo-Verde-Refactor: no hay tareas de «escribir código» y después «escribir tests». `- [ ]` significa pendiente y `- [x]` implementada
  y validada: se marca `[x]` solo cuando su validación pase, nunca antes. Todas nacen como `- [ ]`.
- Tareas pequeñas (máx. 20–30 min), en orden de dependencia, con los tests junto al código que prueban.
- Incluye al final las validaciones de «Validación antes de terminar» de AGENTS.md (`npm run quality`, `npx tsc --noEmit`,
  `npm test`, `npm run test:coverage`, `npm run build`, `git diff` revisado y sin secretos) y la comprobación
  manual con `npm run dev` que debo hacer yo.
- Las dependencias fuera de este repo (esquema, RLS o configuración de Supabase, variables de Vercel) van en una sección aparte,
  no cuentan como tareas de implementación.
- Intenta que las tareas de implementación no pasen de 10; si salen más, propón dividir la spec.
- Cada RF de la spec debe quedar cubierto por al menos una tarea.

NO amplíes el alcance aprobado. NO escribas código, pruebas ni migraciones. NO hagas commit, push ni merge.
Termina resumiendo si creaste o actualizaste `tasks.md`, qué tareas añadiste o ajustaste y cómo
preservaste las ya completadas.
