import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ArbolesPage from "@/app/(privado)/arboles/page";
import NuevoArbolPage from "@/app/(privado)/arboles/nuevo/page";
import PrivadoLayout from "@/app/(privado)/layout";
import ArbolPage from "@/app/(privado)/arboles/[arbolId]/page";
import NuevaFichaPage from "@/app/(privado)/arboles/[arbolId]/personas/nueva/page";
import FichaPage from "@/app/(privado)/arboles/[arbolId]/personas/[id]/page";
import EditarFichaPage from "@/app/(privado)/arboles/[arbolId]/personas/[id]/editar/page";
import NombrePage from "@/app/(privado)/arboles/[arbolId]/nombre/page";
import EnlaceAntiguoPage from "@/app/(privado)/personas/[...ruta]/page";
import { SeccionAlta } from "@/features/arbol/presentation/SeccionAlta";
import { SeccionEdicion } from "@/features/arbol/presentation/SeccionEdicion";
import { SeccionFicha } from "@/features/arbol/presentation/SeccionFicha";
import { SeccionLista } from "@/features/arbol/presentation/SeccionLista";
import { SeccionNombre } from "@/features/arbol/presentation/SeccionNombre";
import { SeccionMisArboles } from "@/features/arbol/presentation/SeccionMisArboles";
import { renderWithProviders } from "../../utils/render";

// Son componentes de servidor, con sus propios tests: aquí solo importa dónde se montan.
vi.mock("@/features/auth/SesionAbierta", () => ({ SesionAbierta: () => <button type="button">Cerrar sesión</button> }));
vi.mock("@/features/arbol/presentation/SeccionMisArboles", () => ({ SeccionMisArboles: vi.fn() }));
vi.mock("@/features/arbol/presentation/SeccionLista", () => ({ SeccionLista: vi.fn() }));
vi.mock("@/features/arbol/presentation/SeccionAlta", () => ({ SeccionAlta: vi.fn() }));
vi.mock("@/features/arbol/presentation/SeccionFicha", () => ({ SeccionFicha: vi.fn() }));
vi.mock("@/features/arbol/presentation/SeccionNombre", () => ({ SeccionNombre: vi.fn() }));
vi.mock("@/features/arbol/presentation/SeccionEdicion", () => ({ SeccionEdicion: vi.fn() }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ bfcacheId: "visita-1", refresh: vi.fn() }),
}));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn(), canAskFeedback: () => false }));

const AVISO =
  "Versión en pruebas: en las fichas usa solo datos ficticios. Tu email se guarda para darte acceso y todavía no se pueden borrar los datos.";

const sinBuscar = { searchParams: Promise.resolve({}) };
const DE_ARBOLES = { ...sinBuscar, params: Promise.resolve({}) };

const montar = (pantalla: React.ReactNode) =>
  renderWithProviders(<PrivadoLayout params={Promise.resolve({})}>{pantalla}</PrivadoLayout>);

