// Lo que el plan 003 da por hecho de Supabase Auth (apartado 1.3 y riesgo R1), y el correo de RF-19.
// Si uno de estos tests falla, no se adapta: se aplica la última columna de la tabla 1.3.
import { describe, expect, it, onTestFinished } from "vitest";
import { arrancarCorreo, codigoDe, correosPara, pararCorreo } from "../soporte/correo";
import {
  clienteNuevo,
  codigoDeRecuperacion,
  codigoNuevo,
  crearCuenta,
  DIRECCION_DEL_ENLACE,
  emailNuevo,
  envejecerEnvio,
  pedirEnlace,
  pedirRecuperacion,
} from "../soporte/cuentas";
import { ejecutarSql } from "../soporte/sql";

// Datos ficticios de los ejemplos de la spec, solo para cuentas de la base local.
const ACTUAL = "robles-1867";
const NUEVA = "encina-1901";

async function cuentaConContrasena(): Promise<string> {
  const email = emailNuevo();
  await crearCuenta(email, ACTUAL);
  return email;
}

/** Un cliente nuevo con la sesión iniciada: equivale a otro dispositivo de esa cuenta. */
async function dispositivoDe(email: string, password = ACTUAL) {
  const cliente = clienteNuevo();
  const { data, error } = await cliente.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { cliente, token: data.session.access_token };
}

/** Auth sigue admitiendo su acceso y además lo renueva. */
async function sigueDentro(cliente: ReturnType<typeof clienteNuevo>): Promise<boolean> {
  const acceso = await cliente.auth.getUser();
  if (acceso.error) return false;

  return !(await cliente.auth.refreshSession()).error;
}

function huellaDeLaContrasena(email: string): string | undefined {
  return ejecutarSql("select encrypted_password from auth.users where email = :'email';", { email })[0];
}

function verificar(codigo: string, cliente = clienteNuevo()) {
  return cliente.auth.verifyOtp({ token_hash: codigo, type: "email" });
}

/** Lo que hará `tipo_de_enlace`: buscar el código sin tocar nada. */
function cuentasConElCodigo(codigo: string): string[] {
  return ejecutarSql("select email from auth.users where recovery_token = :'codigo';", { codigo });
}

describe("el correo de recuperación", () => {
  it("llega en español, con las cuatro indicaciones y con #codigo=", async () => {
    const email = await cuentaConContrasena();

    expect((await pedirRecuperacion(email)).error).toBeNull();

    const [correo] = await correosPara(email, 1);
    expect(correo!.asunto).toBe("Recupera tu contraseña en Árbol genealógico");
    expect(correo!.html).toContain(`href="${DIRECCION_DEL_ENLACE}#codigo=`);
    expect(correo!.texto).toContain("elegir una contraseña nueva");
    expect(correo!.texto).toContain("El enlace caduca en 1 hora");
    expect(correo!.texto).toContain("solo sirve el último que hayas pedido");
    expect(correo!.texto).toContain("Si no lo has pedido, ignora este correo: tu contraseña no cambia");
    const sinElCodigo = `${correo!.html} ${correo!.texto}`.replaceAll(codigoDe(correo!), "");
    expect(sinElCodigo).not.toMatch(/\d{6,}/);
  });
});

describe("pedir la recuperación", () => {
  it("no cambia la contraseña ni cierra sesiones, y mirar el código no lo gasta", async () => {
    const email = await cuentaConContrasena();
    const movil = await dispositivoDe(email);
    const huella = huellaDeLaContrasena(email);

    const codigo = await codigoDeRecuperacion(email);

    expect(huellaDeLaContrasena(email)).toBe(huella);
    expect(await sigueDentro(movil.cliente)).toBe(true);
    await dispositivoDe(email);
    expect(cuentasConElCodigo(codigo)).toEqual([email]);
    expect(cuentasConElCodigo(codigo)).toEqual([email]);
    expect((await verificar(codigo)).error).toBeNull();
  });
});

describe("el código de recuperación", () => {
  it("sirve con type email desde otro cliente, una sola vez, y con él se cambia la contraseña", async () => {
    const email = await cuentaConContrasena();
    const codigo = await codigoDeRecuperacion(email);
    const otroNavegador = clienteNuevo();

    const verificacion = await verificar(codigo, otroNavegador);

    expect(verificacion.error).toBeNull();
    expect(verificacion.data.user?.email).toBe(email);
    expect((await verificar(codigo)).error?.code).toBe("otp_expired");
    expect((await otroNavegador.auth.updateUser({ password: NUEVA })).error).toBeNull();
    const conLaAnterior = await clienteNuevo().auth.signInWithPassword({ email, password: ACTUAL });
    expect(conLaAnterior.error?.code).toBe("invalid_credentials");
    await dispositivoDe(email, NUEVA);
  });
});

