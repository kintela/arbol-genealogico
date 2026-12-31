// Cuentas pendientes y completas (plan 002: P1, P2, P4 y A1).
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { codigoDe, correosPara } from "../soporte/correo";
import { clienteNuevo, codigoDeRecuperacion, codigoNuevo, emailNuevo, envejecerEnvio } from "../soporte/cuentas";
import { ejecutarSql } from "../soporte/sql";

// Dato ficticio de los ejemplos de la spec, solo para cuentas de la base local.
const FRASE_FICTICIA = "robles-1867";
const OTRA_FRASE_FICTICIA = "encina-1901";

/** Gasta el código: el cliente devuelto queda con la sesión de esa cuenta. */
async function entrarConElCodigo(codigo: string): Promise<SupabaseClient> {
  const cliente = clienteNuevo();
  const { error } = await cliente.auth.verifyOtp({ token_hash: codigo, type: "email" });
  if (error) throw error;
  return cliente;
}

describe("la cuenta completa", () => {
  it("recién registrada está pendiente", async () => {
    const cliente = await entrarConElCodigo(await codigoNuevo(emailNuevo()));

    const { data, error } = await cliente.rpc("mi_cuenta_completa");

    expect(error).toBeNull();
    expect(data).toBe(false);
  });

  it("elegir la contraseña la completa", async () => {
    const cliente = await entrarConElCodigo(await codigoNuevo(emailNuevo()));

    expect((await cliente.auth.updateUser({ password: FRASE_FICTICIA })).error).toBeNull();

    expect((await cliente.rpc("mi_cuenta_completa")).data).toBe(true);
  });

  it("una contraseña puesta al crear la cuenta no la completa", async () => {
    const email = emailNuevo();
    const alta = await clienteNuevo().auth.signUp({ email, password: FRASE_FICTICIA });
    expect(alta.error).toBeNull();
    const [correo] = await correosPara(email, 1);

    const cliente = await entrarConElCodigo(codigoDe(correo!));

    expect((await cliente.rpc("mi_cuenta_completa")).data).toBe(false);
  });
});

describe("quien no terminó el registro y pide otro enlace", () => {
  it("sigue pendiente, y el enlace nuevo es de registro", async () => {
    const email = emailNuevo();
    await codigoNuevo(email);
    envejecerEnvio(email, 2);

    // Al repetirlo, Auth vacía la contraseña que puso él mismo: eso no es elegir una.
    const codigo = await codigoNuevo(email, 2);
    envejecerEnvio(email, 2);

    expect((await estadoDe(email)).data).toBe("pendiente");
    expect((await tipoDe(codigo)).data).toBe("registro");
  });
});

/**
 * Lo que dejó el fallo que corrige 20261231110940_recuperar_contrasena.sql: la cuenta pendiente pide otro enlace,
 * Auth le vacía la contraseña y el trigger anterior la apuntaba como completa.
 */
async function cuentaMarcadaPorElFallo(): Promise<string> {
  const email = emailNuevo();
  await codigoNuevo(email);
  envejecerEnvio(email, 2);
  await codigoNuevo(email, 2);
  // Sus enlaces de registro ya han caducado.
  envejecerEnvio(email, 120);
  ejecutarSql("insert into privado.cuentas (usuario_id) select id from auth.users where email = :'email';", { email });
  return email;
}

/** Contraseña vacía, email sin confirmar y apuntada como completa. */
function comoEstaGuardada(email: string): string | undefined {
  return ejecutarSql(
    "select coalesce(u.encrypted_password, '') = '', u.email_confirmed_at is null, c.usuario_id is not null " +
      "from auth.users u left join privado.cuentas c on c.usuario_id = u.id where u.email = :'email';",
    { email },
  )[0];
}

describe("una cuenta que el fallo dejó como completa, sin contraseña ni email confirmado", () => {
  it("entra recuperando la contraseña", async () => {
    const email = await cuentaMarcadaPorElFallo();
    expect(comoEstaGuardada(email)).toBe("t|t|t");
    expect((await estadoDe(email)).data).toBe("completa");

    const codigo = await codigoDeRecuperacion(email, 3);

    const correos = await correosPara(email, 3);
    expect(correos[2]!.asunto).toBe("Recupera tu contraseña en Árbol genealógico");
    expect((await tipoDe(codigo)).data).toBe("recuperacion");
    const cliente = await entrarConElCodigo(codigo);
    expect((await cliente.auth.updateUser({ password: OTRA_FRASE_FICTICIA })).error).toBeNull();
    const acceso = await clienteNuevo().auth.signInWithPassword({ email, password: OTRA_FRASE_FICTICIA });
    expect(acceso.error).toBeNull();
    expect(comoEstaGuardada(email)).toBe("f|f|t");
  });
});

function estadoDe(email: string) {
  return clienteNuevo("secreta").rpc("estado_para_enlace", { email });
}

/**
 * Registro terminado desde su enlace. Gasta un correo y deja el minuto de espera libre.
 * (`crearCuenta` no vale: la contraseña puesta al crearla no la completa.)
 */
