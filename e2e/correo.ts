import { randomUUID } from "node:crypto";
import { correosPara } from "../test/integration/soporte/correo";

export const CONTRASENA = "robles-1867";

/** Cada test crea su cuenta: así van en paralelo sin pisarse. */
export const emailNuevo = () => `e2e-${randomUUID()}@example.com`;

/** El enlace del correo que ha recibido `email`, tal cual llega (buzón local, Mailpit). */
export async function enlacePara(email: string): Promise<string> {
  const [correo] = await correosPara(email, 1);
  const enlace = /href="([^"]+)"/.exec(correo!.html)?.[1];
  if (!enlace) throw new Error("El correo no trae ningún enlace");
  return enlace;
}
