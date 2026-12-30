# Constitución del proyecto

## 1. Propósito y alcance

Esta constitución establece los principios estables y restricciones que gobiernan la evolución de arbol-genealogico. Su objetivo es preservar el comportamiento y los datos existentes mientras permite cambios pequeños, explícitos y verificables.

La constitución define principios, no una descripción exhaustiva del código. Que una técnica aparezca en la implementación actual no la convierte por sí sola en una decisión arquitectónica ni en una regla para el futuro. Las decisiones de implementación específicas pertenecen al plan aprobado de cada cambio.

<!-- Completar: propósito concreto de la aplicación y a quién sirve. -->

## 2. Estructura documental oficial

```text
/
├── AGENTS.md
├── MEMORY.md
├── CLAUDE.md                 (generado: importa AGENTS.md)
├── docs/
│   ├── constitution.md
│   ├── requisitos.md         (requisitos de toda la app: HU, RNF y decisiones)
│   ├── modelo-dominio.md     (entidades, reglas y ER)
│   └── dependencies.md       (inventario de dependencias)
├── specs/
│   └── NNN-nombre-funcionalidad/
│       ├── spec.md
│       ├── plan.md
│       └── tasks.md
├── templates/
│   └── spec-template.md
├── .agents/{skills,agents}/   (fuente única Claude/Codex; skill SDD y subagentes)
├── .agents/models.env        (tier -> modelo Claude/Codex, versiones fijadas)
├── .claude/{commands,hooks}/  (solo Claude; .claude/{skills,agents} se generan)
├── .codex/                   (generado por scripts/agents-sync.sh)
├── scripts/agents-sync.sh
└── src/, public/, supabase/... (código y configuración de la aplicación, en la raíz)
```

Responsabilidades:

- `AGENTS.md`: instrucciones operativas sobre cómo deben trabajar los agentes en el repositorio.
- `MEMORY.md`: estado real y vigente del proyecto; conciso, no es un histórico ni fuente de requisitos.
- `docs/constitution.md`: principios, restricciones y decisiones fundamentales.
- `docs/requisitos.md`: historias de usuario (HU), requisitos no funcionales (RNF) y decisiones de toda la aplicación; origen de las specs.
- `docs/modelo-dominio.md`: entidades, reglas de dominio y modelo entidad-relación.
- `docs/dependencies.md`: inventario de dependencias y su motivo.
- `specs/NNN-nombre-funcionalidad/spec.md`: especificación y criterios de aceptación de un cambio.
- `specs/NNN-nombre-funcionalidad/plan.md`: plan técnico aprobado para implementar esa especificación.
- `specs/NNN-nombre-funcionalidad/tasks.md`: tareas de la implementación, creadas tras aprobar el plan.

Las especificaciones y planes se almacenan exclusivamente en `specs/NNN-nombre-funcionalidad/`. No crear `docs/specs/`, `.specify/` ni estructuras documentales alternativas.

## 3. Jerarquía de autoridad

```text
docs/constitution.md → AGENTS.md → MEMORY.md → docs/requisitos.md → spec.md → plan.md → implementación
```

- La constitución gobierna los principios del proyecto.
- `AGENTS.md` gobierna la forma operativa de trabajar de los agentes y no puede contradecir la constitución.
- `MEMORY.md` describe el estado actual; no introduce requisitos ni sustituye especificaciones.
- `docs/requisitos.md` define qué necesita la aplicación en conjunto. Una spec detalla una o varias de sus HU y no puede contradecirlas; si hace falta, se cambia antes la HU.
- Una spec aprobada define qué debe hacer el cambio y cómo se comprobará.
- Un plan aprobado define cómo se implementará una spec; debe derivarse de ella y no ampliar su alcance.
- El código implementa el plan y debe respetar todos los niveles anteriores.

Ante contradicciones entre documentos, código y decisiones aprobadas, el agente debe señalar el conflicto y solicitar una decisión. No resolverlo silenciosamente ni tomar el comportamiento accidental del código como autoridad suficiente.

## 4. SDD y TDD obligatorios

