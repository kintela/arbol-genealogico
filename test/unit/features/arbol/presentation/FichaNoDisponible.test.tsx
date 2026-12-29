import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FichaNoDisponible } from "@/features/arbol/presentation/FichaNoDisponible";
import { renderWithProviders } from "../../../../utils/render";

describe("FichaNoDisponible", () => {
  it("informa de que la ficha ya no está disponible y deja volver a la lista (RF-17)", () => {
    renderWithProviders(<FichaNoDisponible />);
    expect(screen.getByRole("alert")).toHaveTextContent("Esta ficha ya no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", "/");
  });
});
