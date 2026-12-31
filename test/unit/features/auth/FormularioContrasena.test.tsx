import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { comprobarEnlaceAction, elegirContrasenaAction } from "@/features/auth/actions";
import { FormularioContrasena } from "@/features/auth/FormularioContrasena";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../utils/render";

const visita = vi.hoisted(() => ({ id: "visita-1" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: visita.id }) }));
vi.mock("@/features/auth/actions", () => ({ comprobarEnlaceAction: vi.fn(), elegirContrasenaAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const contrasena = () => screen.getByLabelText("Contraseña");
const repeticion = () => screen.getByLabelText("Repite la contraseña");
const guardar = () => screen.getByRole("button", { name: "Guardar contraseña" });
const titulo = (name: string) => screen.findByRole("heading", { level: 1, name });

beforeEach(() => {
  sessionStorage.setItem("codigo-del-enlace", "codigo-ficticio");
  vi.mocked(comprobarEnlaceAction).mockResolvedValue({ ok: true, tipo: "registro" });
  vi.mocked(elegirContrasenaAction).mockResolvedValue({ ok: true, destino: "/arboles" });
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
    expect(elegirContrasenaAction).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "Elige tu contraseña" })).toBeInTheDocument();
    expect(contrasena()).toHaveAttribute("type", "password");
    expect(contrasena()).toHaveAttribute("autocomplete", "new-password");
    expect(repeticion()).toHaveAttribute("type", "password");
    expect(contrasena().closest("form")).toHaveAttribute("method", "post");
  });
});

const abrirRecuperacion = () => vi.mocked(comprobarEnlaceAction).mockResolvedValue({ ok: true, tipo: "recuperacion" });

