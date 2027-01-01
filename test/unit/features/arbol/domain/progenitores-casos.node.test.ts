// Los casos compartidos con Postgres (test/integration/bd/progenitores.test.ts), contra el dominio.
import { describe, expect, it } from "vitest";
import type { ArbolConParejas, Pareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { editarFicha } from "@/features/arbol/domain/edicion";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { anadirProgenitor } from "@/features/arbol/domain/filiacion";
import { CASOS_DE_PROGENITORES, separar, separarPar, type CasoProgenitores, type Par, type Vinculo } from "../../../../casos/progenitores";
import { idDe } from "../../../../utils/persona-id";

const HOY = "2026-12-28" as FechaParcial;

const filiacionDe = (vinculo: Vinculo) => {
  const [progenitorId, hijoId] = separar(vinculo);
  return { progenitorId: idDe(progenitorId), hijoId: idDe(hijoId) };
};

function parejaDe(par: Par, orden: number): Pareja {
  const [una, otra] = separarPar(par);
  return { id: leerParejaId(idDe(`pareja${orden}`))!, personaAId: idDe(una), personaBId: idDe(otra), tipo: "casados", inicio: null, fin: null };
}

/** El id de cada persona sale de su nombre. */
function partida({ personas, rotulos, filiaciones, parejas = [] }: CasoProgenitores): ArbolConParejas {
  return {
    personas: Object.entries(personas).map(([nombre, nacimiento]) => ({
      id: idDe(nombre),
      nombre,
      apellidos: "",
      ...rotulos?.[nombre],
      nacimiento: (nacimiento || null) as FechaParcial | null,
      defuncion: null,
    })),
    filiaciones: filiaciones.map(filiacionDe),
    parejas: parejas.map(parejaDe),
  };
}

/** Lo que hace la aplicación, con la forma del resultado de los casos. */
function operar(arbol: ArbolConParejas, { operacion, personas: claves }: CasoProgenitores) {
  if ("anadir" in operacion) {
    const alta = anadirProgenitor(arbol, filiacionDe(operacion.anadir));
    const { resultado } = alta;
    if (resultado.ok) return { arbol: alta.arbol, rechazada: [] };
    // Los casos nombran por su clave a quien el dominio nombra por su nombre y apellidos
    const claveDe = ({ nombre, apellidos }: { nombre: string; apellidos: string }) => {
      const { id } = arbol.personas.find((persona) => persona.nombre === nombre && persona.apellidos === apellidos)!;
      return Object.keys(claves).find((clave) => idDe(clave) === id)!;
    };
    const pareja: Par | undefined = resultado.pareja && `${claveDe(resultado.pareja[0]!)} + ${claveDe(resultado.pareja[1]!)}`;
    return { arbol: alta.arbol, rechazada: [resultado.motivo], pareja };
  }
  const { editar, nombre = editar, nacimiento, defuncion = "" } = operacion;
  const edicion = editarFicha(arbol, idDe(editar), { entrada: { nombre, apellidos: "", nacimiento, defuncion }, hoy: HOY });
  const { resultado } = edicion;
  if (resultado.ok || resultado.motivo !== "datos_no_validos") return { arbol: edicion.arbol, rechazada: [] };

  const { errores, vinculo } = resultado;
  const rechazada = [...(vinculo ? ["edad_minima"] : []), ...Object.entries(errores).map((par) => par.join("."))];
  const nombrado: Vinculo | undefined = vinculo && `${vinculo.progenitor.nombre} > ${vinculo.hijo.nombre}`;
  return { arbol: edicion.arbol, rechazada, nombrado };
}

describe("las reglas de los progenitores, en el dominio", () => {
  it.each(CASOS_DE_PROGENITORES)("$caso", (caso) => {
    const antes = partida(caso);

    const { arbol, rechazada, nombrado, pareja } = operar(antes, caso);

    if (caso.resultado === "guardado") {
      expect(rechazada).toEqual([]);
      expect(arbol).not.toBe(antes);
    } else {
      expect(rechazada.sort()).toEqual([...caso.resultado.rechazada].sort());
      expect(nombrado).toBe(caso.resultado.vinculos?.[0]);
      expect(pareja).toBe(caso.resultado.pareja);
      expect(arbol).toBe(antes);
    }
  });
});
