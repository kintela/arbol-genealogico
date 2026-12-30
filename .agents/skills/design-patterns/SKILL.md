---
name: design-patterns
description: Úsala al diseñar o planificar una funcionalidad, al refactorizar o al revisar código - principios SOLID, Value Objects y patrones (Strategy, Observer, Factory, Command, composición, funciones puras, puertos y adaptadores) adaptados a TypeScript, React y Next, con criterios de cuándo aplicarlos y cuándo no
---
# Diseño: SOLID y patrones, con criterio

Objetivo: código fácil de cambiar y de testear. Los patrones resuelven problemas concretos; **no todo código los necesita**. Antes de abstraer, la pregunta es: ¿qué necesidad actual lo pide? Un cambio futuro «probable» no basta (YAGNI).

Estilo del stack: TypeScript funcional. Funciones, objetos tipados y hooks antes que clases; `satisfies Record<...>` para mapas de implementaciones; dependencias por parámetro. Las clases solo si aportan (estado encapsulado con ciclo de vida).

## SOLID en React y Next

| Principio | Qué significa | Cómo se aplica aquí |
|---|---|---|
| **S**ingle Responsibility | Una sola razón para cambiar | Reglas en `domain/`, casos de uso en `application/`, estado y efectos en hooks, interfaz en componentes pequeños, datos en `infrastructure/`. Nada de «objetos dios» |
| **O**pen/Closed | Abierto a extensión, cerrado a modificación | Strategy (mapa de implementaciones), composición de componentes (`children`, slots), eventos. Añadir un caso = añadir una entrada, no tocar un `switch` |
| **L**iskov Substitution | Un subtipo sustituye al tipo base sin sorpresas | Todas las implementaciones de un contrato (estrategias, adaptadores, repositorios en memoria de los tests) cumplen el mismo tipo y las mismas reglas: no lanzan donde otras devuelven, no ignoran campos |
| **I**nterface Segregation | Nadie depende de lo que no usa | Props e interfaces pequeñas: pasar `price` y no el `Product` entero si solo usa el precio; puertos separados (`PedidoReader`, `PedidoWriter`) si hay consumidores distintos |
| **D**ependency Inversion | Depender de abstracciones | El caso de uso recibe un puerto (`PedidoRepository`); Supabase es un adaptador. En tests se pasa una implementación en memoria, sin `vi.mock` |

## Puertos y adaptadores en los módulos

La estructura de capas está en `AGENTS.md`. Ejemplo mínimo:

```ts
// domain/lineas.ts: regla pura
const MAX_LINEAS = 50;
export const admiteLinea = (lineas: readonly Linea[]) => lineas.length < MAX_LINEAS;

// application/ports/pedido-repository.ts: lo que el caso de uso necesita
export interface PedidoRepository {
  lineasDe(pedidoId: string): Promise<Linea[]>;
  guardarLinea(pedidoId: string, linea: Linea): Promise<void>;
}

// application/anadir-linea.ts: orquesta, sin saber de Supabase
export const anadirLinea = (repo: PedidoRepository) => async (pedidoId: string, linea: Linea) => {
  if (!admiteLinea(await repo.lineasDe(pedidoId))) throw new BusinessError("max_lineas", "El pedido está completo");
  await repo.guardarLinea(pedidoId, linea);
};

// composition.ts: el único sitio de la web que conoce el adaptador real, con la sesión de cada petición
export async function anadirLineaAPedido(pedidoId: string, linea: Linea) {
  const repo = createSupabasePedidoRepository(await createClient());
  return anadirLinea(repo)(pedidoId, linea);
}
```

En los tests, el caso de uso recibe `createInMemoryPedidoRepository()`. Las comprobaciones que dos usuarios a la vez podrían saltarse se garantizan **también** en la base de datos (restricción o función).

### Nombres

Dominio en español, sufijos técnicos en inglés: el código usa las mismas palabras que `docs/requisitos.md` y el patrón se reconoce.

