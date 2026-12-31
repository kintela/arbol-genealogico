import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pedirEnlaceAction, recuperarAction, registrarseAction } from "@/features/auth/actions";
import { FormularioEmail } from "@/features/auth/FormularioEmail";
import { trail } from "@/shared/observability/track";
import { renderWithProviders } from "../../../utils/render";

const visita = vi.hoisted(() => ({ id: "visita-1" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: visita.id }) }));
vi.mock("@/features/auth/actions", () => ({ registrarseAction: vi.fn(), pedirEnlaceAction: vi.fn(), recuperarAction: vi.fn() }));
vi.mock("@/shared/observability/track", () => ({ trail: vi.fn() }));
vi.mock("@/shared/observability/report", () => ({ reportError: vi.fn() }));

const email = () => screen.getByRole("textbox", { name: "Email" });
const registrarme = () => screen.getByRole("button", { name: "Registrarme" });

beforeEach(() => {
  vi.mocked(registrarseAction).mockResolvedValue({ ok: true });
  vi.mocked(pedirEnlaceAction).mockResolvedValue({ ok: true });
  vi.mocked(recuperarAction).mockResolvedValue({ ok: true });
});

describe("registrarse", () => {
  it("dos pulsaciones seguidas envían una sola vez y dicen que está en curso", async () => {
    vi.mocked(registrarseAction).mockReturnValue(new Promise(() => {}));
    const { user } = renderWithProviders(<FormularioEmail peticion="registro" />);

    await user.type(email(), "eva@example.com");
    await user.dblClick(registrarme());

    expect(registrarseAction).toHaveBeenCalledOnce();
    expect(registrarme()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Enviando…");
  });
});

describe("un email que no sirve (RF-2)", () => {
  it.each([
    ["no_valido" as const, "El email no tiene un formato válido."],
    ["falta" as const, "Escribe tu email."],
  ])("indica en el campo el motivo «%s» y conserva lo escrito", async (motivo, mensaje) => {
    vi.mocked(registrarseAction).mockResolvedValue({ ok: false, motivo });
    const { user } = renderWithProviders(<FormularioEmail peticion="registro" />);

    await user.type(email(), "eva@");
    await user.click(registrarme());

    expect(email()).toHaveAccessibleDescription(mensaje);
    expect(email()).toHaveValue("eva@");
  });
});

describe("sin conexión", () => {
  it.each([
    ["Auth no responde", () => vi.mocked(registrarseAction).mockResolvedValueOnce({ ok: false, motivo: "sin_conexion" })],
    ["la petición no llega al servidor", () => vi.mocked(registrarseAction).mockRejectedValueOnce(new TypeError("Failed to fetch"))],
  ])("%s: lo dice, conserva el email y deja reintentar", async (_caso, preparar) => {
    preparar();
    const { user } = renderWithProviders(<FormularioEmail peticion="registro" />);
    await user.type(email(), "eva@example.com");
    await user.click(registrarme());

    expect(screen.getByRole("alert")).toHaveTextContent("No hemos podido conectar. Comprueba tu conexión.");
    expect(email()).toHaveValue("eva@example.com");

    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(registrarseAction).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/No hemos podido conectar/)).not.toBeInTheDocument();
  });
});

async function enviarEmail(peticion: "registro" | "reenvio" | "recuperacion", boton: string) {
  const vista = renderWithProviders(<FormularioEmail peticion={peticion} />);
  await vista.user.type(email(), "eva@example.com");
  await vista.user.click(screen.getByRole("button", { name: boton }));
  return vista;
}

