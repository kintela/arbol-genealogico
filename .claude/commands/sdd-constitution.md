---
description: SDD · Revisa la constitución y propone cambios (no los aplica)
argument-hint: [tema o cambio que quieres valorar]
allowed-tools: Read, Grep, Glob
---
Usa la skill sdd. Lee `docs/constitution.md`, AGENTS.md y `MEMORY.md`.
Contexto adicional: $ARGUMENTS

1. Si hay contexto adicional, di si encaja con algún principio existente o lo contradice.
2. Si no lo hay, revisa la constitución contra el código y AGENTS.md y lista
   incoherencias, principios obsoletos o decisiones del Anexo B ya resueltas.
3. Propón cada cambio con: principio afectado, texto actual, texto propuesto,
   motivo y tipo de versión (MAJOR, MINOR o PATCH, según la §12 de la constitución).

NO modifiques ningún archivo: la constitución solo cambia por decisión explícita del usuario.
