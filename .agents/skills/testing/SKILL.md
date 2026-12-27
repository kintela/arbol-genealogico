---
name: testing
description: Úsala siempre que escribas, revises o planifiques tests o implementes cualquier código con lógica en este proyecto - TDD Rojo-Verde-Refactor, Fake It, Triangulación, pirámide de tests, Vitest, Testing Library, Playwright, cobertura
---
# Estrategia de tests: TDD + pirámide + user-centric

> «Cuanto más se parezcan tus pruebas a la forma en que se utiliza tu software, más confianza te darán.»

## TDD: Rojo → Verde → Refactor

TDD no es solo testing, es diseño: los tests definen la firma, el comportamiento y el contrato antes de que exista el código. En SDD encaja así:

| SDD | TDD |
|---|---|
| Spec: «Ejemplos por requisito» y «Casos límite» | Criterios de éxito definidos antes de construir |
| Plan: «Lista de tests» por RF, en orden | Qué ciclos habrá y en qué orden |
| Tarea: `Tests (en orden)` | Uno o varios ciclos Rojo-Verde-Refactor |
| Validación (reviewer) | Todos los ejemplos en verde, nada sin test |

**Tres leyes**: 1) no escribas código de producción sin un test que falle; 2) no escribas más test del necesario para fallar; 3) no escribas más código del necesario para pasar el test.

**Ciclo, un test cada vez:**

1. 🔴 **Rojo**: escribe un test para algo que no existe. Ejecútalo (`npx vitest run <ruta>`) y comprueba que falla *por la razón esperada*: `ReferenceError: x is not defined` o la aserción (`expected 0 to be 15`). Un fallo por sintaxis, import o configuración no cuenta.
2. 🟢 **Verde**: el código más sencillo que lo haga pasar. Hardcoded es válido (*Fake It*).
3. 🔁 **Triangula**: otro test con otros valores rompe el hardcoded y obliga a generalizar. Repite rojo-verde.
4. 🧹 **Refactor**: con todo en verde, limpia nombres y duplicación, extrae funciones puras, separa efectos. Vuelve a ejecutar.

### Ejemplo: Fake It + Triangulación

```ts
// 🔴 1. test (falla: calculateBulkDiscount is not defined)
it("calcula 10 % de descuento a partir de 5 unidades", () => {
  expect(calculateBulkDiscount({ price: 30 }, 5)).toBe(15);
});
// 🟢 2. Fake It
export function calculateBulkDiscount() {
  return 15; // hardcoded: válido en este paso
}
// 🔴 3. triangula: 10 unidades → 30 (el hardcoded falla)
// 🔴    caso límite: 4 unidades → 0
// 🟢 4. ya hace falta la lógica real
export function calculateBulkDiscount(item: { price: number }, quantity: number): number {
  return quantity >= 5 ? item.price * quantity * 0.1 : 0;
}
```

Orden habitual de la lista de tests: caso más simple → caso general que triangula → límites (justo en el umbral, por debajo, cero, vacío, negativos, máximos, redondeos) → errores. Evitar la sobreingeniería: cubrir reglas de negocio, no detalles de implementación.

### Funciones puras e inmutabilidad

TDD empuja a funciones puras: misma entrada → mismo resultado, sin efectos secundarios. Los efectos (Supabase, `localStorage`, `fetch`, fechas) se quedan en el borde (Server Action, hook, componente) y reciben el resultado de la función pura.

```ts
// ❌ difícil de testear: muta estado global y tiene efectos
function addToCart(item, quantity) { globalCart.push(item); updateLocalStorage(); }

// ✅ pura (src/features/cart/domain/addItemToCart.ts)
export function addItemToCart(cart: Cart, item: Item, quantity: number): Cart {
  return { ...cart, items: [...cart.items, { ...item, quantity }] };
}
```

La inmutabilidad se comprueba en el test: congela la entrada y verifica que no cambia.

