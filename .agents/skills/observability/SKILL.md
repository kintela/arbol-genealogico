---
name: observability
description: Úsala al planificar, implementar o revisar cualquier funcionalidad, y al decidir cuánto testear - fase del producto (MVP, crecimiento, escala), framework de las 4 preguntas (testear u observar), Sentry (errores, trazas, Session Replay, métricas de negocio), gestión de errores (clasificación, boundaries, feedback, breadcrumbs) y Release Health (error budget por fase), y cómo subir de fase
---
# Observabilidad y testing según la fase del producto

> Los tests predicen problemas **conocidos**. La observabilidad descubre problemas **desconocidos**.
> ¿Cuándo testear a fondo y cuándo observar en producción? Depende del ROI y de la fase.

## Fase actual: `app-phase.json`

```json
{ "phase": "mvp", "observar": ["calculadora"] }
```

- `phase`: `mvp` | `crecimiento` | `escala`. La leen `vitest.config.mts` (umbrales), `stryker.config.mjs` (mutation), `playwright.config.ts` (navegadores) y el SDK de Sentry (muestreo). **Solo la cambia el usuario** con `/subir-fase`.
- `observar`: features (carpetas de `src/features/`) que las 4 preguntas mandan a OBSERVAR. No tienen umbral de cobertura ni mutation: solo el test del happy path y su instrumentación. La lista la propone el plan y la aprueba el usuario con el plan.

| | MVP | Crecimiento | Escala |
|---|---|---|---|
| Prioridad | observar > testear | 50/50 | testear > observar |
| Tests | smoke + happy path + Core crítico | + regresión de lo consolidado + integración | cobertura completa, contrato, rendimiento |
| Cobertura (`vitest`) | solo Core 100 % | global 70 %, áreas 70–85 %, Core 100 % | global 80 %, áreas 80–95 %, Core 100 % |
| Mutation (Stryker) | informa, no bloquea | ≥ 70 % | ≥ 80 % |
| E2E | Chromium | + móvil | Chromium, Firefox, WebKit y móvil |
| Sentry: trazas / replays | 100 % / 10 % (100 % con error) | 30 % / 5 % | 10 % / 1 % |
| Sentry: foco | errores, recorridos, adopción | rendimiento, embudos, A/B | alertas, inteligencia de negocio |
| Release Health: sesiones sin crash | ≥ 99 % (budget 1 %) | ≥ 99,5 % (budget 0,5 %) | ≥ 99,9 % (budget 0,1 %) |

El Core (dinero, seguridad, reglas de negocio en `domain/` y `application/`) se testea al 100 % **en cualquier fase**.

## Framework de las 4 preguntas (por funcionalidad, en el plan)

| Pregunta | SÍ → testear | NO → observar |
|---|---|---|
| 1. ¿Conoces el comportamiento esperado? | cálculos, validaciones, APIs con contrato | qué usan, dónde abandonan, cómo navegan |
| 2. ¿El coste de fallar es alto? | dinero, seguridad, lógica core | UX/UI, experimentos, optimizaciones |
| 3. ¿El requisito es estable? | reglas consolidadas, APIs maduras | features en exploración, A/B |
| 4. ¿Puedes simular el escenario real? | lógica pura, bordes conocidos, mocks | usuarios reales, datos de producción |

- **3–4 SÍ → TESTEAR**: TDD completo (todos los ejemplos y bordes de la spec), Core al 100 %. También se instrumenta una métrica de negocio si aporta.
- **3–4 NO → OBSERVAR**: TDD solo del happy path, la feature entra en `observar` y se instrumenta su adopción (`trackFeatureUsed`) y lo que se quiera aprender.
- **2/2 → HÍBRIDA**: se testea lo que respondió SÍ (p. ej. el cálculo) y se observa lo que respondió NO (p. ej. el uso).

Ejemplo, `applyPromoCode(code, cartTotal)`: comportamiento definido (SÍ), toca dinero (SÍ), reglas estables (SÍ), entradas y salidas conocidas (SÍ) → **4/4 TESTEAR**, aunque estemos en MVP. Y además se observa:

```ts
// src/features/checkout/presentation/actions.ts: el caso de uso es puro; la métrica va fuera del núcleo
const total = await applyPromoCode(code, cartId); // application/, 100 % y mutation
trackBusinessMetric("promo.applied", 1, { code_type: code.type });
```

Feature experimental (calculadora nueva): 0/4 → OBSERVAR: un test del happy path, `"observar": ["calculadora"]` y `trackFeatureUsed("calculadora")` al usarla. Si tras 2–4 semanas la usa menos del 5 % de los usuarios activos, se propone **eliminarla** en vez de escribirle más tests.

## Sentry en este proyecto

