import type { ErrorEvent } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";
import { enrichEvent } from "@/shared/observability/enrich";
import { BusinessError } from "@/shared/observability/errors";

const eventWith = (frames: { filename?: string; in_app?: boolean }[] = []): ErrorEvent => ({
  type: undefined,
  tags: { feature: "cart" },
  exception: { values: [{ type: "TypeError", value: "x", stacktrace: { frames } }] },
});

describe("enriquecer el evento antes de enviarlo", () => {
  it("etiqueta tipo y severidad sin perder las etiquetas que ya tenía", () => {
    const event = enrichEvent(eventWith(), { originalException: new BusinessError("tax.mismatch", "IVA no cuadra") });
    expect(event.tags).toEqual({ feature: "cart", "error.type": "business", "error.severity": "high" });
    expect(event.fingerprint).toEqual(["business", "tax.mismatch"]);
  });

  it("un error leve (red) baja a warning", () => {
    const event = enrichEvent(eventWith(), { originalException: new TypeError("Failed to fetch") });
    expect(event.level).toBe("warning");
  });

  it("usa las trazas para detectar errores de terceros", () => {
    const event = enrichEvent(eventWith([{ filename: "https://cdn.widget.com/w.js", in_app: false }]), {
      originalException: new TypeError("x"),
    }, "https://app.example.com");
    expect(event.tags?.["error.type"]).toBe("third-party");
  });

  it("un error de nuestro código conserva la agrupación y el nivel de Sentry", () => {
    const event = enrichEvent({ type: undefined }, { originalException: new Error("bug") });
    expect(event).toEqual({ type: undefined, tags: { "error.type": "unknown", "error.severity": "medium" } });
  });
});