describe("abrir un enlace de recuperación (003/RF-8)", () => {
  it("muestra el formulario con el título de la contraseña nueva", async () => {
    abrirRecuperacion();

    await abrir();

    expect(screen.getByRole("heading", { level: 1, name: "Elige una contraseña nueva" })).toBeInTheDocument();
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
    expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute("href", "/recuperar-contrasena");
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
    vi.mocked(elegirContrasenaAction).mockResolvedValue({ ok: false, campo, motivo });

    await escribirYGuardar("robles");

    expect(elegirContrasenaAction).toHaveBeenCalledWith("codigo-ficticio", expect.any(FormData));
    expect(contrasena()).toHaveAccessibleDescription(expect.stringContaining(mensaje));
    expect(repeticion()).toHaveAttribute("aria-invalid", "false");
    expect(contrasena()).toHaveValue("");
    expect(repeticion()).toHaveValue("");
  });

  it("si no coinciden, el error va en la repetición", async () => {
    vi.mocked(elegirContrasenaAction).mockResolvedValue({ ok: false, campo: "repeticion", motivo: "no_coinciden" });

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

describe("el paso que queda anotado al guardar una contraseña nueva (plan 003, 3c)", () => {
  it("es «Elegir contraseña nueva»", async () => {
    abrirRecuperacion();
    espiarNavegacion();

    await escribirYGuardar("encina-1901");

    expect(trail).toHaveBeenCalledWith("auth", "Elegir contraseña nueva");
  });
});

describe("mientras se guarda (RF-34)", () => {
  it("dos pulsaciones envían una sola vez y dicen que está en curso", async () => {
    vi.mocked(elegirContrasenaAction).mockReturnValue(new Promise(() => {}));
    const { user } = await abrir();

    await user.dblClick(guardar());

    expect(elegirContrasenaAction).toHaveBeenCalledOnce();
    expect(guardar()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Guardando…")).toBeInTheDocument();
  });
});

describe("guardada, mientras carga la página siguiente (003/RF-17)", () => {
  it("pulsar otra vez no envía nada y sigue en curso", async () => {
    espiarNavegacion();
    const { user } = await escribirYGuardar("robles-1867");

    await user.click(guardar());

    expect(elegirContrasenaAction).toHaveBeenCalledOnce();
    expect(guardar()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Guardando…")).toBeInTheDocument();
  });
});

describe("si no se llega a guardar", () => {
  it("el enlace caducó entre abrir y guardar: lo dice y ofrece pedir otro", async () => {
    vi.mocked(elegirContrasenaAction).mockResolvedValue({ ok: false, motivo: "no_valido", conSesion: false });

    await escribirYGuardar("robles-1867");

    expect(await titulo("El enlace no sirve")).toHaveFocus();
  });

  it("falló con el enlace ya gastado: lo dice y ofrece pedir otro (P8)", async () => {
    vi.mocked(elegirContrasenaAction).mockResolvedValue({ ok: false, motivo: "no_guardada" });

    await escribirYGuardar("robles-1867");

    expect(await titulo("No se ha guardado la contraseña")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute("href", "/recuperar-contrasena");
  });

  it.each([
    ["Auth no responde", () => vi.mocked(elegirContrasenaAction).mockResolvedValueOnce({ ok: false, motivo: "sin_conexion" })],
    ["la petición no llega al servidor", () => vi.mocked(elegirContrasenaAction).mockRejectedValueOnce(new TypeError("Failed to fetch"))],
  ])("%s: lo dice, vacía los campos y deja volver a enviar", async (_caso, preparar) => {
    preparar();

    const { user } = await escribirYGuardar("robles-1867");

    expect(screen.getByRole("alert")).toHaveTextContent("No hemos podido conectar. Comprueba tu conexión.");
    expect(contrasena()).toHaveValue("");

    await user.click(guardar());

    expect(elegirContrasenaAction).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/No hemos podido conectar/)).not.toBeInTheDocument();
  });
});

// Solo pasa si no se pudo saber el tipo del enlace: un registro conserva sus mensajes.
describe("en el registro, los mensajes de antes", () => {
  it.each(["limite", "fallo", "sin_confirmar"] as const)("con «%s» deja el formulario, sin ofrecer otro enlace", async (motivo) => {
    vi.mocked(elegirContrasenaAction).mockResolvedValue({ ok: false, motivo });

    await escribirYGuardar("robles-1867");

    expect(screen.getByRole("alert")).toHaveTextContent("No hemos podido conectar. Comprueba tu conexión.");
    expect(contrasena()).toHaveValue("");
    expect(screen.queryByRole("link", { name: "Pedir otro enlace" })).not.toBeInTheDocument();
  });
});

const ESPERA = "Demasiados intentos. Espera unos minutos y vuelve a probar.";

describe("demasiados intentos (003/RF-24)", () => {
  it("al abrir: pide esperar, sin decir que el enlace no sirva, y deja reintentar", async () => {
    vi.mocked(comprobarEnlaceAction).mockResolvedValueOnce({ ok: false, motivo: "limite" });
    const { user } = renderWithProviders(<FormularioContrasena />);

    expect(await screen.findByRole("alert")).toHaveTextContent(ESPERA);
    expect(screen.queryByText("El enlace no sirve")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByLabelText("Contraseña")).toBeInTheDocument();
  });

  it("al guardar un enlace de recuperación: pide esperar y deja reintentar en el mismo formulario", async () => {
    abrirRecuperacion();
    vi.mocked(elegirContrasenaAction).mockResolvedValueOnce({ ok: false, motivo: "limite" });
    const assign = espiarNavegacion();
    const { user } = await escribirYGuardar("encina-1901");

    expect(screen.getByRole("alert")).toHaveTextContent(ESPERA);
    expect(contrasena()).toHaveValue("");
    expect(screen.queryByRole("link", { name: "Pedir otro enlace" })).not.toBeInTheDocument();
    await user.click(guardar());

    expect(assign).toHaveBeenCalledWith("/arboles");
  });
});

describe("fallo sin haber gastado el enlace (003/RF-14)", () => {
  it("dice que no se ha guardado y deja reintentar, sin ofrecer otro enlace", async () => {
    abrirRecuperacion();
    vi.mocked(elegirContrasenaAction).mockResolvedValue({ ok: false, motivo: "fallo" });

    const { user } = await escribirYGuardar("encina-1901");

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido guardar la contraseña. La de antes sigue igual. Vuelve a intentarlo.");
    expect(screen.queryByRole("link", { name: "Pedir otro enlace" })).not.toBeInTheDocument();
    await user.click(guardar());
    expect(elegirContrasenaAction).toHaveBeenCalledTimes(2);
  });
});

describe("sin respuesta al guardar (003/RF-23)", () => {
  it.each([
    ["no contesta el servicio", () => vi.mocked(elegirContrasenaAction).mockResolvedValueOnce({ ok: false, motivo: "sin_confirmar" })],
    ["la petición no llega al servidor", () => vi.mocked(elegirContrasenaAction).mockRejectedValueOnce(new TypeError("Failed to fetch"))],
  ])("%s: no afirma nada y ofrece reintentar, iniciar sesión y pedir otro enlace", async (_caso, preparar) => {
    abrirRecuperacion();
    preparar();

    const { user } = await escribirYGuardar("encina-1901");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No hemos podido confirmar si la contraseña ha cambiado. Vuelve a intentarlo o prueba a iniciar sesión con la nueva.",
    );
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/entrar");
    expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute("href", "/recuperar-contrasena");
    await user.click(guardar());
    expect(elegirContrasenaAction).toHaveBeenCalledTimes(2);
  });
});

const sinSesion = (conSesion: boolean, sinCerrar = false) => {
  abrirRecuperacion();
  vi.mocked(elegirContrasenaAction).mockResolvedValue({ ok: false, motivo: "sin_sesion", conSesion, sinCerrar });
};

describe("la contraseña ha cambiado pero no se inicia la sesión (003/RF-25)", () => {
  it("lo dice, olvida el código y ofrece iniciar sesión", async () => {
    sinSesion(false);

    await escribirYGuardar("encina-1901");

    expect(await titulo("Contraseña cambiada")).toHaveFocus();
    expect(screen.getByText("Ya puedes iniciar sesión con tu contraseña nueva.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/entrar");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(sessionStorage.getItem("codigo-del-enlace")).toBeNull();
  });

  it("con otra sesión abierta: dice que antes hay que cerrarla y no manda a iniciar sesión", async () => {
    sinSesion(true);

    await escribirYGuardar("encina-1901");

    expect(await titulo("Contraseña cambiada")).toBeInTheDocument();
    expect(screen.getByText(/sesión de otra cuenta/)).toHaveTextContent(
      "En este navegador hay abierta una sesión de otra cuenta, que no ha cambiado. Ciérrala con «Cerrar sesión» antes de iniciar sesión con tu contraseña nueva.",
    );
    expect(screen.queryByRole("link", { name: "Iniciar sesión" })).not.toBeInTheDocument();
  });

  it.each([false, true])("si además no se cerraron las otras sesiones, incluye el aviso (con otra sesión: %s)", async (conSesion) => {
    sinSesion(conSesion, true);

    await escribirYGuardar("encina-1901");

    expect(await screen.findByRole("alert")).toHaveTextContent("No hemos podido cerrar las sesiones de otros dispositivos.");
    expect(screen.getByRole("link", { name: "Recuperar la contraseña" })).toHaveAttribute("href", "/recuperar-contrasena");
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
