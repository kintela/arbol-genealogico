import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CuentaLayout from "@/app/(cuenta)/layout";
import PrivadoLayout from "@/app/(privado)/layout";
import ElegirContrasenaPage from "@/app/(cuenta)/elegir-contrasena/page";
import EntrarPage from "@/app/(cuenta)/entrar/page";
import PedirEnlacePage from "@/app/(cuenta)/pedir-enlace/page";
import RecuperarContrasenaPage from "@/app/(cuenta)/recuperar-contrasena/page";
import RegistroPage from "@/app/(cuenta)/registro/page";
import { renderWithProviders } from "../../utils/render";

// Es un componente de servidor, con su propio test: aquí solo importa dónde se monta.
vi.mock("@/features/auth/SesionAbierta", () => ({ SesionAbierta: () => <button type="button">Cerrar sesión</button> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: "visita-1" }) }));
vi.mock("@/features/auth/actions", () => ({
  registrarseAction: vi.fn(),
  pedirEnlaceAction: vi.fn(),
  recuperarAction: vi.fn(),
  comprobarEnlaceAction: vi.fn(async () => ({ ok: true, tipo: "registro" })),
}));

const AVISO =
  "Versión en pruebas: en las fichas usa solo datos ficticios. Tu email se guarda para darte acceso y todavía no se pueden borrar los datos.";

describe("pantallas de la cuenta", () => {
  it("/elegir-contrasena monta su formulario, con el aviso", async () => {
    renderWithProviders(
      <CuentaLayout params={Promise.resolve({})}>
        <ElegirContrasenaPage />
      </CuentaLayout>,
    );

    const titulo = await screen.findByRole("heading", { level: 1, name: "Elige tu contraseña" });
    expect(screen.getByRole("main")).toContainElement(titulo);
    expect(screen.getByRole("complementary")).toHaveTextContent(AVISO);
  });

  it.each([
    ["entrar", EntrarPage, "Iniciar sesión"],
    ["registro", RegistroPage, "Crear una cuenta"],
    ["pedir-enlace", PedirEnlacePage, "Pedir otro enlace"],
    ["recuperar-contrasena", RecuperarContrasenaPage, "Recuperar la contraseña"],
  ])("/%s monta su formulario, con el aviso de la versión en pruebas", (_ruta, Page, titulo) => {
    renderWithProviders(
      <CuentaLayout params={Promise.resolve({})}>
        <Page />
      </CuentaLayout>,
    );

    expect(screen.getByRole("main")).toContainElement(screen.getByRole("heading", { level: 1, name: titulo }));
    expect(screen.getByRole("complementary")).toHaveTextContent(AVISO);
  });
});

describe("cerrar sesión en todas las pantallas (RF-9)", () => {
  it.each([
    ["las de la cuenta", CuentaLayout],
    ["las de «Mis árboles» y los árboles", PrivadoLayout],
  ])("%s la ofrecen", (_pantallas, Layout) => {
    renderWithProviders(
      <Layout params={Promise.resolve({})}>
        <main />
      </Layout>,
    );

    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
  });
});
