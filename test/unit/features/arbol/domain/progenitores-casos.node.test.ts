// Los casos compartidos con Postgres (test/integration/bd/progenitores.test.ts), contra el dominio.
import { describe, expect, it } from "vitest";
import type { Arbol } from "@/features/arbol/domain/arbol";
import { editarFicha } from "@/features/arbol/domain/edicion";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { anadirProgenitor } from "@/features/arbol/domain/filiacion";
import { CASOS_DE_PROGENITORES, separar, type CasoProgenitores, type Vinculo } from "../../../../casos/progenitores";
import { idDe } from "../../../../utils/persona-id";

const HOY = "2026-12-28" as FechaParcial;

const filiacionDe = (vinculo: Vinculo) => {
  const [progenitorId, hijoId] = separar(vinculo);
  return { progenitorId: idDe(progenitorId), hijoId: idDe(hijoId) };
};

/** El id de cada persona sale de su nombre. */
function partida({ personas, filiaciones }: CasoProgenitores): Arbol {
  return {
    personas: Object.entries(personas).map(([nombre, nacimiento]) => ({
      id: idDe(nombre),
      nombre,
      apellidos: "",
      nacimiento: (nacimiento || null) as FechaParcial | null,
      defuncion: null,
    })),
    filiaciones: filiaciones.map(filiacionDe),
  };
}

/** Lo que hace la aplicación, con la forma del resultado de los casos. */
function operar(arbol: Arbol, operacion: CasoProgenitores["operacion"]) {
  if ("anadir" in operacion) {
    const alta = anadirProgenitor(arbol, filiacionDe(operacion.anadir));
    return { arbol: alta.arbol, rechazada: alta.resultado.ok ? [] : [alta.resultado.motivo] };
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

    const { arbol, rechazada, nombrado } = operar(antes, caso.operacion);

    if (caso.resultado === "guardado") {
      expect(rechazada).toEqual([]);
      expect(arbol).not.toBe(antes);
    } else {
      expect(rechazada.sort()).toEqual([...caso.resultado.rechazada].sort());
      expect(nombrado).toBe(caso.resultado.vinculos?.[0]);
      expect(arbol).toBe(antes);
    }
  });
});