| Pieza | Convención | Ejemplo |
| --- | --- | --- |
| Entidades y objetos de valor | PascalCase. En un módulo sin capas, basta con tipos | `Persona`, `FechaParcial` |
| Puertos | Dominio + sufijo (`Repository`, `Reader`, `Writer`), en `application/ports/`, fichero en kebab-case. Uno por conjunto de reglas, no uno por entidad | `ArbolRepository` (`arbol-repository.ts`) |
| Adaptadores | Prefijo técnico + nombre del puerto, en `infrastructure/`; su fábrica empieza por `create` | `SupabaseArbolRepository`, `InMemoryArbolRepository`, `createSupabaseArbolRepository(db)` |
| Casos de uso | Verbo en infinitivo y camelCase, porque son funciones; uno por fichero | `crearPersona` (`crear-persona.ts`) |
| Puntos de entrada | No hay controladores: Server Actions con sufijo `Action` en `presentation/actions.ts`, o Route Handlers en `app/api/<recurso>/route.ts` con `GET`, `POST`… | `crearPersonaAction` |
| Barriles | Ninguno: imports directos | — |

```ts
// application/ports/arbol-repository.ts
export interface ArbolRepository { guardarPersona(p: Persona): Promise<void> }

// application/crear-persona.ts
export const crearPersona =
  (repo: ArbolRepository) => async (datos: DatosPersona) => { /* … */ }

// infrastructure/supabase-arbol-repository.ts
export const createSupabaseArbolRepository =
  (db: SupabaseClient): ArbolRepository => ({ /* … */ })
```

Una feature sin reglas de negocio no lleva capas ni puertos «por si acaso».

## Value Objects

Cuándo son obligatorios: las 3 señales de `docs/constitution.md`, 5.6. Candidatos habituales: email, precio, porcentaje, rango de fechas, dirección postal, coordenadas e ids.

Van en `domain/`, un fichero por concepto.

Se escriben sin clases: un tipo marcado (*branded type*) y funciones. La marca solo existe para TypeScript; en ejecución es el valor normal, así que pasa sin problemas de servidor a cliente, cosa que una clase no hace.

```ts
// Id: solo evita confusiones. Pasar un ProductoId donde se espera un PedidoId no compila
export type PedidoId = string & { readonly __brand: "PedidoId" };
export type ProductoId = string & { readonly __brand: "ProductoId" };
```
```ts
// importe.ts: validación y operaciones propias
export type Moneda = "EUR" | "USD";
export type Importe = { readonly centimos: number; readonly moneda: Moneda; readonly __brand: "Importe" };
export type ResultadoImporte =
  | { readonly ok: true; readonly importe: Importe }
  | { readonly ok: false; readonly motivo: "no_valido" | "monedas_distintas" };

/** La única puerta de entrada: el único sitio con `as Importe`. */
export function crearImporte(centimos: number, moneda: Moneda): ResultadoImporte {
  if (!Number.isSafeInteger(centimos) || centimos < 0) return { ok: false, motivo: "no_valido" };
  return { ok: true, importe: { centimos, moneda } as Importe };
}

/** Devuelve un Importe nuevo; no toca los que recibe. */
export function sumar(a: Importe, b: Importe): ResultadoImporte {
  if (a.moneda !== b.moneda) return { ok: false, motivo: "monedas_distintas" };
  return crearImporte(a.centimos + b.centimos, a.moneda);
}
```
```ts
// El test habla el lenguaje del dominio
it("no suma importes de monedas distintas", () => {
  expect(sumar(euros(10), dolares(5))).toEqual({ ok: false, motivo: "monedas_distintas" });
});
```

En esta app ya hay dos: `FechaParcial` (`src/features/arbol/domain/fecha-parcial.ts`) y `Email` (`src/features/auth/domain/email.ts`). Marcan el tipo con `unique symbol` en vez de `__brand`; las dos formas valen y no hace falta cambiarlos.

- El `as` que pone la marca aparece solo en el fichero del Value Object. Fuera de él, saltarse la validación con `as` es un error de revisión.
- Lo que llega de fuera (formulario, URL, fila de la base de datos) se convierte en el borde, al entrar. De ahí hacia dentro las funciones piden `Importe`, no `number`.
- Dos Value Objects son iguales si lo son sus valores; no tienen id. Si el concepto tiene identidad y cambia con el tiempo, es una entidad.
- Una marca no distingue dos valores del **mismo** tipo: con `(origen: CuentaId, destino: CuentaId)` se pueden cruzar los argumentos. Ahí se pasa un objeto con nombres: `{ origen, destino }`.