SDD y TDD son el proceso fundamental de desarrollo y tienen el mismo rango: la spec define qué se construye y los tests, escritos antes que el código, lo demuestran.

### 4.1 Spec-Driven Development

Para todo cambio funcional relevante, el flujo obligatorio es:

1. **Contexto:** entender la petición, el repositorio y las restricciones relevantes.
2. **Constitución:** comprobar los principios y límites aplicables.
3. **Estado actual:** consultar `MEMORY.md` y verificar los hechos relevantes en el código.
4. **Especificación:** a partir de una o varias HU de `docs/requisitos.md` (si no existe, se añade y se aprueba antes): alcance, comportamiento esperado, exclusiones y criterios de aceptación verificables.
5. **Aprobación de la especificación:** aprobación explícita antes de diseñar o implementar.
6. **Plan:** decisiones técnicas y pasos derivados de la spec aprobada.
7. **Aprobación del plan:** aprobación explícita antes de implementar.
8. **Implementación:** solo lo autorizado por la spec y el plan, con TDD (4.2).
9. **Validación:** comprobar criterios de aceptación y controles de calidad; informar con precisión lo ejecutado y lo no ejecutado.
10. **Actualización de `MEMORY.md`:** solo si cambió el estado real vigente.

La spec se guarda en `specs/NNN-nombre-funcionalidad/spec.md` y su plan en `plan.md`. El número es secuencial; no reutilizar identificadores.

**Cambio funcional relevante** (requiere spec y plan): comportamiento visible para el usuario, incluidos textos funcionales, límites y validaciones; contratos con sistemas externos; autenticación, autorización o datos personales; persistencia o modelo de datos; dependencias; arquitectura o infraestructura.

**Cambios pequeños** (proceso proporcional, sin spec previa): correcciones que restauran el comportamiento especificado o claramente esperado, cambios de documentación, de estilo sin impacto funcional y actualizaciones de dependencias de parche. Si no está claro si un cambio es relevante, preguntar antes de omitir SDD.

Si surge una necesidad que contradice o amplía la spec durante la implementación, detener el trabajo afectado, proponer la actualización y obtener nueva aprobación antes de continuar.

### 4.2 Test-Driven Development

- Todo código con lógica se escribe con TDD: no hay código de producción sin un test que haya fallado antes.
- Cadena obligatoria: ejemplos en la spec → lista de tests en el plan → ciclo Rojo-Verde-Refactor por tarea. Cada criterio de aceptación tiene al menos un test.
- `domain/` y `application/` llevan TDD completo en cualquier fase. En el resto, la profundidad depende de la clasificación TESTEAR, OBSERVAR o HÍBRIDA (sección 9).
- Los tests son la documentación viva del comportamiento. El procedimiento (tres leyes de TDD, Fake It, Triangulación) está en `AGENTS.md` y en la skill `testing`.

## 5. Principios arquitectónicos

### 5.1 Plataforma

- Plataforma inicial: Next.js (App Router), React y TypeScript. Conservar compatibilidad con las versiones realmente instaladas, verificadas en `package.json` y `package-lock.json`.
- Mantener TypeScript estricto. No debilitar opciones de tipo para hacer pasar una implementación sin justificación y aprobación explícitas.
- Los Server Components son el punto de partida; usar Client Components solo cuando se necesite estado/eventos, APIs del navegador o librerías exclusivamente cliente. Mantener los límites cliente-servidor explícitos y pequeños.
- No mover lógica o datos al navegador por conveniencia si puede mantenerse de forma segura en el servidor.
- Separar el código que usa secretos o credenciales privilegiadas del código ejecutable en el navegador.
- La arquitectura es un monolito modular hexagonal (`docs/adr/0001-monolito-modular-hexagonal.md`). Las capas de 5.2 son obligatorias en los módulos con reglas de negocio; los demás no las necesitan. No se añaden otras capas sin un ADR aceptado.

### 5.2 Estructura por scopes («Scope Rule»)

