# Dependencias del proyecto

Inventario de todo lo que declara `package.json`: para qué sirve cada paquete, por qué está en `dependencies` o en `devDependencies` y qué conviene saber de él. Sirve para entender las piezas técnicas del proyecto y para decidir con criterio antes de añadir, quitar o actualizar una dependencia.

**Todo cambio de dependencias se refleja aquí en el mismo commit.** Lo comprueba `npm run deps:check`.

## `dependencies` frente a `devDependencies`

| | `dependencies` | `devDependencies` |
|---|---|---|
| Qué es | Lo que la app necesita para **funcionar** (servidor, navegador o ambos). | Lo que solo hace falta para **desarrollar, probar o compilar**. |
| Pregunta para decidir | ¿Lo importa código que se ejecuta con la app en marcha? | ¿Su trabajo termina antes de desplegar? |
| En el despliegue | Se instala siempre. | También se instala, porque el build necesita TypeScript y Tailwind, pero no llega a la app publicada. |
| Instalar | `npm install <paquete>` | `npm install -D <paquete>` |

Cómo leer los rangos: `^1.2.3` acepta versiones nuevas sin salto de versión mayor (`1.x`); `1.2.3`, sin `^`, fija esa versión exacta. La versión instalada de verdad está en `package-lock.json`.

«Sin imports propios» no significa que sobre: otro paquete o una herramienta puede necesitarlo.

## Aplicación (`dependencies`)

### Framework y runtime

| Paquete | Rango | Para qué sirve | Por qué está en este grupo | Dónde se usa y qué saber |
|---|---|---|---|---|
| `next` | `16.5.3` | Framework: rutas (App Router), Server Components, Server Actions y build. | Es el servidor que ejecuta la app en producción. | Base de todo el proyecto: `src/app/` y `next.config.ts`. Va a la par con `eslint-config-next`. Subir de versión mayor es una decisión del usuario, con spec. |
| `react` | `19.3.1` | Librería de interfaz: componentes, estado y hooks. | Los componentes se ejecutan en el servidor y en el navegador. | Todos los componentes. Debe tener la misma versión que `react-dom`. |
| `react-dom` | `19.3.1` | Pinta los componentes de React en el navegador y genera su HTML en el servidor. | Next lo necesita en ejecución. | Sin imports propios y es correcto: lo carga Next. No quitarlo. |

### Supabase (base de datos y autenticación)

| Paquete | Rango | Para qué sirve | Por qué está en este grupo | Dónde se usa y qué saber |
|---|---|---|---|---|
| `@supabase/ssr` | `^0.12.7` | Crea el cliente de Supabase en Next guardando la sesión en cookies. | Se ejecuta en cada petición y en el navegador. | `src/lib/supabase/client.ts` (navegador) y `server.ts` (servidor y `src/proxy.ts`). |
| `@supabase/supabase-js` | `^2.121.0` | Cliente de Supabase: consultas a Postgres, Auth y Storage. | Las consultas se hacen con la app en marcha. | Es peer dependency de `@supabase/ssr` y además se importa en `src/lib/supabase/{admin,sesion}.ts`, `src/features/auth/{enlace,sesion}.ts` y `src/features/arbol/infrastructure/`. |

### Observabilidad

| Paquete | Rango | Para qué sirve | Por qué está en este grupo | Dónde se usa y qué saber |
|---|---|---|---|---|
| `@sentry/nextjs` | `^11.29.0` | Envía a Sentry errores, trazas, logs, replays y métricas de negocio. | Tiene que estar en producción para capturar lo que falla allí. | `src/instrumentation*.ts`, `src/lib/sentry/` y `next.config.ts`. Solo envía desde Vercel production. Desde una feature se usan los helpers de `src/shared/observability/`, no el SDK. |

## Herramientas de desarrollo (`devDependencies`)

### Compilación, tipos y CSS

