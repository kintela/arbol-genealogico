import { describe, expect, it } from "vitest";
import { backoffDelay, shouldRetry } from "@/shared/utils/retry";

describe("reintentos", () => {
  it("reintenta un GET sin respuesta (fallo de red)", () => {
    expect(shouldRetry({ method: "GET", attempt: 0, retries: 2 })).toBe(true);
  });

  it.each([408, 429, 500, 503])("reintenta un GET con %i", (status) => {
    expect(shouldRetry({ method: "get", status, attempt: 1, retries: 2 })).toBe(true);
  });

  it.each([400, 401, 404, 422])("no reintenta un %i: repetir no lo arregla", (status) => {
    expect(shouldRetry({ method: "GET", status, attempt: 0, retries: 2 })).toBe(false);
  });

  it("no reintenta un POST: podría duplicar un pedido", () => {
    expect(shouldRetry({ method: "POST", attempt: 0, retries: 2 })).toBe(false);
  });

  it("para al agotar los reintentos", () => {
    expect(shouldRetry({ method: "GET", status: 503, attempt: 2, retries: 2 })).toBe(false);
  });

  it("espera el doble en cada intento", () => {
    expect([0, 1, 2].map((attempt) => backoffDelay(attempt, 300))).toEqual([300, 600, 1200]);
  });
});
