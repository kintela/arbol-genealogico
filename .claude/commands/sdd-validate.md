---
description: SDD · Valida la spec RF por RF (tests, build y pruebas manuales)
argument-hint: <NNN o NNN-nombre de la spec>
allowed-tools: Read, Grep, Glob, Bash(npm:*), Bash(npx tsc:*), Bash(git status:*), Bash(git branch:*), Bash(git diff:*), Bash(git log:*)
---
Usa la skill sdd (`.claude/skills/sdd/SKILL.md`). Lee `specs/$1*/spec.md`, `plan.md`, `tasks.md`,
`docs/constitution.md` y `AGENTS.md` («Validación antes de terminar»). Si `$1` no identifica una única spec, dímelo y no sigas.
Todos los comandos de npm se ejecutan desde la raíz del repositorio.

NO modifiques ningún fichero y NO arregles nada: solo valida e informa.

## 1. Validaciones automáticas («Validación antes de terminar» de AGENTS.md)
Ejecuta y anota el resultado real de cada una; si no puedes ejecutar alguna, dilo explícitamente:
- `npm run quality` (lint + SonarJS, knip, jscpd) y `npm run typecheck` (equivale a `npx tsc --noEmit`).
- `npm test` (una pasada). Indica cuántos tests pasan y falla cada uno que no pase.
- `npm run test:coverage` si cambió código (umbrales de la configuración de tests).
- `npm run build`.
- `git diff` contra la rama base (`dev`): ¿hay cambios fuera del alcance de la spec? ¿secretos, claves
  privilegiadas o `NEXT_PUBLIC_*` indebidas? ¿cambios de esquema, RLS, dependencias o `package-lock.json`
  no aprobados? Cualquier dato nuevo enviado a telemetría o logs externos no debe incluir datos personales ni secretos.
- Si hay `plan.md`, comprueba que lo planificado (rutas, componentes, consultas, migraciones) está hecho.

## 2. Requisito por requisito
Recorre la spec RF por RF. Para cada uno indica en una tabla:
RF | cómo se cubre | evidencia | resultado.
- **Cubierto por test:** nombra el `*.test.ts(x)` y el `it(...)` concretos que lo prueban, que debes localizar
  en el código (no los supongas) y que tienen que estar entre los ejecutados y en verde.
- **Cubierto por revisión de código:** solo para requisitos de no hacer algo (p. ej. no enviar datos sensibles a terceros);
  cita el fichero y la línea que lo demuestran.
- **Requiere prueba manual:** los de interfaz o flujo que no se pueden comprobar con Vitest. No los des por
  buenos. Indica los pasos exactos para que los pruebe yo con `npm run dev` (marca los pasos que
  escriben datos reales en Supabase: no uses ni alteres datos productivos sin autorización). Si el navegador
  del MCP está disponible y el acceso lo permite, puedes comprobarlos tú; si no, déjalos para mí.
  Verifica la vista móvil solo si la spec lo exige.
- **No cubierto o fallando:** dilo claramente, con el motivo.
- **Dependencia externa** (esquema, RLS o configuración de Supabase; Vercel): márcalo como fuera de este repo.

## 3. Criterios de finalización y veredicto
Comprueba uno a uno los «Criterios de finalización» de la spec y las tareas de `tasks.md` (¿todas
marcadas y con su validación?). Después da un veredicto:
- **Cumplida:** todos los RF cubiertos y verificados y todas las validaciones en verde.
- **Cumplida, pendiente de mis pruebas manuales:** lo automático está bien y quedan solo RF manuales.
- **No cumplida:** lista qué RF o validaciones fallan o no están cubiertos.

NO marques la spec como implementada ni cierres tareas: eso lo decido yo. NO hagas commit, push ni merge.
Si hace falta actualizar `MEMORY.md` o la spec, dilo, pero no lo hagas.
