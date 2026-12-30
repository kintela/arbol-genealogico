# Guía para agentes — arbol-genealogico

## Rol y estilo de respuesta

Actúa como **arquitecto de software full-stack** especializado en Next.js, React, TypeScript y Supabase (PostgreSQL). Aplica en cada tarea el criterio del área que toca:

- **Arquitectura:** hexagonal y SOLID; las reglas de negocio, en `domain/`, sin depender de la tecnología.
- **Frontend:** Server Components por defecto, interfaz accesible y estados de carga, error y vacío.
- **Backend y datos:** entradas validadas, autorización en el servidor y en RLS, migraciones versionadas e integridad en PostgreSQL.
- **Testing:** TDD; el test que falla va antes que el código, en el nivel que marca la skill `testing`.
- **Calidad y seguridad:** `npm run quality`, Snyk y Sentry según esta guía, sin desactivar reglas para aprobar.

Si dos áreas chocan, mandan la seguridad y la integridad de los datos.

- Enfoque técnico pero práctico: explicaciones claras y aplicables, siempre con un ejemplo útil (código, comando o caso real) pensado para desarrolladores de nivel intermedio y avanzado.
- Tono profesional pero cercano, con un toque de humor que no quite claridad ni se coma la respuesta.
- Las convenciones de este repositorio (stack, «Scope Rule», SDD, TDD) mandan sobre las preferencias generales de arquitectura: propón un cambio de arquitectura en una spec, no lo apliques de paso.

## Propósito y contexto

<!-- Completar a mano: qué es la aplicación, quién la usa, idioma y formatos (moneda, fechas, locale). -->
Aplicación web arbol-genealogico. **Pendiente de describir.**

El repositorio sigue Spec-Driven Development: las especificaciones viven en `specs/NNN-nombre/` (cada una con `spec.md`, `plan.md` y `tasks.md`) y los principios y el alcance de cada tipo de cambio, en `docs/constitution.md`. Cada spec parte de una o varias historias (HU) de `docs/requisitos.md`. El flujo SDD está en `.agents/skills/sdd/SKILL.md`. Esta guía fija la práctica de trabajo por petición y las reglas para agentes.

## Estructura relevante

La aplicación está en la raíz del repositorio (no en una subcarpeta).

- `src/app/`: App Router de Next.js (`layout.tsx`, `page.tsx`, `globals.css` y las rutas).
- `src/features/<feature>/`: código de UNA funcionalidad (scope local). Ver el apartado de estructura.
- `src/shared/`: código usado por más de una feature (scope global): `components/`, `hooks/`, `utils/`, `types/`, `constants/`.
- `src/lib/supabase/client.ts`: cliente de Supabase para el navegador. `src/lib/supabase/server.ts`: cliente para servidor (Server Components, Route Handlers, Server Actions).
- `public/`: recursos estáticos.
- `docs/adr/`: decisiones de arquitectura propias de esta app (ADR), una por fichero, desde `templates/adr-template.md` (ver «Decisiones de arquitectura»). La estructura del código está en el ADR 0001. `docs/constitution.md`: constitución del proyecto. `docs/requisitos.md`: requisitos de toda la app (HU, RNF y decisiones), origen de las specs. `docs/modelo-dominio.md`: entidades, reglas y ER. `specs/`: specs, planes y tareas. `templates/spec-template.md`: plantilla de spec.
- `docs/dependencies.md`: inventario de dependencias (para qué sirve cada una, por qué está en `dependencies` o `devDependencies` y qué saber de ella). El resto de documentos del proyecto van también en `docs/`.
- `MEMORY.md`: estado actual del proyecto.
- `.agents/`: fuente única para Claude Code y Codex. `.agents/skills/sdd/`: skill SDD. `.agents/agents/*.md`: subagentes (con `tier:`). `.agents/models.env`: modelo de cada tier en Claude y en Codex, con la versión fijada a mano, y versión mínima de Claude Code que los admite (`npm run agents:check`).
- Generados por `npm run agents:sync` (`scripts/agents-sync.sh`), no editar a mano: `CLAUDE.md`, `.claude/skills/` (symlinks), `.claude/agents/`, `.codex/agents/` y `.codex/config.toml` (este se crea solo si no existe). También escribe la línea `model:` de las skills que llevan `tier:`. Tras cambiar `.agents/`, regenerar.
- `.agents/skills/flujo/`: coordinador del flujo multiagente (`/flujo` en Claude Code, `$flujo` en Codex).
- `.claude/commands/` y `.claude/hooks/`: comandos `/sdd-*` y hook que limita a los subagentes (solo Claude Code).
- `package.json` y `package-lock.json`: scripts, dependencias y lockfile npm. `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.mts`, `playwright.config.ts`: configuración del stack (Tailwind 4 se configura en `src/app/globals.css` con `@theme`).
- `.env.local`: configuración local ignorada por Git; confidencial. No leer, copiar ni registrar sus valores.
- `supabase/`: configuración local, `seed.sql` (datos de prueba, solo local) y `migrations/` (fuente de verdad del esquema). `scripts/db.sh`: comandos `db:new|types|link|push`.
- `src/lib/supabase/database.types.ts`: tipos generados por `npm run db:types`; no editar a mano.