async function cuentaCompleta(): Promise<string> {
  const email = emailNuevo();
  const cliente = await entrarConElCodigo(await codigoNuevo(email));
  expect((await cliente.auth.updateUser({ password: FRASE_FICTICIA })).error).toBeNull();
  envejecerEnvio(email, 2);
  return email;
}

describe("el estado de un email para enviar un enlace", () => {
  it("sin cuenta es nueva", async () => {
    const { data, error } = await estadoDe(emailNuevo());

    expect(error).toBeNull();
    expect(data).toBe("nueva");
  });

  it("con la contraseña elegida es completa, aunque se escriba en mayúsculas", async () => {
    const email = emailNuevo();
    const cliente = await entrarConElCodigo(await codigoNuevo(email));
    expect((await cliente.auth.updateUser({ password: FRASE_FICTICIA })).error).toBeNull();
    envejecerEnvio(email, 2);

    expect((await estadoDe(email)).data).toBe("completa");
    expect((await estadoDe(email.toUpperCase())).data).toBe("completa");
  });

  it("sin contraseña elegida y con el envío hace 61 segundos es pendiente", async () => {
    const email = emailNuevo();
    await codigoNuevo(email);
    envejecerEnvio(email, 61 / 60);

    expect((await estadoDe(email)).data).toBe("pendiente");
  });

  it("con el envío hace 30 segundos es reciente", async () => {
    const email = emailNuevo();
    await codigoNuevo(email);
    envejecerEnvio(email, 30 / 60);

    expect((await estadoDe(email)).data).toBe("reciente");
  });

  it.each([
    [30, "reciente"],
    [61, "completa"],
  ])("completa y con el último envío hace %i segundos es %s", async (segundos, esperado) => {
    const email = await cuentaCompleta();
    await codigoDeRecuperacion(email, 2);
    envejecerEnvio(email, segundos / 60);

    expect((await estadoDe(email)).data).toBe(esperado);
  });

  it("sigue siendo reciente aunque entre medias se haya cambiado la contraseña", async () => {
    const email = await cuentaCompleta();
    const cliente = await entrarConElCodigo(await codigoDeRecuperacion(email, 2));
    expect((await cliente.auth.updateUser({ password: OTRA_FRASE_FICTICIA })).error).toBeNull();

    envejecerEnvio(email, 30 / 60);
    expect((await estadoDe(email)).data).toBe("reciente");

    envejecerEnvio(email, 31 / 60);
    expect((await estadoDe(email)).data).toBe("completa");
  });

  it("cambiar la contraseña dos veces seguidas no olvida el último envío", async () => {
    const email = await cuentaCompleta();
    const cliente = await entrarConElCodigo(await codigoDeRecuperacion(email, 2));

    for (const password of [OTRA_FRASE_FICTICIA, FRASE_FICTICIA]) {
      expect((await cliente.auth.updateUser({ password })).error).toBeNull();
    }

    expect((await estadoDe(email)).data).toBe("reciente");
  });

  it("también es reciente si el último envío fue a una cuenta ya confirmada", async () => {
    const email = emailNuevo();
    await entrarConElCodigo(await codigoNuevo(email));
    envejecerEnvio(email, 2);
    await codigoNuevo(email, 2);
    envejecerEnvio(email, 30 / 60);
    expect((await estadoDe(email)).data).toBe("reciente");

    envejecerEnvio(email, 31 / 60);
    expect((await estadoDe(email)).data).toBe("pendiente");
  });
});

function vigente(codigo: string) {
  return clienteNuevo("secreta").rpc("enlace_vigente", { codigo });
}

describe("la vigencia de un enlace, mirada sin gastarlo", () => {
  it.each([
    [59, true],
    [61, false],
  ])("en una cuenta nueva, enviado hace %i minutos: %s", async (minutos, esperado) => {
    const email = emailNuevo();
    const codigo = await codigoNuevo(email);
    envejecerEnvio(email, minutos);

    const { data, error } = await vigente(codigo);

    expect(error).toBeNull();
    expect(data).toBe(esperado);
  });

  it.each([
    [59, true],
    [61, false],
  ])("en una cuenta ya confirmada, enviado hace %i minutos: %s", async (minutos, esperado) => {
    const email = emailNuevo();
    await entrarConElCodigo(await codigoNuevo(email));
    envejecerEnvio(email, 2);
    const codigo = await codigoNuevo(email, 2);
    envejecerEnvio(email, minutos);

    expect((await vigente(codigo)).data).toBe(esperado);
  });

  it("un código vacío no sirve, aunque Auth guarde vacíos los ya gastados", async () => {
    await entrarConElCodigo(await codigoNuevo(emailNuevo()));

    expect((await vigente("")).data).toBe(false);
  });

  it("un código alterado no sirve", async () => {
    const codigo = await codigoNuevo(emailNuevo());

    expect((await vigente(`${codigo}0`)).data).toBe(false);
  });

  it("el de una cuenta completa no sirve, aunque Auth le haya enviado uno", async () => {
    const email = emailNuevo();
    const cliente = await entrarConElCodigo(await codigoNuevo(email));
    expect((await cliente.auth.updateUser({ password: FRASE_FICTICIA })).error).toBeNull();
    envejecerEnvio(email, 2);
    // Solo pasa con una petición directa a Auth (A2): la aplicación no envía a cuentas completas.
    const codigo = await codigoNuevo(email, 2);

    expect((await vigente(codigo)).data).toBe(false);
  });
});