| Paquete | Rango | Para qué sirve | Por qué está en este grupo | Dónde se usa y qué saber |
|---|---|---|---|---|
| `@tailwindcss/turbopack` | `4.3.3` | Conecta Tailwind con Turbopack, el compilador de Next. | Solo trabaja al compilar. | `next.config.ts`, regla `*.css`. Debe tener la misma versión que `tailwindcss`. |
| `@types/node` | `^22.20.8` | Tipos de la API de Node (`process`, `fs`…). | Solo son tipos. | Su versión mayor debe coincidir con la de Node que se usa. |
| `@types/react` | `^19` | Tipos de React. | Solo son tipos. | Su versión mayor debe coincidir con la de `react`. |
| `@types/react-dom` | `^19` | Tipos de React DOM. | Solo son tipos. | Su versión mayor debe coincidir con la de `react-dom`. |
| `tailwindcss` | `4.3.3` | Estilos con clases de utilidad (`flex`, `p-4`…). | Genera el CSS durante el build; en producción solo queda ese CSS. | Versión 4: se configura en `src/app/globals.css` con `@theme`, no en un `tailwind.config`. |
| `typescript` | `^5` | Lenguaje y comprobación de tipos. | Los tipos desaparecen al compilar: al navegador y al servidor llega JavaScript. | `npm run typecheck`, en cada commit. Configurado en `tsconfig.json`. |

### Tests unitarios y de componentes

| Paquete | Rango | Para qué sirve | Por qué está en este grupo | Dónde se usa y qué saber |
|---|---|---|---|---|
| `@testing-library/dom` | `^10.4.2` | Búsquedas en el DOM (`getByRole`, `getByLabelText`…). | Solo sirve al probar. | Sin imports propios: es peer dependency de `@testing-library/react`. No quitarlo. |
| `@testing-library/jest-dom` | `^8.0.0` | Comprobaciones legibles, como `toBeInTheDocument()`. | Solo sirve al probar. | `test/setup.ui.ts`. Funciona con Vitest aunque se llame «jest». |
| `@testing-library/react` | `^16.3.3` | Renderiza componentes y los busca como lo haría un usuario. | Solo sirve al probar. | Usarlo a través de `renderWithProviders` (`test/utils/render.tsx`). |
| `@testing-library/user-event` | `^14.6.15` | Simula clics, teclado y foco como los de una persona. | Solo sirve al probar. | `test/utils/render.tsx` lo entrega como `user`. |
| `@vitejs/plugin-react` | `^6.4.0` | Permite a Vitest entender JSX y componentes de React. | Solo compila los tests. | `vitest.config.mts`. |
| `@vitest/coverage-v8` | `^5.1.2` | Mide qué parte del código cubren los tests. | Solo sirve al probar. | `npm run test:coverage`. Sin imports: lo carga Vitest. Misma versión que `vitest`. |
| `@vitest/ui` | `^5.1.2` | Interfaz web para ver y relanzar tests. | Solo sirve al probar. | `npm run test:ui`. Sin imports: lo carga Vitest. Misma versión que `vitest`. |
| `jsdom` | `^29.1.1` | Simula un navegador dentro de Node. | Solo sirve al probar: los usuarios tienen un navegador de verdad. | Entorno del proyecto `ui` en `vitest.config.mts`. Además, su lector de XML (`DOMParser`) lo usa el script de importación del Excel (`scripts/importar-excel/hoja.ts`) y `test/unit/scripts/importar-excel/informe.node.test.ts`; no trae tipos: se declaran en `scripts/importar-excel/jsdom.d.ts`. |
| `msw` | `^3.0.13` | Simula respuestas de red para no llamar a servicios reales. | Solo sirve al probar. | `test/msw/server.ts`. Una petición sin simular hace fallar el test. |
| `vite` | `^8.4.6` | Compilador sobre el que funciona Vitest. | Solo compila los tests: la app la compila Next. | Lo exige Vitest. Además, `scripts/importar-excel.mjs` arranca el script de importación con `runnerImport`, que resuelve los imports sin extensión y `@/` (`npm run excel`). |
| `vitest` | `^5.1.2` | Ejecuta los tests unitarios y de componentes. | Los tests no se despliegan. | `npm test`. `vitest.config.mts` define dos proyectos: `ui` (`*.test.tsx`) y `node` (`*.node.test.ts`). |

