---
description: Observabilidad · Prepara el paso a la siguiente fase del producto (MVP → crecimiento → escala) con datos de Sentry (uso - /subir-fase [crecimiento|escala])
argument-hint: [fase destino]
allowed-tools: Read, Grep, Glob, Edit, Bash(sentry issue list:*), Bash(sentry explore:*), Bash(sentry replay list:*), Bash(sentry trace list:*), Bash(sentry release list:*), Bash(sentry alert metrics list:*), Bash(npm run test:coverage:*), Bash(npm run test:mutation:*)
---
Usa la skill `observability` (sección «Subir de fase») y la skill `sdd`. Fase destino: $ARGUMENTS
(si no se indica, la siguiente a la de `app-phase.json`).

1. Lee `app-phase.json`, `MEMORY.md` y las specs de `specs/`. Saca la org y el proyecto de Sentry de
   `NEXT_PUBLIC_SENTRY_DSN`/`SENTRY_ORG` de Vercel o pregúntamelos (no leas `.env.local`).
2. Datos reales (últimos 14–30 días) con la CLI `sentry`: sesiones sin crash de las últimas versiones
   (`sentry release list --environment production --period 30d`) frente al objetivo de la fase destino, issues abiertos por zona, adopción de cada feature de
   `observar` (`feature.used`), latencia de los procesos medidos con `startBusinessTiming` y errores reportados
   por usuarios. Si la CLI no tiene sesión, dilo y sigue sin esos datos.
3. Por cada feature de `observar`, propone **consolidar** (sale de la lista y necesita tests) o **eliminar**
   (adopción < 5 % o sin uso), con el dato que lo justifica.
4. Cambia temporalmente `phase` a la fase destino, ejecuta `npm run test:coverage`, **restaura el valor
   original** y lista lo que quedaría por debajo, ordenado por riesgo (dinero y seguridad primero).
5. Presenta el resumen: señales a favor y en contra de subir, features a consolidar o eliminar y la deuda de
   tests estimada. Espera mi decisión.
6. Solo si lo apruebo: cambia `phase` (y `observar`) en `app-phase.json`, crea con el planner la spec de la deuda
   de tests (y las de retirada de features) y anota el cambio en `MEMORY.md`. Propón subir el umbral de la
   alerta «Release Health» de Sentry al objetivo de la nueva fase (`CRASH_FREE_TARGET`) con
   `sentry alert metrics edit` y hazlo solo si lo apruebo. En `escala`, incluye en la spec las
   alertas de Sentry (errores nuevos, latencia de procesos críticos, caída de métricas de negocio).

NO cambies la fase sin mi aprobación explícita. NO bajes umbrales. NO hagas commit, push ni merge.