function tipoDe(codigo: string) {
  return clienteNuevo("secreta").rpc("tipo_de_enlace", { codigo });
}

describe("el tipo de un enlace, mirado sin gastarlo", () => {
  it("el de una cuenta sin completar es de registro", async () => {
    const codigo = await codigoNuevo(emailNuevo());

    const { data, error } = await tipoDe(codigo);

    expect(error).toBeNull();
    expect(data).toBe("registro");
  });

  it("el de una cuenta completa es de recuperación", async () => {
    const email = await cuentaCompleta();
    const codigo = await codigoDeRecuperacion(email, 2);

    expect((await tipoDe(codigo)).data).toBe("recuperacion");
  });

  it("un código vacío no tiene tipo, aunque Auth guarde vacíos los ya gastados", async () => {
    await entrarConElCodigo(await codigoNuevo(emailNuevo()));

    const { data, error } = await tipoDe("");

    expect(error).toBeNull();
    expect(data).toBeNull();
  });

  it("un código alterado no tiene tipo", async () => {
    const codigo = await codigoNuevo(emailNuevo());

    expect((await tipoDe(`${codigo}0`)).data).toBeNull();
  });

  it("de dos enlaces enviados solo tiene tipo el último", async () => {
    const email = await cuentaCompleta();
    const anterior = await codigoDeRecuperacion(email, 2);
    envejecerEnvio(email, 2);
    const ultimo = await codigoDeRecuperacion(email, 3);

    expect((await tipoDe(anterior)).data).toBeNull();
    expect((await tipoDe(ultimo)).data).toBe("recuperacion");
  });

  it("un enlace gastado no tiene tipo", async () => {
    const email = await cuentaCompleta();
    const codigo = await codigoDeRecuperacion(email, 2);
    await entrarConElCodigo(codigo);

    expect((await tipoDe(codigo)).data).toBeNull();
  });

  const enlaces = {
    registro: async () => {
      const email = emailNuevo();
      return { email, codigo: await codigoNuevo(email) };
    },
    recuperacion: async () => {
      const email = await cuentaCompleta();
      return { email, codigo: await codigoDeRecuperacion(email, 2) };
    },
  };

  it.each([
    ["registro", 59, "registro"],
    ["registro", 61, null],
    ["recuperacion", 59, "recuperacion"],
    ["recuperacion", 61, null],
  ] as const)("de %s y enviado hace %i minutos: %s", async (tipo, minutos, esperado) => {
    const { email, codigo } = await enlaces[tipo]();
    envejecerEnvio(email, minutos);

    expect((await tipoDe(codigo)).data).toBe(esperado);
  });
});

function conEnlaceVigente(email: string) {
  return clienteNuevo("secreta").rpc("con_enlace_vigente", { email });
}

describe("si un email tiene ya un enlace vigente", () => {
  it("lo tiene tras pedirlo, aunque se pregunte en mayúsculas", async () => {
    const email = emailNuevo();
    await codigoNuevo(email);

    const { data, error } = await conEnlaceVigente(email.toUpperCase());

    expect(error).toBeNull();
    expect(data).toBe(true);
  });

  it("no lo tiene sin cuenta ni cuando ya ha caducado", async () => {
    const email = emailNuevo();
    await codigoNuevo(email);
    envejecerEnvio(email, 61);

    expect((await conEnlaceVigente(email)).data).toBe(false);
    expect((await conEnlaceVigente(emailNuevo())).data).toBe(false);
  });
});

describe("quién puede preguntar", () => {
  it("con la clave pública no se llama a las funciones de enlaces, ni sin sesión ni con ella", async () => {
    const email = emailNuevo();
    const codigo = await codigoNuevo(email);
    const sinSesion = clienteNuevo();
    const conSesion = await entrarConElCodigo(await codigoNuevo(emailNuevo()));

    for (const cliente of [sinSesion, conSesion]) {
      expect((await cliente.rpc("estado_para_enlace", { email })).error?.code).toBe("42501");
      expect((await cliente.rpc("enlace_vigente", { codigo })).error?.code).toBe("42501");
      expect((await cliente.rpc("tipo_de_enlace", { codigo })).error?.code).toBe("42501");
      expect((await cliente.rpc("con_enlace_vigente", { email })).error?.code).toBe("42501");
    }
  });

  it("sin sesión tampoco se pregunta por la cuenta propia", async () => {
    expect((await clienteNuevo().rpc("mi_cuenta_completa")).error?.code).toBe("42501");
  });
});
