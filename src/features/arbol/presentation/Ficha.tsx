import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import type { ArbolId } from "../domain/arbol-id";
import type { Ficha as DatosDeFicha } from "../domain/ficha";
import type { Persona } from "../domain/persona";
import { AnadirProgenitor } from "./AnadirProgenitor";
import { LimiteArbol } from "./LimiteArbol";
import { QuitarProgenitor } from "./QuitarProgenitor";
import { rutaDeArbol, rutaDeFicha } from "./rutas";
import { formatearFecha, nombreCompleto, nombreConAnios } from "./textos";
import { ID_TITULO_PAREJAS, PAREJAS_NO_CARGADAS } from "./textos-parejas";

const ENLACE = "underline underline-offset-4";

type Props = { arbolId: ArbolId; ficha: DatosDeFicha; puedeEditar: boolean };

/** `parejas` se lee aparte: tiene su propia carga y su propio error, y el resto de la ficha no depende de ella. */
type PropsDeFicha = Props & { parejas: ReactNode };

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

function Progenitores({ arbolId, ficha, puedeEditar }: Props) {
  const { persona, progenitores } = ficha;
  if (progenitores.length === 0) return <p>Sin progenitores definidos.</p>;
  return (
    <ul aria-label="Progenitores" className="flex flex-col gap-2">
      {progenitores.map((progenitor) => (
        <li key={progenitor.id}>
          <Link href={rutaDeFicha({ arbolId, personaId: progenitor.id })} className={ENLACE}>
            {nombreConAnios(progenitor)}
          </Link>
          {puedeEditar && <QuitarProgenitor arbolId={arbolId} hijoId={persona.id} progenitor={progenitor} />}
        </li>
      ))}
    </ul>
  );
}

function Alta({ arbolId, ficha }: Omit<Props, "puedeEditar">) {
  if (ficha.candidatos.length === 0) return <p>No hay a quién elegir como progenitor.</p>;
  return <AnadirProgenitor arbolId={arbolId} hijo={ficha.persona} candidatos={ficha.candidatos} />;
}

export function Ficha({ arbolId, ficha, puedeEditar, parejas }: PropsDeFicha) {
  const { persona } = ficha;
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">{nombreCompleto(persona)}</h1>
      <Datos persona={persona} />
      {puedeEditar && (
        <Link href={`${rutaDeFicha({ arbolId, personaId: persona.id })}/editar`} className={ENLACE}>
          Editar ficha
        </Link>
      )}
      <h2 className="text-xl font-semibold">Progenitores</h2>
      <Progenitores arbolId={arbolId} ficha={ficha} puedeEditar={puedeEditar} />
      {puedeEditar && ficha.puedeAnadirProgenitor && <Alta arbolId={arbolId} ficha={ficha} />}
      <h2 id={ID_TITULO_PAREJAS} tabIndex={-1} className="text-xl font-semibold">Parejas</h2>
      <LimiteArbol mensaje={PAREJAS_NO_CARGADAS}>
        <Suspense fallback={<p role="status">Cargando las parejas…</p>}>{parejas}</Suspense>
      </LimiteArbol>
      <Link href={rutaDeArbol(arbolId)} className={ENLACE}>
        Volver a la lista
      </Link>
    </section>
  );
}
