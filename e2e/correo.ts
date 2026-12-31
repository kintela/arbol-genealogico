import { randomUUID } from "node:crypto";
import { correosPara } from "../test/integration/soporte/correo";

export const CONTRASENA = "robles-1867";

/** Cada test crea su cuenta: así van en paralelo sin pisarse. */
export const emailNuevo = () => `e2e-${randomUUID()}@example.com`;

/** El enlace del correo que ha recibido `email`, tal cual llega (buzón local, Mailpit); `numero` es cuál de ellos. */
export async function enlacePara(email: string, numero = 1): Promise<string> {
  const correos = await correosPara(email, numero);
  const enlace = /href="([^"]+)"/.exec(correos[numero - 1]!.html)?.[1];
  if (!enlace) throw new Error("El correo no trae ningún enlace");
  return enlace;
}
