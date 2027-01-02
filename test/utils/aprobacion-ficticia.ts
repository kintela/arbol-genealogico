// Carpeta privada de prueba, ya revisada y aprobada. Todos los datos son inventados.
import { createHash, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import type { FechaParcial } from "../../src/features/arbol/domain/fecha-parcial.ts";
import { aprobar } from "../../scripts/importar-excel/aprobacion.ts";
import type { Propuesta } from "../../scripts/importar-excel/comprobar.ts";

type Ref = `F${number}` | `C:${string}`;
type Datos = Partial<Record<"apellidos" | "nacimiento" | "defuncion", string>>;

export const persona = (ref: Ref, nombre: string, datos: Datos = {}, posicion = "C1") => ({
  ref,
  posicion,
  nombre,
  apellidos: datos.apellidos ?? "",
  nacimiento: (datos.nacimiento ?? null) as FechaParcial | null,
  defuncion: (datos.defuncion ?? null) as FechaParcial | null,
});

export const hijoDe = (hijo: Ref, progenitor: Ref) => ({ hijo, progenitor });
export const casados = (una: Ref, otra: Ref, inicio: string | null = null) =>
  ({ una, otra, tipo: "casados", inicio: inicio as FechaParcial | null, fin: null }) as const;

/** Tres personas, dos progenitores y una pareja. */
export const FAMILIA: Propuesta = {
  personas: [
    persona("F2", "Juan", { apellidos: "Robles", nacimiento: "1867-03-12" }),
    persona("F3", "Marta", { apellidos: "Gil D'Ávila", nacimiento: "1870", defuncion: "1950-02" }),
    persona("F4", "Eva", { apellidos: "Robles Gil", nacimiento: "1895" }),
  ],
  progenitores: [hijoDe("F4", "F2"), hijoDe("F4", "F3")],
  parejas: [casados("F2", "F3", "1894-05")],
};

const huellaDe = (contenido: string) => createHash("sha256").update(contenido).digest("hex");

/** Deja en `carpeta` el Excel, la revisión y la aprobación de `propuesta`, y devuelve la aprobación. */
export function dejarAprobada(carpeta: string, propuesta: Propuesta = FAMILIA) {
  const [excel, rutaDelExcel] = ["un Excel de mentira", path.join(carpeta, "ficticio.xlsx")];
  const decisiones = `excel = ${huellaDe(excel)}\n`;
  writeFileSync(rutaDelExcel, excel);
  writeFileSync(path.join(carpeta, "decisiones.txt"), decisiones);
  const origen = { excel: huellaDe(excel), rutaDelExcel, decisiones: huellaDe(decisiones) };
  const aprobada = aprobar({ propuesta, claros: [], errores: [], pendientes: [] }, origen, randomUUID);
  writeFileSync(path.join(carpeta, "aprobacion.json"), JSON.stringify(aprobada, null, 2));
  return aprobada;
}