```ts
it("añade sin mutar el carrito original", () => {
  const original = Object.freeze({ items: Object.freeze([]) }) as Cart;
  const updated = addItemToCart(original, { id: "a", price: 10 }, 1);
  expect(updated).not.toBe(original);
  expect(original.items).toHaveLength(0);
  expect(updated.items).toEqual([{ id: "a", price: 10, quantity: 1 }]);
});
```

### Integración y E2E en TDD

El mismo ciclo vale con Testing Library: primero el test del flujo («al pulsar *Añadir* veo *Total: 20,00 €*») en rojo, luego el componente mínimo. Los E2E de un flujo crítico se escriben al principio de la funcionalidad (fallan hasta que el flujo existe) y se ponen en verde al final.

## Pirámide (proporción orientativa de tests)

| Nivel | Peso | Qué prueba | Dónde | Herramienta |
|---|---|---|---|---|
| Unit | 60–70 % | Funciones puras, lógica de negocio, cálculos, validaciones, formato | `test/unit/**/*.node.test.ts` (proyecto `node`) | Vitest |
| Integración | 20–30 % | Flujos de usuario dentro de una pantalla, interacción entre componentes, estado compartido, formularios, carga/error | `test/unit/**/*.test.tsx` (proyecto `ui`) | Vitest + Testing Library + user-event + MSW |
| E2E | 5–10 % | Flujos críticos de negocio de principio a fin, cross-browser, regresiones funcionales y visuales | `e2e/*.spec.ts` (POM en `e2e/pages/`), `e2e/visual/` | Playwright (chromium, firefox, webkit; visual en Chromium) |

Regla de reparto: si se puede probar en un nivel más bajo, se prueba ahí. Un E2E solo para lo que, si se rompe, rompe el negocio (alta, login, compra, guardar datos).

## Configuración y ubicación

- `test/unit/` imita la ruta del código y no necesita Supabase. `test/integration/` prueba los adaptadores y las políticas RLS contra Supabase local (`npm run test:integration`). `e2e/`, los flujos críticos.
- Importar siempre `describe`, `it`, `expect`, `vi`… desde `"vitest"`. **No activar `globals: true`** en `vitest.config.mts`: los tests pasan por `npm run typecheck` y el build de Next, y sin import TypeScript no reconoce esas funciones. No excluir los tests de `tsconfig.json` para tapar errores de tipos.
- Red simulada con MSW (`test/msw/server.ts`): una petición sin handler hace fallar el test. Nunca llamar a Supabase real ni usar credenciales.
- Acotar con `npx vitest run <ruta>` o, en E2E, con `--project=chromium`. Si faltan navegadores: `npx playwright install chromium firefox webkit`.

## Dónde vive la lógica pura

La lógica sin React ni E/S va en `src/shared/utils/` o `src/features/<feature>/domain/`. Esas carpetas exigen **100 %** de cobertura en todo (funciones, líneas, ramas, sentencias). Si una función de un componente o de una Server Action tiene lógica (cálculo, validación, transformación), se extrae ahí y se prueba como unit.

## Cobertura por riesgo (`vitest.config.mts`)

**Depende también de la fase del producto** (`app-phase.json`, skill `observability`): la tabla de abajo es la de `escala`. En `mvp` solo se exige el Core; en `crecimiento`, global 70 % y áreas 70–85 %. Las features de `observar` no tienen umbral (solo el test del happy path). Cuánto testear una funcionalidad lo decide el framework de las 4 preguntas del plan, no este documento.

La exigencia depende del impacto en el negocio, no de un número global. Una cobertura total alta puede esconder un cálculo de precios infratesteado.