describe("/arboles", () => {
  beforeEach(() => {
    vi.mocked(SeccionMisArboles).mockImplementation((() => <p>los árboles</p>) as unknown as typeof SeccionMisArboles);
  });

  it("monta «Mis árboles» con el aviso y el cierre de sesión (RF-9, RF-33)", () => {
    montar(<ArbolesPage {...DE_ARBOLES} />);

    expect(screen.getByRole("heading", { level: 1, name: "Mis árboles" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("los árboles");
    expect(screen.getByRole("complementary")).toHaveTextContent(AVISO);
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
  });
});

describe("/arboles mientras carga y si falla (RF-53)", () => {
  it("indica que está cargando", async () => {
    vi.mocked(SeccionMisArboles).mockImplementation(() => {
      throw new Promise(() => {});
    });

    montar(<ArbolesPage {...DE_ARBOLES} />);

    expect(await screen.findByText("Cargando tus árboles…")).toHaveAttribute("role", "status");
  });
});

describe("/arboles si no se pueden cargar (RF-53)", () => {
  it("ofrece reintentar, sin decir que no hay árboles ni ofrecer crear uno", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(SeccionMisArboles).mockImplementation(() => {
      throw new Error("sin base de datos");
    });

    montar(<ArbolesPage {...DE_ARBOLES} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Algo ha fallado");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText(/no tienes ningún árbol/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Crear árbol" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Mis árboles" })).toBeInTheDocument();
  });
});

describe("/arboles si no se pudieron cerrar las otras sesiones (RF-26)", () => {
  const AVISO_DE_SESIONES = "No hemos podido cerrar las sesiones de otros dispositivos.";

  beforeEach(() => {
    vi.mocked(SeccionMisArboles).mockImplementation((() => <p>los árboles</p>) as unknown as typeof SeccionMisArboles);
  });

  const abrir = async (busqueda: Record<string, string | string[]>) =>
    act(async () => void montar(<ArbolesPage {...DE_ARBOLES} searchParams={Promise.resolve(busqueda)} />));

  it("lo avisa y ofrece repetir la recuperación", async () => {
    await abrir({ aviso: "sesiones" });

    expect(screen.getByRole("alert")).toHaveTextContent(AVISO_DE_SESIONES);
    expect(screen.getByRole("alert")).toHaveTextContent("Repite la recuperación para volver a intentarlo.");
    expect(screen.getByRole("link", { name: "Recuperar la contraseña" })).toHaveAttribute("href", "/recuperar-contrasena");
    expect(screen.getByRole("main")).toHaveTextContent("los árboles");
  });

  it.each<Record<string, string | string[]>>([{}, { aviso: "otro" }, { aviso: ["sesiones", "sesiones"] }])("con %j no avisa de nada", async (busqueda) => {
    await abrir(busqueda);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Recuperar la contraseña" })).not.toBeInTheDocument();
  });
});

describe("las pantallas privadas restauradas al volver atrás (RF-10)", () => {
  it("se piden de nuevo", () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    montar(<p>privado</p>);

    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));

    expect(reload).toHaveBeenCalledOnce();
  });
});

describe("/arboles/nuevo", () => {
  it("monta el formulario de crear árbol", () => {
    montar(<NuevoArbolPage />);

    expect(screen.getByRole("main")).toContainElement(screen.getByRole("heading", { level: 1, name: "Nuevo árbol" }));
    expect(screen.getByRole("complementary")).toHaveTextContent(AVISO);
  });
});

describe("las pantallas de un árbol", () => {
  const pintar = (props: object) => <p>{JSON.stringify(props)}</p>;

  beforeEach(() => {
    for (const seccion of [SeccionLista, SeccionAlta, SeccionFicha, SeccionEdicion, SeccionNombre]) {
      vi.mocked(seccion).mockImplementation(pintar as never);
    }
  });

  it.each([
    ["la lista", <ArbolPage key="a" params={Promise.resolve({ arbolId: "a1" })} {...sinBuscar} />, { arbolId: "a1" }],
    ["el cambio de nombre", <NombrePage key="m" params={Promise.resolve({ arbolId: "a1" })} {...sinBuscar} />, { arbolId: "a1" }],
    ["la ficha nueva", <NuevaFichaPage key="n" params={Promise.resolve({ arbolId: "a1" })} {...sinBuscar} />, { arbolId: "a1" }],
    ["una ficha", <FichaPage key="f" params={Promise.resolve({ arbolId: "a1", id: "p1" })} {...sinBuscar} />, { arbolId: "a1", id: "p1" }],
    ["su edición", <EditarFichaPage key="e" params={Promise.resolve({ arbolId: "a1", id: "p1" })} {...sinBuscar} />, { arbolId: "a1", id: "p1" }],
  ])("%s recibe los ids de la dirección, con el aviso y el cierre de sesión (RF-9, RF-33)", async (_pantalla, pagina, ids) => {
    await act(async () => void montar(pagina));

    expect(await screen.findByText(JSON.stringify(ids))).toBeInTheDocument();
    expect(screen.getByRole("complementary")).toHaveTextContent(AVISO);
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
  });
});

describe("un enlace de la versión anterior", () => {
  it("dice que la ficha no está disponible y lleva a «Mis árboles»", () => {
    montar(<EnlaceAntiguoPage />);

    expect(screen.getByRole("main")).toHaveTextContent("Esta ficha ya no está disponible.");
    expect(screen.getByRole("link", { name: "Volver a Mis árboles" })).toHaveAttribute("href", "/arboles");
  });
});
