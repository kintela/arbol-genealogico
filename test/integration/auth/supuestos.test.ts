// Lo que el plan 002 da por hecho de Supabase Auth (P2, P4, P6, P7 y P9; riesgo R1).
// Si uno de estos tests falla, no se adapta: se para y se revisa el plan.
import { describe, expect, it } from "vitest";
import { codigoDe, correosPara } from "../soporte/correo";
import { clienteNuevo, codigoNuevo, DIRECCION_DEL_ENLACE, emailNuevo, envejecerEnvio, pedirEnlace } from "../soporte/cuentas";
import { ejecutarSql } from "../soporte/sql";

describe("el correo con el enlace", () => {
  it("llega en español, con #codigo= y sin el número a la vista", async () => {
    const email = emailNuevo();

    const { error } = await pedirEnlace(email);
    expect(error).toBeNull();

    const [correo] = await correosPara(email, 1);
    expect(correo!.asunto).toBe("Elige tu contraseña en Árbol genealógico");
    expect(correo!.texto).toContain("Elegir mi contraseña");
    expect(correo!.html).toContain(`href="${DIRECCION_DEL_ENLACE}#codigo=`);
    const sinElCodigo = `${correo!.html} ${correo!.texto}`.replaceAll(codigoDe(correo!), "");
    expect(sinElCodigo).not.toMatch(/\d{6,}/);
  });
});

// Datos ficticios de los ejemplos de la spec, solo para cuentas de la base local.
const FRASE_FICTICIA = "robles-1867";
const LETRAS = (cuantas: number) => "a".repeat(cuantas);

function verificar(codigo: string, cliente = clienteNuevo()) {
  return cliente.auth.verifyOtp({ token_hash: codigo, type: "email" });
}

/** Lo que hará `enlace_vigente`: buscar el código en `auth.users` sin tocar nada. */
function columnasConElCodigo(codigo: string): string[] {
  return ejecutarSql(
    "select confirmation_token = :'codigo', recovery_token = :'codigo' from auth.users " +
      "where :'codigo' in (confirmation_token, recovery_token);",
    { codigo },
  );
}

describe("el código del enlace", () => {
  it("sale de un número de 10 cifras", async () => {
    const { data, error } = await clienteNuevo("secreta").auth.admin.generateLink({ type: "magiclink", email: emailNuevo() });

    expect(error).toBeNull();
    expect(data.properties?.email_otp).toMatch(/^\d{10}$/);
  });

  it("se puede mirar en auth.users sin gastarlo", async () => {
    const codigo = await codigoNuevo(emailNuevo());

    expect(columnasConElCodigo(codigo)).toEqual(["t|f"]);
    expect(columnasConElCodigo(codigo)).toEqual(["t|f"]);

    expect((await verificar(codigo)).error).toBeNull();
    expect(columnasConElCodigo(codigo)).toEqual([]);
  });
});

function huellaDeLaContrasena(email: string): string | undefined {
  return ejecutarSql("select coalesce(encrypted_password, '') from auth.users where email = :'email';", { email })[0];
}

describe("elegir la contraseña con el código", () => {
  it("verifyOtp funciona desde otro cliente, y la contraseña solo cambia al elegirla", async () => {
    const email = emailNuevo();
    const codigo = await codigoNuevo(email);
    const huellaAlCrear = huellaDeLaContrasena(email);
    const sinCookies = clienteNuevo();

    const verificacion = await verificar(codigo, sinCookies);
    expect(verificacion.error).toBeNull();
    expect(huellaDeLaContrasena(email)).toBe(huellaAlCrear);

    const cambio = await sinCookies.auth.updateUser({ password: FRASE_FICTICIA });
    expect(cambio.error).toBeNull();
    expect(huellaDeLaContrasena(email)).not.toBe(huellaAlCrear);

    // La sesión de verifyOtp sigue valiendo para escribir las cookies al final (P7).
    const { access_token, refresh_token } = verificacion.data.session!;
    const conCookies = clienteNuevo();
    expect((await conCookies.auth.setSession({ access_token, refresh_token })).error).toBeNull();
    expect((await conCookies.auth.getUser()).data.user?.email).toBe(email);

    const entrada = await clienteNuevo().auth.signInWithPassword({ email, password: FRASE_FICTICIA });
    expect(entrada.error).toBeNull();
  });
});

