import { screen, within } from "@testing-library/react";
import { use, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { Ficha as DatosDeFicha } from "@/features/arbol/domain/ficha";
import type { Persona } from "@/features/arbol/domain/persona";
import { Ficha } from "@/features/arbol/presentation/Ficha";
import { renderWithProviders } from "../../../../utils/render";
import { idDe } from "../../../../utils/persona-id";
import { ARBOL } from "../application/datos";

const refresh = vi.fn();
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), canAskFeedback: vi.fn(), askFeedback: vi.fn() }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ bfcacheId: "visita", refresh }),
}));
vi.mock("@/features/arbol/presentation/actions", () => ({ anadirProgenitorAction: vi.fn(), quitarProgenitorAction: vi.fn() }));

function persona(id: string, nombre: string, resto: { apellidos?: string; nacimiento?: string; defuncion?: string } = {}): Persona {
  const { apellidos = "", nacimiento = null, defuncion = null } = resto;
  return { id: idDe(id), nombre, apellidos, nacimiento: nacimiento as FechaParcial | null, defuncion: defuncion as FechaParcial | null };
}

const ANA = persona("ana", "Ana", { apellidos: "Robles", nacimiento: "1867-03", defuncion: "1940" });
const LUIS = persona("luis", "Luis", { apellidos: "Gil", nacimiento: "1840-03-12" });
const EVA = persona("eva", "Eva");

function pintar(cambios: Partial<DatosDeFicha> = {}, puedeEditar = true, parejas: ReactNode = <p>las parejas</p>) {
  const ficha = { persona: ANA, progenitores: [], candidatos: [EVA], puedeAnadirProgenitor: true, ...cambios };
  return renderWithProviders(<Ficha arbolId={ARBOL} ficha={ficha} puedeEditar={puedeEditar} parejas={parejas} />);
}

const dato = (termino: string) => screen.getByText(termino, { selector: "dt" }).nextElementSibling;
const progenitores = () => screen.getByRole("list", { name: "Progenitores" });

describe("Ficha", () => {
  it("muestra los datos con su precisión, los progenitores y los enlaces", () => {
    pintar({ progenitores: [LUIS] });

    expect(screen.getByRole("heading", { level: 1, name: "Ana Robles" })).toBeInTheDocument();
    expect(dato("Nombre")).toHaveTextContent("Ana");
    expect(dato("Apellidos")).toHaveTextContent("Robles");
    expect(dato("Fecha de nacimiento")).toHaveTextContent("marzo de 1867");
    expect(dato("Fecha de defunción")).toHaveTextContent("1940");
    expect(within(progenitores()).getByRole("link", { name: "Luis Gil n. 1840" })).toHaveAttribute("href", `/arboles/${ARBOL}/personas/${idDe("luis")}`);
    expect(screen.getByRole("link", { name: "Editar ficha" })).toHaveAttribute("href", `/arboles/${ARBOL}/personas/${idDe("ana")}/editar`);
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", `/arboles/${ARBOL}`);
  });

  it("sin fechas, apellidos ni progenitores no muestra datos vacíos y lo indica", () => {
    pintar({ persona: EVA });

    expect(screen.queryByText("Apellidos", { selector: "dt" })).not.toBeInTheDocument();
    expect(screen.queryByText("Fecha de nacimiento", { selector: "dt" })).not.toBeInTheDocument();
    expect(screen.getByText("Sin progenitores definidos.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Progenitores" })).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ofrece elegir progenitor entre los candidatos, en su orden y con sus años, con uno ya elegido", () => {
    pintar({ candidatos: [LUIS, EVA] });

    const selector = screen.getByRole("combobox", { name: "Progenitor" });
    expect(within(selector).getAllByRole("option").map((opcion) => opcion.textContent)).toEqual(["Luis Gil n. 1840", "Eva"]);
    expect(selector).toHaveValue(idDe("luis"));
    expect(screen.getByRole("button", { name: "Añadir progenitor" })).toBeInTheDocument();
  });

  it("con 2 progenitores no muestra la acción de añadir otro", () => {
    pintar({ progenitores: [LUIS, EVA], candidatos: [persona("juan", "Juan")], puedeAnadirProgenitor: false });

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Añadir progenitor" })).not.toBeInTheDocument();
    expect(screen.queryByText("No hay a quién elegir como progenitor.")).not.toBeInTheDocument();
  });

  it("sin nadie a quien ofrecer, lo indica en lugar del selector", () => {
    pintar({ candidatos: [] });

    expect(screen.getByText("No hay a quién elegir como progenitor.")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Añadir progenitor" })).not.toBeInTheDocument();
  });

  it("permite quitar a cada progenitor", () => {
    pintar({ progenitores: [LUIS, EVA], puedeAnadirProgenitor: false });

    expect(within(progenitores()).getByRole("button", { name: "Quitar a Luis Gil" })).toBeInTheDocument();
    expect(within(progenitores()).getByRole("button", { name: "Quitar a Eva" })).toBeInTheDocument();
  });
});

describe("Ficha para un Lector (RF-23)", () => {
  it("muestra los datos y el progenitor, sin opciones de editar, añadir ni quitar", () => {
    pintar({ progenitores: [LUIS] }, false);

    expect(dato("Nombre")).toHaveTextContent("Ana");
    expect(within(progenitores()).getByRole("link", { name: "Luis Gil n. 1840" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Editar ficha" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("sin a quién elegir, tampoco habla de añadir", () => {
    pintar({ candidatos: [] }, false);

    expect(screen.queryByText("No hay a quién elegir como progenitor.")).not.toBeInTheDocument();
  });
});

describe("Ficha, el hueco de las parejas", () => {
  const PENDIENTE = new Promise<never>(() => {});
  function Cargando(): never {
    return use(PENDIENTE);
  }

  it("va bajo su título, tras los progenitores", () => {
    pintar();

    expect(screen.getByRole("heading", { level: 2, name: "Parejas" })).toBeInTheDocument();
    expect(screen.getByText("las parejas")).toBeInTheDocument();
  });

  it("mientras se cargan lo dice, sin decir que no tiene, y el resto de la ficha se ve (RF-42)", () => {
    pintar({ progenitores: [LUIS] }, true, <Cargando />);

    expect(screen.getByText("Cargando las parejas…")).toHaveAttribute("role", "status");
    expect(screen.queryByText("No tiene parejas registradas.")).not.toBeInTheDocument();
    expect(progenitores()).toBeInTheDocument();
    expect(dato("Nombre")).toHaveTextContent("Ana");
  });

  it("si no se pueden cargar, lo dice con «Reintentar», sin ofrecer añadir, y el resto sigue a la vista (RF-43)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {}); // React registra el error capturado
    let falla = true;
    function Carga() {
      if (falla) throw new Error("fallo al leer");
      return <p>las parejas</p>;
    }
    refresh.mockImplementation(() => {
      falla = false;
    });
    const { user } = pintar({ progenitores: [LUIS] }, true, <Carga />);

    expect(screen.getByRole("alert")).toHaveTextContent("No se han podido cargar las parejas.");
    expect(screen.queryByText("No tiene parejas registradas.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pareja/i })).not.toBeInTheDocument();
    expect(progenitores()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Añadir progenitor" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByText("las parejas")).toBeInTheDocument();
  });
});