- El código se organiza por alcance, como el scope de JavaScript: lo que usa una sola funcionalidad vive en `src/features/<feature>/` (local); lo que usan varias, en `src/shared/` (global); la infraestructura (clientes de Supabase y servicios externos), en `src/lib/`.
- `src/app/` solo define rutas y monta features. Las features no se importan entre sí; lo común se promueve a `shared/` cuando una segunda feature lo necesita.
- Sin archivos barril (`index.ts` de reexportación). El detalle operativo está en el apartado de estructura de `AGENTS.md`.
- Cada funcionalidad con reglas de negocio es un módulo con capas (`domain/`, `application/`, `infrastructure/`, `presentation/`) y sus dependencias van siempre hacia `domain/`, que no conoce Next, React ni Supabase. Lo comprueba ESLint; cambiarlo exige un ADR aceptado por el usuario.

### 5.3 Principios SOLID

El código nuevo cumple SOLID, aplicado a funciones, módulos e interfaces, sin exigir clases:

- **Responsabilidad única:** un caso de uso por fichero y una sola razón de cambio por módulo.
- **Abierto/cerrado:** un proveedor nuevo es un adaptador nuevo, no un cambio en `domain/`.
- **Sustitución de Liskov:** los adaptadores de un puerto son intercambiables, incluido el adaptador en memoria de los tests.
- **Segregación de interfaces:** puertos pequeños, con solo lo que necesitan sus casos de uso.
- **Inversión de dependencias:** los casos de uso dependen de puertos, nunca de Supabase, Next.js o React.

### 5.4 DRY, KISS y YAGNI

- **DRY (no repetir):** cada regla de negocio se escribe una sola vez, en `domain/`, y el resto la reutiliza. Excepción: las reglas de integridad que también comprueba PostgreSQL (ADR 0001), con los mismos casos de prueba en ambos lados. No se unifica código que solo se parece por casualidad.
- **KISS (mantenerlo simple):** se elige la solución más simple que cumple la spec y sus tests. Entre dos opciones válidas, gana la que se entiende antes. Si DRY y KISS chocan, se prefiere una pequeña repetición a una abstracción difícil de leer.
- **YAGNI (no lo vas a necesitar):** no se escribe código, campos, parámetros, opciones ni abstracciones «por si acaso»: todo responde a una necesidad actual, sea una spec aprobada o un cambio pequeño (4.1). Lo que parezca útil más adelante se anota como idea pendiente en `docs/requisitos.md`.

### 5.5 Server Actions y Route Handlers

- Las Server Actions y los Route Handlers son puntos de entrada del servidor invocables externamente: validar toda entrada, autenticar y autorizar cada operación, limitar los datos devueltos y gestionar errores sin filtrar secretos.
- Elegir el mecanismo según el contrato y consumidor definidos en la spec y el plan aprobados.
- Las comprobaciones de sesión en componentes o proxy mejoran la experiencia, pero no sustituyen la autorización efectiva en la frontera de confianza que protege el recurso.

### 5.6 Value Objects

Un concepto del dominio con significado y reglas propias no se representa con un primitivo suelto (*primitive obsession*), sino con un Value Object. Se usa cuando se cumple **al menos una** de estas señales:

1. **Regla repetida:** su validación o normalización haría falta en más de un sitio.
2. **Riesgo de confusión:** se puede intercambiar por error con otro valor del mismo tipo primitivo (un id de cliente y uno de pedido).
3. **Operaciones propias:** tiene operaciones que mejoran el lenguaje del código.

Si se cumple alguna y aun así se deja el primitivo, el plan lo justifica. Si no se cumple ninguna, se usa el primitivo (KISS y YAGNI, 5.4).

- Es inmutable: una operación que lo cambia devuelve otro Value Object.
- Solo se crea a través de su validación, así que un Value Object que existe es válido y nadie más lo vuelve a comprobar.
- Vive en `domain/`, o en `src/shared/` si lo usan varias features, y tiene tests unitarios escritos con el lenguaje del dominio.
- Cómo se escribe: «Value Objects», en la skill `design-patterns`.

## 6. Principios de datos

### 6.1 Fuente de datos e integridad

