import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ParejaDeFicha } from "@/features/arbol/domain/parejas-de-ficha";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { Pareja, TipoDePareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { Parejas } from "@/features/arbol/presentation/Parejas";
import { idDe } from "../../../../utils/persona-id";
import { renderWithProviders } from "../../../../utils/render";
import { ARBOL, persona } from "../application/datos";

type Datos = { nacimiento?: string; defuncion?: string; tipo?: TipoDePareja; inicio?: string; fin?: string };

const fecha = (texto?: string) => (texto ?? null) as FechaParcial | null;

function parejaCon(nombre: string, datos: Datos = {}): ParejaDeFicha {
  const { tipo = "casados" } = datos;
  const pareja: Pareja = {
    id: leerParejaId(idDe(nombre))!,
    personaAId: idDe("juan"),
    personaBId: idDe(nombre),
    tipo,
    inicio: fecha(datos.inicio),
    fin: fecha(datos.fin),
  };
  return { persona: { ...persona(nombre), nacimiento: fecha(datos.nacimiento), defuncion: fecha(datos.defuncion) }, pareja };
}

vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "visita" }) }));
vi.mock("@/features/arbol/presentation/actions", () => ({ anadirParejaAction: vi.fn() }));

const pintar = (parejas: readonly ParejaDeFicha[]) =>
  renderWithProviders(<Parejas arbolId={ARBOL} persona={persona("juan")} parejas={parejas} candidatos={[]} puedeEditar={false} />);
const elementos = () => within(screen.getByRole("list", { name: "Parejas" })).getAllByRole("listitem");

describe("Parejas", () => {
  it("de cada una muestra el nombre, los años, el tipo y las fechas con su precisión, y enlaza a su ficha (RF-1)", () => {
    pintar([parejaCon("marta", { nacimiento: "1867-03", tipo: "separados", inicio: "1890-05", fin: "1900" })]);

    const [marta] = elementos();
    expect(within(marta!).getByRole("link", { name: "marta n. 1867" })).toHaveAttribute("href", `/arboles/${ARBOL}/personas/${idDe("marta")}`);
    expect(marta).toHaveTextContent("separados, inicio: mayo de 1890, fin: 1900");
  });

  it.each([
    [{ tipo: "casados" } as const, "casados"],
    [{ tipo: "pareja_de_hecho", inicio: "1890-05-12" } as const, "pareja de hecho, inicio: 12 de mayo de 1890"],
    [{ tipo: "pareja", fin: "1900" } as const, "pareja, fin: 1900"],
  ])("de la relación %j dice solo lo que consta", (datos, texto) => {
    pintar([parejaCon("eva", datos)]);

    const [eva] = elementos();
    expect(within(eva!).getByText(texto, { selector: "p" })).toBeInTheDocument();
    expect(within(eva!).getByRole("link", { name: "eva" })).toBeInTheDocument();
  });

  it("sin ninguna, lo dice (RF-4)", () => {
    pintar([]);

    expect(screen.getByText("No tiene parejas registradas.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