## Patrones

### Strategy: adiós al `switch` que crece (Open/Closed)

```ts
// ❌ cada método nuevo obliga a tocar (y arriesgar) esta función y las que repiten el switch
switch (method) { case "standard": /* … */ case "express": /* … */ }
```
```ts
// ✅ src/features/checkout/domain/shipping.ts
export interface Order { weightKg: number; subtotal: number }
export interface ShippingStrategy { calculateCost(order: Order): number; description: string }

const STANDARD = { perKg: 0.5, base: 5 } as const;
const EXPRESS = { perKg: 1, base: 15 } as const;

export const SHIPPING_STRATEGIES = {
  standard: { description: "Envío estándar", calculateCost: (o) => o.weightKg * STANDARD.perKg + STANDARD.base },
  express: { description: "Envío exprés", calculateCost: (o) => o.weightKg * EXPRESS.perKg + EXPRESS.base },
} satisfies Record<string, ShippingStrategy>;

export type ShippingMethod = keyof typeof SHIPPING_STRATEGIES;
export const calculateShipping = (order: Order, method: ShippingMethod) =>
  SHIPPING_STRATEGIES[method].calculateCost(order);
```
Añadir «overnight» = una entrada nueva; TypeScript obliga a cumplir el contrato y `ShippingMethod` se actualiza solo. Cada estrategia se testea por separado.

### Observer: eventos para desacoplar efectos secundarios

```ts
// ❌ el carrito conoce analytics, inventario y notificaciones: si uno falla, falla todo
```
```ts
// ✅ src/shared/utils/eventBus.ts (o por feature si solo la usa una)
export type CartEvent =
  | { type: "item_added"; productId: string; quantity: number }
  | { type: "item_removed"; productId: string };
type Listener = (event: CartEvent) => void | Promise<void>;

export function createEventBus() {
  const listeners = new Set<Listener>();
  return {
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener); // darse de baja
    },
    async emit(event: CartEvent) {
      // allSettled: si analytics falla, el resto y el carrito siguen
      const results = await Promise.allSettled([...listeners].map(async (l) => l(event)));
      for (const r of results) if (r.status === "rejected") console.error("Suscriptor falló", r.reason);
    },
  };
}
```
En React, los suscriptores de cliente se registran en un `useEffect` que devuelve la función de baja. En el servidor, si el efecto debe sobrevivir a un fallo o a un reinicio (emails, inventario), no basta un bus en memoria: usar una cola o un trigger/Edge Function de Supabase.

### Factory: creación compleja en un solo sitio

```ts
export interface PaymentResult { ok: boolean; id?: string }
export interface PaymentProcessor { processPayment(amountCents: number): Promise<PaymentResult> }
export interface PaymentConfig { apiKey: string; testMode: boolean }
type ProcessorFactory = (config: PaymentConfig) => PaymentProcessor;

function assertConfig(config: PaymentConfig): void {
  if (!config.apiKey) throw new Error("Falta la API key del procesador de pagos");
}

const FACTORIES = {
  stripe: (config) => createStripeProcessor(config),
  paypal: (config) => createPaypalProcessor(config),
} satisfies Record<string, ProcessorFactory>;

export type PaymentProvider = keyof typeof FACTORIES;
export function createPaymentProcessor(provider: PaymentProvider, config: PaymentConfig): PaymentProcessor {
  assertConfig(config); // validación y configuración comunes, una sola vez
  return FACTORIES[provider](config);
}
```

### Command: deshacer, rehacer y auditar (inmutable)

```ts
export interface CartItem { productId: string; quantity: number }
export interface Cart { items: readonly CartItem[] }
export interface CartCommand { execute(cart: Cart): Cart; undo(cart: Cart): Cart }

export const addItem = (item: CartItem): CartCommand => ({
  execute: (cart) => ({ items: [...cart.items, item] }),
  undo: (cart) => ({ items: cart.items.filter((i) => i !== item) }),
});

export interface CartHistory { cart: Cart; done: readonly CartCommand[] }
export const run = (h: CartHistory, c: CartCommand): CartHistory => ({ cart: c.execute(h.cart), done: [...h.done, c] });
export function undo(h: CartHistory): CartHistory {
  const last = h.done.at(-1);
  return last ? { cart: last.undo(h.cart), done: h.done.slice(0, -1) } : h;
}
```
Encaja con `useReducer` (el reducer ejecuta comandos) y con un log de auditoría (guardar el comando serializado). Sin necesidad de undo/historial, una acción normal basta.

