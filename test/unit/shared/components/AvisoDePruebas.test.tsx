import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AvisoDePruebas } from "@/shared/components/AvisoDePruebas";
import { renderWithProviders } from "../../../utils/render";

describe("AvisoDePruebas", () => {
  it("muestra el aviso de versión en pruebas con su texto exacto (RF-33)", () => {
    renderWithProviders(<AvisoDePruebas />);

    expect(screen.getByRole("complementary", { name: "Aviso sobre los datos" }).textContent).toBe(
      "Versión en pruebas: en las fichas usa solo datos ficticios. Tu email se guarda para darte acceso y todavía no se pueden borrar los datos.",
    );
  });
});