| Capa | Qué incluye | Umbral |
|---|---|---|
| **Core** (crítico) | Cálculos financieros y de precios, validaciones de seguridad y de formularios, pagos, reglas de negocio: `src/shared/utils/**`, `src/features/*/domain/**`, `src/features/*/application/**` | **100 %** en todo + mutation score ≥ 80 % |
| **Importante** (interfaz y estado) | Estado compartido (`shared/providers/`, `features/*/presentation/state/`) 95 %; interfaz (`presentation/`, `components/`) 85 %; servicios y API (`services/`, `actions.ts`, `queries.ts`) 80 % | 80–95 % |
| **Infraestructura** | Tipos (`types.ts`, `shared/types/`), constantes (`constants.ts`, `shared/constants/`), interfaces (`application/ports/`), adaptadores (`infrastructure/`, se prueban en `test/integration/`), `composition.ts`, clientes de `src/lib/supabase/`, `layout.tsx` | **0 %**: excluidos; TypeScript y el lint ya los validan. No se escriben tests para ellos |

- Global (funciones 100 %, resto 80 %) es solo un suelo; lo que manda son los umbrales por carpeta.
- Si algo crítico vive fuera de `domain/` o `application/`, se mueve allí: así hereda el 100 % (y el diseño mejora).
- Los umbrales se suben en una spec y no se bajan sin aprobación. No se añaden exclusiones para aprobar.

### Contra la cobertura inflada

Escribir tests que ejecutan código sin comprobar nada solo para cumplir la métrica es un antipatrón peligroso. Defensas:

1. **Lint**: `sonarjs/assertions-in-tests` falla con tests sin aserciones en `test/`.
2. **Mutation testing** (`npm run test:mutation`, Stryker sobre el Core): introduce pequeños cambios en el código (`>=` → `>`, `*` → `/`, `? a : b` → `a`) y comprueba que algún test falle. Un test inflado da 100 % de cobertura y ~0 % de mutation score. Umbral: 80 %. Se ejecuta al tocar el Core (tarda más que `npm test`); informe en `reports/mutation/index.html`.
3. **Aserciones concretas**: `toBe(15)`, no `toBeDefined()` ni `toBeGreaterThanOrEqual(0)`.

### Mocks con moderación

Abusar de los mocks desconecta el test de la realidad: pasa aunque producción falle.

- Se simula solo la **frontera** (red con MSW, servicios externos, reloj). Nunca el módulo bajo test ni funciones puras propias.
- Core: sin mocks. Las funciones puras no los necesitan; los casos de uso reciben un repositorio en memoria (puerto, skill `design-patterns`) en vez de `vi.mock`.
- Si un test necesita más de 2–3 mocks, es una señal de diseño (demasiadas dependencias): refactorizar antes que mockear más.
- Cada respuesta simulada respeta el contrato real (mismos campos y tipos); lo que se simula en un nivel se prueba de verdad en otro (servicio con MSW, flujo con E2E contra Supabase local).

## Unit tests (rol: desarrollador senior que escribe unit tests)

- Rápidos (< 10 ms por test), aislados, deterministas y fáciles de mantener.
- Sin DOM, sin red, sin reloj real: `vi.useFakeTimers()`/`vi.setSystemTime()` para fechas; datos sintéticos.
- Un comportamiento por `it`, nombre que diga la regla: `it("aplica 10 % de descuento a partir de 100 €")`.
- Cubrir caso normal, límites (0, vacío, máximo, redondeos), entradas inválidas y cada rama.
- `it.each` para tablas de casos. Sin mocks de la propia función ni de detalles internos.
- Arrange / Act / Assert visibles; nada de lógica (if/bucles) dentro del test.

```ts
// test/unit/features/cart/domain/total.node.test.ts
import { describe, expect, it } from "vitest";
import { cartTotal } from "@/features/cart/domain/total";

describe("cartTotal", () => {
  it.each([
    [[], 0],
    [[{ price: 10, qty: 2 }], 20],
    [[{ price: 60, qty: 2 }], 108], // ≥100 € → -10 %
  ])("total de %j es %d", (items, expected) => {
    expect(cartTotal(items)).toBe(expected);
  });

  it("rechaza cantidades negativas", () => {
    expect(() => cartTotal([{ price: 10, qty: -1 }])).toThrow(/cantidad/i);
  });
});
```