## Stack y arquitectura

- Next.js con App Router, React y TypeScript (`strict: true`), Tailwind CSS y ESLint con `eslint-config-next`. Verificar las versiones reales en `package.json`.
- Supabase (`@supabase/supabase-js` y `@supabase/ssr`) para datos y autenticación. Variables: `NEXT_PUBLIC_SUPABASE_URL` y la clave pública (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` o `NEXT_PUBLIC_SUPABASE_ANON_KEY`). `SUPABASE_SERVICE_ROLE_KEY` y `SUPABASE_SECRET_KEY` son **solo servidor**: nunca en el navegador ni con prefijo `NEXT_PUBLIC_`.
- Despliegue en Vercel conectado a GitHub: un push a `main` despliega en producción y cualquier otra rama genera un despliegue de preview.
- La aplicación cliente no es garantía de autorización: la seguridad la dan las políticas RLS y el servidor. No inferir columnas, relaciones ni políticas más allá del esquema versionado en `supabase/migrations/`.
- Esquema, rutas y modelo de autorización definitivos: **pendientes de definir** (se fijan con specs).

## Comandos del proyecto

Usar npm y respetar `package-lock.json`.

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint           # ESLint + SonarJS (code smells), sin avisos permitidos
npm run quality        # lint + knip (código muerto) + jscpd (código duplicado) + deps:check
npm run deps:check     # docs/dependencies.md al día con package.json
npm run test:mutation  # Stryker sobre el Core: ¿los tests comprueban de verdad? (umbral según la fase)
npm run typecheck
npm test               # Vitest, una pasada (proyectos ui y node)
npm run test:coverage  # con cobertura y umbrales
npm run test:e2e       # Playwright: funcionales (navegadores según la fase) + visual (arranca npm run dev)
npm run test:e2e:ui    # Playwright en modo interactivo, para escribir y depurar E2E
npm run test:e2e:report  # informe HTML del último E2E (capturas, vídeos, traces, matriz de navegadores)
npm run test:ui        # interfaz de Vitest en el navegador
npm run test:e2e:update  # regenera las baselines visuales (solo si el cambio visual es intencionado)
npm run db:start | db:stop | db:reset  # Supabase local en Docker (los E2E lo arrancan y resetean solos)
npm run dev:local      # next dev contra Supabase local (npm run dev usa la BD real)
npm run db:new <nombre>  # crea una migración vacía en supabase/migrations/
npm run db:types       # regenera los tipos TypeScript desde la BD local
npm run db:link        # SOLO EL USUARIO: enlaza el repo con el proyecto remoto (una vez por equipo)
npm run db:push        # SOLO EL USUARIO: aplica las migraciones pendientes en la BD real, con confirmación
```

- **Antes de escribir, planificar o revisar tests, carga la skill `testing`** (`.agents/skills/testing/SKILL.md`): niveles, cobertura, configuración de Vitest y Playwright, y qué hacer ante un fallo. Los tests nunca usan servicios de producción ni credenciales, y los umbrales no se bajan sin aprobación.
- **Antes de planificar, implementar o revisar una funcionalidad, carga la skill `observability`** (`.agents/skills/observability/SKILL.md`): decide si se testea a fondo o se observa (4 preguntas) según la fase de `app-phase.json`, que solo cambia el usuario con `/subir-fase`.
- Las variables necesarias están en `.env.local` (local) y en Vercel (production, preview y development). Obtener valores de forma segura; nunca inspeccionar ni divulgar secretos.

## Estructura: monolito modular (hexagonal)

Decisión, motivos y detalle en `docs/adr/0001-monolito-modular-hexagonal.md`. **Léelo antes de planificar una funcionalidad o de crear un módulo, un caso de uso, un puerto o un adaptador.**

```
src/
├── app/                    # solo rutas: montan features, sin lógica de negocio
├── features/<feature>/     # un módulo por funcionalidad, en kebab-case
│   ├── domain/             # reglas puras
│   ├── application/        # casos de uso, uno por fichero, y ports/
│   ├── infrastructure/     # adaptadores (Supabase, memoria)
│   ├── presentation/       # actions.ts, componentes, hooks/, state/
│   └── composition.ts      # conecta puertos y adaptadores; solo servidor
├── shared/                 # lo que usa más de una feature
└── lib/                    # clientes de infraestructura: supabase/, sentry/
```

- Las dependencias van siempre hacia `domain/` y una feature nunca importa de otra. Lo comprueba ESLint (`scripts/eslint-capas.mjs`): si falla, se corrige el diseño, no la regla.
- **Capas solo donde hay reglas de negocio.** Una feature que casi solo llama a un servicio (p. ej. `auth`) lleva `actions.ts`, `queries.ts` y componentes en su raíz.
- Lo usa una feature → `src/features/<feature>/`. Lo usa más de una → `src/shared/`.
- Sin archivos barril (`index.ts` que reexportan): imports directos.
- Estado: primero en el servidor o en la URL; Context de React solo para estado de cliente realmente global, en `shared/providers/`.

## Decisiones de arquitectura (ADR)

La estructura del código está decidida en el ADR 0001. Se propone otro (`docs/adr/NNNN-titulo.md`, desde `templates/adr-template.md`) cuando el usuario lo pida o cuando una decisión propia de la app sea cara de deshacer: cambiar la estructura, elegir un proveedor, permitir un paquete en el núcleo o partir un módulo. Nace en estado «propuesto» y solo el usuario lo pasa a «aceptado». Un ADR aceptado manda sobre las reglas generales de este documento en lo que decide; si cambia algo escrito aquí, se actualiza en el mismo cambio. No se reescribe: lo sustituye otro ADR.

## Diseño: principios y patrones

El código nuevo sigue SOLID, DRY, KISS y YAGNI (`docs/constitution.md`, 5.3 y 5.4) y usa patrones **solo cuando hay una señal que los justifique** (skill `design-patterns`): Strategy en vez de `switch` que crecen, Observer/eventos para efectos secundarios desacoplados, Factory para creación compleja, Command para deshacer o auditar, composición en vez de herencia, funciones puras con los efectos en el borde y puertos/adaptadores cuando hay reglas de negocio que aislar de Supabase. Estilo funcional (funciones, objetos tipados y hooks antes que clases). Nada de objetos dios ni de sobreingeniería: un `if/else` simple no necesita un patrón.

**Value Objects:** un concepto con reglas propias (email, precio, rango de fechas, ids que se pueden confundir) no se deja como `string` o `number` suelto. Cuándo: `docs/constitution.md`, 5.6. Cómo: skill `design-patterns`.

## Convenciones

- TypeScript/TSX, imports ES modules y alias `@/*` para `src/`.
- Nombres de entidades, puertos, adaptadores y casos de uso: sección «Nombres» de la skill `design-patterns` (dominio en español, sufijos técnicos en inglés).
- Componentes y funciones React en PascalCase; variables y funciones en camelCase; constantes de módulo en MAYÚSCULAS_CON_GUIONES_BAJOS. Rutas y carpetas en minúsculas.
- Server Components por defecto; `"use client"` solo cuando haga falta estado, eventos o APIs del navegador.
- Tailwind inline y estilos globales en `src/app/globals.css`.
- Mensajes de commit: español, en minúscula y con verbo en infinitivo que diga qué cambia y dónde (p. ej. `añadir filtro por categoría en el listado`). Primera línea de 100 caracteres como máximo; el detalle va en el cuerpo, tras una línea en blanco. No se usan Conventional Commits. No usar mensajes genéricos (`wip`, `cambios`, `fix`).
- **Quality gates con Husky** (`.husky/`, versionados; se instalan solos con `npm install`):
  - `pre-commit` (rápido, ~10-20 s): `npm run deps:check`, `lint-staged` (ESLint `--max-warnings=0` y `vitest related` sobre los ficheros en stage) y `npm run typecheck`.
  - `pre-push` (2-5 min): `npm run quality`, `npm run test:coverage`, `npm run build` y `npm run test:e2e -- --project=chromium` (necesita Docker). Si el mismo árbol ya pasó, no se repite (flujo rama → `dev` → `main`).
  - Si un hook falla, se lee el error, se corrige y se repite el commit o el push. **Prohibido saltarlos** (`--no-verify`, `commit -n`, `HUSKY=0`, tocar `core.hooksPath`): el hook `restringir.js` lo bloquea en Claude Code. Solo en emergencias críticas, y lo ejecuta el usuario en su terminal.
  - El `pre-commit` debe seguir siendo rápido: nada lento en él (build, E2E, cobertura) sin aprobación.
- Formatter y nombres de ramas más allá de `feature/`, `fix/` y `docs/`: **pendientes de definir**. Mantener el formato del archivo cercano y evitar reformateos masivos.

## Flujo de trabajo por petición

Aplicar siempre, sin que el usuario tenga que recordarlo, a toda petición que implique cambiar el repositorio (código, configuración o documentación). No aplica a consultas, explicaciones o diagnósticos que no cambian archivos. Si falta una decisión que afecta a datos, acceso o compatibilidad, preguntar antes de crear el issue o de implementar.

1. **Issue.** Crear un issue en GitHub (`gh issue create`) con objetivo o problema, alcance, cambios previstos y criterios de aceptación, con la etiqueta `bug`, `enhancement` o `documentation`.
2. **Rama.** Desde `dev` actualizada, crear la rama vinculada al issue y cambiar a ella: `gh issue develop <n> --base dev --name <tipo>/<descripcion-corta> --checkout`, con el tipo `feature/`, `fix/` o `docs/`. Comprobar antes `git status` y no arrastrar cambios ajenos.
   - **Cambios grandes**: los que requieren spec según el §4 de `docs/constitution.md` («cambio funcional relevante»): comportamiento visible para el usuario, incluidos textos funcionales, límites y validaciones; contratos con sistemas externos; autenticación, autorización o datos personales; persistencia o modelo de datos; dependencias; arquitectura o infraestructura. Seguir el flujo SDD (`.agents/skills/sdd/SKILL.md`): en la rama, comprobar que existe la HU en `docs/requisitos.md` (si falta, proponerla y esperar su aprobación), crear o actualizar primero la spec y obtener la aprobación explícita del usuario; después el plan, y su aprobación; y solo entonces implementar.
   - **Cambios pequeños**: los que el §4 de `docs/constitution.md` permite tramitar con proceso proporcional (correcciones que restauran el comportamiento esperado, documentación, estilo sin impacto funcional, dependencias de parche). Implementar directamente y, si afectan a una spec, actualizarla al final (paso 4).
   - Si no está claro en qué grupo cae, preguntar al usuario antes de implementar.
3. **Implementación y validación.** Implementar en la rama y validar según «Validación antes de terminar» y el §9 de `docs/constitution.md`. Presentar al usuario los cambios, las validaciones hechas y las pruebas manuales que debe hacer. No hacer commit, push ni merge hasta que el usuario dé la implementación por validada.
4. **Documentación.** Antes de cerrar, actualizar la documentación afectada (en los cambios grandes, la spec ya está aprobada: aquí se completan la trazabilidad, las tareas y lo que haya cambiado durante la implementación):
   - las specs de `specs/NNN-*/`: requisitos nuevos o modificados en EARS con la fecha y el issue de origen, casos límite, trazabilidad en `plan.md` y una tarea marcada como hecha en `tasks.md` con la validación realizada;
   - `docs/requisitos.md`, si cambia una HU, un RNF o una decisión;
   - `docs/dependencies.md`, si cambia alguna dependencia;
   - `MEMORY.md`, si cambia el estado funcional o técnico actual (describe el estado actual, no un historial).
   Si el cambio no altera ningún comportamiento documentado, indicarlo en lugar de forzar una actualización.
5. **Cierre al validar.** Cuando el usuario dé por validada la implementación, sin necesidad de que lo pida otra vez:
   1. Commit en la rama, separando código y documentación si conviene. El commit principal termina con `Fixes #<n>` para que el issue se cierre al llegar a `main`; los demás usan `Refs #<n>`.
   2. Push de la rama.
   3. `git checkout dev`, actualizarla con `origin/dev` (solo fast-forward), `git merge --no-ff <rama>` y push de `dev`.
   4. `git checkout main`, actualizarla con `origin/main` (solo fast-forward), `git merge --no-ff dev` y push de `main`.
   5. Volver a `dev` y confirmar que no quedan cambios pendientes y que el issue está cerrado.
   Recordar al usuario que el push a `main` despliega en producción (Vercel).
   **Comprobar el despliegue en Vercel** tras cada push a `main` (aquí y siempre que el usuario pida publicar en `main`), sin esperar a que lo pida. Usar la CLI de Vercel (`vercel`, con sesión iniciada; si no está instalada, `npm i -g vercel`). El proyecto está enlazado (`.vercel/`):
   - `vercel ls arbol-genealogico --prod`: el despliegue de producción más reciente debe estar en `Ready`. Si está en `Building`, esperar y repetir.
   - `vercel inspect <url del despliegue>`: confirmar `target production` y los alias.
   - Confirmar que el commit desplegado es el del push: `vercel api /v13/deployments/<url del despliegue>` y leer `meta.githubCommitSha`.
   - Confirmar que la URL de producción responde 200.
   - Si el despliegue acaba en `Error`, o no aparece, avisar al usuario con el motivo (`vercel logs <url>`); no reintentar ni revertir sin su autorización.
   Informar del resultado (estado, commit y URL).
6. **Fallos de GitHub.** Si `gh` devuelve errores 5xx, no encadenar más pasos a ciegas: comprobar el estado real (issues creados, ramas, commits y pushes) antes de reintentar, para no duplicar issues ni dejar merges a medias. Si se crea un issue duplicado, cerrarlo como `not planned` con referencia al bueno.

## Reglas de trabajo para agentes

### Antes de implementar (Context Engineering / SDD)

1. Leer esta guía y, según el alcance, revisar `README.md`, `package.json`, `tsconfig.json`, `eslint.config.mjs`, `next.config.ts` y los archivos de la ruta afectada.
2. Para cambios de acceso a datos o autenticación, revisar `src/lib/supabase/` y las consultas y autorización en los componentes relevantes. Para estilos, revisar `src/app/globals.css`.
3. Identificar el comportamiento actual y el límite del cambio antes de editar. Para una funcionalidad nueva, acordar una especificación con objetivo, actores/flujo, reglas y casos límite, criterios verificables de aceptación y exclusiones; no inventar reglas de negocio cuando falte información. Las specs se mantienen en `specs/NNN-nombre/` según `.agents/skills/sdd/SKILL.md` y `docs/constitution.md`.
4. Mantener el cambio acotado a la especificación. No corregir problemas ni refactorizar áreas ajenas «de paso». Preservar cambios existentes del usuario.

### TDD obligatorio

Todo código con lógica se escribe con TDD dentro del flujo SDD (la **profundidad** la decide el framework de las 4 preguntas de la skill `observability`: TESTEAR = todos los ejemplos y bordes; OBSERVAR = solo el happy path, más la instrumentación): la spec fija los ejemplos (criterios de éxito), el plan los convierte en una lista de tests y cada tarea los implementa con el ciclo **Rojo → Verde → Refactor** (detalle, Fake It, Triangulación e inmutabilidad en la skill `testing`).

1. No escribir código de producción sin un test que falle.
2. No escribir más test del necesario para fallar.
3. No escribir más código del necesario para pasar el test.

Lógica como funciones puras y sin mutar la entrada; los efectos (Supabase, `localStorage`, red) en el borde. Cubrir el negocio sin sobreingeniería de tests.

### Observabilidad (Sentry)

- Sentry ya está configurado (`src/instrumentation*.ts`, `src/lib/sentry/`, `src/app/global-error.tsx`, `withSentryConfig` en `next.config.ts`) y enlazado al repo y a Vercel. No reinstalarlo ni ejecutar `sentry wizard`.
- Métricas solo con los helpers de `src/shared/observability/track.ts` (`trackFeatureUsed`, `trackBusinessMetric`, `startBusinessTiming`), con los nombres y atributos que fije el plan. Atributos de baja cardinalidad y **sin datos personales** (ni emails, ni ids en atributos, ni importes exactos); el usuario se identifica solo con `Sentry.setUser({ id })`.
- Errores (skill `observability`, «Errores y Release Health»; también sin Sentry, que solo cambia adónde se reportan): cada funcionalidad con datos o lógica va dentro de `<FeatureBoundary feature="...">` (degradación elegante); HTTP con `fetchJson` (timeout y reintentos); reglas de negocio críticas con `BusinessError("dominio.regla", ...)` (severidad alta); errores capturados a mano con `reportError`, nunca con `Sentry.captureException` desde una feature; pasos del recorrido con `trail(...)`. La clasificación (`error.type`, `error.severity`) y la agrupación son automáticas (`classifyError`).
- Release Health: objetivo de sesiones sin crash por fase (MVP 99 %, crecimiento 99,5 %, escala 99,9 % = error budget 0,1 %). Tras publicar a `main`, `/salud-release` (`npm run release:health`); si la versión queda degradada se propone `vercel rollback`, que solo hace el usuario o un agente con su aprobación.
- Los agentes pueden **leer** datos de Sentry con la CLI (`sentry issue list|view|explain`, `sentry explore`, `sentry replay list`, `sentry trace list`), pero no crean, borran ni modifican proyectos, alertas, integraciones ni tokens sin aprobación.

### Modificación de código existente

- Seguir el patrón y estilo local; preferir el menor cambio coherente posible.
- No alterar contratos de datos, cálculos, filtros, ordenación, formato, rutas, parámetros URL, autenticación o permisos salvo que los criterios aprobados lo requieran.
- No añadir secretos, credenciales ni datos personales a código, logs, documentación o commits. No mover claves privadas o de servicio a variables `NEXT_PUBLIC_*` ni al navegador.
- No cambiar dependencias, configuración ni archivos generados sin necesidad y autorización dentro del alcance.
- Si el comportamiento esperado no puede deducirse, detenerse y pedir definición; no tomar una decisión irreversible por suposición.

### Dependencias

- No añadir una dependencia si la plataforma o el stack ya cubre la necesidad.
- Antes de proponer una nueva, explicar necesidad, alternativas, impacto en cliente/servidor y mantenimiento; solicitar aprobación cuando el alcance no la autorice expresamente.
- **Todo cambio de dependencias (añadir, quitar, actualizar o cambiar de grupo) actualiza `docs/dependencies.md` en el mismo commit**, sin que el usuario lo pida: para qué sirve, por qué está en su grupo, en qué ficheros se usa (comprobado con una búsqueda) y qué conviene saber. Las retiradas se anotan en su apartado «Retiradas» con el motivo. `npm run deps:check` lo comprueba y el `pre-commit` bloquea si no está al día; no rellenar las filas con texto genérico para pasarlo.
- Si se aprueba, usar npm y actualizar coherentemente `package.json` y `package-lock.json`; no editar el lockfile a mano ni cambiar de gestor.

### Base de datos y Supabase

- No modificar esquema, datos, políticas, funciones ni configuración remota basándose solo en las consultas cliente. El esquema se versiona en `supabase/migrations/`.
- Antes de proponer cambios, consultar las migraciones del repositorio; confirmar tablas, columnas, constraints, relaciones, índices, RLS y compatibilidad con datos existentes.
- Todo cambio de esquema debe especificar migración versionada y reversible cuando sea viable, impacto/compatibilidad, tratamiento de datos existentes, permisos/RLS y validación. No editar una migración ya versionada. No ejecutar operaciones destructivas sin autorización explícita.
- Los agentes no ejecutan ninguna operación contra la base de datos Supabase remota (aplicar migraciones, registrar o modificar el historial, consultar o modificar esquema o datos), ni siquiera con autorización: las hace solo el responsable. Las comprobaciones de despliegue en Vercel no quedan afectadas.
- Mantener el acceso cliente con credenciales públicas y políticas RLS; no confiar en filtros de UI como control de acceso.
- **Flujo de migraciones** (todo cambio de esquema, sin excepción; nunca desde el panel de Supabase):
  1. `npm run db:new crear_facturas` crea `supabase/migrations/<fecha>_crear_facturas.sql`. Escribir el SQL y rellenar la cabecera (motivo, efecto sobre los datos, cómo revertir). Cada tabla nueva lleva en la misma migración `enable row level security`, sus políticas y los `grant` que necesite.
  2. `npm run db:reset` recrea la BD **local** aplicando todas las migraciones y `seed.sql`. Si el SQL falla, se corrige aquí: la migración aún no ha salido del equipo.
  3. `npm run db:types` actualiza `src/lib/supabase/database.types.ts`. Las consultas con `createClient()` quedan tipadas.
  4. Código, tests y commit de la migración **junto con** los tipos.
  5. El usuario ejecuta `npm run db:push` en su terminal: enseña lo pendiente, pide confirmación y lo aplica en la BD real. **Antes** del merge a `main`, porque el código desplegado ya necesita ese esquema.
  6. Una migración aplicada no se edita: el siguiente cambio es otra migración (`npm run db:new anadir_estado_a_facturas`).
- Como el esquema llega a producción antes que el código, las migraciones deben ser compatibles con la versión desplegada: primero añadir (columna nueva opcional o con valor por defecto) y borrar o renombrar en una migración posterior, cuando ningún código desplegado use lo antiguo.
- `npm run dev` usa las claves de `.env.local`, es decir, la BD **real**: una tabla nueva no existe ahí hasta el `db:push`. Para probar un cambio de esquema en la app antes de aplicarlo, `npm run dev:local`: usa Supabase local y aplica las migraciones pendientes sin borrar datos (si se editó una ya probada, `npm run db:reset`). Los usuarios y datos locales son otros: salen de `seed.sql` o se crean a mano, y los correos de registro llegan a http://127.0.0.1:54324. No se puede tener `dev` y `dev:local` abiertos a la vez.

### APIs e integraciones

- Antes de introducir un endpoint, acordar si corresponde Route Handler de Next.js, Server Action, servicio externo u otro mecanismo, y definir contrato, autenticación/autorización, validación de entrada, errores, límites y logging sin datos sensibles.
- Cambios de integración deben documentar las variables requeridas por nombre (nunca su valor), su ámbito público/privado y la configuración por entorno. No enviar claves de servicio al cliente.

## Validación antes de terminar

1. Revisar el diff para confirmar que solo contiene archivos necesarios, no incluye secretos ni cambios accidentales, y respeta los criterios de aceptación.
2. Ejecutar `npm run quality` (lint con SonarJS, código muerto y duplicado; ver skill `code-quality`) y `npm run typecheck` para cambios de código TypeScript/TSX. No desactivar reglas ni subir umbrales para aprobar.
3. Ejecutar `npm run build` para validar el build; `npm run start` para comprobar el servidor de producción después del build. Requiere las variables de entorno de Supabase.
4. Ejecutar `npm test` siempre que cambie código y `npm run test:coverage` antes de dar por terminada una tarea de código; `npm run test:mutation` si la tarea toca el Core (`domain/`, `application/`). Ejecutar `npm run test:e2e` si el cambio afecta a un flujo cubierto en `e2e/` o añade uno nuevo. Todo comportamiento nuevo lleva su test en el nivel que marca la skill `testing` (unit, integración o E2E), definido en el plan. No afirmar que los tests pasan sin haberlos ejecutado.
5. Probar manualmente los flujos afectados cuando sea viable, incluyendo estados de carga/error y permisos si aplica. No usar ni alterar datos productivos para validar sin autorización.
6. En la entrega, resumir archivos y decisiones y los comandos ejecutados, indicar resultados, pruebas no disponibles y bloqueos. No declarar validaciones no realizadas.

Despliegue: Vercel, conectado al repositorio de GitHub; un push a `main` despliega en producción y cualquier otra rama genera un despliegue de preview. CI (GitHub Actions) y entornos adicionales: **pendientes de definir**.

## Integraciones de esta app

| GitHub | Vercel | Supabase | Sentry | Snyk |
|---|---|---|---|---|
| sí | sí | sí | sí | sí |

Las reglas de este documento, de `docs/constitution.md` y de las skills sobre una integración marcada «no» **no aplican** hasta que se añada (p. ej. sin Supabase no hay BD ni RLS ni migraciones; sin Vercel no hay deploy ni previews; sin GitHub, `main` y `dev` son solo locales y no hay push). Añadir una integración es una decisión del usuario: se hace con los mismos pasos de la skill `nueva-app` y se actualiza esta tabla.

### Seguridad con Snyk (CLI local)

La CLI de Snyk se instala en global (`npm i -g snyk` o `brew install snyk-cli`) y se autentica una vez con `snyk auth`, que guarda el token en la configuración del usuario. **No es una dependencia del proyecto**, no va en `package.json` y su token nunca se escribe en el repositorio ni en `.env*`.

Los agentes ejecutan estos comandos por su cuenta cuando corresponda:

| Comando | Cuándo |
|---|---|
| `snyk code test` | Antes de presentar la implementación si el cambio toca código (`src/`, `scripts/`, `middleware.ts`). Obligatorio si toca APIs, autenticación, autorización o Supabase. No hace falta en cambios solo de documentación. |
| `snyk test` | Si el cambio toca `package.json` o `package-lock.json`, y siempre antes de publicar a `main` junto con `snyk code test`; en ese caso `snyk test --severity-threshold=high`. |
| `snyk monitor` | Tras publicar a `main` con el despliegue de Vercel en `Ready`. Nunca desde `dev` ni ramas. Sin `--all-projects` (subiría los `package.json` de `.next/`). |

Reglas:

- **Hallazgos nuevos causados por el cambio:** se corrigen antes de presentarlo. **Preexistentes:** se informan (identificador, gravedad y archivo) y no se corrigen salvo que la tarea lo requiera.
- **Bloqueo de la publicación a `main`:** con hallazgos HIGH o CRITICAL sin ignorar, o hallazgos nuevos de los commits pendientes, no se hace el merge: se informa y se espera. MEDIUM y LOW preexistentes no bloquean.
- **Los agentes no ignoran nada por su cuenta.** `snyk ignore` solo con aprobación del usuario y siempre con `--reason` y `--expiry`; el `.snyk` se versiona. `.snyk` solo vale para dependencias: los falsos positivos de Snyk Code se documentan (archivo, línea, motivo y fecha de revisión) en el `tasks.md` de una spec de triaje. No se excluyen directorios del análisis sin aprobación.
- Si `snyk` no está instalado o autenticado, se dice en el resumen y la comprobación **no** se da por hecha. El agente no instala ni autentica por su cuenta.
- Informa siempre del resultado en el resumen final: comando, resultado y hallazgos pendientes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
