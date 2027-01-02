/** Una ficha del listado (`F52`) o algo que solo está en el dibujo (`C:AB120`). No es un PersonaId. */
export type Referencia = `F${number}` | `C:${string}`;

export type Motivo = "fecha" | "diferencia" | "solo en el dibujo" | "fila sin ficha" | "texto sin clasificar" | "pareja" | "anotación sin pareja" | "progenitores" | "persona en texto" | "cónyuge sin pareja" | "sin progenitores" | "persona repetida" | "corte de nombre" | "regla";

/** Necesita una decisión del responsable. La clave dice qué es y dónde está (P8). */
export type Duda = { readonly clave: string; readonly motivo: Motivo; readonly posicion: string; readonly detalle: string };

type MotivoDeAviso = "fallecido sin fecha" | "forma no reconocida" | "línea que pasa por un recuadro vacío";

/** Solo informa: no impide cargar. */
export type Aviso = { readonly motivo: MotivoDeAviso; readonly posicion: string };
