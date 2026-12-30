import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArbolNoDisponible } from "@/features/arbol/presentation/ArbolNoDisponible";
import { renderWithProviders } from "../../../../utils/render";

describe("ArbolNoDisponible (RF-26)", () => {
  it("dice que el árbol no está disponible, sin más datos, y deja volver a «Mis árboles»", () => {
    renderWithProviders(<ArbolNoDisponible />);
    expect(screen.getByRole("alert")).toHaveTextContent("Este árbol no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a Mis árboles" })).toHaveAttribute("href", "/arboles");
  });
});
