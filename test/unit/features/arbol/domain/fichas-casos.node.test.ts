// Los casos compartidos con Postgres (test/integration/bd/fichas.test.ts), contra el dominio.
import { describe, expect, it } from "vitest";
import { anadirPersona, type Arbol } from "@/features/arbol/domain/arbol";
import type { ArbolConParejas } from "@/features/arbol/domain/pareja";
import { editarFicha } from "@/features/arbol/domain/edicion";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { validarPersona, type ErroresPersona, type Persona } from "@/features/arbol/domain/persona";
import { casosDeFichas, type CasoFicha } from "../../../../casos/fichas";
import { idDe } from "../../../../utils/persona-id";

const HOY = "2026-12-28" as FechaParcial;
const ID = idDe("ficha");

function partida({ fichas = 0, actual }: CasoFicha): ArbolConParejas {
  const otras = Array.from({ length: fichas }, (_, i): Persona => {
    return { id: idDe(`otra-${i}`), nombre: "Otra", apellidos: "", nacimiento: null, defuncion: null };
  });
  if (!actual) return { personas: otras, filiaciones: [], parejas: [] };
  const validacion = validarPersona(actual, HOY);
  if (!validacion.ok) throw new Error("La ficha de partida no es válida");
  return { personas: [...otras, { id: ID, ...validacion.datos }], filiaciones: [], parejas: [] };
}

const motivosDe = (errores: ErroresPersona) => Object.entries(errores).map(([campo, motivo]) => `${campo}.${motivo}`);

/** Lo que hace la aplicación con un alta o una edición, con la forma del resultado de los casos. */
function operar(caso: CasoFicha) {
  const arbol = partida(caso);
  if (caso.actual) {
    const edicion = editarFicha(arbol, ID, { entrada: caso.entrada, hoy: HOY });
    if (edicion.resultado.ok) return guardadaEn(edicion.arbol);
    return { rechazada: edicion.resultado.motivo === "datos_no_validos" ? motivosDe(edicion.resultado.errores) : [] };
  }
  const validacion = validarPersona(caso.entrada, HOY);
  if (!validacion.ok) return { rechazada: motivosDe(validacion.errores) };
  const alta = anadirPersona(arbol, { id: ID, ...validacion.datos });
  return alta.resultado.ok ? guardadaEn(alta.arbol) : { rechazada: [alta.resultado.motivo] };
}

function guardadaEn(arbol: Arbol) {
  const { nombre, apellidos, nacimiento, defuncion } = arbol.personas.find((persona) => persona.id === ID)!;
  return { guardada: { nombre, apellidos, nacimiento, defuncion } };
}

describe("las reglas de las fichas, en el dominio", () => {
  it.each(casosDeFichas(HOY))("$caso", (caso) => {
    expect(operar(caso)).toEqual(caso.resultado);
  });
});
