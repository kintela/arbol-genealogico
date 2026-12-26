---
description: SDD · Dónde estamos - fase actual y siguiente paso de una spec (uso - /sdd-status NNN-nombre; sin argumento, resumen de todas)
argument-hint: [NNN o NNN-nombre de la spec]
allowed-tools: Read, Grep, Glob, Bash(git status:*), Bash(git branch:*)
---
Usa la skill sdd (`.claude/skills/sdd/SKILL.md`). NO modifiques ningún archivo.

Lee `specs/$1*/` (`spec.md`, `plan.md` y `tasks.md`, los que existan) y `MEMORY.md`. Mira también
`git branch --show-current` y `git status`. Si `$1` está vacío, da una tabla de una línea por cada spec de
`specs/` (spec, estado, fase, tareas hechas) y termina. Si `$1` no identifica una única spec, dímelo.

Dime en pocas líneas:
1. **Fase y estado.** En qué fase del flujo SDD está la spec y el campo **Estado** de `spec.md` y `plan.md`
   (borrador, aprobada, implementada, descartada). Las specs antiguas pueden no tener `tasks.md` o llevar
   el estado en otro formato: dilo tal como esté. Señala las `[NECESITA ACLARACIÓN]` que queden.
2. **Tareas.** Hechas y pendientes (x de y). `tasks.md` puede usar casillas (`- [x]`) o una tabla con
   columna Estado («Hecha»): entiende ambos formatos. Separa las tareas de este repo de las externas
   (Supabase o Vercel, pruebas manuales mías, publicar), que no cuentan para `/sdd-implement`.
3. **Siguiente paso exacto**, con el comando que debo ejecutar:
   - No hay `spec.md` → `/sdd-spec`.
   - Spec en borrador con dudas → responder las dudas, y `/sdd-clarify` para revisarla; sin dudas → yo la
     reviso y apruebo (tú no puedes aprobarla).
   - Spec aprobada sin plan → `/sdd-plan`. Plan en borrador → yo lo reviso y apruebo.
   - Plan aprobado sin tareas → `/sdd-tasks`.
   - Hay tareas pendientes → `/sdd-implement <spec> <Tn>` con la primera tarea pendiente cuyas dependencias
     estén hechas. Si lo siguiente es una tarea externa o manual mía, dime cuál y qué tengo que hacer.
   - Todas hechas → `/sdd-validate`. Con veredicto cumplido → cierre de AGENTS.md, «Flujo de trabajo por petición», paso 5, cuando yo
     lo dé por validado.
   - Si la spec tiene un cambio pendiente de aprobar → lo dices; un cambio nuevo se hace con `/sdd-change`.
4. **Avisos**, solo si aplican: estoy en `dev`/`main` o en una rama que no es la del issue, hay
   cambios sin commitear ajenos, o la spec se retrasa respecto al código (comprobado por lectura).
