import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { ListaPersonas } from "@/features/arbol/presentation/ListaPersonas";
import { renderWithProviders } from "../../../../utils/render";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL } from "../application/datos";

describe("ListaPersonas", () => {
  it("sin personas muestra el estado vacío y deja crear la primera ficha (RF-7)", () => {
    renderWithProviders(<ListaPersonas arbolId={ARBOL} nombre="Familia Robles" puedeRenombrar={false} puedeEditar personas={[]} />);
    expect(screen.getByRole("heading", { name: "Personas del árbol" })).toBeInTheDocument();
    expect(screen.getByText("Todavía no hay personas en el árbol.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear la primera ficha" })).toHaveAttribute("href", `/arboles/${ARBOL}/personas/nueva`);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("muestra cada persona con sus años y un enlace a su ficha, en el orden recibido (RF-6)", () => {
    renderWithProviders(
      <ListaPersonas
        arbolId={ARBOL}
        puedeEditar
        nombre="Familia Robles"
        puedeRenombrar={false}
        personas={[
          { id: idDe("ana"), nombre: "Ana", apellidos: "Robles Vega", nacimiento: "1867-03" as FechaParcial, defuncion: "1940" as FechaParcial },
          { id: idDe("juan"), nombre: "Juan", apellidos: "", nacimiento: null, defuncion: null },
        ]}
      />,
    );
    const filas = screen.getAllByRole("listitem");
    expect(filas.map((fila) => fila.textContent)).toEqual(["Ana Robles Vega 1867–1940", "Juan"]);
    expect(screen.getByRole("link", { name: "Ana Robles Vega 1867–1940" })).toHaveAttribute("href", `/arboles/${ARBOL}/personas/${idDe("ana")}`);
    expect(screen.getByRole("link", { name: "Juan" })).toHaveAttribute("href", `/arboles/${ARBOL}/personas/${idDe("juan")}`);
    expect(screen.getByRole("link", { name: "Crear una ficha" })).toHaveAttribute("href", `/arboles/${ARBOL}/personas/nueva`);
    expect(screen.queryByText("Todavía no hay personas en el árbol.")).not.toBeInTheDocument();
  });

  it("muestra el nombre y los apellidos como texto literal (RF-27)", () => {
    renderWithProviders(
      <ListaPersonas arbolId={ARBOL} nombre="Familia Robles" puedeRenombrar={false} puedeEditar personas={[{ id: idDe("x"), nombre: "<b>Ana</b>", apellidos: "", nacimiento: null, defuncion: null }]} />,
    );
    expect(screen.getByRole("link", { name: "<b>Ana</b>" })).toBeInTheDocument();
  });

  it("permite volver a «Mis árboles»", () => {
    renderWithProviders(<ListaPersonas arbolId={ARBOL} nombre="Familia Robles" puedeRenombrar={false} puedeEditar personas={[]} />);
    expect(screen.getByRole("link", { name: "Volver a Mis árboles" })).toHaveAttribute("href", "/arboles");
  });
});

describe("ListaPersonas para un Lector (RF-23)", () => {
  const juan = { id: idDe("juan"), nombre: "Juan", apellidos: "", nacimiento: null, defuncion: null };

  it.each([[[]], [[juan]]])("no ofrece crear fichas (%j)", (personas) => {
    renderWithProviders(<ListaPersonas arbolId={ARBOL} personas={personas} nombre="Familia Robles" puedeRenombrar={false} puedeEditar={false} />);
    expect(screen.queryByRole("link", { name: /Crear/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver a Mis árboles" })).toBeInTheDocument();
  });
});

describe("la cabecera de un árbol (RF-38, RF-39)", () => {
  const pintar = (puedeRenombrar: boolean) =>
    renderWithProviders(
      <ListaPersonas arbolId={ARBOL} nombre="<b>Familia Robles</b>" personas={[]} puedeEditar puedeRenombrar={puedeRenombrar} />,
    );

  it("se titula con el nombre del árbol, como texto literal", () => {
    pintar(false);

    expect(screen.getByRole("heading", { level: 1, name: "<b>Familia Robles</b>" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Personas del árbol" })).toBeInTheDocument();
  });

  it("solo ofrece cambiar el nombre a quien puede", () => {
    const { unmount } = pintar(false);
    expect(screen.queryByRole("link", { name: "Cambiar el nombre" })).not.toBeInTheDocument();
    unmount();

    pintar(true);
    expect(screen.getByRole("link", { name: "Cambiar el nombre" })).toHaveAttribute("href", `/arboles/${ARBOL}/nombre`);
  });
});