### Funciones puras: la meta por defecto

Mismo input, mismo output, sin efectos (ver «Funciones puras e inmutabilidad» en la skill `testing`). Lo impuro (Supabase, `localStorage`, `fetch`, `Date.now()`, `console`) se queda en el borde: Server Actions, hooks y adaptadores, que llaman a la función pura y aplican su resultado.
```ts
// ❌ calcula y además muta un array externo
// ✅ devuelve todo lo calculado; quien llama decide qué hacer con ello
export function calculateTotal(items: CartItem[]): { subtotal: number; discounts: Discount[]; total: number }
```

### Composición sobre herencia

Nada de jerarquías (`CreditCard → SecureCreditCard → PremiumSecureCreditCard`). Se ensamblan piezas:
```ts
export interface PaymentData { amountCents: number; cardLast4: string }
export type PaymentValidator = (data: PaymentData) => string | null; // null = válido
export const positiveAmount: PaymentValidator = (d) => (d.amountCents > 0 ? null : "Importe no válido");

// El servicio recibe sus dependencias (inversión de dependencias) y se testea pasándole fakes
export function createPaymentService(deps: { processor: PaymentProcessor; validators: PaymentValidator[] }) {
  return {
    async pay(data: PaymentData) {
      const errors = deps.validators.map((v) => v(data)).filter((e): e is string => e !== null);
      if (errors.length > 0) return { ok: false as const, errors };
      return deps.processor.processPayment(data.amountCents);
    },
  };
}
```
En React es lo mismo: componentes que reciben `children` o slots y hooks que combinan otros hooks, en vez de componentes que lo hacen todo.


## Cuándo aplicar un patrón

| Señal en el código | Patrón |
|---|---|
| El mismo `switch`/`if` por tipo en 2+ sitios, o casos que crecen | Strategy |
| Un módulo llama a analytics, inventario, notificaciones… tras su acción | Observer (eventos) |
| Creación con validación y configuración repetida por proveedor | Factory |
| Hace falta deshacer/rehacer o un historial auditable | Command |
| Jerarquía de herencia de más de un nivel, o variantes que se combinan | Composición |
| Lógica que muta estado externo o depende de fechas, red o almacenamiento | Función pura + efectos en el borde |
| Reglas de negocio mezcladas con Supabase | Puerto + adaptador |
| Un primitivo con validación repetida, operaciones propias o fácil de confundir con otro | Value Object |

**No aplicarlo** si: hay un único caso o dos ramas simples (un `if/else` o un ternario están bien); la implementación es simple y no es probable que cambie; la abstracción cuesta más de entender que el código que sustituye. Regla práctica: la segunda vez se tolera, **la tercera se abstrae** (salvo un `switch` de negocio cuyos casos nuevos ya están en una spec aprobada).

```ts
// ❌ sobreingeniería: no hace falta Strategy
const discount = isPremium ? PREMIUM_DISCOUNT : STANDARD_DISCOUNT;
```

## En el flujo SDD/TDD

- **Plan** (`plan.md`, «Enfoque»): si introduce un patrón, nombrarlo, la señal que lo justifica y la alternativa más simple descartada. Si no hace falta ninguno, decirlo.
- **Refactor** de TDD: aplicar un patrón solo cuando los tests en verde muestran la señal (p. ej. al triangular aparece el tercer caso del `switch`).
- **Revisión**: el reviewer marca tanto las violaciones de SOLID en el código nuevo (objetos dios, intimidad inapropiada entre módulos, efectos ocultos) como la sobreingeniería (patrón sin señal que lo justifique).
- **Comprensibilidad**: el código lo tiene que entender el equipo. Si un patrón necesita un comentario largo para explicarse, probablemente sobra.