Ya viene configurado (no lo reinstales): `src/instrumentation.ts`, `src/instrumentation-client.ts`, `src/lib/sentry/` (opciones comunes), `src/app/global-error.tsx` y `withSentryConfig` en `next.config.ts` (source maps, release con commits y deploy en Vercel) y túnel propio (`tunnel: true` + `serveTunnelIntegration`). Solo envía desde Vercel **production**: el DSN solo está en ese entorno y `enabled` lo comprueba, así que local, tests y previews no mandan nada y todas las alertas son de producción. Para probar Sentry en una preview, añade temporalmente el DSN a preview en Vercel (con aprobación) y quítalo después. El proyecto de Sentry está enlazado al repo (enlaces al código, *suspect commits*) y a Vercel.

Helpers en `src/shared/observability/track.ts` (úsalos, no llames a `Sentry.metrics` directamente desde las features):

| Helper | Para |
|---|---|
| `trackFeatureUsed("feature", attrs?)` | adopción de una funcionalidad |
| `trackBusinessMetric("nombre.evento", valor?, attrs?)` | métricas de negocio (pedido creado, descuento aplicado) |
| `startBusinessTiming("proceso")` → `end(attrs?)` | duración real de un proceso (checkout, búsqueda) |

Reglas:
- **Nombres** `dominio.evento` en minúsculas (`checkout.completed`, `promo.applied`); **atributos** de baja cardinalidad (tipo, plan, paso, método de pago), nunca ids, emails ni importes exactos.
- **Sin datos personales**: `dataCollection` (`src/lib/sentry/options.ts`) no recoge usuario ni IP, cookies, cuerpos, variables locales ni parámetros de las direcciones, y de las cabeceras solo viaja el valor de las permitidas (una cabecera o integración nueva se revisa antes de añadirla). `sendDefaultPii` ya no existe en el SDK: no lo uses. Session Replay enmascara textos e inputs, pero guarda la dirección tal cual: ningún dato personal ni código de un solo uso puede estar en ella cuando Sentry arranca. Para identificar al usuario, solo su id: `Sentry.setUser({ id: user.id })` tras el login y `Sentry.setUser(null)` al salir.
- **Errores esperados** (validación, 404) no se envían como excepciones: se tratan en la UI. Los inesperados que se capturan con `try/catch` se reportan con `reportError(error, { feature })` y se relanzan o se muestran (ver «Errores y Release Health»).
- **Logs**: `Sentry.logger.info|warn|error("mensaje", { atributos })` para eventos que ayuden a reconstruir un fallo, no `console.log`.
- **Tests**: los helpers se mockean con `vi.mock("@/shared/observability/track")` y se comprueba que la feature llama al helper con el nombre y los atributos del plan. No se testea Sentry.

Consultar datos reales desde la terminal (CLI `sentry`, ya autenticada): `sentry issue list <org>/<app>`, `sentry issue explain <id>` (causa probable), `sentry explore <org>/<app> --dataset metrics -F feature -F 'sum(value,feature.used,counter,none)' --period 14d` (adopción por feature; sintaxis en `sentry explore --help`), `sentry replay list <org>/<app>`, `sentry trace list <org>/<app>`.

## Errores y Release Health

> En local la red es perfecta y el dispositivo, el tuyo. En producción hay 3G, Safari antiguo y miles de usuarios a la vez.
> El objetivo no es «cero errores» sino **detectar, clasificar y mitigar en minutos**, antes de que el usuario lo note.

### Clasificación (automática, `src/shared/observability/errors.ts`)

Cada error que llega a Sentry pasa por `classifyError` (en `beforeSend`) y sale con las etiquetas `error.type` y `error.severity` y con su huella (*fingerprint*): cien `TypeError` iguales son **una** alerta con cien usuarios, no cien alertas.

| Tipo (`error.type`) | Ejemplos | Severidad | Qué se hace |
|---|---|---|---|
| `business` | `BusinessError` (descuento negativo, IVA que no cuadra) | **high** → alerta inmediata | arreglo inmediato + test de regresión |
| `unknown` | bug de nuestro código | medium | issue con *suspect commit*; priorizar por usuarios afectados |
| `chunk` | `ChunkLoadError`, «Failed to fetch dynamically imported module» | medium | caché/deploy: Skew Protection (ya activada en Vercel), code splitting, la UI ofrece recargar |
| `third-party` | todas las trazas en `node_modules` o en otro dominio | medium | evaluar actualizar o cambiar la librería (Snyk) |
| `network` | «Failed to fetch», timeout, `HttpError` | low (warning) | no se arregla en código: estados de carga, reintentos y mensajes claros |

- Las reglas de negocio que no pueden romperse lanzan `new BusinessError("dominio.regla", "mensaje")` (código estable, en minúsculas): así van con severidad alta y una alerta por código.
- Los nuevos patrones (otro tipo de chunk, otro SDK de terceros) se añaden a `classifyError` con su test, no con `if` sueltos en las features.

### En el código de cada feature