## Integration tests (rol: desarrollador que practica user-centric testing)

Validan flujos de usuario con varios componentes conectados, con DOM real (jsdom), contexto real (providers) y servicios simulados. Se prueba lo que el usuario **ve y hace**; nunca estado interno, props, hooks, clases CSS ni nombres de funciones.

### Reglas

- Renderizar con `renderWithProviders` (`test/utils/render.tsx`): envuelve con los mismos providers que la app (carrito, auth…) y devuelve `user` (`userEvent.setup()`). Cuando se cree un provider nuevo, se añade allí.
- Interacción siempre con `user` (`await user.click`, `await user.type`), nunca `fireEvent`. Cada acción con `await`.
- Asincronía: `findBy*` para esperar lo que aparece; `waitForElementToBeRemoved` o `queryBy*` para lo que desaparece. Ningún test termina con una promesa sin esperar; nada de `setTimeout`/esperas fijas.
- Mocks en `beforeEach` (camino feliz por defecto) y `mockResolvedValueOnce`/`mockRejectedValueOnce` en el test que necesita otro caso. `vitest.config.mts` tiene `mockReset: true` y `unstubGlobals: true`: cada test empieza limpio, sin `Once` ni llamadas de tests anteriores.
- Cada componente que consume datos se prueba en **éxito, error, vacío y carga**.

### Jerarquía de queries (en este orden)

1. `getByRole` (con `name`): la más semántica; si no se encuentra por rol, el elemento no es accesible y se corrige el componente, no el test.
2. `getByLabelText`: campos de formulario.
3. `getByPlaceholderText` / `getByText`: contenido visible no interactivo (un placeholder no sustituye a una etiqueta).
4. `getByTestId`: último recurso; justificar en un comentario.

Prohibido: `container.querySelector`, buscar por clase o id, `.firstChild`/`.children`.

### Variantes

- `getBy*`: el elemento debe existir (falla si no).
- `queryBy*`: comprobar que **no** existe → `expect(screen.queryByText(/error/i)).not.toBeInTheDocument()`.
- `findBy*`: esperar algo asíncrono. No usar `waitFor` + `getBy` si basta `findBy`.

### Patrón 1: interacción de componentes con estado compartido

```tsx
// test/unit/features/cart/ProductCard.test.tsx
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProductCard } from "@/features/cart/presentation/ProductCard";
import { CartBadge } from "@/features/cart/presentation/CartBadge";
import { renderWithProviders } from "../../../utils/render";

const product = { id: "p1", name: "Teclado", price: 20 };

describe("ProductCard + carrito", () => {
  it("al añadir, el contador del carrito se actualiza", async () => {
    const { user } = renderWithProviders(<><CartBadge /><ProductCard product={product} /></>);

    await user.click(screen.getByRole("button", { name: /añadir al carrito/i }));

    expect(screen.getByRole("status", { name: /carrito/i })).toHaveTextContent("1");
    expect(screen.getByText(/añadido al carrito/i)).toBeVisible();
  });
});
```

Se comprueba el **efecto visible** del estado compartido (otro componente cambia), no el valor del context.

### Patrón 2: formularios (validación al 100 %)

El destino del envío no importa aquí: se pasa un `vi.fn()` como `onSubmit` y se comprueba con qué datos se llama. Un test por regla de validación y uno de envío correcto.

```tsx
it("envía los datos válidos", async () => {
  const onSubmit = vi.fn();
  const { user } = renderWithProviders(<CheckoutForm onSubmit={onSubmit} />);

  await user.type(screen.getByLabelText(/email/i), "ana@test.com");
  await user.type(screen.getByLabelText(/nombre/i), "Ana");
  await user.click(screen.getByRole("button", { name: /realizar pedido/i }));

  expect(onSubmit).toHaveBeenCalledWith({ email: "ana@test.com", name: "Ana" });
});

it("no envía y avisa si el email no es válido", async () => {
  const onSubmit = vi.fn();
  const { user } = renderWithProviders(<CheckoutForm onSubmit={onSubmit} />);

  await user.type(screen.getByLabelText(/email/i), "no-es-email");
  await user.click(screen.getByRole("button", { name: /realizar pedido/i }));

  expect(await screen.findByText(/email no válido/i)).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});
```

