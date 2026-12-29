import Link from "next/link";
import type { Persona } from "../domain/persona";
import { formatearAnios, nombreCompleto } from "./textos";

const ENLACE = "underline underline-offset-4";

function Fila({ persona }: { persona: Persona }) {
  const anios = formatearAnios(persona);
  return (
    <li>
      <Link href={`/personas/${persona.id}`} className={ENLACE}>
        {nombreCompleto(persona)}
        {anios && " "}
        {anios && <span className="opacity-70">{anios}</span>}
      </Link>
    </li>
  );
}

export function ListaPersonas({ personas }: { personas: readonly Persona[] }) {
  const vacia = personas.length === 0;
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">Personas del árbol</h1>
      {vacia ? (
        <p>Todavía no hay personas en el árbol.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {personas.map((persona) => (
            <Fila key={persona.id} persona={persona} />
          ))}
        </ul>
      )}
      <Link href="/personas/nueva" className={ENLACE}>
        {vacia ? "Crear la primera ficha" : "Crear una ficha"}
      </Link>
    </section>
  );
}