### Tests de navegador (E2E)

| Paquete | Rango | Para qué sirve | Por qué está en este grupo | Dónde se usa y qué saber |
|---|---|---|---|---|
| `@playwright/test` | `^1.66.1` | Prueba la app entera en navegadores reales y compara capturas. | Solo sirve al probar. | `e2e/` y `playwright.config.ts`. Los navegadores se descargan aparte: `npx playwright install chromium firefox webkit`. |

### Calidad del código

| Paquete | Rango | Para qué sirve | Por qué está en este grupo | Dónde se usa y qué saber |
|---|---|---|---|---|
| `@stryker-mutator/core` | `^10.2.0` | Mutation testing: rompe el código a propósito para ver si los tests lo detectan. | Solo sirve para evaluar los tests. | `npm run test:mutation`, sobre el Core. Configurado en `stryker.config.mjs`. |
| `@stryker-mutator/vitest-runner` | `^10.2.0` | Permite que Stryker lance los tests con Vitest. | Solo lo usa Stryker. | Sin imports: lo carga Stryker. Misma versión que `@stryker-mutator/core`. |
| `eslint` | `^10` | Busca errores y malas prácticas en el código. | Analiza el código; no forma parte de la app. | `npm run lint`, sin avisos permitidos. Configurado en `eslint.config.mjs`. |
| `eslint-config-next` | `16.5.3` | Reglas de ESLint para Next, React y accesibilidad. | Solo lo usa ESLint. | `eslint.config.mjs`. Misma versión que `next`. |
| `eslint-plugin-sonarjs` | `^4.2.3` | Reglas de SonarJS: complejidad, duplicados y *code smells*. | Solo lo usa ESLint. | `eslint.config.mjs`. Cómo corregir cada aviso: skill `code-quality`. |
| `jscpd` | `^5.4.4` | Encuentra código duplicado. | Analiza el código; no forma parte de la app. | `npm run duplication`, configurado en `.jscpd.json`. |
| `knip` | `^6.58.0` | Encuentra ficheros, exports y dependencias que nadie usa. | Analiza el código; no forma parte de la app. | `npm run deadcode`, configurado en `knip.json`. Ayuda a decidir si una dependencia sobra. |

### Hooks de Git

| Paquete | Rango | Para qué sirve | Por qué está en este grupo | Dónde se usa y qué saber |
|---|---|---|---|---|
| `husky` | `^9.1.7` | Lanza comprobaciones antes de cada commit y push. | Solo actúa en el equipo de quien desarrolla. | `.husky/`. Se instala solo con `npm install` (script `prepare`). |
| `lint-staged` | `^16.4.0` | Limita esas comprobaciones a los ficheros del commit, para que sea rápido. | Solo actúa en el equipo de quien desarrolla. | Lo llama `.husky/pre-commit`. Configurado en `package.json`. |

## Retiradas

Dependencias que se quitaron y por qué, para no volver a añadirlas sin saberlo.

Ninguna todavía. Formato: `- **paquete** (fecha, issue): motivo y qué la sustituye.`

## Cómo mantener este documento

1. Al **añadir** una dependencia: fila nueva en la sección de su grupo, con las cinco columnas rellenas. La última dice en qué ficheros se usa, comprobado con una búsqueda en el repo, y lo que conviene saber (si es solo de servidor, peer dependencies, versiones que van a la par, vulnerabilidades conocidas).
2. Al **actualizarla**: cambiar el rango y revisar si lo demás sigue siendo cierto.
3. Al **cambiarla de grupo**: mover la fila y explicar el nuevo motivo.
4. Al **quitarla**: antes, comprobar que nada la usa (`npm run deadcode` y `npm ls <paquete>`); después, borrar la fila y anotarla en «Retiradas».
5. Ejecutar `npm run deps:check`. También se ejecuta en cada commit y lo bloquea si falta algo.

La comprobación detecta paquetes que faltan o sobran, rangos distintos, grupos equivocados y columnas vacías. Que la explicación sea correcta depende de quien la escribe.
