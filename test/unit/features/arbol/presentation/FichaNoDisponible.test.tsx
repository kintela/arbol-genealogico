import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FichaNoDisponible } from "@/features/arbol/presentation/FichaNoDisponible";
import { renderWithProviders } from "../../../../utils/render";
import { ARBOL } from "../application/datos";

describe("FichaNoDisponible", () => {
  it("dentro de un árbol, informa y deja volver a su lista (RF-17)", () => {
    renderWithProviders(<FichaNoDisponible arbolId={ARBOL} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Esta ficha ya no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", `/arboles/${ARBOL}`);
  });

  it("sin árbol, como en un enlace de la versión anterior, lleva a «Mis árboles»", () => {
    renderWithProviders(<FichaNoDisponible />);
    expect(screen.getByRole("alert")).toHaveTextContent("Esta ficha ya no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a Mis árboles" })).toHaveAttribute("href", "/arboles");
  });
});
