---
description: SDD · Revisa la spec como un QA (solo detecta, no resuelve)
argument-hint: <NNN o NNN-nombre de la spec>
allowed-tools: Read, Grep, Glob
---
Revisa `specs/$1*/spec.md` como si fueras un QA muy profesional. Usa la skill sdd
(`.claude/skills/sdd/SKILL.md`). Lee también `docs/constitution.md`, `docs/requisitos.md`, `AGENTS.md` y la plantilla
`templates/spec-template.md`. Si `$1` no identifica una única spec, dímelo y no sigas.

Lista, en este orden:
1. Ambigüedades restantes: requisitos que no se pueden verificar y cualquier `[NECESITA ACLARACIÓN]` pendiente.
2. Contradicciones entre requisitos, o con otras specs de `specs/` o con el comportamiento actual del código.
3. Casos límite no cubiertos (vacíos, duplicados, errores de la API, concurrencia, permisos y roles).
4. Conflictos con `docs/constitution.md`, con `AGENTS.md` o con `docs/requisitos.md`, y criterios de las HU de
   Origen que ningún RF cubre.
5. Defectos de forma: secciones de la plantilla que faltan u omitidas sin indicar que no aplican, falta de
   `Estado`, `Issue` u `Origen`, requisitos que no están en EARS, y diseño técnico o nombres de ficheros
   colados como requisitos funcionales.
6. Dependencias: endpoints, campos o roles que la spec necesita y no figuran en Dependencias.

Formato: lista numerada continua. Cada punto indica la sección o el requisito afectado (p. ej. RF-3),
el problema y su gravedad (bloqueante o menor). Si una categoría no tiene hallazgos, dilo.

NO propongas soluciones todavía: solo detecta. NO modifiques ningún archivo.
Al final di cuántos puntos son bloqueantes: mientras haya alguno, la spec no debería aprobarse.