- Supabase (PostgreSQL) es la plataforma de datos y autenticación. No sustituirla ni ampliarla sin decisión explícita y SDD aprobado.
- La integridad debe garantizarse en la base de datos además de la interfaz: constraints, claves, transacciones y políticas.
- No asumir columnas, relaciones, RLS, índices, triggers o RPC solo por las consultas cliente; confirmar la fuente de verdad del esquema antes de proponer cambios persistentes.
- Para varias escrituras relacionadas, especificar y validar el comportamiento atómico en PostgreSQL en lugar de depender de secuencias de operaciones de interfaz.

### 6.2 Migraciones y cambios de esquema

- Todo cambio persistente (tablas, columnas, constraints, índices, políticas, funciones, triggers y transformaciones de datos) queda versionado en una migración revisable y reproducible en `supabase/migrations/`.
- El flujo (crear, probar en local, generar tipos, aplicar en remoto) es el de `AGENTS.md`, «Flujo de migraciones». El esquema no se cambia desde el panel de Supabase.
- Las migraciones ya aplicadas son inmutables: los cambios nuevos van en una migración posterior.
- Una migración indica motivo, efecto sobre datos existentes, compatibilidad, permisos/RLS y estrategia de despliegue/recuperación; reversible cuando sea seguro.
- No ejecutar cambios destructivos sin autorización explícita. Los agentes no ejecutan ninguna operación contra la base de datos remota (aplicar migraciones, consultar o modificar esquema o datos): las hace solo el responsable.
- No incorporar datos reales ni secretos en migraciones.

### 6.3 RLS, RPC y triggers

- RLS forma parte de la frontera de autorización de los datos expuestos a clientes. Mínimo privilegio: cada identidad solo accede a las filas que permiten reglas verificadas en PostgreSQL.
- No confiar en filtros de interfaz, IDs ocultos o proxy: la base de datos debe rechazar acceso no autorizado incluso ante una llamada directa.
- RPC y triggers: pequeños, explícitos y seguros frente a elevación de privilegios; revisar contexto de permisos, `search_path`, validación de argumentos y efectos colaterales.
- Políticas, RPC y triggers se incorporan mediante migraciones versionadas y con validaciones acordes.

## 7. Seguridad e identidad

- Autenticar identifica al actor; autorizar decide cada operación sobre cada recurso. Toda lectura o mutación protegida verifica ambas cosas en el servidor o en la base de datos, no solo en la presentación.
- No cambiar proveedor, flujo de autenticación o modelo fundamental de autorización sin decisión explícita y spec aprobada.
- Ningún secreto, token, contraseña, clave de servicio o credencial privilegiada se expone al navegador ni se incorpora al repositorio, documentación, logs o historial. Las variables `NEXT_PUBLIC_*` son públicas y solo contienen valores seguros para el cliente (URL de Supabase y clave pública/anon o publishable, conforme a RLS).
- Usar variables de entorno por entorno. Documentar nombres y propósito, nunca valores. No inspeccionar ni imprimir archivos locales de secretos (`.env.local`).
- Revisar bundles, respuestas, errores y telemetría para no exponer secretos ni datos personales.

## 8. Dependencias y cambios tecnológicos

- Toda dependencia nueva tiene una necesidad concreta, aprobada y documentada en el plan. Preferir capacidades nativas y librerías ya instaladas.
- `docs/dependencies.md` describe todas las dependencias y se actualiza en el mismo commit que las cambia (`npm run deps:check`).
- Antes de añadir una, evaluar alternativas, mantenimiento, seguridad, licencia, impacto en bundle y compatibilidad con Next/React/TypeScript.
- Mantener `package.json` y `package-lock.json` sincronizados con npm. No cambiar de gestor ni editar el lockfile a mano.
- No sustituir Next.js, React, TypeScript, Supabase ni Vercel en una tarea ordinaria: son decisiones fundamentales sujetas a la sección 10.

## 9. Calidad y finalización

