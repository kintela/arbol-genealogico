import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { iniciarSesionAction } from "@/features/auth/actions";
import { FormularioEntrar } from "@/features/auth/FormularioEntrar";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../utils/render";

const visita = vi.hoisted(() => ({ id: "visita-1" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: visita.id }) }));
vi.mock("@/features/auth/actions", () => ({ iniciarSesionAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const email = () => screen.getByLabelText("Email");
const contrasena = () => screen.getByLabelText("Contraseña");
const entrar = () => screen.getByRole("button", { name: "Entrar" });

/** jsdom no deja sustituir `location.assign`: se sustituye `location` entera. */
function espiarNavegacion(search = "") {
  const assign = vi.fn();
  vi.stubGlobal("location", { assign, search });
  return assign;
}

beforeEach(() => {
  vi.mocked(iniciarSesionAction).mockResolvedValue({ ok: true, destino: "/arboles" });
});

async function escribirYEntrar() {
  const vista = renderWithProviders(<FormularioEntrar />);
  await vista.user.type(email(), "ana@example.com");
  await vista.user.type(contrasena(), "robles-1867");
  await vista.user.click(entrar());
  return vista;
}

const enviado = () => Object.fromEntries(vi.mocked(iniciarSesionAction).mock.calls[0]![1]);

describe("el formulario de inicio de sesión", () => {
  it("pide email y contraseña, y ofrece pedir otro enlace a todos (RF-8)", () => {
    renderWithProviders(<FormularioEntrar />);

    expect(screen.getByRole("heading", { level: 1, name: "Iniciar sesión" })).toBeInTheDocument();
    expect(email()).toHaveAttribute("autocomplete", "email");
    expect(contrasena()).toHaveAttribute("type", "password");
    expect(contrasena()).toHaveAttribute("autocomplete", "current-password");
    expect(email().closest("form")).toHaveAttribute("method", "post");
    expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute("href", "/pedir-enlace");
    expect(screen.getByRole("link", { name: "Crear una cuenta" })).toHaveAttribute("href", "/registro");
  });
});

describe("recuperar la contraseña (003/RF-1)", () => {
  it("se ofrece a todos, aparte de pedir otro enlace de registro", () => {
    renderWithProviders(<FormularioEntrar />);

    expect(screen.getByRole("link", { name: "Recuperar la contraseña" })).toHaveAttribute("href", "/recuperar-contrasena");
    expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute("href", "/pedir-enlace");
  });
});

describe("campos vacíos o mal escritos (RF-50)", () => {
  it.each([
    ["falta" as const, "Escribe tu email."],
    ["no_valido" as const, "El email no tiene un formato válido."],
  ])("indica el motivo en cada campo (email %s)", async (motivo, mensaje) => {
    vi.mocked(iniciarSesionAction).mockResolvedValue({ ok: false, motivo: "campos", email: motivo, contrasena: "falta" });
    const { user } = renderWithProviders(<FormularioEntrar />);

    await user.click(entrar());

    expect(email()).toHaveAccessibleDescription(mensaje);
    expect(contrasena()).toHaveAccessibleDescription("Escribe tu contraseña.");
  });
});

describe("entrar (RF-6)", () => {
  it("envía los datos y la pantalla pedida, y carga de nuevo la aplicación en el destino", async () => {
    const assign = espiarNavegacion("?volver=%2Farboles%2Fa1");
    vi.mocked(iniciarSesionAction).mockResolvedValue({ ok: true, destino: "/arboles/a1" });

    await escribirYEntrar();

    expect(iniciarSesionAction).toHaveBeenCalledWith("/arboles/a1", expect.any(FormData));
    expect(enviado()).toEqual({ email: "ana@example.com", contrasena: "robles-1867" });
    expect(assign).toHaveBeenCalledWith("/arboles/a1");
    expect(trail).toHaveBeenCalledWith("auth", "Iniciar sesión");
  });
});

describe("si no se inicia la sesión (RF-7)", () => {
  it.each([
    ["las credenciales no valen", () => vi.mocked(iniciarSesionAction).mockResolvedValue({ ok: false, motivo: "credenciales" }), "El email o la contraseña no son correctos."],
    ["hay demasiados intentos", () => vi.mocked(iniciarSesionAction).mockResolvedValue({ ok: false, motivo: "limite" }), "Demasiados intentos. Espera unos minutos y vuelve a probar."],
    ["Auth no responde", () => vi.mocked(iniciarSesionAction).mockResolvedValue({ ok: false, motivo: "sin_conexion" }), "No hemos podido conectar. Comprueba tu conexión."],
    ["la petición no llega al servidor", () => vi.mocked(iniciarSesionAction).mockRejectedValue(new TypeError("Failed to fetch")), "No hemos podido conectar. Comprueba tu conexión."],
  ])("si %s: lo dice, conserva el email y no la contraseña", async (_caso, preparar, mensaje) => {
    preparar();

    const { user } = await escribirYEntrar();

    expect(screen.getByRole("alert")).toHaveTextContent(mensaje);
    expect(email()).toHaveValue("ana@example.com");
    expect(contrasena()).toHaveValue("");

    await user.click(entrar());

    expect(iniciarSesionAction).toHaveBeenCalledTimes(2);
  });
});

describe("mientras se entra (RF-34)", () => {
  it("dos pulsaciones envían una sola vez y dicen que está en curso", async () => {
    vi.mocked(iniciarSesionAction).mockReturnValue(new Promise(() => {}));
    const { user } = renderWithProviders(<FormularioEntrar />);

    await user.dblClick(entrar());

    expect(iniciarSesionAction).toHaveBeenCalledOnce();
    expect(entrar()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Entrando…")).toBeInTheDocument();
  });
});

describe("volver a la pantalla", () => {
  it("empieza de cero", async () => {
    const { user, rerender } = renderWithProviders(<FormularioEntrar />);
    await user.type(email(), "ana@example.com");
    visita.id = "visita-2";

    rerender(<FormularioEntrar />);

    expect(email()).toHaveValue("");
  });
});
