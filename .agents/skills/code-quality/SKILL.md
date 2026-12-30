---
name: code-quality
description: Úsala al refactorizar (paso Refactor de TDD), revisar código o cuando npm run quality falle - catálogo de code smells (números mágicos, duplicado, listas de parámetros largas, obsesión por primitivos, código muerto, switch repetidos, componentes grandes, feature envy), sus reglas de ESLint/SonarJS/knip/jscpd y cómo corregirlos
---
# Calidad de código: code smells y análisis estático

Un code smell no es un fallo de ejecución: es una señal de diseño que hará el código más caro de cambiar. Aquí se detectan de forma automática (`npm run quality`) y se corrigen en el paso **Refactor** de TDD, con los tests en verde como red de seguridad.

## Herramientas (`npm run quality`)

| Script | Herramienta | Detecta |
|---|---|---|
| `npm run lint` | ESLint (Next) + **SonarJS** | Complejidad cognitiva > 15, funciones idénticas, strings repetidos, imports y variables sin usar, código inalcanzable, demasiados parámetros, anidamiento, ficheros y funciones largos, números mágicos. `--max-warnings=0`: cualquier aviso bloquea |
| `npm run deadcode` | **knip** | Ficheros, exports y dependencias que nadie usa |
| `npm run duplication` | **jscpd** | Bloques copiados entre ficheros de `src/` (≥ 6 líneas; falla por encima del 1 %) |

Reglas en `eslint.config.mjs`, `knip.json` y `.jscpd.json`. **No se desactiva una regla para aprobar** (`eslint-disable`, subir umbrales, añadir `ignore`): se corrige el código. Si una excepción está justificada, `// eslint-disable-next-line <regla> -- <motivo>` en esa línea y se menciona en el informe.

Opcional: la extensión *SonarQube for IDE* en VS Code marca lo mismo mientras escribes; SonarQube Cloud tiene sentido cuando haya CI.

## Catálogo

### 1. Números mágicos → constantes con nombre
Regla: `@typescript-eslint/no-magic-numbers` (en `.ts`).
```ts
// ❌
if (quantity >= 5) return price * quantity * 0.1;
// ✅ src/features/cart/domain/constants.ts
export const BUSINESS_RULES = {
  bulkDiscount: { threshold: 5, percentage: 0.1 },
  orderDiscount: { threshold: 100, percentage: 0.15 },
} as const;
if (quantity >= BUSINESS_RULES.bulkDiscount.threshold) return price * quantity * BUSINESS_RULES.bulkDiscount.percentage;
```

### 2. Código duplicado → función pura o custom hook
Reglas: `sonarjs/no-identical-functions`, `sonarjs/no-duplicate-string`, jscpd.
```ts
// ✅ la validación en domain/ (pura, testeada al 100 %)…
export function validateQuantity(qty: number): string | null {
  if (qty < MIN_QTY) return `La cantidad mínima es ${MIN_QTY}`;
  if (qty > MAX_QTY) return `La cantidad máxima es ${MAX_QTY}`;
  return null;
}
// …y el estado en un hook que la reutiliza (src/features/cart/presentation/hooks/useQuantity.ts)
export function useQuantity(initial = MIN_QTY) {
  const [quantity, setQuantity] = useState(initial);
  const error = validateQuantity(quantity);
  return { quantity, error, setQuantity };
}
```

### 3. Lista de parámetros larga → objeto de parámetros
Regla: `max-params` (3).
```ts
// ❌ addItemToCart(items, productId, productName, productPrice, quantity, userId, sessionId, discount?)
// ✅
interface AddToCartParams { cart: CartItem[]; product: Product; quantity: number; user: UserContext }
export function addItemToCart({ cart, product, quantity }: AddToCartParams): CartItem[] { /* … */ }
```

### 4. Obsesión por primitivos → Value Objects y helpers
Usar un `string` o un `number` para un concepto que tiene significado y reglas. Si cumple alguna señal de `docs/constitution.md`, 5.6, se crea un Value Object (skill `design-patterns`). Si solo se repite el formato para mostrarlo, basta un helper en `shared/utils/`:
```ts
// ✅ src/shared/utils/formatCurrency.ts
const EUR = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
export const formatCurrency = (amount: number) => EUR.format(amount);
```

### 5. Código muerto → borrar
Funciones nunca llamadas, código comentado, imports sin usar, código inalcanzable. Reglas: `@typescript-eslint/no-unused-vars`, `sonarjs/unused-import`, `no-unreachable`, knip. **Se borra**; git guarda la historia. Nada de bloques comentados «por si acaso».

### 6. Switch repetido → Strategy (mapa de funciones)
El mismo `switch (tipo)` en varios sitios (viola Open/Closed). Detalle y otros patrones (Observer, Factory, Command, composición) en la skill `design-patterns`. Se sustituye por un objeto tipado: añadir un tipo nuevo es añadir una entrada y TypeScript avisa si falta.
```ts
type DiscountType = "bulk" | "seasonal" | "member";
const DISCOUNT_STRATEGIES: Record<DiscountType, (subtotal: number) => number> = {
  bulk: (s) => s * BULK_RATE,
  seasonal: (s) => s * SEASONAL_RATE,
  member: (s) => s * MEMBER_RATE,
};
export const calculateDiscount = (type: DiscountType, subtotal: number) => DISCOUNT_STRATEGIES[type](subtotal);
```

### 7. Componente o función grande → dividir
Reglas: `max-lines` (300 por fichero), `max-lines-per-function` (80), `sonarjs/cognitive-complexity` (15), `max-depth` (3). Una complejidad > 15 es señal inmediata de dividir.
- Lógica → funciones puras en `domain/`.
- Estado y efectos → custom hooks (`useCart`, `useProducts`).
- Interfaz → componentes pequeños compuestos (composition sobre monolitos).
- Anidamiento → retornos tempranos (guard clauses).

### 8. Feature envy → mover la lógica donde están los datos
Una función que usa más datos de otro objeto que los suyos. En este stack (datos planos, sin clases) se mueve a una función pura junto al tipo de ese dato:
```ts
// ✅ src/features/cart/domain/itemTotal.ts, junto a CartItem
export function itemTotal(item: CartItem): number {
  const total = item.product.price * item.quantity;
  return item.product.category === "electronics" ? total * ELECTRONICS_DISCOUNT : total;
}
```

## Cuándo se aplica

- **Refactor de TDD**: tras cada verde, revisar el código nuevo contra este catálogo y ejecutar `npm run quality`.
- **Antes de dar por terminada una tarea**: `npm run quality` en verde (va en la «Validación antes de terminar» de `AGENTS.md`).
- **Revisión (reviewer)**: los smells que las herramientas no detectan (obsesión por primitivos, feature envy, switch repetido entre ficheros, nombres poco claros) se señalan como cambio necesario si afectan al código nuevo.
- Sin refactors oportunistas fuera del alcance de la tarea: un smell en código ajeno se anota, no se arregla de paso.
