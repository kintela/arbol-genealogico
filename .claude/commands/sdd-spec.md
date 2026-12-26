---
description: SDD · Entrevista y genera la spec (uso - /sdd-spec nombre-en-kebab-case idea inicial)
argument-hint: <nombre-kebab-case> <idea inicial>
allowed-tools: Read, Grep, Glob, Write, Edit, Bash(git status:*), Bash(git branch:*)
---
NO escribas código en ningún momento. Usa la skill sdd (`.claude/skills/sdd/SKILL.md`).
Lee `AGENTS.md`, `docs/constitution.md` y `MEMORY.md`. La plantilla oficial es
`templates/spec-template.md` y prevalece sobre cualquier otra estructura.

Nombre de la funcionalidad (kebab-case): $1
Idea inicial (el texto que va después del nombre): $ARGUMENTS

Pasos:
0. Comprobaciones previas. Si alguna falla, detente y dímelo; no escribas nada.
   - ¿Es un cambio grande que requiere spec (AGENTS.md, «Flujo de trabajo por petición», paso 2)? Si no está claro, pregúntamelo.
   - `git branch --show-current` debe ser la rama de un issue (`feature/`, `fix/` o `docs/` + número).
     Si estoy en `dev` o `main`, pídeme el issue y la rama antes de seguir.
   - Calcula `NNN`: el siguiente correlativo libre en `specs/` (mayor que el último existente). Si `$1` ya empieza por
     tres dígitos, úsalos solo si están libres.
     La carpeta es `specs/NNN-nombre/`.
1. Hazme preguntas de UNA en UNA para eliminar ambigüedades (casos límite, errores, qué queda fuera
   de esta versión). Máximo 5. No inventes respuestas: registra las dudas funcionales sin resolver como
   `[NECESITA ACLARACIÓN]`.
2. Copia todos los encabezados y apartados de la plantilla a `specs/NNN-nombre/spec.md` y completa
   cada uno, incluidos los campos Estado (`Borrador`) y Issue (#<n>) bajo el título. No omitas
   secciones; si alguna no aplica, indícalo explícitamente. Requisitos funcionales en EARS, verificables.
3. Limita la spec al QUÉ y al POR QUÉ: sin diseño técnico, arquitectura ni nombres de ficheros.
   Si hace falta un endpoint o campo que no existe en el contrato de la API, no lo inventes:
   anótalo en Dependencias (AGENTS.md, «Base de datos y Supabase» y «APIs e integraciones»).
4. No crees `plan.md` ni `tasks.md`: son fases posteriores y requieren aprobación de la spec.
   No hagas commit, push ni merge.
5. Termina presentándome la spec, las dudas abiertas y pidiendo mi aprobación. La spec queda en
   `Borrador`: solo yo puedo marcarla como aprobada, y no puede aprobarse con dudas que impidan
   definir el comportamiento.