Las reglas de validación (esquemas, funciones `validate*`) viven en `domain/` y además tienen sus unit tests (100 %).

### Patrón 3: APIs simuladas

Dos herramientas, según dónde está la frontera:

| Si el componente… | Simular con | Por qué |
|---|---|---|
| llama a un módulo de servicio, Server Action o query (`services/`, `actions.ts`, `queries.ts`) | `vi.mock` del módulo | La frontera es el módulo; rápido y sin red |
| hace `fetch` directo o el test es del propio servicio | MSW (`server.use(...)`) | Prueba la petición real (URL, método, cuerpo) |

Lo que se simula con `vi.mock` en un test de componente debe tener **sus propios tests** (con MSW o unit): si no, la cobertura de `services/` no llega al 80 % y falla.

```tsx
// test/unit/features/cart/ProductList.test.tsx
import { screen, waitForElementToBeRemoved } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cartService } from "@/features/cart/presentation/actions";
import { ProductList } from "@/features/cart/presentation/ProductList";
import { renderWithProviders } from "../../../utils/render";

vi.mock("@/features/cart/presentation/actions", () => ({
  cartService: { getProducts: vi.fn(), addToCart: vi.fn() },
}));

beforeEach(() => {
  // Camino feliz por defecto para todos los tests
  vi.mocked(cartService.getProducts).mockResolvedValue({
    success: true,
    data: [{ id: "laptop", name: "Gaming Laptop", price: 899.99 }],
  });
});

describe("ProductList", () => {
  it("muestra la carga y después los productos", async () => {
    renderWithProviders(<ProductList />);
    await waitForElementToBeRemoved(() => screen.queryByText(/cargando/i));
    expect(screen.getByText("Gaming Laptop")).toBeInTheDocument();
  });

  it("muestra el error de red", async () => {
    vi.mocked(cartService.getProducts).mockRejectedValueOnce(new Error("Network error"));
    renderWithProviders(<ProductList />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/no se pudieron cargar/i);
  });

  it("muestra la lista vacía", async () => {
    vi.mocked(cartService.getProducts).mockResolvedValueOnce({ success: true, data: [] });
    renderWithProviders(<ProductList />);
    expect(await screen.findByText(/no hay productos/i)).toBeInTheDocument();
  });
});
```

Con MSW (test del servicio o `fetch` directo):

```ts
server.use(http.get("*/api/products", () => HttpResponse.json({ success: true, data: [] })));
server.use(http.get("*/api/products", () => HttpResponse.error())); // fallo de red
```

### Patrón 4: operaciones asíncronas (búsqueda, carga)

```tsx
it("muestra 'Buscando…' mientras llega la respuesta", async () => {
  const { user } = renderWithProviders(<ProductSearch />);

  await user.type(screen.getByRole("searchbox", { name: /buscar/i }), "laptop");

  expect(screen.getByText(/buscando/i)).toBeInTheDocument();          // aparece
  expect(await screen.findByText("Gaming Laptop")).toBeInTheDocument(); // espera resultado
  expect(screen.queryByText(/buscando/i)).not.toBeInTheDocument();    // desaparece
});
```

Los Server Components async no se renderizan en jsdom: su lógica se extrae a `domain/` o `application/` (unit) y el flujo completo se cubre con E2E si es crítico.

### Métricas de integración

