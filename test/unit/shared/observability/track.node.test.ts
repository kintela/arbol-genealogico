import * as Sentry from "@sentry/nextjs";
import { describe, expect, it, vi } from "vitest";
import { startBusinessTiming, trackBusinessMetric, trackFeatureUsed, trail } from "@/shared/observability/track";

vi.mock("@sentry/nextjs", () => ({ metrics: { count: vi.fn(), distribution: vi.fn() }, addBreadcrumb: vi.fn() }));

describe("métricas de negocio", () => {
  it("cuenta el uso de una funcionalidad con sus atributos", () => {
    trackFeatureUsed("calculator", { plan: "free" });
    expect(Sentry.metrics.count).toHaveBeenCalledWith("feature.used", 1, {
      attributes: { plan: "free", feature: "calculator" },
    });
  });

  it("cuenta el uso sin atributos", () => {
    trackFeatureUsed("calculator");
    expect(Sentry.metrics.count).toHaveBeenCalledWith("feature.used", 1, { attributes: { feature: "calculator" } });
  });

  it("registra una métrica de negocio con su valor", () => {
    trackBusinessMetric("discount.applied", 3, { discount_type: "bulk" });
    expect(Sentry.metrics.count).toHaveBeenCalledWith("discount.applied", 3, {
      attributes: { discount_type: "bulk" },
    });
  });

  it("una métrica de negocio vale 1 por defecto", () => {
    trackBusinessMetric("order.created");
    expect(Sentry.metrics.count).toHaveBeenCalledWith("order.created", 1, { attributes: {} });
  });

  it("mide la duración real de un proceso en milisegundos", () => {
    const now = vi.fn().mockReturnValueOnce(1000).mockReturnValueOnce(1250);
    const end = startBusinessTiming("checkout", now);
    end({ payment_method: "card" });
    expect(Sentry.metrics.distribution).toHaveBeenCalledWith("checkout.duration", 250, {
      unit: "millisecond",
      attributes: { payment_method: "card" },
    });
  });

  it("mide la duración sin atributos con el reloj del navegador", () => {
    const end = startBusinessTiming("search");
    end();
    expect(Sentry.metrics.distribution).toHaveBeenCalledWith("search.duration", expect.any(Number), {
      unit: "millisecond",
      attributes: {},
    });
  });
});

describe("recorrido del usuario (breadcrumbs de negocio)", () => {
  it("deja un paso con su categoría y datos", () => {
    trail("cart", "Añadido al carrito", { data: { productId: "laptop", quantity: 1 } });
    expect(Sentry.addBreadcrumb).toHaveBeenCalledWith({
      category: "cart",
      message: "Añadido al carrito",
      level: "info",
      data: { productId: "laptop", quantity: 1 },
    });
  });

  it("marca un paso sospechoso como warning", () => {
    trail("checkout", "Pago rechazado", { level: "warning" });
    expect(Sentry.addBreadcrumb).toHaveBeenCalledWith({
      category: "checkout",
      message: "Pago rechazado",
      level: "warning",
      data: undefined,
    });
  });
});
