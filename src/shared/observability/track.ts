import * as Sentry from "@sentry/nextjs";

type Attributes = Record<string, string | number | boolean>;

/** Adopción de una funcionalidad (sobre todo las que están en "observar"): ¿se usa?, ¿quién?, ¿cómo? */
export function trackFeatureUsed(feature: string, attributes: Attributes = {}): void {
  Sentry.metrics.count("feature.used", 1, { attributes: { ...attributes, feature } });
}

/** Métrica de negocio: trackBusinessMetric("discount.applied", 1, { discount_type: "bulk" }). */
export function trackBusinessMetric(name: string, value = 1, attributes: Attributes = {}): void {
  Sentry.metrics.count(name, value, { attributes });
}

/** Tiempo real de un proceso: const end = startBusinessTiming("checkout"); ...; end({ payment_method }). */
export function startBusinessTiming(name: string, now: () => number = () => performance.now()) {
  const start = now();
  return (attributes: Attributes = {}): void => {
    Sentry.metrics.distribution(`${name}.duration`, now() - start, { unit: "millisecond", attributes });
  };
}

type TrailOptions = { data?: Attributes; level?: "info" | "warning" | "error" };

/** Paso del recorrido del usuario antes de un posible error: trail("cart", "Añadido al carrito", { data: { productId } }). */
export function trail(category: string, message: string, { data, level = "info" }: TrailOptions = {}): void {
  Sentry.addBreadcrumb({ category, message, level, data });
}