| Área | Objetivo | Cómo se mide |
|---|---|---|
| Validación de formularios | 100 % | Umbral de `domain/` (reglas) + un test por regla en el formulario |
| Estado compartido | 95 % | Umbral de `src/shared/providers/**` y `src/features/*/presentation/state/**` |
| Flujos de usuario principales | 90 % | Trazabilidad del plan: ≥ 90 % de los flujos de la spec con test de integración o E2E; los críticos, todos. Lo comprueba el reviewer |
| Interacción de componentes | 85 % | Umbral de `src/**/components/**` |
| Integración con APIs | 80 % | Umbral de `services/`, `actions.ts`, `queries.ts` |

## E2E (rol: desarrollador que escribe E2E con Playwright)

Validan el sistema completo (navegador + frontend + backend + base de datos) siguiendo **user journeys**: lo que un usuario real hace de principio a fin. Son el 5–10 % de la pirámide y la compuerta de calidad antes de publicar.

### Qué merece un E2E

- Flujos que generan ingresos o son vitales para la operación: alta, login, añadir al carrito y pagar, guardar datos importantes.
- Regresiones graves: un test por cada bug que llegó a producción.
- Lo que solo se ve con el sistema completo: navegación entre páginas, cookies y sesión, middleware, Server Components y Server Actions reales, offline.
- **No**: validaciones de formulario, estados de un componente o cálculos. Eso es integración o unit.

### Reglas

- Locators estables: `getByRole` > `getByLabel` > `getByText` > `getByTestId`. Nada de selectores CSS ni XPath.
- Esperas inteligentes: Playwright espera solo (auto-wait) en acciones y en `await expect(locator)...`. Nunca `waitForTimeout` ni `setTimeout`.
- Tests independientes: cada uno puede correr solo y en cualquier orden (`fullyParallel: true`). Crea sus propios datos y no depende de otro test.
- Funcionales en chromium, firefox, webkit y mobile-chrome (Pixel 7); los visuales solo en el proyecto `visual` (Chromium).

### Page Object Model (obligatorio)

Los localizadores y las acciones de cada página viven en una clase de `e2e/pages/`. Los tests hablan el lenguaje del negocio y, si cambia la interfaz, solo se toca el Page Object. Los Page Objects se inyectan como fixtures (`e2e/fixtures.ts`), así que el test no hace `new`.

```ts
// e2e/pages/ProductCatalogPage.ts
import { expect, type Locator, type Page } from "@playwright/test";

export class ProductCatalogPage {
  readonly heading: Locator;
  readonly cartCount: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole("heading", { name: /productos/i });
    this.cartCount = page.getByRole("status", { name: /carrito/i });
  }

  async open() {
    await this.page.goto("/productos");
    await expect(this.heading).toBeVisible();
  }

  async addProductToCart(name: string, quantity = 1) {
    const card = this.page.getByRole("article", { name });
    await card.getByRole("spinbutton", { name: /cantidad/i }).fill(String(quantity));
    await card.getByRole("button", { name: /añadir al carrito/i }).click();
  }

  async shouldHaveCartCount(count: number) {
    await expect(this.cartCount).toHaveText(String(count));
  }
}
```

```ts
// e2e/fixtures.ts: añadir el Page Object nuevo
export const test = base.extend<Pages>({
  homePage: async ({ page }, provide) => provide(new HomePage(page)),
  catalogPage: async ({ page }, provide) => provide(new ProductCatalogPage(page)),
  cartPage: async ({ page }, provide) => provide(new ShoppingCartPage(page)),
});
// El parámetro se llama "provide" y no "use": ESLint lo confundiría con un hook de React.
```

```ts
// e2e/shopping-cart.spec.ts
import { test } from "./fixtures";

test.describe("Carrito", () => {
  test("un usuario añade un producto y lo ve en el carrito", async ({ catalogPage, cartPage }) => {
    await catalogPage.open();
    await catalogPage.addProductToCart("Gaming Laptop");
    await catalogPage.shouldHaveCartCount(1);

    await cartPage.open();
    await cartPage.shouldHaveItems(1);
  });
});
```

