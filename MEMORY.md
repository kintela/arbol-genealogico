# Memoria del proyecto

> Estado real y vigente de arbol-genealogico. Describe el estado actual, no un historial. No es fuente de requisitos.

## Estado actual del proyecto

Cuentas con email y contraseña, un árbol propio por usuario y las fichas guardadas en Supabase, aislado por familia (specs 001 y 002), y recuperación de la contraseña (spec 003). La spec 002 está publicada y probada en producción (2026-12-31), en `https://arbolgenealogico.kintela.es`.

## Estado funcional actual

- Carga única del Excel familiar (spec 005, HU-13): script `npm run excel` (`informe`, `aprobar`, `cargar`, `comparar`), fuera de la aplicación. Los datos reales, las decisiones y el informe viven en una carpeta privada del usuario, nunca en el repositorio. Probada en local (2027-01-02); la carga en producción la hace el usuario y está pendiente.
- El aviso «usa solo datos ficticios» se mantiene; el árbol «LosMartinez» es una excepción del usuario, a revisar antes de invitar (HU-11) o traspasar (HU-23).
- Cuentas (spec 002): registro pidiendo solo el email, contraseña elegida al abrir el enlace, inicio y cierre de sesión.
- Recuperación de contraseña (spec 003): enlace de 1 hora en `/recuperar-contrasena`; al guardar se cierran las sesiones de los demás dispositivos.
- Parejas (spec 004, publicada el 2027-01-01): desde la ficha se ven, añaden, cambian y quitan (con confirmación); tipo casados, separados, pareja de hecho o pareja, y fechas opcionales de inicio y fin. Se rechaza lo imposible por fechas o parentesco en línea, también al editar fichas o añadir progenitores.
- Árboles (spec 002): «Mis árboles», 1 árbol propio por cuenta, cambiar su nombre; roles Propietario, Editor y Lector (aún sin invitaciones, HU-11).
- Personas y progenitores (specs 001 y 002): fichas con fechas parciales; hasta 2 progenitores, sin ciclos y al menos 12 años mayores que el hijo; máximo 500 fichas por árbol. Sin borrado de fichas, árbol ni cuenta.

## Estado técnico actual

- Next.js (App Router, `cacheComponents`) con TypeScript estricto (incluido `noUncheckedIndexedAccess`), Tailwind CSS y ESLint.
- Módulos `src/features/auth` (casi sin capas, con `domain/` para email y contraseña) y `src/features/arbol` (hexagonal; adaptadores de Supabase creados en cada petición y uno en memoria solo para tests).
- Sesión: tokens de Supabase Auth en cookies `httpOnly`; `src/proxy.ts` la renueva y protege las rutas.
- La clave secreta solo la lee `src/lib/supabase/admin.ts`, para Auth y las funciones reservadas (ADR 0002).
- Reglas del árbol duplicadas en Postgres, con los mismos casos de test (`test/casos/`).
- Value Objects: `Email`, `Contrasena`, `FechaParcial`, `PersonaId`, `ArbolId`, `NombreArbol`, `ParejaId`.
- Despliegue en Vercel conectado a GitHub: `main` despliega en producción, el resto de ramas generan preview. Las previews usan la misma base de datos que producción: pruebas en local (`npm run dev:local`) y en preview solo con cuentas propias.
- Tests: Vitest (`test/`, proyectos `ui` y `node`, más `test/integration/` contra Supabase local) y Playwright (`e2e/`). `supabase/seed.sql` crea tres cuentas ficticias locales (ana, eva y luis `.prueba@example.com`, contraseña `robles-1867`), una por rol.
- Fase del producto: `mvp` (`app-phase.json`; features en observación: ninguna). Cambios de fase con `/subir-fase`, anotados aquí con fecha.
- Observabilidad: Sentry con errores, trazas, logs, Session Replay y métricas de negocio. Solo envía desde Vercel production. No recoge IP, cookies, cuerpos ni parámetros de las direcciones (`dataCollection`), y el proyecto tiene activado «Prevent Storing of IP Addresses».

## Modelo de datos actual

- `public`: `arboles`, `miembros` (rol), `personas`, `filiaciones` y `parejas` (un registro por par, ordenado; `parejas` y sus reglas, cuatro migraciones de la spec 004, aplicadas en producción), con RLS y permisos por columnas. Nadie puede borrar árboles, personas ni miembros.
- `privado`: `cuentas` (completas y hora del último envío), `ajustes` (límite de árboles) y la vista `enlaces_vigentes`.

## Integraciones actuales

- Supabase (base de datos y autenticación; correo con SMTP propio de Hostalia, `info@kintela.es` por `smtp.servidor-correo.net:587`; `smtp.kintela.es` no vale por el certificado).
- Sentry (observabilidad; org y proyecto en las variables `SENTRY_ORG` y `SENTRY_PROJECT` de Vercel).
- Vercel (despliegue).

## Decisiones técnicas actualmente vigentes

<!-- Solo decisiones que sigan vigentes, con su motivo. -->

## Limitaciones y deuda conocida

- No se pueden borrar fichas, árbol ni cuenta (HU-19, HU-20, HU-22): aviso de datos ficticios en las pantallas.
- Que no se revele quién tiene cuenta solo se garantiza a través de la app, no contra la API pública de Auth.
- Tras cerrar sesión o recuperar la contraseña, un token ya copiado sirve hasta 1 hora contra la base de datos.
- Quien pida enlaces cada minuto para un email puede estorbar su recuperación (riesgo aceptado, spec 003).
- `public.enlace_vigente` ya no se usa: retirarla con otra migración cuando la spec 003 esté publicada.
- Con una clave pública errónea parecería que no hay sesión, sin reporte desde `leerSesion`.
- El foco del teclado se pierde al quitar un progenitor, al añadir el segundo o si la pareja que se está cambiando desaparece.
- Supabase devuelve como máximo 1000 filas por consulta: un árbol con más de 1000 parejas no las mostraría todas.
- Safari pide el nombre de usuario al guardar la contraseña: la pantalla de elegirla no conoce el email.
- Sentry no muestra ninguna grabación de Session Replay, aunque los eventos llevan su identificador.
- Al salir de una página (`salirA`) no se reportan los fallos de red que capture un `FeatureBoundary` (#20).

## Trabajo en curso

- Spec 005 (#24): implementada y validada en local (2027-01-02). Falta la carga en producción (U4).
- Spec 004 (#23): implementada y validada por el usuario (2027-01-01); publicada en producción (2027-01-01). Falta la prueba en producción (U2) y la consulta de totales a las 4 semanas (U3).
- Spec 003 (#21): publicada. Probada en producción (2026-12-31). Ajustes de Auth y cupo de correos (30 por hora) revisados.

## Próximos pasos confirmados

<!-- Solo lo que el responsable ha confirmado. -->

## Referencias de contexto

- `docs/constitution.md`, `AGENTS.md` y `specs/`.

## Reglas de mantenimiento de esta memoria

- Actualizarla solo cuando cambie el estado real del proyecto (funcional, técnico, datos o integraciones), no tras cada fase.
- Mantenerla concisa: describe el estado vigente, no un diario. Eliminar lo que deje de ser cierto.
- Verificar siempre lo que dice contra el código antes de fiarse de ella.
- No introduce requisitos ni sustituye a las specs.