describe("un segundo envío", () => {
  it("anula el primero", async () => {
    const email = await cuentaConContrasena();
    const primero = await codigoDeRecuperacion(email);
    expect((await pedirRecuperacion(email)).error?.code).toBe("over_email_send_rate_limit");
    envejecerEnvio(email, 2);

    const segundo = await codigoDeRecuperacion(email, 2);

    expect(segundo).not.toBe(primero);
    expect((await verificar(primero)).error?.code).toBe("otp_expired");
    expect((await verificar(segundo)).error).toBeNull();
  });
});

/** Los códigos vigentes y la hora de su envío: lo que un envío fallido no debe tocar. */
function envioGuardado(email: string): string | undefined {
  return ejecutarSql(
    "select confirmation_token, confirmation_sent_at, recovery_token, recovery_sent_at " +
      "from auth.users where email = :'email';",
    { email },
  )[0];
}

// Las dos peticiones de P1: cada una guarda su código en columnas distintas.
const ENVIOS = [
  {
    cuenta: "completa",
    pedir: pedirRecuperacion,
    enlaceAnterior: async () => {
      const email = await cuentaConContrasena();
      return { email, codigo: await codigoDeRecuperacion(email) };
    },
  },
  {
    cuenta: "pendiente",
    pedir: pedirEnlace,
    enlaceAnterior: async () => {
      const email = emailNuevo();
      return { email, codigo: await codigoNuevo(email) };
    },
  },
];

const ESPERA_CON_EL_CORREO_PARADO_MS = 60_000;

describe("un envío que falla", () => {
  it.each(ENVIOS)(
    "en una cuenta $cuenta, no toca el enlace anterior ni el minuto de espera",
    async ({ pedir, enlaceAnterior }) => {
      const paraAbrirlo = await enlaceAnterior();
      const paraPedirOtro = await enlaceAnterior();
      envejecerEnvio(paraAbrirlo.email, 5);
      envejecerEnvio(paraPedirOtro.email, 5);
      const antes = envioGuardado(paraPedirOtro.email);
      onTestFinished(arrancarCorreo); // también si el test falla o se agota el tiempo
      await pararCorreo();

      const fallidos = [await pedir(paraAbrirlo.email), await pedir(paraPedirOtro.email)];

      for (const { error } of fallidos) expect(error).toMatchObject({ status: 500 }); // sin `code`: auth-js no lee el cuerpo de un 500
      expect(envioGuardado(paraPedirOtro.email)).toBe(antes);
      expect((await verificar(paraAbrirlo.codigo)).error).toBeNull();

      await arrancarCorreo();
      expect((await pedir(paraPedirOtro.email)).error).toBeNull();
      await correosPara(paraPedirOtro.email, 1);
    },
    ESPERA_CON_EL_CORREO_PARADO_MS,
  );
});

describe("cambiar la contraseña", () => {
  it("cierra las otras sesiones de la cuenta y conserva la actual", async () => {
    const email = await cuentaConContrasena();
    const otro = await dispositivoDe(email);
    const actual = clienteNuevo();
    expect((await verificar(await codigoDeRecuperacion(email), actual)).error).toBeNull();

    expect((await actual.auth.updateUser({ password: NUEVA })).error).toBeNull();

    expect(await sigueDentro(otro.cliente)).toBe(false);
    expect(await sigueDentro(actual)).toBe(true);
  });
});

describe("la misma contraseña", () => {
  it("se rechaza sin cerrar nada, y signOut con others cierra solo las demás de esa cuenta", async () => {
    const email = await cuentaConContrasena();
    const otro = await dispositivoDe(email);
    const luis = await dispositivoDe(await cuentaConContrasena());
    const actual = clienteNuevo();
    expect((await verificar(await codigoDeRecuperacion(email), actual)).error).toBeNull();

    const cambio = await actual.auth.updateUser({ password: ACTUAL });

    expect(cambio.error).toMatchObject({ status: 422, code: "same_password" });
    expect(await sigueDentro(otro.cliente)).toBe(true);

    // Con la clave pública y el token de la sesión actual, como pide P7: sin la clave secreta.
    const token = (await actual.auth.getSession()).data.session!.access_token;
    expect((await clienteNuevo().auth.admin.signOut(token, "others")).error).toBeNull();

    expect(await sigueDentro(otro.cliente)).toBe(false);
    expect(await sigueDentro(actual)).toBe(true);
    expect(await sigueDentro(luis.cliente)).toBe(true);
  });
});

function horaDelEnvio(email: string): string | undefined {
  return ejecutarSql("select coalesce(recovery_sent_at::text, 'sin hora') from auth.users where email = :'email';", { email })[0];
}

describe("la hora del último envío", () => {
  it("se borra al cambiar la contraseña", async () => {
    const email = await cuentaConContrasena();
    const actual = clienteNuevo();
    expect((await verificar(await codigoDeRecuperacion(email), actual)).error).toBeNull();
    expect(horaDelEnvio(email)).not.toBe("sin hora");

    expect((await actual.auth.updateUser({ password: NUEVA })).error).toBeNull();

    expect(horaDelEnvio(email)).toBe("sin hora");
  });
});