Los asserts del flujo van en métodos `should*` del Page Object si se repiten; los asserts propios de un test pueden ir en el test.

### Regresión visual (`toHaveScreenshot`)

Detecta lo que los tests funcionales no ven: CSS, colores, tamaños, fuentes, espaciados y responsive. Se compara píxel a píxel con una imagen de referencia (baseline).

- Van en `e2e/visual/` y solo corren en el proyecto `visual` (Chromium): `npm run test:e2e -- --project=visual`.
- **Primera ejecución**: no hay baseline y el test **falla** mientras la guarda. Por eso se crean a propósito con `npm run test:e2e:update`.
- Siguientes ejecuciones: si algo cambia, falla y deja el diff en `test-results/` (o en `npx playwright show-report`).
- Si el cambio visual es intencionado (lo pide la spec): `npm run test:e2e:update`, revisar las imágenes nuevas y commitearlas junto al cambio.
- Las baselines van en `e2e/__screenshots__/` (se commitean) y llevan el sistema en el nombre (`-darwin`, `-linux`, `-win32`): las fuentes se renderizan distinto en cada uno. Una baseline de Mac no sirve en el CI de Linux.
- Tolerancia global `maxDiffPixels: 100` y animaciones desactivadas (`playwright.config.ts`). Esperar a que la página esté estable (un `expect` visible antes del screenshot) y tapar lo que cambia solo (fechas, datos aleatorios) con `mask`.

```ts
// e2e/visual/cart.spec.ts
import { expect, test } from "../fixtures";

test("carrito con un producto", async ({ catalogPage, page }) => {
  await catalogPage.open();
  await catalogPage.addProductToCart("Gaming Laptop");
  await catalogPage.shouldHaveCartCount(1); // sincroniza antes de capturar
  await expect(page).toHaveScreenshot("cart-with-item.png", {
    mask: [page.getByRole("time")],
  });
});
```

### Datos y aislamiento (Supabase local con Docker)

- **Nunca contra producción.** `npm run test:e2e` ejecuta `scripts/e2e.sh`, que arranca Supabase local (Docker), hace `supabase db reset` (migraciones de `supabase/migrations/` + `supabase/seed.sql`) y lanza Playwright con las claves locales en el puerto 3100. Si la URL de Supabase no es local, no arranca.
- Los datos que necesitan los E2E van en `supabase/seed.sql` (productos, usuarios de prueba…). Cada ejecución empieza con la BD limpia.
- Entre tests de la misma ejecución, cada test crea lo que modifica con un identificador único (`e2e-${test.info().testId}`) para poder correr en paralelo sin pisarse. Lo de solo lectura sale del seed.
- Un cambio de esquema va como migración (`npm run db:new <nombre>`, y después `npm run db:reset && npm run db:types`), así el reset local y el despliegue usan lo mismo.
- No exponer endpoints de reset o seed en la app: el reset lo hace la CLI de Supabase.
- `npm run db:start | db:stop | db:reset` para manejarlo a mano; Studio local en http://127.0.0.1:54323. `E2E_SKIP_DB_RESET=1 npm run test:e2e` para iterar rápido sin resetear.
- Para casos de error de backend sin tocar datos, simular la respuesta con `page.route`:

```ts
test("muestra error si la API falla", async ({ page, catalogPage }) => {
  await page.route("**/api/products", (route) => route.fulfill({ status: 500 }));
  await catalogPage.open();
  await expect(page.getByRole("alert")).toHaveText(/no se pudieron cargar/i);
});
```

### Resiliencia de red

```ts
test("avisa sin conexión y se recupera", async ({ page, homePage }) => {
  await homePage.open();
  await page.context().setOffline(true);
  await page.getByRole("button", { name: /recargar productos/i }).click();
  await expect(page.getByRole("alert")).toHaveText(/sin conexión/i);

  await page.context().setOffline(false);
  await page.getByRole("button", { name: /recargar productos/i }).click();
  await expect(page.getByRole("heading", { name: /productos/i })).toBeVisible();
});
```

