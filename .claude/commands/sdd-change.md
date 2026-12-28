---
description: SDD · Nuevo requisito o cambio - primero la spec, luego el código (uso - /sdd-change NNN-nombre descripción del cambio)
argument-hint: <NNN o NNN-nombre de la spec> <descripción del cambio>
allowed-tools: Read, Grep, Glob, Edit, Bash(git status:*), Bash(git branch:*), Bash(git diff:*)
---
Usa la skill sdd (`.claude/skills/sdd/SKILL.md`). Spec afectada: `specs/$1*/spec.md`.
Cambio pedido (el texto que va después del nombre de la spec): $ARGUMENTS
Lee `spec.md`, `plan.md`, `tasks.md` si existen, `docs/constitution.md`, `docs/requisitos.md`, `AGENTS.md` y `MEMORY.md`.

NO toques código, `plan.md` ni `tasks.md`. Solo se editan `spec.md` y, si cambia una HU, `docs/requisitos.md`.

Comprobaciones previas. Si alguna falla, detente y avísame:
- `$1` identifica una única spec.
- La rama actual (`git branch --show-current`) es la de un issue, no `dev` ni `main`. Si no hay work
  item o rama para este cambio, pídemelos antes de seguir (AGENTS.md, «Flujo de trabajo por petición», pasos 1 y 2).
- Es un cambio grande que requiere spec (comportamiento visible, contratos externos, autenticación o
  autorización, datos, dependencias, arquitectura). Si es pequeño y no altera la spec, dímelo y no hagas nada.

Pasos:
1. Si algo del cambio es ambiguo, hazme preguntas de UNA en UNA (máximo 5). No inventes respuestas:
   marca lo que quede abierto como `[NECESITA ACLARACIÓN]`.
2. Si el cambio altera una HU de `docs/requisitos.md` o no cabe en ninguna, propónme el texto de la HU nueva o
   modificada y no sigas hasta que la apruebe; después actualiza ese documento y el campo Origen de la spec.
3. Actualiza `spec.md` respetando su formato actual (no reestructures ni renumeres specs antiguas):
   - Requisito nuevo o cambio de uno existente, en EARS y verificable, con identificador consecutivo al
     último; los cambiados conservan el suyo.
   - Cada requisito nuevo o modificado lleva su fecha (hoy) y el issue de origen (AGENTS.md, «Flujo de trabajo por petición», paso 4).
   - Casos límite que el cambio introduce y lo que queda fuera de alcance.
   - Dependencias nuevas (tablas, columnas, políticas RLS o variables de entorno que falten), sin inventarlas.
   - Si el cambio sale de una «Observación» de una spec retrospectiva, anótalo allí.
   Solo el QUÉ y el POR QUÉ: sin diseño técnico ni nombres de ficheros.
4. Comprueba que el cambio no contradice `docs/constitution.md`, `docs/requisitos.md`, `AGENTS.md` ni otras specs de `specs/`;
   si lo hace, señálalo.
5. Indica qué partes de `plan.md` y `tasks.md` habría que cambiar después, y qué tareas ya hechas (`[x]`
   o «Hecha») quedarían obsoletas: se conservan como registro y el trabajo nuevo va en tareas nuevas.
   No modifiques esos ficheros.
6. Muéstrame el diff (`git diff specs/$1*/spec.md docs/requisitos.md`) y espera mi aprobación. Los requisitos
   cambiados quedan pendientes de aprobación: solo yo los apruebo. Hasta entonces no se genera plan ni tareas.

NO hagas commit, push ni merge.
