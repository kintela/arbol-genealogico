// Los casos compartidos con Postgres, contra el dominio.
import { describe, expect, it } from "vitest";
import { editarFicha } from "@/features/arbol/domain/edicion";
import { anadirPareja, cambiarPareja } from "@/features/arbol/domain/emparejar";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { ArbolConParejas, TipoDePareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import {
  APELLIDOS, CASOS_DE_CAMBIOS, CASOS_DE_FICHAS, CASOS_DE_PAREJAS, rotuloDe, type CasoCambio, type CasoFicha, type CasoParejas,
} from "../../../../casos/parejas";
import { separar } from "../../../../casos/progenitores";
import { idDe } from "../../../../utils/persona-id";

const HOY = "2026-12-31" as FechaParcial;

const fechaDe = (texto?: string) => (texto || null) as FechaParcial | null;

function partida({ rotulos, fechas = {}, filiaciones = [], parejas = [] }: CasoParejas): ArbolConParejas {
  return {
    personas: Object.keys(APELLIDOS).map((clave) => ({
      id: idDe(clave),
      ...rotuloDe(clave, rotulos),
      nacimiento: fechaDe(fechas[clave]?.nacimiento),
      defuncion: fechaDe(fechas[clave]?.defuncion),
    })),
    filiaciones: filiaciones.map((vinculo) => {
      const [progenitor, hijo] = separar(vinculo);
      return { progenitorId: idDe(progenitor), hijoId: idDe(hijo) };
    }),
    parejas: parejas.map(({ entre: [una, otra], tipo, inicio, fin }, indice) => ({
      id: leerParejaId(`00000000-0000-4000-8000-00000000000${indice}`)!,
      personaAId: idDe(una),
      personaBId: idDe(otra),
      tipo: tipo as TipoDePareja,
      inicio: fechaDe(inicio),
      fin: fechaDe(fin),
    })),
  };
}

/** Los casos nombran por su clave a quien el dominio nombra por su nombre y apellidos. */
function claveDe(arbol: ArbolConParejas, { nombre, apellidos }: { nombre: string; apellidos: string }) {
  const { id } = arbol.personas.find((persona) => persona.nombre === nombre && persona.apellidos === apellidos)!;
  return Object.keys(APELLIDOS).find((clave) => idDe(clave) === id)!;
}

/** Lo que hace la aplicación, con la forma del resultado de los casos. */
function operar(arbol: ArbolConParejas, { ficha, elegida, tipo, inicio = "", fin = "" }: CasoParejas["anadir"]) {
  const pedido = { personaId: idDe(ficha), elegidaId: elegida ? idDe(elegida) : undefined, entrada: { tipo, inicio, fin } };
  const resultado = anadirPareja(arbol, pedido, HOY);
  if (resultado.ok) return { rechazada: [] };
  if (resultado.motivo !== "datos_no_validos") return { rechazada: [resultado.motivo] };
  const rechazada = Object.entries(resultado.errores).map((par) => par.join("."));
  const nombrados = Object.entries(resultado.nombrados ?? {}).map(([campo, persona]) => [campo, claveDe(arbol, persona)]);
  return { rechazada, ...(nombrados.length && { nombrados: Object.fromEntries(nombrados) }) };
}

describe("las reglas de las parejas, en el dominio", () => {
  it.each(CASOS_DE_PAREJAS)("$caso", (caso) => {
    const obtenido = operar(partida(caso), caso.anadir);

    const esperado = caso.resultado === "guardado" ? { rechazada: [] } : caso.resultado;
    expect({ ...obtenido, rechazada: [...obtenido.rechazada].sort() }).toEqual({
      ...esperado,
      rechazada: [...esperado.rechazada].sort(),
    });
  });
});

/** El cambio, desde la ficha de Juan, de la pareja de partida. */
function cambiar({ fechas, antes, cambio }: CasoCambio) {
  const arbol = partida({ caso: "", fechas, parejas: [{ entre: ["Juan", "Marta"], ...antes }], anadir: { ficha: "Juan", tipo: "" }, resultado: "guardado" });
  const entrada = { inicio: "", fin: "", ...cambio };
  return cambiarPareja(arbol, { personaId: idDe("Juan"), parejaId: arbol.parejas[0]!.id, entrada }, HOY);
}

describe("los cambios de una pareja, en el dominio", () => {
  it.each(CASOS_DE_CAMBIOS)("$caso", (caso) => {
    const resultado = cambiar(caso);

    if ("guardada" in caso.resultado) {
      const { tipo, inicio = null, fin = null } = caso.resultado.guardada;
      expect(resultado).toEqual({ ok: true, datos: { id: "00000000-0000-4000-8000-000000000000", tipo, inicio, fin } });
      return;
    }
    if (resultado.ok || resultado.motivo !== "datos_no_validos") throw new Error("se esperaba un rechazo de los campos");
    const nombrados = Object.entries(resultado.nombrados ?? {}).map(([campo, persona]) => [campo, persona.nombre]);
    expect(Object.entries(resultado.errores).map((par) => par.join(".")).sort()).toEqual([...caso.resultado.rechazada].sort());
    expect(Object.fromEntries(nombrados)).toEqual(caso.resultado.nombrados ?? {});
  });
});

/** Guardar la ficha, conservando de ella lo que el caso no cambia. */
function editar(arbol: ArbolConParejas, { editar: quien, rotulos, nombre, nacimiento = "", defuncion = "" }: CasoFicha) {
  const entrada = { ...rotuloDe(quien, rotulos), ...(nombre !== undefined && { nombre }), nacimiento, defuncion };
  return editarFicha(arbol, idDe(quien), { entrada, hoy: HOY });
}

describe("editar una ficha que tiene parejas, en el dominio", () => {
  it.each(CASOS_DE_FICHAS)("$caso", (caso) => {
    const arbol = partida({ ...caso, caso: "", anadir: { ficha: "", tipo: "" }, resultado: "guardado" });

    const { resultado, arbol: nuevo } = editar(arbol, caso);

    if (caso.resultado === "guardado") {
      expect(resultado).toEqual({ ok: true });
      return;
    }
    if (resultado.ok || resultado.motivo !== "datos_no_validos") throw new Error("se esperaba un rechazo de los datos");
    const { errores, vinculo, nombrados = {} } = resultado;
    const rechazada = [...(vinculo ? ["edad_minima"] : []), ...Object.entries(errores).map((par) => par.join("."))];
    const quienes = Object.fromEntries(Object.entries(nombrados).map(([campo, persona]) => [campo, claveDe(arbol, persona)]));
    expect(rechazada.sort()).toEqual([...caso.resultado.rechazada].sort());
    expect(quienes).toEqual(caso.resultado.nombrados ?? {});
    expect(nuevo).toBe(arbol);
  });
});