| Para | Usa | Regla |
|---|---|---|
| Que un fallo no tumbe la página | `<FeatureBoundary feature="cart">…</FeatureBoundary>` (`src/shared/components`) | toda funcionalidad con datos o lógica va envuelta; fallback propio con `fallback` si aporta |
| Errores de una página | `src/app/error.tsx` (ya existe; añade `error.tsx` en un segmento si necesita su propio mensaje) | el layout sigue en pie y se puede reintentar |
| Llamadas HTTP | `fetchJson` (`src/shared/services/http.ts`) | timeout y reintentos con espera exponencial solo en métodos idempotentes y fallos transitorios; un `POST` nunca se reintenta solo |
| Errores capturados a mano | `reportError(error, { feature })` (`src/shared/observability/report.ts`) | nunca `Sentry.captureException` directo desde una feature |
| Recorrido del usuario | `trail("cart", "Añadido al carrito", { data: { productId, quantity } })` | **antes** de la acción (captura la intención); categorías = dominios (`cart`, `checkout`, `auth`); ids de producto sí, datos personales no |
| Feedback del usuario | botón «Contar qué pasó» de la UI de error (`askFeedback`), con captura de pantalla y ligado al error y a su Session Replay | sin nombre ni email; para un botón «Reportar un problema» propio, `askFeedback()` |

Los clics, la navegación y las peticiones ya son breadcrumbs automáticos de Sentry (con el nombre del componente React). El contexto de sesión (conexión, `viewport`, navegador, SO, versión) se añade solo: permite ver «solo móvil + 3G» o «Safari tiene más errores de chunks».

Tests: `FeatureBoundary` y `ErrorFallback` ya tienen los suyos. En una feature basta comprobar que llama a `trail`/`reportError` (con `vi.mock`) y que su fallback aparece cuando el servicio falla (MSW con `HttpResponse.error()` o un 503).

### Source maps y versiones

`withSentryConfig` sube los source maps en cada build de Vercel production y los **borra** del deploy: en Sentry se lee `src/features/cart/domain/price.ts:12`, no `a.js:1:3456`, y el código original no queda público. La versión (*release*) es el commit, con sus commits y su deploy: cada error dice qué versión lo introdujo y qué commit es sospechoso.

### Release Health y KPIs

| KPI | Qué mide | Dónde |
|---|---|---|
| **Sesiones sin crash** (crash-free sessions) | % de sesiones sin error no capturado | `npm run release:health`, Sentry › Releases |
| **Error budget** | 100 % − objetivo de la fase | `CRASH_FREE_TARGET` en `releaseHealth.ts` |
| **Usuarios afectados** | usuarios únicos con el error (no el número de eventos) | columna *Users* del issue |
| **MTTD / MTTR** | tiempo hasta detectar / hasta resolver | alta del issue → alerta → issue resuelto |

- **Evita métricas vanidosas**: el volumen total de errores no dice nada; importan la tasa de sesiones afectadas y los usuarios afectados.
- **Alertas creadas con la app** (solo production, por email): «Error crítico (severity high)» para issues nuevos o que vuelven con `error.severity:high`, y «Release Health: sesiones sin crash < objetivo».
- **Tras cada publicación a `main`**, cuando haya tráfico (30–60 min), `/salud-release`: compara la versión nueva con el objetivo de la fase y con la anterior. **Degradada** (por debajo del objetivo) → se propone `vercel rollback` y una spec de corrección; **vigilar** (regresión ×2 o issues nuevos) → se revisan los issues de esa versión. El rollback y las alertas los aprueba el usuario.
- Si el error budget de la semana se agota, **se paran las features** y se dedica el trabajo a estabilidad hasta recuperarlo.

## Subir de fase (`/subir-fase`)

Lo decide el usuario, nunca un agente ni una métrica de forma automática. Señales para proponerlo:
- **MVP → crecimiento**: hay usuarios reales y recurrentes; las features principales dejaron de cambiar cada semana; los errores reportados por usuarios se repiten en las mismas zonas.
- **Crecimiento → escala**: el volumen hace caro cada fallo; las regresiones de lo que ya funcionaba son el problema principal; hay compromisos de disponibilidad.

Al subir: se cambia `phase`, se revisa cada feature de `observar` con sus datos (consolidar → sale de la lista y se le escriben los tests que faltan con una spec; eliminar → spec de retirada) y se crea la spec de la deuda de tests para llegar a los nuevos umbrales. Al subir, también se sube el umbral de la alerta de Release Health al objetivo de la nueva fase (`sentry alert metrics edit`, con aprobación). En escala, además, alertas en Sentry (`sentry alert`) para errores nuevos, latencia de los procesos críticos y caída de métricas de negocio.

## Señales de alerta

- **Exceso de testing**: más tiempo en tests que en features; tests que nunca fallan; 100 % de cobertura en features experimentales; tests de implementación y no de comportamiento. *Cura*: llevar la feature a `observar`, quitar tests redundantes.
- **Falta de observabilidad**: no sabes cómo usan el producto; los bugs los reportan los usuarios y no tu sistema; los problemas de rendimiento se descubren por casualidad. *Cura*: métricas de negocio y seguimiento de errores en la feature.
- Un error reportado por un usuario es una señal de uso y una oportunidad de mejora: se convierte en issue de Sentry + test de regresión cuando se corrige.