describe("«Revisa tu correo» (RF-1 y RF-35)", () => {
  it("tras registrarse dice qué hacer si no llega y si ya se tiene cuenta", async () => {
    await enviarEmail("registro", "Registrarme");

    expect(screen.getByRole("heading", { level: 1, name: "Revisa tu correo" })).toHaveFocus();
    expect(screen.getByText(/si no llega en unos minutos/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute("href", "/pedir-enlace");
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/entrar");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});

describe("pedir otro enlace", () => {
  it("usa su propia acción, y desde «Revisa tu correo» se puede volver a pedir", async () => {
    const { user } = await enviarEmail("reenvio", "Enviarme el enlace");
    expect(pedirEnlaceAction).toHaveBeenCalledOnce();
    expect(registrarseAction).not.toHaveBeenCalled();
    expect(trail).toHaveBeenCalledWith("auth", "Pedir enlace");

    await user.click(screen.getByRole("button", { name: "Pedir otro enlace" }));

    expect(screen.getByRole("heading", { level: 1, name: "Pedir otro enlace" })).toBeInTheDocument();
    expect(email()).toHaveValue("");
  });

  it("registrarse tiene su título, el acceso a iniciar sesión y deja su paso en el recorrido", async () => {
    const { user } = renderWithProviders(<FormularioEmail peticion="registro" />);
    expect(screen.getByRole("heading", { level: 1, name: "Crear una cuenta" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/entrar");

    await user.type(email(), "eva@example.com");
    await user.click(registrarme());

    expect(trail).toHaveBeenCalledWith("auth", "Registrarse");
  });
});

describe("recuperar la contraseña (003/RF-2)", () => {
  it("usa su propia acción y «Revisa tu correo» dice que solo llega si hay cuenta", async () => {
    await enviarEmail("recuperacion", "Enviarme el enlace");

    expect(recuperarAction).toHaveBeenCalledOnce();
    expect(pedirEnlaceAction).not.toHaveBeenCalled();
    expect(trail).toHaveBeenCalledWith("auth", "Recuperar contraseña");
    expect(screen.getByRole("heading", { level: 1, name: "Revisa tu correo" })).toHaveFocus();
    expect(screen.getByText("El enlace solo llega si ese email tiene cuenta. Si no llega en unos minutos, puedes pedir otro.")).toBeInTheDocument();
    expect(screen.queryByText(/no recibirás nada/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/entrar");
  });

  it("desde «Revisa tu correo» se vuelve a este formulario (003/RF-13)", async () => {
    const { user } = await enviarEmail("recuperacion", "Enviarme el enlace");

    await user.click(screen.getByRole("button", { name: "Pedir otro enlace" }));

    expect(screen.getByRole("heading", { level: 1, name: "Recuperar la contraseña" })).toBeInTheDocument();
    expect(screen.getByText(/¿Recuerdas tu contraseña\?/)).toBeInTheDocument();
    expect(email()).toHaveValue("");
  });

  async function escribir(valor: string) {
    const vista = renderWithProviders(<FormularioEmail peticion="recuperacion" />);
    await vista.user.type(email(), valor);
    return { ...vista, enviar: screen.getByRole("button", { name: "Enviarme el enlace" }) };
  }

  it.each([
    ["no_valido" as const, "ana@", "El email no tiene un formato válido."],
    ["falta" as const, "   ", "Escribe tu email."],
  ])("un email que no sirve (%s) lo dice en el campo y conserva lo escrito (003/RF-5)", async (motivo, valor, mensaje) => {
    vi.mocked(recuperarAction).mockResolvedValue({ ok: false, motivo });
    const { user, enviar } = await escribir(valor);

    await user.click(enviar);

    expect(email()).toHaveAccessibleDescription(mensaje);
    expect(screen.queryByRole("heading", { name: "Revisa tu correo" })).not.toBeInTheDocument();
    // Un `input type="email"` descarta los espacios de los extremos.
    expect(email()).toHaveValue(valor.trim());
  });

  it("sin conexión lo dice, conserva el email y deja reintentar (003/RF-21)", async () => {
    vi.mocked(recuperarAction).mockResolvedValueOnce({ ok: false, motivo: "sin_conexion" });
    const { user, enviar } = await escribir("ana@example.com");

    await user.click(enviar);

    expect(screen.getByRole("alert")).toHaveTextContent("No hemos podido conectar. Comprueba tu conexión.");
    expect(email()).toHaveValue("ana@example.com");

    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(recuperarAction).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("heading", { level: 1, name: "Revisa tu correo" })).toBeInTheDocument();
  });

  it("dos pulsaciones seguidas piden el enlace una sola vez (003/RF-17)", async () => {
    vi.mocked(recuperarAction).mockReturnValue(new Promise(() => {}));
    const { user, enviar } = await escribir("ana@example.com");

    await user.dblClick(enviar);

    expect(recuperarAction).toHaveBeenCalledOnce();
    expect(enviar).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Enviando…");
  });
});

describe("volver a la pantalla", () => {
  it("empieza de cero: sin «Revisa tu correo» de la visita anterior", async () => {
    const { rerender } = await enviarEmail("registro", "Registrarme");
    visita.id = "visita-2";

    rerender(<FormularioEmail peticion="registro" />);

    expect(email()).toHaveValue("");
  });
});
