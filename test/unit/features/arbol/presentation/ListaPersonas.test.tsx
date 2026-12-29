import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { ListaPersonas } from "@/features/arbol/presentation/ListaPersonas";
import { renderWithProviders } from "../../../../utils/render";

describe("ListaPersonas", () => {
  it("sin personas muestra el estado vacío y deja crear la primera ficha (RF-7)", () => {
    renderWithProviders(<ListaPersonas personas={[]} />);
    expect(screen.getByRole("heading", { name: "Personas del árbol" })).toBeInTheDocument();
    expect(screen.getByText("Todavía no hay personas en el árbol.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear la primera ficha" })).toHaveAttribute("href", "/personas/nueva");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("muestra cada persona con sus años y un enlace a su ficha, en el orden recibido (RF-6)", () => {
    renderWithProviders(
      <ListaPersonas
        personas={[
          { id: "ana", nombre: "Ana", apellidos: "Robles Vega", nacimiento: "1867-03" as FechaParcial, defuncion: "1940" as FechaParcial },
          { id: "juan", nombre: "Juan", apellidos: "", nacimiento: null, defuncion: null },
        ]}
      />,
    );
    const filas = screen.getAllByRole("listitem");
    expect(filas.map((fila) => fila.textContent)).toEqual(["Ana Robles Vega 1867–1940", "Juan"]);
    expect(screen.getByRole("link", { name: "Ana Robles Vega 1867–1940" })).toHaveAttribute("href", "/personas/ana");
    expect(screen.getByRole("link", { name: "Juan" })).toHaveAttribute("href", "/personas/juan");
    expect(screen.getByRole("link", { name: "Crear una ficha" })).toHaveAttribute("href", "/personas/nueva");
    expect(screen.queryByText("Todavía no hay personas en el árbol.")).not.toBeInTheDocument();
  });

  it("muestra el nombre y los apellidos como texto literal (RF-27)", () => {
    renderWithProviders(
      <ListaPersonas personas={[{ id: "x", nombre: "<b>Ana</b>", apellidos: "", nacimiento: null, defuncion: null }]} />,
    );
    expect(screen.getByRole("link", { name: "<b>Ana</b>" })).toBeInTheDocument();
  });
});
