// Cuentas pendientes y completas (plan 002: P1, P2, P4 y A1).
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { codigoDe, correosPara } from "../soporte/correo";
import { clienteNuevo, codigoNuevo, emailNuevo, envejecerEnvio } from "../soporte/cuentas";

// Dato ficticio de los ejemplos de la spec, solo para cuentas de la base local.
const FRASE_FICTICIA = "robles-1867";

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

function estadoDe(email: string) {
  return clienteNuevo("secreta").rpc("estado_para_enlace", { email });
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

describe("quién puede preguntar", () => {
  it("con la clave pública no se llama a las funciones de enlaces, ni sin sesión ni con ella", async () => {
    const email = emailNuevo();
    const codigo = await codigoNuevo(email);
    const sinSesion = clienteNuevo();
    const conSesion = await entrarConElCodigo(await codigoNuevo(emailNuevo()));

    for (const cliente of [sinSesion, conSesion]) {
      expect((await cliente.rpc("estado_para_enlace", { email })).error?.code).toBe("42501");
      expect((await cliente.rpc("enlace_vigente", { codigo })).error?.code).toBe("42501");
    }
  });

  it("sin sesión tampoco se pregunta por la cuenta propia", async () => {
    expect((await clienteNuevo().rpc("mi_cuenta_completa")).error?.code).toBe("42501");
  });
});
