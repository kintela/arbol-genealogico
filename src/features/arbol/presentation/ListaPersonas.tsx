import Link from "next/link";
import type { ArbolId } from "../domain/arbol-id";
import type { Persona } from "../domain/persona";
import { rutaDeAlta, rutaDeFicha, rutaDeNombre, RUTA_DE_MIS_ARBOLES } from "./rutas";
import { formatearAnios, nombreCompleto } from "./textos";

const ENLACE = "underline underline-offset-4";

function Fila({ arbolId, persona }: { arbolId: ArbolId; persona: Persona }) {
  const anios = formatearAnios(persona);
  return (
    <li>
      <Link href={rutaDeFicha({ arbolId, personaId: persona.id })} className={ENLACE}>
        {nombreCompleto(persona)}
        {anios && " "}
        {anios && <span className="opacity-70">{anios}</span>}
      </Link>
    </li>
  );
}

type Props = {
  arbolId: ArbolId;
  nombre: string;
  personas: readonly Persona[];
  puedeEditar: boolean;
  puedeRenombrar: boolean;
};

export function ListaPersonas({ arbolId, nombre, personas, puedeEditar, puedeRenombrar }: Props) {
  const vacia = personas.length === 0;
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">{nombre}</h1>
      {puedeRenombrar && (
        <Link href={rutaDeNombre(arbolId)} className={ENLACE}>
          Cambiar el nombre
        </Link>
      )}
      <h2 className="text-xl font-semibold">Personas del árbol</h2>
      {vacia ? (
        <p>Todavía no hay personas en el árbol.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {personas.map((persona) => (
            <Fila key={persona.id} arbolId={arbolId} persona={persona} />
          ))}
        </ul>
      )}
      {puedeEditar && (
        <Link href={rutaDeAlta(arbolId)} className={ENLACE}>
          {vacia ? "Crear la primera ficha" : "Crear una ficha"}
        </Link>
      )}
      <Link href={RUTA_DE_MIS_ARBOLES} className={ENLACE}>
        Volver a Mis árboles
      </Link>
    </section>
  );
}
