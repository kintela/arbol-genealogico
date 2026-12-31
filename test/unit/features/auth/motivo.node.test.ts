import { describe, expect, it } from "vitest";
import { claseDeFallo, motivoDe } from "@/features/auth/motivo";

describe("motivoDe", () => {
  it("usa el código del error cuando lo hay", () => {
    expect(motivoDe({ code: "PGRST301" }, 401)).toBe("PGRST301");
  });

  it.each([
    ["sin código ni nombre", {}, 401, "HTTP 401"],
    ["con el código vacío", { code: "" }, 401, "HTTP 401"],
    ["con nombre", { name: "AuthRetryableFetchError" }, 500, "AuthRetryableFetchError HTTP 500"],
    ["sin respuesta", { name: "AuthRetryableFetchError" }, 0, "AuthRetryableFetchError"],
    ["sin nada", {}, undefined, "sin motivo"],
  ])("%s: %j y estado %s", (_caso, error, estado, motivo) => {
    expect(motivoDe(error, estado)).toBe(motivo);
  });

  it("nunca incluye el mensaje, que puede llevar el email", () => {
    expect(motivoDe({ message: "eva@example.com" } as { code?: string }, 400)).toBe("HTTP 400");
  });
});

describe("claseDeFallo", () => {
  it.each([
    [0, "sin_respuesta"],
    [400, "fallo"],
    [429, "limite"],
    [500, "fallo"],
    [502, "sin_respuesta"],
    [undefined, "sin_respuesta"],
  ])("con estado %s: %s", (estado, clase) => {
    expect(claseDeFallo(estado)).toBe(clase);
  });
});
