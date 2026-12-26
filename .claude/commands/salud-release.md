---
description: Observabilidad · Salud de la última versión en producción (Release Health) frente al error budget de la fase - /salud-release
allowed-tools: Read, Grep, Glob, Bash(npm run release:health:*), Bash(sentry release list:*), Bash(sentry release view:*), Bash(sentry issue list:*), Bash(sentry issue view:*), Bash(sentry issue explain:*), Bash(sentry explore:*), Bash(vercel ls:*)
---
Usa la skill `observability` (sección «Errores y Release Health»). Solo aplica si la app tiene Sentry (tabla
«Integraciones de esta app» de `AGENTS.md`); si no, dilo y para.

1. `npm run release:health`: compara la última versión en production con el objetivo de sesiones sin crash de la
   fase (`app-phase.json`) y con la versión anterior. Si la CLI `sentry` no tiene sesión, dilo y para.
2. Si sale **sin datos**, dilo (hacen falta sesiones reales) y propone repetirlo más tarde. Si sale **sano**, informa
   en una línea y termina.
3. Si sale **vigilar** o **degradado**, lista los issues de esa versión ordenados por usuarios afectados
   (`sentry issue list <org>/<app> --query "release:<versión> environment:production"`), con su `error.type`,
   `error.severity`, usuarios afectados y *suspect commit*. Para el más grave, `sentry issue explain <id>`.
4. Presenta un panel breve:
   ```
   Versión <sha corto> (desplegada hace N min) · fase <fase>
   Sesiones sin crash: 97,9 % (objetivo 99 %, error budget consumido 210 %)
   Usuarios afectados: 1.240 · Issues nuevos: 3 (1 high)
   Estado: 🚨 DEGRADADO
   ```
5. Recomienda una acción: **degradado** → `vercel rollback` a la versión anterior (`vercel ls --prod` para verla) y una
   spec de corrección con el planner; **vigilar** → qué issue mirar primero y por qué. Los errores de red y de
   terceros se arreglan con UX o cambiando la dependencia, no con un rollback.

NO hagas rollback, ni cambies alertas, ni resuelvas o archives issues sin mi aprobación explícita.
