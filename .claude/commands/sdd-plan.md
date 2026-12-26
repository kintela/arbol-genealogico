---
description: SDD · Crea o actualiza el plan técnico de una spec aprobada
argument-hint: <NNN o NNN-nombre de la spec>
allowed-tools: Read, Grep, Glob, Write, Edit, Bash(git status:*), Bash(git branch:*)
---
Usa la skill sdd (`.claude/skills/sdd/SKILL.md`). Lee `docs/constitution.md`, `AGENTS.md`,
`MEMORY.md` y `specs/$1*/spec.md`. Si `$1` no identifica una única spec, dímelo y no sigas.

Comprobaciones previas. Si alguna falla, detente y avísame; no generes ni actualices el plan:
- La spec debe tener `Estado: Aprobada`. Solo yo puedo aprobarla; no la apruebes tú.
- No debe tener `[NECESITA ACLARACIÓN]` que impida determinar el comportamiento.
- No debe contradecir una fuente de mayor autoridad (constitución → AGENTS.md → memoria).
- La rama actual (`git branch --show-current`) debe ser la del issue de la spec, no `dev` ni `main`.

Comprueba si `specs/$1*/plan.md` ya existe:
- Si no existe, crea un plan nuevo derivado exclusivamente de la spec aprobada.
- Si existe, léelo completo y actualízalo para alinearlo con la spec. Conserva lo vigente, cambia solo
  lo necesario, elimina contradicciones con la spec y señala los impactos del cambio de alcance.
  No lo reemplaces a ciegas.

Estructura del plan (sigue la del `plan.md` de la spec más reciente de `specs/` como referencia):
- Cabecera: enlace a la spec, issue y `Estado: Borrador`.
- 1. Enfoque, con el alcance y las decisiones técnicas justificadas y sus alternativas relevantes. Diseño según
  la skill `design-patterns`: qué responsabilidad va en cada módulo (SOLID) y, si se usa un patrón, cuál, la
  señal que lo justifica y la alternativa más simple descartada; si no hace falta ninguno, dilo.
- 2. Cambios por fichero: qué se crea o modifica y la responsabilidad de cada uno. Aplica solo lo que
  proceda: rutas y parámetros de `src/app/`, componentes y módulos de lógica pura, consultas a Supabase,
  estilos y tests.
- Datos y seguridad cuando apliquen: sin claves privilegiadas ni secretos en el cliente, sin leer `.env.local`
  y respetando RLS. El esquema real es «pendiente de definir/verificar»: si el cambio toca tablas, columnas,
  políticas o migraciones, va como dependencia o con migración versionada y reversible, sin inventar
  columnas.
- Algoritmo en pseudocódigo solo si aporta claridad.
- 3. Orden de implementación.
- 3a. Testear u observar (skill `observability`): fase actual de `app-phase.json` y, por funcionalidad o RF,
  las 4 preguntas con SÍ/NO y su razón (¿comportamiento conocido?, ¿coste de fallar alto?, ¿requisito
  estable?, ¿simulable en tests?), el recuento y la estrategia: TESTEAR, OBSERVAR o HÍBRIDA. Si alguna feature
  pasa a OBSERVAR, indica que se añade a `observar` en `app-phase.json`. Después, la instrumentación: qué
  métricas (`trackFeatureUsed`, `trackBusinessMetric`, `startBusinessTiming`) con nombre `dominio.evento`,
  atributos (baja cardinalidad, sin datos personales) y la pregunta de negocio que responde cada una; para
  OBSERVAR, el criterio de decisión (p. ej. adopción < 5 % en 4 semanas → eliminar).
- 3b. Lista de tests (TDD, skill `testing`), con la profundidad que marca 3a (OBSERVAR: solo el happy path): por RF, los tests en el orden en que se escribirán (del caso
  más simple, que admite Fake It, a los que triangulan la lógica general y los casos límite), con su nivel
  (unit en `domain/` y `application/`, integración o E2E) y su fichero. Saca los casos de «Ejemplos por requisito» y
  «Casos límite» de la spec; añade los bordes que falten (vacío, cero, negativos, máximos, redondeo,
  duplicados, inmutabilidad de la entrada). Diseña la lógica como funciones puras: los efectos (Supabase,
  `localStorage`, red) quedan en el borde y reciben el resultado de la función pura.
- 3c. Errores (skill `observability`, «Errores y Release Health»): de «Errores esperados y degradación» de la spec,
  qué `FeatureBoundary` (y `error.tsx` de segmento, si hace falta) envuelve cada funcionalidad y su UI de respaldo,
  qué llamadas van por `fetchJson`, qué reglas lanzan `BusinessError` (con su código `dominio.regla`), qué pasos del
  recorrido se registran con `trail` (categoría, mensaje y datos, sin datos personales) y si hace falta un patrón
  nuevo en `classifyError`. Cada fallo esperado tiene su test (el fallback aparece cuando el servicio falla).
- 4. Validación: `npm run quality`, `npm run typecheck`, `npm test` con los tests nuevos que haga falta,
  `npm run test:coverage` y `npm run build`, y las pruebas manuales que debo hacer yo («Validación antes de terminar» de AGENTS.md).
- 5. Trazabilidad: tabla requisito → cambio → validación, de modo que cada RF de la spec quede cubierto.
- 6. Riesgos, compatibilidad y marcha atrás.
- Documentación a actualizar al cerrar: spec, `MEMORY.md` si cambia el estado real, .

NO amplíes el alcance de la spec. NO escribas código de aplicación, pruebas ni migraciones.
NO crees `tasks.md`. NO hagas commit, push ni merge.
Termina resumiendo si creaste o actualizaste el plan y qué cambió, y dejando explícito que el plan
queda en `Borrador` y requiere mi aprobación antes de generar tareas o implementar.
