import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AvisoTemporal } from "@/features/arbol/presentation/AvisoTemporal";
import { renderWithProviders } from "../../../../utils/render";

describe("AvisoTemporal", () => {
  it("advierte de que los datos se pierden, son públicos y deben ser ficticios (RF-15)", () => {
    renderWithProviders(<AvisoTemporal />);
    const aviso = screen.getByRole("complementary", { name: "Aviso sobre los datos" });
    expect(aviso).toHaveTextContent("Los datos pueden desaparecer en cualquier momento.");
    expect(aviso).toHaveTextContent("Cualquier persona puede verlos y cambiarlos.");
    expect(aviso).toHaveTextContent("Usa solo datos ficticios.");
  });
});
