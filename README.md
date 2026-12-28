# Árbol genealógico

Aplicación web para consultar y editar el árbol genealógico de una familia, y compartirlo con otros familiares como lectores o editores.

Es el Trabajo Fin de Máster (TFM) de un máster de IA y, a la vez, una aplicación real.

- **Aplicación:** https://arbol-genealogico-inky.vercel.app
- **Estado:** en desarrollo, fase `mvp`. La base del proyecto está lista y todavía no hay funcionalidades.

## Qué hará

| Funcionalidad | Estado |
|---|---|
| Diagrama del árbol: personas, parejas e hijos, colocados a mano con reglas | Pendiente |
| Fotos privadas de cada persona | Pendiente |
| Compartir el árbol por invitación, como lector o editor | Pendiente |
| Acceso con email y contraseña, y con Google | Pendiente |
| Carga inicial, una sola vez, del árbol existente en Excel | Pendiente |
| Arranque completo con Docker para evaluar el TFM | Pendiente |

## Tecnología

- **Aplicación:** Next.js (App Router), React, TypeScript estricto y Tailwind CSS
- **Datos, usuarios y fotos:** Supabase (PostgreSQL, Auth y Storage)
- **Calidad:** Vitest, Testing Library, Playwright, Stryker, ESLint con SonarJS y Husky
- **Producción:** Vercel, Sentry y Snyk

## Arrancar en local

Necesitas:

- Node.js 22.13 o superior de la rama 22, o Node.js 24
- Docker en marcha
- [CLI de Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started)

```bash
git clone https://github.com/kintela/arbol-genealogico.git
cd arbol-genealogico
npm install
npm run dev:local
```

Abre http://localhost:3000. `dev:local` arranca Supabase en Docker, aplica las migraciones y usa claves locales, así que no hace falta configurar nada.

| Servicio local | Dirección |
|---|---|
| Aplicación | http://localhost:3000 |
| Panel de Supabase | http://127.0.0.1:54323 |
| Correos de prueba | http://127.0.0.1:54324 |

Para parar Supabase: `npm run db:stop`.

`npm run dev`, en cambio, usa la base de datos **real** y necesita un fichero `.env.local` con estas variables:

| Variable | Para qué |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública de Supabase (o `NEXT_PUBLIC_SUPABASE_ANON_KEY`) |

`.env.local` no se sube al repositorio.

## Comandos principales

| Comando | Qué hace |
|---|---|
| `npm run dev:local` | Aplicación con Supabase local |
| `npm test` | Tests unitarios y de componentes |
| `npm run test:integration` | Tests contra Supabase local |
| `npm run test:e2e` | Tests de extremo a extremo con Playwright |
| `npm run quality` | Lint, código muerto, duplicado y dependencias |
| `npm run typecheck` | Comprobación de tipos |
| `npm run build` | Build de producción |

Para los E2E, instala antes el navegador: `npx playwright install chromium`. La lista completa está en [AGENTS.md](AGENTS.md).

## Arquitectura

Monolito modular con arquitectura hexagonal. Las reglas del árbol viven en `domain/` y no dependen de Next.js ni de Supabase.

```
src/
├── app/                    # rutas
├── features/<feature>/     # un módulo por funcionalidad
│   ├── domain/             # reglas puras
│   ├── application/        # casos de uso y puertos
│   ├── infrastructure/     # adaptadores
│   └── presentation/       # Server Actions y componentes
├── shared/                 # código común
└── lib/                    # clientes de Supabase y Sentry
```

Los motivos y las alternativas están en el [ADR 0001](docs/adr/0001-monolito-modular-hexagonal.md).

## Cómo se desarrolla

Cada cambio importante sigue Spec-Driven Development y TDD:

1. Una especificación con ejemplos verificables, que se aprueba.
2. Un plan técnico con su lista de tests, que se aprueba.
3. Código escrito con el ciclo Rojo-Verde-Refactor.
4. Validación requisito por requisito.

El desarrollo se apoya en agentes de IA (Claude Code y Codex), con reglas, skills y subagentes versionados en el repositorio. Las decisiones y las aprobaciones son de una persona.

## Documentación

| Documento | Contenido |
|---|---|
| [docs/constitution.md](docs/constitution.md) | Principios y límites del proyecto |
| [docs/requisitos.md](docs/requisitos.md) | Requisitos de la app: historias, criterios y prioridades |
| [docs/modelo-dominio.md](docs/modelo-dominio.md) | Entidades, reglas y modelo de datos |
| [docs/adr/](docs/adr/) | Decisiones de arquitectura |
| [docs/dependencies.md](docs/dependencies.md) | Para qué sirve cada dependencia |
| [AGENTS.md](AGENTS.md) | Cómo trabajan los agentes en el repositorio |
| [MEMORY.md](MEMORY.md) | Estado actual |
| `specs/` | Especificación, plan y tareas de cada funcionalidad |

## Despliegue

Un push a `main` despliega en producción con Vercel. Las demás ramas generan una versión de prueba.
