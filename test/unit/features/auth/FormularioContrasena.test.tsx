import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { comprobarEnlaceAction, completarCuentaAction } from "@/features/auth/actions";
import { FormularioContrasena } from "@/features/auth/FormularioContrasena";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../utils/render";

const visita = vi.hoisted(() => ({ id: "visita-1" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: visita.id }) }));
vi.mock("@/features/auth/actions", () => ({ comprobarEnlaceAction: vi.fn(), completarCuentaAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const contrasena = () => screen.getByLabelText("Contraseña");
const repeticion = () => screen.getByLabelText("Repite la contraseña");
const guardar = () => screen.getByRole("button", { name: "Guardar contraseña" });
const titulo = (name: string) => screen.findByRole("heading", { level: 1, name });

beforeEach(() => {
  sessionStorage.setItem("codigo-del-enlace", "codigo-ficticio");
  vi.mocked(comprobarEnlaceAction).mockResolvedValue({ ok: true });
  vi.mocked(completarCuentaAction).mockResolvedValue({ ok: true, destino: "/arboles" });
});

async function abrir() {
  const vista = renderWithProviders(<FormularioContrasena />);
  await screen.findByLabelText("Contraseña");
  return vista;
}

async function escribirYGuardar(primera: string, segunda = primera) {
  const vista = await abrir();
  if (primera) await vista.user.type(contrasena(), primera);
  if (segunda) await vista.user.type(repeticion(), segunda);
  await vista.user.click(guardar());
  return vista;
}

describe("abrir un enlace válido (RF-49)", () => {
  it("comprueba el código apartado y muestra el formulario, sin guardar nada", async () => {
    await abrir();

    expect(comprobarEnlaceAction).toHaveBeenCalledWith("codigo-ficticio");
    expect(completarCuentaAction).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "Elige tu contraseña" })).toBeInTheDocument();
    expect(contrasena()).toHaveAttribute("type", "password");
    expect(contrasena()).toHaveAttribute("autocomplete", "new-password");
    expect(repeticion()).toHaveAttribute("type", "password");
    expect(contrasena().closest("form")).toHaveAttribute("method", "post");
  });
});

describe("un enlace que no sirve (RF-5)", () => {
  it.each([
    [false, 0],
    [true, 1],
  ])("lo dice y ofrece pedir otro (con sesión: %s)", async (conSesion, enlaces) => {
    vi.mocked(comprobarEnlaceAction).mockResolvedValue({ ok: false, motivo: "no_valido", conSesion });

    renderWithProviders(<FormularioContrasena />);

    expect(await titulo("El enlace no sirve")).toHaveFocus();
    expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute("href", "/pedir-enlace");
    expect(screen.queryAllByRole("link", { name: "Ir a Mis árboles" })).toHaveLength(enlaces);
    expect(screen.queryByLabelText("Contraseña")).not.toBeInTheDocument();
    expect(trail).toHaveBeenCalledWith("auth", "Abrir enlace");
  });
});

