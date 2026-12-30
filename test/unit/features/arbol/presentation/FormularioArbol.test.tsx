import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { crearArbolAction, renombrarArbolAction } from "@/features/arbol/presentation/actions";
import { FormularioArbol } from "@/features/arbol/presentation/FormularioArbol";
import { leerArbolId } from "@/features/arbol/domain/arbol-id";
import { trail } from "@/shared/observability/track";
import { ARBOL } from "../application/datos";
import { renderWithProviders } from "../../../../utils/render";

const router = vi.hoisted(() => ({ bfcacheId: "visita-1", push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/features/arbol/presentation/actions", () => ({ crearArbolAction: vi.fn(), renombrarArbolAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const nombre = () => screen.getByLabelText("Nombre del árbol");
const crear = () => screen.getByRole("button", { name: "Crear árbol" });

async function escribirYCrear(texto: string) {
  const vista = renderWithProviders(<FormularioArbol />);
  if (texto) await vista.user.type(nombre(), texto);
  await vista.user.click(crear());
  return vista;
}

describe("crear árbol con un nombre no válido (RF-13)", () => {
  it.each([
    ["obligatorio" as const, "   ", "El nombre del árbol es obligatorio."],
    ["demasiado_largo" as const, "a".repeat(101), "El nombre no puede superar los 100 caracteres."],
  ])("indica el error en el campo y conserva lo escrito (%s)", async (motivo, texto, mensaje) => {
    vi.mocked(crearArbolAction).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: { nombre: motivo } });

    await escribirYCrear(texto);

    expect(nombre()).toHaveAccessibleDescription(mensaje);
    expect(nombre()).toHaveValue(texto);
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("crear árbol al límite (RF-14)", () => {
  it.each([
    [1, "Ya tienes 1 árbol propio, que es el máximo por cuenta."],
    [2, "Ya tienes 2 árboles propios, que es el máximo por cuenta."],
  ])("explica el motivo con el límite vigente (%i) y ofrece ir a «Mis árboles»", async (limite, mensaje) => {
    vi.mocked(crearArbolAction).mockResolvedValue({ ok: false, motivo: "limite_de_arboles", limite });

    await escribirYCrear("Otra");

    expect(screen.getByRole("alert")).toHaveTextContent(mensaje);
    expect(screen.getByRole("link", { name: "Ir a Mis árboles" })).toHaveAttribute("href", "/arboles");
  });
});

describe("doble pulsación (RF-34)", () => {
  it("envía una sola vez e indica que está en curso, sin error del límite", async () => {
    vi.mocked(crearArbolAction).mockReturnValue(new Promise(() => {}));
    const { user } = await escribirYCrear("Familia Mar");

    await user.click(crear());

    expect(crearArbolAction).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Creando el árbol…");
    expect(crear()).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("árbol creado (RF-12)", () => {
  it("vacía el formulario, deja el rastro y vuelve a «Mis árboles»", async () => {
    vi.mocked(crearArbolAction).mockResolvedValue({ ok: true, id: leerArbolId("00000000-0000-4000-8000-000000000009")! });

    await escribirYCrear("Familia Mar");

    expect(Object.fromEntries(vi.mocked(crearArbolAction).mock.calls[0]![0])).toEqual({ nombre: "Familia Mar" });
    expect(router.push).toHaveBeenCalledWith("/arboles");
    expect(nombre()).toHaveValue("");
    expect(trail).toHaveBeenCalledWith("arbol", "Crear árbol");
  });
});

describe("fallo de red al crear", () => {
  it("lo dice, conserva lo escrito y deja volver a intentarlo", async () => {
    vi.mocked(crearArbolAction).mockRejectedValue(new TypeError("Failed to fetch"));
    const { user } = await escribirYCrear("Familia Mar");

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido confirmar la creación. Comprueba tu conexión.");
    expect(nombre()).toHaveValue("Familia Mar");
    await user.click(crear());
    expect(crearArbolAction).toHaveBeenCalledTimes(2);
  });
});

describe("crear árbol con la sesión cerrada (RF-48)", () => {
  it("avisa, conserva lo escrito y ofrece iniciar sesión en otra pestaña", async () => {
    vi.mocked(crearArbolAction).mockResolvedValue({ ok: false, motivo: "sin_sesion" });

    await escribirYCrear("Familia Mar");

    expect(screen.getByRole("alert")).toHaveTextContent("Tu sesión se ha cerrado y no se ha guardado nada.");
    expect(screen.getByRole("link", { name: "Iniciar sesión en otra pestaña" })).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: "Iniciar sesión en otra pestaña" })).toHaveAttribute("href", "/entrar");
    expect(nombre()).toHaveValue("Familia Mar");
  });
});

describe("los avisos de un intento anterior", () => {
  it("se quitan al volver a enviar", async () => {
    vi.mocked(crearArbolAction)
      .mockResolvedValueOnce({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } })
      .mockResolvedValueOnce({ ok: false, motivo: "limite_de_arboles", limite: 1 })
      .mockResolvedValueOnce({ ok: false, motivo: "sin_sesion" })
      .mockReturnValue(new Promise(() => {}));
    const { user } = await escribirYCrear("Otra");

    await user.click(crear());
    expect(nombre()).not.toHaveAccessibleDescription();
    await user.click(crear());
    expect(screen.queryByRole("link", { name: "Ir a Mis árboles" })).not.toBeInTheDocument();
    await user.click(crear());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("y tampoco vuelven en una visita nueva a la pantalla", async () => {
    vi.mocked(crearArbolAction).mockResolvedValue({ ok: false, motivo: "limite_de_arboles", limite: 1 });
    const { rerender } = await escribirYCrear("Otra");

    router.bfcacheId = "visita-2";
    rerender(<FormularioArbol />);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(nombre()).toHaveValue("");
  });
});

const ARBOL_ABIERTO = { id: ARBOL, nombre: "Familia Roblez" };
const guardar = () => screen.getByRole("button", { name: "Guardar nombre" });

async function cambiarA(texto: string) {
  const vista = renderWithProviders(<FormularioArbol arbol={ARBOL_ABIERTO} />);
  await vista.user.clear(nombre());
  if (texto) await vista.user.type(nombre(), texto);
  await vista.user.click(guardar());
  return vista;
}

describe("cambiar el nombre del árbol (RF-38)", () => {
  it("parte del nombre actual y deja volver a la lista", () => {
    renderWithProviders(<FormularioArbol arbol={ARBOL_ABIERTO} />);

    expect(screen.getByRole("heading", { level: 1, name: "Cambiar el nombre" })).toBeInTheDocument();
    expect(nombre()).toHaveValue("Familia Roblez");
    expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", `/arboles/${ARBOL}`);
  });

  it("guarda el nombre válido y vuelve al árbol, con su rastro", async () => {
    vi.mocked(renombrarArbolAction).mockResolvedValue({ ok: true });

    await cambiarA("Familia Robles");

    const [arbolId, datos] = vi.mocked(renombrarArbolAction).mock.calls[0]!;
    expect([arbolId, Object.fromEntries(datos)]).toEqual([ARBOL, { nombre: "Familia Robles" }]);
    expect(router.push).toHaveBeenCalledWith(`/arboles/${ARBOL}`);
    expect(trail).toHaveBeenCalledWith("arbol", "Renombrar árbol");
    expect(crearArbolAction).not.toHaveBeenCalled();
  });

  it("con un nombre no válido lo indica en el campo y conserva lo escrito (RF-13)", async () => {
    vi.mocked(renombrarArbolAction).mockResolvedValue({ ok: false, motivo: "datos_no_validos", errores: { nombre: "obligatorio" } });

    await cambiarA("   ");

    expect(nombre()).toHaveAccessibleDescription("El nombre del árbol es obligatorio.");
    expect(nombre()).toHaveValue("   ");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("indica que está en curso y no admite un segundo envío (RF-34)", async () => {
    vi.mocked(renombrarArbolAction).mockReturnValue(new Promise(() => {}));
    const { user } = await cambiarA("Familia Robles");

    await user.click(guardar());

    expect(renombrarArbolAction).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Guardando el nombre…");
  });

  it("si mientras tanto ha dejado de ser Propietario, lo dice y conserva lo escrito (RF-25, RF-39)", async () => {
    vi.mocked(renombrarArbolAction).mockResolvedValue({ ok: false, motivo: "sin_permiso" });

    await cambiarA("Familia Mar");

    expect(screen.getByRole("alert")).toHaveTextContent("Solo el Propietario puede cambiar el nombre del árbol.");
    expect(nombre()).toHaveValue("Familia Mar");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("con la sesión cerrada avisa y conserva lo escrito (RF-48)", async () => {
    vi.mocked(renombrarArbolAction).mockResolvedValue({ ok: false, motivo: "sin_sesion" });

    await cambiarA("Familia Mar");

    expect(screen.getByRole("link", { name: "Iniciar sesión en otra pestaña" })).toBeInTheDocument();
    expect(nombre()).toHaveValue("Familia Mar");
  });

  it("si el árbol ya no está disponible, sustituye el formulario", async () => {
    vi.mocked(renombrarArbolAction).mockResolvedValue({ ok: false, motivo: "arbol_no_disponible" });

    await cambiarA("Familia Mar");

    expect(screen.getByText("Este árbol no está disponible.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Nombre del árbol")).not.toBeInTheDocument();
  });

  it("con un fallo de red lo dice", async () => {
    vi.mocked(renombrarArbolAction).mockRejectedValue(new TypeError("Failed to fetch"));

    await cambiarA("Familia Mar");

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido confirmar el guardado. Comprueba tu conexión.");
  });
});
