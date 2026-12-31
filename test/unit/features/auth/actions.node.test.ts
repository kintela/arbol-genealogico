import { describe, expect, it, vi } from "vitest";
import { comprobarEnlaceAction, cerrarSesionAction, elegirContrasenaAction, iniciarSesionAction, pedirEnlaceAction, recuperarAction, registrarseAction } from "@/features/auth/actions";
import { completarCuenta, comprobarEnlace, mirarEnlace, pedirEnlace } from "@/features/auth/enlace";
import { cambiarContrasena } from "@/features/auth/recuperacion";
import { cerrarSesion, iniciarSesion } from "@/features/auth/sesion";

vi.mock("@/features/auth/enlace", () => ({ pedirEnlace: vi.fn(), comprobarEnlace: vi.fn(), completarCuenta: vi.fn(), mirarEnlace: vi.fn() }));
vi.mock("@/features/auth/recuperacion", () => ({ cambiarContrasena: vi.fn() }));
vi.mock("@/features/auth/sesion", () => ({ iniciarSesion: vi.fn(), cerrarSesion: vi.fn() }));

function formulario(email: string): FormData {
  const datos = new FormData();
  datos.set("email", email);
  return datos;
}

describe("registrarseAction", () => {
  it.each([
    ["eva@", "no_valido"],
    ["", "falta"],
    ["   ", "falta"],
  ])("con «%s» indica el motivo y no llama a nada", async (email, motivo) => {
    expect(await registrarseAction(formulario(email))).toEqual({ ok: false, motivo });
    expect(pedirEnlace).not.toHaveBeenCalled();
  });
});

describe("recuperarAction (RF-5)", () => {
  it.each([
    ["ana@", "no_valido"],
    ["", "falta"],
    ["   ", "falta"],
  ])("con «%s» indica el motivo y no llama a nada", async (email, motivo) => {
    expect(await recuperarAction(formulario(email))).toEqual({ ok: false, motivo });
    expect(pedirEnlace).not.toHaveBeenCalled();
  });
});

describe("las acciones con un email válido", () => {
  it.each([
    ["registrarseAction", registrarseAction, "registro"],
    ["pedirEnlaceAction", pedirEnlaceAction, "reenvio"],
    ["recuperarAction", recuperarAction, "recuperacion"],
  ])("%s pide el enlace con el email normalizado", async (_nombre, accion, peticion) => {
    vi.mocked(pedirEnlace).mockResolvedValue({ ok: true });

    expect(await accion(formulario(" Eva@Example.com "))).toEqual({ ok: true });
    expect(pedirEnlace).toHaveBeenCalledWith("eva@example.com", peticion);
  });
});

function contrasenas(contrasena: string, repeticion = contrasena): FormData {
  const datos = new FormData();
  datos.set("contrasena", contrasena);
  datos.set("repeticion", repeticion);
  return datos;
}

describe("comprobarEnlaceAction", () => {
  it.each([
    ["codigo-ficticio", "codigo-ficticio"],
    [{ otra: "cosa" }, ""],
  ])("comprueba el código %j como texto", async (recibido, codigo) => {
    vi.mocked(comprobarEnlace).mockResolvedValue({ ok: true, tipo: "registro" });

    expect(await comprobarEnlaceAction(recibido)).toEqual({ ok: true, tipo: "registro" });
    expect(comprobarEnlace).toHaveBeenCalledWith(codigo);
  });
});

