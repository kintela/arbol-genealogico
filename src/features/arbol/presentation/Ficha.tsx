import Link from "next/link";
import type { Ficha as DatosDeFicha } from "../domain/ficha";
import type { Persona } from "../domain/persona";
import { AnadirProgenitor } from "./AnadirProgenitor";
import { QuitarProgenitor } from "./QuitarProgenitor";
import { formatearFecha, nombreCompleto, nombreConAnios } from "./textos";

const ENLACE = "underline underline-offset-4";

function Datos({ persona }: { persona: Persona }) {
  const { nombre, apellidos, nacimiento, defuncion } = persona;
  const datos = [
    { termino: "Nombre", valor: nombre },
    { termino: "Apellidos", valor: apellidos },
    { termino: "Fecha de nacimiento", valor: nacimiento && formatearFecha(nacimiento) },
    { termino: "Fecha de defunción", valor: defuncion && formatearFecha(defuncion) },
  ];
  return (
    <dl className="flex flex-col gap-2">
      {datos.map(
        ({ termino, valor }) =>
          valor && (
            <div key={termino}>
              <dt className="text-sm opacity-70">{termino}</dt>
              <dd>{valor}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

function Progenitores({ ficha }: { ficha: DatosDeFicha }) {
  const { persona, progenitores } = ficha;
  if (progenitores.length === 0) return <p>Sin progenitores definidos.</p>;
  return (
    <ul aria-label="Progenitores" className="flex flex-col gap-2">
      {progenitores.map((progenitor) => (
        <li key={progenitor.id}>
          <Link href={`/personas/${progenitor.id}`} className={ENLACE}>
            {nombreConAnios(progenitor)}
          </Link>
          <QuitarProgenitor hijoId={persona.id} progenitor={progenitor} />
        </li>
      ))}
    </ul>
  );
}

function Alta({ ficha }: { ficha: DatosDeFicha }) {
  if (ficha.candidatos.length === 0) return <p>No hay a quién elegir como progenitor.</p>;
  return <AnadirProgenitor hijo={ficha.persona} candidatos={ficha.candidatos} />;
}

export function Ficha({ ficha }: { ficha: DatosDeFicha }) {
  const { persona } = ficha;
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">{nombreCompleto(persona)}</h1>
      <Datos persona={persona} />
      <Link href={`/personas/${persona.id}/editar`} className={ENLACE}>
        Editar ficha
      </Link>
      <h2 className="text-xl font-semibold">Progenitores</h2>
      <Progenitores ficha={ficha} />
      {ficha.puedeAnadirProgenitor && <Alta ficha={ficha} />}
      <Link href="/" className={ENLACE}>
        Volver a la lista
      </Link>
    </section>
  );
}