describe("la vigencia del enlace", () => {
  it("un segundo envío anula el primero", async () => {
    const email = emailNuevo();
    const primero = await codigoNuevo(email);

    // Antes de 1 minuto Auth no envía otro.
    expect((await pedirEnlace(email)).error?.code).toBe("over_email_send_rate_limit");
    envejecerEnvio(email, 2);
    const segundo = await codigoNuevo(email, 2);

    expect(segundo).not.toBe(primero);
    expect(columnasConElCodigo(primero)).toEqual([]);
    expect((await verificar(primero)).error?.code).toBe("otp_expired");
    expect((await verificar(segundo)).error).toBeNull();
  });

  it("a los 59 minutos sirve y a los 61 no", async () => {
    const aTiempo = emailNuevo();
    const tarde = emailNuevo();
    const codigoATiempo = await codigoNuevo(aTiempo);
    const codigoTarde = await codigoNuevo(tarde);
    envejecerEnvio(aTiempo, 59);
    envejecerEnvio(tarde, 61);

    expect((await verificar(codigoATiempo)).error).toBeNull();
    expect((await verificar(codigoTarde)).error?.code).toBe("otp_expired");
  });
});

describe("una cuenta confirmada que no eligió contraseña", () => {
  it("recibe otro enlace, que también se puede mirar, sirve una vez y caduca", async () => {
    const email = emailNuevo();
    expect((await verificar(await codigoNuevo(email))).error).toBeNull();
    envejecerEnvio(email, 2);

    const codigo = await codigoNuevo(email, 2);

    const [, correo] = await correosPara(email, 2);
    expect(correo!.asunto).toBe("Elige tu contraseña en Árbol genealógico");
    expect(columnasConElCodigo(codigo)).toEqual(["f|t"]);
    const sinCookies = clienteNuevo();
    expect((await verificar(codigo, sinCookies)).error).toBeNull();
    expect((await sinCookies.auth.updateUser({ password: FRASE_FICTICIA })).error).toBeNull();
    expect((await verificar(codigo)).error?.code).toBe("otp_expired");

    envejecerEnvio(email, 2);
    const caducado = await codigoNuevo(email, 3);
    envejecerEnvio(email, 61);
    expect((await verificar(caducado)).error?.code).toBe("otp_expired");
  });
});

describe("los límites de la contraseña", () => {
  it("con 7 caracteres se rechaza y con 8 se acepta", async () => {
    const cliente = clienteNuevo();
    expect((await verificar(await codigoNuevo(emailNuevo()), cliente)).error).toBeNull();

    expect((await cliente.auth.updateUser({ password: LETRAS(7) })).error?.code).toBe("weak_password");
    expect((await cliente.auth.updateUser({ password: LETRAS(8) })).error).toBeNull();
  });

  it.each([
    ["72 letras", "a".repeat(72), undefined],
    ["73 letras", "a".repeat(73), "validation_failed"],
    ["36 eñes, 72 bytes", "ñ".repeat(36), undefined],
    ["37 eñes, 74 bytes", "ñ".repeat(37), "validation_failed"],
    ["36 eñes y una letra, 73 bytes", `${"ñ".repeat(36)}a`, "validation_failed"],
  ])("el máximo se mide en bytes: %s", async (_caso, password, codigoDeError) => {
    const cliente = clienteNuevo();
    expect((await verificar(await codigoNuevo(emailNuevo()), cliente)).error).toBeNull();

    const { error } = await cliente.auth.updateUser({ password });

    expect(error?.code).toBe(codigoDeError);
    if (codigoDeError) expect(error?.message).toContain("longer than 72");
  });
});

describe("borrar una cuenta", () => {
  it("funciona con SQL, y su sesión abierta deja de valer", async () => {
    const email = emailNuevo();
    const cliente = clienteNuevo();
    expect((await verificar(await codigoNuevo(email), cliente)).error).toBeNull();
    expect((await cliente.auth.updateUser({ password: FRASE_FICTICIA })).error).toBeNull();

    const borradas = ejecutarSql("delete from auth.users where email = :'email' returning email;", { email });

    expect(borradas).toEqual([email]);
    expect((await cliente.auth.getUser()).data.user).toBeNull();
    const entrada = await clienteNuevo().auth.signInWithPassword({ email, password: FRASE_FICTICIA });
    expect(entrada.error?.code).toBe("invalid_credentials");
  });
});