- TypeScript estricto: sin `any`, aserciones inseguras ni supresión de errores como atajo. Toda excepción, justificada y limitada.
- ESLint debe pasar con la configuración del proyecto; no desactivar reglas globalmente sin aprobación.
- Antes de terminar: revisar el diff completo (solo archivos del plan, sin secretos ni cambios accidentales).
- Ejecutar las comprobaciones pertinentes que existan en `package.json` (`npm run quality`, `npm run typecheck`, `npm run build`, `npm test`, `npm run test:coverage` y, si aplica, `npm run test:e2e`). Informar fallos, precondiciones no disponibles y validaciones no ejecutadas; no afirmar que pasaron si no se corrieron.
- Validar los criterios de aceptación de la spec y los casos de seguridad/datos afectados, sin datos productivos ni operaciones destructivas.
- Sin refactors oportunistas ni correcciones ajenas al alcance.
- Quality gates de Husky: `pre-commit` rápido (lint-staged + typecheck) y `pre-push` lento (quality, cobertura, build, E2E en Chromium). Ningún agente los salta (`--no-verify`, `HUSKY=0`); solo el usuario, en emergencias. No se mueven comprobaciones lentas al `pre-commit`.
- Calidad estática: `npm run quality` (ESLint + SonarJS, knip, jscpd) en verde antes de terminar; los code smells se corrigen en el paso Refactor según la skill `code-quality`, sin desactivar reglas para aprobar.
- Fase del producto (`app-phase.json`: MVP → crecimiento → escala) y framework de las 4 preguntas (skill `observability`): cada funcionalidad se clasifica en el plan como TESTEAR, OBSERVAR o HÍBRIDA. Los umbrales de cobertura, mutation y E2E dependen de la fase; el Core (dinero, seguridad, reglas de negocio) es 100 % en cualquier fase. La fase solo la cambia el usuario (`/subir-fase`). Lo que se observa se instrumenta en Sentry con métricas de negocio, sin datos personales.
- Estabilidad como característica del producto: los errores se clasifican (red, negocio, chunks, terceros) con severidad y se agrupan; ninguna funcionalidad tumba la página (`FeatureBoundary`); cada versión se mide con Release Health frente al error budget de la fase, y si se agota se prioriza la estabilidad sobre funcionalidades nuevas.
- TDD según la sección 4.2: una tarea con lógica no está terminada sin sus tests en verde.
- Estrategia de tests: pirámide de tests y enfoque user-centric según la skill `testing`. Unit (Vitest, `node`) para lógica pura en `domain/` y `application/`; integración (Vitest `ui`, Testing Library, `userEvent`, MSW) para flujos de usuario; E2E (**Playwright**, navegadores según la fase) solo para flujos críticos y regresiones. Cobertura mínima según la fase (en `escala`: funciones 100 %, líneas/ramas/sentencias 80 %); Core (`domain/`, `application/`) 100 % siempre. Tests primero en la lógica nueva. Sin servicios productivos ni credenciales en los tests.

## 10. Decisiones arquitectónicas reservadas

Ningún agente puede decidir o ejecutar unilateralmente:

- cambios importantes de arquitectura o límites de confianza;
- sustitución de tecnologías fundamentales;
- cambio del proveedor o flujo de autenticación, o del modelo de autorización;
- eliminación o sustitución de Supabase/PostgreSQL;
- cambios significativos del modelo de datos;
- infraestructura nueva o integraciones privilegiadas;
- cambios de alto impacto en migraciones o despliegue.

Requieren decisión explícita y, cuando afecten a comportamiento, datos, seguridad o arquitectura, una spec y un plan aprobados. Si el cambio invalida esta constitución, acordar primero una enmienda explícita y actualizar este documento.

## 11. Compatibilidad y mantenimiento

Priorizar cambios pequeños y controlados, preservación del comportamiento existente salvo spec en contra, ausencia de refactors oportunistas y compatibilidad con datos, rutas e integraciones desplegadas. Favorecer cambios aditivos. Antes de retirar o cambiar un contrato usado por otras partes, identificar consumidores y definir la transición en la spec/plan.

## 12. Versionado de la constitución

Esta constitución cambia solo por decisión explícita del responsable. Versión inicial: 1.0.0. Versión actual: 1.4.0 (añade el principio de Value Objects, 5.6).

- **MAJOR:** elimina o redefine un principio de forma incompatible.
- **MINOR:** añade un principio o amplía materialmente uno existente.
- **PATCH:** aclaraciones y correcciones que no cambian el sentido.
