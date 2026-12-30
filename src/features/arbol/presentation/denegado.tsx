import { redirect } from "next/navigation";
import type { Denegado } from "../application/aplicar";
import { ArbolNoDisponible } from "./ArbolNoDisponible";

/**
 * Lo que responde una pantalla a la que se ha negado la lectura. El proxy ya redirige sin sesión: esto
 * cubre la que se cierra entre una cosa y la otra (RF-11, RF-26).
 */
export function pantallaDenegada({ motivo }: Denegado, volver: string) {
  if (motivo === "sin_sesion") redirect(`/entrar?volver=${encodeURIComponent(volver)}`);
  return <ArbolNoDisponible />;
}
