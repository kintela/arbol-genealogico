// Conecta los casos de uso con sus adaptadores. 
// Solo servidor: lo importan actions.ts y los Server Components.
// Es donde se montan las piezas: elige el repositorio concreto y se lo pasa a cada caso de uso
import { io } from "next/cache";
import { anadirProgenitor as anadirProgenitorCon } from "./application/anadir-progenitor";
import { crearPersona as crearPersonaCon } from "./application/crear-persona";
import { editarPersona as editarPersonaCon } from "./application/editar-persona";
import { listarPersonas as listarPersonasCon } from "./application/listar-personas";
import { quitarProgenitor as quitarProgenitorCon } from "./application/quitar-progenitor";
import { verFicha as verFichaCon } from "./application/ver-ficha";
import { fechaEnMadrid } from "./domain/fecha-parcial";
import type { EntradaPersona } from "./domain/persona";
import { almacenCompartido, createInMemoryArbolRepository } from "./infrastructure/in-memory-arbol-repository";

const repo = createInMemoryArbolRepository(almacenCompartido());
const listar = listarPersonasCon(repo);
const ver = verFichaCon(repo);
const crear = crearPersonaCon(repo);
const editar = editarPersonaCon(repo);

const hoy = () => fechaEnMadrid(new Date());

// Las lecturas esperan a `io()`: sin él, el build congelaría el árbol vacío en el HTML estático
export async function listarPersonas() {
  await io();
  return listar();
}

export async function verFicha(id: string) {
  await io();
  return ver(id);
}

export const crearPersona = (entrada: EntradaPersona) => crear(entrada, { id: crypto.randomUUID(), hoy: hoy() });
export const editarPersona = (id: string, entrada: EntradaPersona) => editar(id, entrada, hoy());
export const anadirProgenitor = anadirProgenitorCon(repo);
export const quitarProgenitor = quitarProgenitorCon(repo);
