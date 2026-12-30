import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SoloConsulta } from "@/features/arbol/presentation/SoloConsulta";
import { renderWithProviders } from "../../../../utils/render";
import { ARBOL } from "../application/datos";

describe("SoloConsulta (RF-24)", () => {
  it("informa de que el rol solo permite consultar y lleva a la lista", () => {
    renderWithProviders(<SoloConsulta arbolId={ARBOL} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Tu rol en este árbol solo permite consultar.");
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", `/arboles/${ARBOL}`);
  });
});