describe("elegirContrasenaAction (RF-10, RF-46)", () => {
  it.each([
    [contrasenas("robles"), "contrasena", "corta"],
    [contrasenas(""), "contrasena", "falta"],
    [contrasenas("robles-1867", "robles-1876"), "repeticion", "no_coinciden"],
  ])("una contraseña no válida no llega a gastar el enlace (%#)", async (datos, campo, motivo) => {
    expect(await elegirContrasenaAction("codigo-ficticio", datos)).toEqual({ ok: false, campo, motivo });
    expect(mirarEnlace).not.toHaveBeenCalled();
    expect(completarCuenta).not.toHaveBeenCalled();
    expect(cambiarContrasena).not.toHaveBeenCalled();
  });

  it("con una válida y un enlace de registro completa la cuenta, sin recortarla", async () => {
    const mirada = { tipo: "registro" as const, error: null, status: 200 };
    vi.mocked(mirarEnlace).mockResolvedValue(mirada);
    vi.mocked(completarCuenta).mockResolvedValue({ ok: true, destino: "/arboles" });

    expect(await elegirContrasenaAction("codigo-ficticio", contrasenas(" robles-1867 "))).toEqual({ ok: true, destino: "/arboles" });
    expect(completarCuenta).toHaveBeenCalledWith({ codigo: "codigo-ficticio", contrasena: " robles-1867 " }, mirada);
    expect(mirarEnlace).toHaveBeenCalledWith("codigo-ficticio");
    expect(cambiarContrasena).not.toHaveBeenCalled();
  });

  it("si el enlace no es de registro, cambia la contraseña", async () => {
    const mirada = { tipo: "recuperacion" as const, error: null, status: 200 };
    vi.mocked(mirarEnlace).mockResolvedValue(mirada);
    vi.mocked(cambiarContrasena).mockResolvedValue({ ok: true, destino: "/arboles" });

    expect(await elegirContrasenaAction("codigo-ficticio", contrasenas(" encina-1901 "))).toEqual({ ok: true, destino: "/arboles" });
    expect(cambiarContrasena).toHaveBeenCalledWith({ codigo: "codigo-ficticio", contrasena: " encina-1901 " }, mirada);
    expect(completarCuenta).not.toHaveBeenCalled();
  });
});

function credenciales(email: string, contrasena: string): FormData {
  const datos = formulario(email);
  datos.set("contrasena", contrasena);
  return datos;
}

describe("iniciarSesionAction (RF-50)", () => {
  it.each([
    ["", "", { email: "falta", contrasena: "falta" }],
    ["ana@", "robles-1867", { email: "no_valido" }],
    ["ana@example.com", "", { contrasena: "falta" }],
  ])("con «%s» y «%s» indica cada campo, sin comprobar las credenciales", async (email, contrasena, errores) => {
    expect(await iniciarSesionAction("", credenciales(email, contrasena))).toEqual({ ok: false, motivo: "campos", ...errores });
    expect(iniciarSesion).not.toHaveBeenCalled();
  });
});

describe("iniciarSesionAction con los dos datos (RF-6)", () => {
  it.each([
    ["/arboles/a1?orden=nombre", "/arboles/a1?orden=nombre"],
    ["", "/arboles"],
    ["https://otro.example/arboles", "/arboles"],
  ])("desde «%s» vuelve a %s", async (volver, destino) => {
    vi.mocked(iniciarSesion).mockResolvedValue({ ok: true });

    expect(await iniciarSesionAction(volver, credenciales(" Ana@Example.com ", " robles-1867 "))).toEqual({ ok: true, destino });
    expect(iniciarSesion).toHaveBeenCalledWith("ana@example.com", " robles-1867 ");
  });

  it("si no inicia la sesión, devuelve el motivo", async () => {
    vi.mocked(iniciarSesion).mockResolvedValue({ ok: false, motivo: "credenciales" });

    expect(await iniciarSesionAction("", credenciales("ana@example.com", "otra"))).toEqual({ ok: false, motivo: "credenciales" });
  });
});

describe("cerrarSesionAction (RF-51)", () => {
  it.each([
    [true, { ok: true, destino: "/entrar" }],
    [false, { ok: false }],
  ])("si se ha podido cerrar (%s), dice a dónde ir", async (ok, respuesta) => {
    vi.mocked(cerrarSesion).mockResolvedValue({ ok });

    expect(await cerrarSesionAction()).toEqual(respuesta);
  });
});
