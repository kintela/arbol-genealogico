# Memoria del proyecto

> Estado real y vigente de arbol-genealogico. Describe el estado actual, no un historial. No es fuente de requisitos.

## Estado actual del proyecto

<!-- Qué es la aplicación y en qué punto está, en pocas líneas. -->
Primera funcionalidad implementada: fichas de personas y sus progenitores, con los datos en memoria del servidor y sin login. El cliente de Supabase está preparado en `src/lib/supabase/`, pero la app aún no lo usa.

## Estado funcional actual

<!-- Una línea por funcionalidad implementada, con la spec que la define (spec NNN). -->
- Personas y progenitores (spec 001): `/` lista las personas; se crean y editan fichas con fechas parciales; hasta 2 progenitores, sin ciclos y al menos 12 años mayores que el hijo; máximo 500 fichas. Cubre HU-04 y HU-05 salvo el rol Lector y la validación en Postgres.

## Estado técnico actual

- Next.js (App Router, `cacheComponents`) con TypeScript estricto (incluido `noUncheckedIndexedAccess`), Tailwind CSS y ESLint.
- Módulo `src/features/arbol`: puerto `ArbolRepository` con `leer` y `actualizar` (aplica la regla y guarda sin `await` intermedio) y adaptador en memoria sobre `globalThis`.
- Supabase (`@supabase/supabase-js` y `@supabase/ssr`); clientes en `src/lib/supabase/client.ts` y `server.ts`.
- Despliegue en Vercel conectado a GitHub: `main` despliega en producción, el resto de ramas generan preview.
- Arquitectura: monolito modular + hexagonal. Cada feature con reglas lleva `domain/`, `application/` (+ `ports/`), `infrastructure/`, `presentation/` y `composition.ts`.
- Tests: pirámide unit/integración/E2E según la skill `testing`. Vitest (`test/`, proyectos `ui` y `node`, MSW) y Playwright (`e2e/`, chromium/firefox/webkit). Cobertura por riesgo: Core (`domain/`, `application/`) 100 % + mutation ≥ 80 % (Stryker), infraestructura excluida; funciones 100 %, resto 80 %, estado 95 %, componentes 85 %, servicios/API 80 % (umbrales por carpeta en `vitest.config.mts`). Tests de integración con `test/utils/render.tsx`. Scripts: `npm test`, `npm run test:coverage`, `npm run test:e2e`.

- Fase del producto: `mvp` (`app-phase.json`; features en observación: ninguna). Cambios de fase con `/subir-fase`, anotados aquí con fecha.
- Observabilidad: Sentry (`@sentry/nextjs`) con errores, trazas, logs, Session Replay y métricas de negocio (`src/shared/observability/track.ts`); proyecto de Sentry con el mismo nombre que la app, enlazado al repo de GitHub y a Vercel. Solo envía desde Vercel production (el DSN solo está ahí); local y previews no envían, y las alertas son solo de producción.

## Modelo de datos actual

<!-- Tablas y relaciones confirmadas (cuando existan migraciones). -->
Sin esquema todavía. El árbol (personas y filiaciones) vive en la memoria del proceso y se pierde al reiniciar o desplegar.

## Integraciones actuales

- Supabase (base de datos y autenticación).
- Sentry (observabilidad; org y proyecto en las variables `SENTRY_ORG` y `SENTRY_PROJECT` de Vercel).
- Vercel (despliegue).

## Decisiones técnicas actualmente vigentes

<!-- Solo decisiones que sigan vigentes, con su motivo. -->

## Limitaciones y deuda conocida

<!-- Lo que se sabe que falta o está mal. -->
- Excepciones temporales hasta la spec de Supabase (aprobadas en la spec 001): sin autenticación ni autorización, sin integridad en base de datos y sin aislamiento entre familias (HU-18, RNF-7, RNF-8). En producción cualquiera puede ver y cambiar los datos: solo ficticios.
- En Vercel cada instancia tiene su memoria: los datos pueden no coincidir o desaparecer.
- El foco del teclado se pierde al quitar un progenitor o al añadir el segundo.

## Trabajo en curso

<!-- Specs o issues abiertos. -->

## Próximos pasos confirmados

<!-- Solo lo que el responsable ha confirmado. -->

## Referencias de contexto

- `docs/constitution.md`, `AGENTS.md` y `specs/`.

## Reglas de mantenimiento de esta memoria

- Actualizarla solo cuando cambie el estado real del proyecto (funcional, técnico, datos o integraciones), no tras cada fase.
- Mantenerla concisa: describe el estado vigente, no un diario. Eliminar lo que deje de ser cierto.
- Verificar siempre lo que dice contra el código antes de fiarse de ella.
- No introduce requisitos ni sustituye a las specs.
