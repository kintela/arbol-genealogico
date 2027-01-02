/** Las distancias de la deducción por posición, en celdas (plan 2.2). No se amplían para tener menos dudas. */

/** Dos fichas están apiladas si empiezan en columnas como mucho así de separadas. */
export const COLUMNAS_ENTRE_APILADAS = 1;

/** Cuánto puede meterse un tramo dentro de la ficha de la que sale o a la que llega. */
export const SOLAPE_DE_LINEA = 1;

/**
 * Filas entre el extremo de la línea y la ficha que toca, contadas entre las celdas de anclaje. El dibujo
 * del pergamino deja margen por arriba y por abajo: visto en la hoja real, llega a 3 sin salirse.
 */
export const FILAS_HASTA_LA_FICHA = 3;

/** Columnas entre la línea y la anotación que va junto a ella. */
export const COLUMNAS_HASTA_LA_ANOTACION = 1;

/** Columnas entre la línea de una pareja y su llave. */
export const COLUMNAS_HASTA_LA_LLAVE = 3;

/** Filas entre el centro de la pareja y la punta de la llave. */
export const FILAS_DEL_CENTRO_A_LA_LLAVE = 10;

/** Columnas entre la llave y sus hijos. */
export const COLUMNAS_HASTA_LOS_HIJOS = 2;

/** Filas que un hijo puede quedar fuera de los extremos de la llave. */
export const FILAS_FUERA_DE_LA_LLAVE = 3;

/** El dibujo ancla muchas llaves al final de la columna anterior: a partir de aquí cuentan en la siguiente. */
export const DESPLAZAMIENTO_DE_COLUMNA_SIGUIENTE = 400_000;

/** Desde estas filas, una llave abarca tanto que su punta ya no tiene por qué caer en el centro de la pareja. */
export const FILAS_DE_UNA_LLAVE_MUY_LARGA = 100;