### Cuándo se ejecutan

| Momento | Comando | Para qué |
|---|---|---|
| Desarrollando un flujo crítico (TDD) | `npx playwright test e2e/shopping-cart.spec.ts --project=chromium` o `npm run test:e2e:ui` | El E2E se escribe al empezar la feature (rojo) y pasa a verde al final |
| Antes de dar por terminada la feature y antes de publicar a `main` | `npm run test:e2e` | Todos los navegadores y la regresión visual |
| Cambio visual intencionado | `npm run test:e2e:update` | Regenerar las baselines y revisarlas |
| CI (GitHub Actions), cuando exista | `npx playwright test` en cada PR a `main` | Compuerta de calidad automática |

El CI no es requisito para empezar: hasta que exista, la compuerta es ejecutarlos en local antes de publicar.

## Depuración de fallos: de horas a minutos

Se usan las herramientas integradas de Playwright y Vitest; nada de dashboards ni scripts de métricas propios.

**Qué se genera solo cuando un test E2E falla** (en `test-results/<test>-<proyecto>/`):
- `error-context.md`: error, línea, *call log* y código del test. **Es lo primero que lee un agente.**
- `test-failed-1.png` (captura), `video.webm` y `trace.zip` (timeline paso a paso con red, consola y DOM).
- `test-results/results.json`: estado y duración de cada test en cada proyecto (chromium, firefox, webkit, mobile-chrome, visual).
- `playwright-report/`: informe HTML con todo lo anterior → `npm run test:e2e:report`.

**Protocolo ante un fallo (agentes)**

1. No relanzar a ciegas ni añadir `console.log`. Leer primero:
   - E2E: `test-results/results.json` (qué falló y en qué navegadores) y el `error-context.md` de cada fallo.
   - Vitest: la salida de `npx vitest run <ruta>` (diff esperado/recibido y línea).
2. Clasificar con esos datos:
   - Falla en todos los navegadores → bug de la app o del test.
   - Solo en uno (p. ej. firefox o mobile-chrome) → compatibilidad o responsive.
   - Falla a veces → condición de carrera: falta esperar a un estado visible (`await expect(...)`), nunca `waitForTimeout`.
   - Error de red o 4xx/5xx en el trace → backend, datos del seed o contrato de la API.
3. Reproducir solo ese test y ese proyecto: `npx playwright test e2e/x.spec.ts --project=firefox`.
4. Corregir la causa raíz, volver a ejecutar ese test y después la suite.
5. En el informe: causa raíz, prueba (línea del `error-context.md` o del trace) y arreglo.

**Para la persona**
- `npm run test:e2e:report`: matriz de navegadores, capturas, vídeos y duración de cada test.
- `npx playwright show-trace test-results/<carpeta>/trace.zip`: timeline con capturas de cada acción, peticiones de red, consola y DOM.
- `npm run test:e2e:ui`: modo interactivo de Playwright para escribir y depurar E2E.
- `npm run test:ui`: interfaz de Vitest en el navegador (fallos, diffs y cobertura de unit e integración).

**Rendimiento**: `results.json` trae la duración de cada test. Un flujo crítico que tarda claramente más que antes (p. ej. checkout de 2 s a 4 s) se trata como regresión: abrir el trace y mirar las peticiones de red. La comparación entre ejecuciones llegará con el CI.

## Al implementar una funcionalidad

1. Decidir los tests por nivel (en el plan): qué lógica va a `domain/` o `application/` con unit, qué flujo con integración y si merece E2E.
2. Un test cada vez: rojo (por la razón esperada) → verde (mínimo, Fake It vale) → triangular → refactor.
3. `npm test` → `npm run test:coverage` (umbrales en verde) → `npm run test:e2e` si toca un flujo crítico.
4. En la entrega, decir qué tests se añadieron en cada nivel.
