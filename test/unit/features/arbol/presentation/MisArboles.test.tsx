import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MisArboles } from "@/features/arbol/presentation/MisArboles";
import type { Rol } from "@/features/arbol/domain/acceso";
import { leerArbolId } from "@/features/arbol/domain/arbol-id";
import { renderWithProviders } from "../../../../utils/render";

describe("«Mis árboles» sin árboles (RF-18)", () => {
  it("dice que no tiene ninguno y ofrece crear uno", () => {
    renderWithProviders(<MisArboles arboles={[]} puedeCrear />);

    expect(screen.getByText("Todavía no tienes ningún árbol.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear árbol" })).toHaveAttribute("href", "/arboles/nuevo");
  });
});

const idDeArbol = (n: number) => leerArbolId(`00000000-0000-4000-8000-00000000000${n}`)!;
const arbol = (n: number, nombre: string, rol: Rol) => ({ id: idDeArbol(n), nombre, rol, creadoEn: "2026-01-01T00:00:00Z" });

describe("«Mis árboles» con árboles (RF-17)", () => {
  it("muestra cada uno en el orden recibido, con su rol y el enlace para abrirlo", () => {
    const arboles = [arbol(1, "Familia Mar", "propietario"), arbol(2, "Familia Robles", "editor"), arbol(3, "Familia Vega", "lector")];
    renderWithProviders(<MisArboles arboles={arboles} puedeCrear />);

    expect(screen.getAllByRole("listitem").map((fila) => fila.textContent)).toEqual([
      "Familia Mar · Propietario",
      "Familia Robles · Editor",
      "Familia Vega · Lector",
    ]);
    expect(screen.getByRole("link", { name: "Familia Mar" })).toHaveAttribute("href", `/arboles/${idDeArbol(1)}`);
    expect(screen.queryByText("Todavía no tienes ningún árbol.")).not.toBeInTheDocument();
  });
});

describe("«Mis árboles» al límite (RF-18)", () => {
  it("no ofrece crear otro", () => {
    renderWithProviders(<MisArboles arboles={[arbol(1, "Familia Robles", "propietario")]} puedeCrear={false} />);

    expect(screen.queryByRole("link", { name: "Crear árbol" })).not.toBeInTheDocument();
  });
});