describe("si no se puede comprobar el enlace", () => {
  it.each([
    ["Auth no responde", () => vi.mocked(comprobarEnlaceAction).mockResolvedValueOnce({ ok: false, motivo: "sin_conexion" })],
    ["la petición no llega al servidor", () => vi.mocked(comprobarEnlaceAction).mockRejectedValueOnce(new TypeError("Failed to fetch"))],
  ])("%s: lo dice y deja reintentar", async (_caso, preparar) => {
    preparar();
    const { user } = renderWithProviders(<FormularioContrasena />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No hemos podido conectar. Comprueba tu conexión.");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByLabelText("Contraseña")).toBeInTheDocument();
    expect(comprobarEnlaceAction).toHaveBeenCalledTimes(2);
  });

  it("un fallo de red se reporta", async () => {
    const error = new TypeError("Failed to fetch");
    vi.mocked(comprobarEnlaceAction).mockRejectedValueOnce(error);

    renderWithProviders(<FormularioContrasena />);
    await screen.findByRole("alert");

    expect(reportError).toHaveBeenCalledWith(error, { feature: "auth" });
  });
});

describe("una contraseña no válida (RF-46)", () => {
  it.each([
    ["contrasena" as const, "falta" as const, "Escribe una contraseña."],
    ["contrasena" as const, "corta" as const, "La contraseña es demasiado corta: escribe al menos 8 caracteres."],
    ["contrasena" as const, "larga" as const, "La contraseña es demasiado larga. Usa 72 caracteres como máximo; las eñes, las tildes y los emojis ocupan más."],
  ])("%s %s: un solo motivo, en su campo, y los dos vacíos", async (campo, motivo, mensaje) => {
    vi.mocked(completarCuentaAction).mockResolvedValue({ ok: false, campo, motivo });

    await escribirYGuardar("robles");

    expect(completarCuentaAction).toHaveBeenCalledWith("codigo-ficticio", expect.any(FormData));
    expect(contrasena()).toHaveAccessibleDescription(expect.stringContaining(mensaje));
    expect(repeticion()).toHaveAttribute("aria-invalid", "false");
    expect(contrasena()).toHaveValue("");
    expect(repeticion()).toHaveValue("");
  });

  it("si no coinciden, el error va en la repetición", async () => {
    vi.mocked(completarCuentaAction).mockResolvedValue({ ok: false, campo: "repeticion", motivo: "no_coinciden" });

    await escribirYGuardar("robles-1867", "robles-1876");

    expect(repeticion()).toHaveAccessibleDescription("Las contraseñas no coinciden.");
    expect(contrasena()).toHaveAttribute("aria-invalid", "false");
    expect(contrasena()).toHaveValue("");
  });
});

/** jsdom no deja sustituir `location.assign`: se sustituye `location` entera. */
function espiarNavegacion() {
  const assign = vi.fn();
  vi.stubGlobal("location", { assign });
  return assign;
}

describe("una contraseña correcta (RF-4)", () => {
  it("olvida el código y carga de nuevo la aplicación en el destino", async () => {
    const assign = espiarNavegacion();

    await escribirYGuardar("robles-1867");

    expect(assign).toHaveBeenCalledWith("/arboles");
    expect(sessionStorage.getItem("codigo-del-enlace")).toBeNull();
    expect(trail).toHaveBeenCalledWith("auth", "Elegir contraseña");
  });
});

describe("mientras se guarda (RF-34)", () => {
  it("dos pulsaciones envían una sola vez y dicen que está en curso", async () => {
    vi.mocked(completarCuentaAction).mockReturnValue(new Promise(() => {}));
    const { user } = await abrir();

    await user.dblClick(guardar());

    expect(completarCuentaAction).toHaveBeenCalledOnce();
    expect(guardar()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Guardando…")).toBeInTheDocument();
  });
});

describe("si no se llega a guardar", () => {
  it("el enlace caducó entre abrir y guardar: lo dice y ofrece pedir otro", async () => {
    vi.mocked(completarCuentaAction).mockResolvedValue({ ok: false, motivo: "no_valido", conSesion: false });

    await escribirYGuardar("robles-1867");

    expect(await titulo("El enlace no sirve")).toHaveFocus();
  });

  it("falló con el enlace ya gastado: lo dice y ofrece pedir otro (P8)", async () => {
    vi.mocked(completarCuentaAction).mockResolvedValue({ ok: false, motivo: "no_guardada" });

    await escribirYGuardar("robles-1867");

    expect(await titulo("No se ha guardado la contraseña")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute("href", "/pedir-enlace");
  });

  it.each([
    ["Auth no responde", () => vi.mocked(completarCuentaAction).mockResolvedValueOnce({ ok: false, motivo: "sin_conexion" })],
    ["la petición no llega al servidor", () => vi.mocked(completarCuentaAction).mockRejectedValueOnce(new TypeError("Failed to fetch"))],
  ])("%s: lo dice, vacía los campos y deja volver a enviar", async (_caso, preparar) => {
    preparar();

    const { user } = await escribirYGuardar("robles-1867");

    expect(screen.getByRole("alert")).toHaveTextContent("No hemos podido conectar. Comprueba tu conexión.");
    expect(contrasena()).toHaveValue("");

    await user.click(guardar());

    expect(completarCuentaAction).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/No hemos podido conectar/)).not.toBeInTheDocument();
  });
});

describe("volver a la pantalla", () => {
  it("comprueba el enlace otra vez", async () => {
    const { rerender } = await abrir();
    visita.id = "visita-2";

    rerender(<FormularioContrasena />);
    await screen.findByLabelText("Contraseña");

    expect(comprobarEnlaceAction).toHaveBeenCalledTimes(2);
  });
});
