// Reglas de las fichas en Postgres (plan 002: «Hoy», Espacios y Fechas; RF-40 y RF-52).
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { fechaEnMadrid } from "@/features/arbol/domain/fecha-parcial";
import { casosDeFichas, type CasoFicha } from "../../casos/fichas";
import { arbolDe, cuentaCompleta, hacerMiembro, type Cuenta } from "../soporte/arboles";
import { ejecutarSql } from "../soporte/sql";

const DATOS = "nombre, apellidos, nacimiento, defuncion";

let ana: Cuenta;
beforeAll(async () => {
  ana = await cuentaCompleta();
});

/** Rellena el árbol con SQL de administración, en una sola sentencia. */
function fichasEn(arbolId: string, cuantas: number): void {
  ejecutarSql(
    "insert into public.personas (arbol_id, nombre) select :'arbol', 'Otra' from generate_series(1, :'cuantas'::int);",
    { arbol: arbolId, cuantas: String(cuantas) },
  );
}

/** Lo mismo que hace un Propietario con peticiones directas: un alta, o la edición de la ficha de partida. */
async function operar({ fichas = 0, actual, entrada }: CasoFicha) {
  const arbolId = arbolDe(ana, "Familia Robles");
  const id = randomUUID();
  fichasEn(arbolId, fichas);
  const personas = () => ana.cliente.from("personas");
  if (actual) expect((await personas().insert({ id, arbol_id: arbolId, ...actual })).error).toBeNull();

  const escritura = actual ? personas().update(entrada).eq("id", id) : personas().insert({ id, arbol_id: arbolId, ...entrada });
  return escritura.select(DATOS).single();
}

describe("las reglas de las fichas, en Postgres", () => {
  it.each(casosDeFichas(fechaEnMadrid(new Date())))("$caso", async (caso) => {
    const { data, error } = await operar(caso);

    const obtenido = error ? { rechazada: error.message } : { guardada: data };
    const { resultado } = caso;
    expect(obtenido).toEqual("guardada" in resultado ? resultado : { rechazada: expect.toBeOneOf([...resultado.rechazada]) });
  });
});

describe("varias fichas en una sola petición", () => {
  it("cada una cuenta para el tope de las siguientes: con 499, dos no entran", async () => {
    const arbol = arbolDe(ana, "Familia Robles");
    fichasEn(arbol, 499);
    const nueva = (nombre: string) => ({ arbol_id: arbol, nombre });

    const { error } = await ana.cliente.from("personas").insert([nueva("Una"), nueva("Dos")]);

    expect(error?.message).toBe("limite_de_fichas");
    const fichas = await ana.cliente.from("personas").select("id", { count: "exact", head: true }).eq("arbol_id", arbol);
    expect(fichas.count).toBe(499);
  });
});

// P15: el trigger se ejecuta antes que RLS. Si validara a cualquiera, el motivo diría cómo es un árbol ajeno.
describe("a quien no puede escribir en el árbol, el rechazo no le revela nada", () => {
  const SIN_PERMISO = "42501";

  it.each([
    ["sin ser miembro", null],
    ["siendo Lector", "lector" as const],
  ])("%s, da igual el nombre vacío, las 500 fichas o un árbol que no existe", async (_, rol) => {
    const luis = await cuentaCompleta();
    const lleno = arbolDe(ana, "Familia Robles");
    fichasEn(lleno, 500);
    if (rol) hacerMiembro(lleno, luis, rol);
    const alta = async (arbol_id: string, nombre: string) =>
      (await luis.cliente.from("personas").insert({ arbol_id, nombre })).error?.code;

    const codigos = [await alta(lleno, ""), await alta(lleno, "Eva"), await alta(randomUUID(), "")];

    expect(codigos).toEqual([SIN_PERMISO, SIN_PERMISO, SIN_PERMISO]);
  });
});
