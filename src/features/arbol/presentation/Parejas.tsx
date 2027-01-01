"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ArbolId } from "../domain/arbol-id";
import type { ParejaDeFicha } from "../domain/parejas-de-ficha";
import type { Persona } from "../domain/persona";
import { CambioDePareja, FormularioPareja } from "./FormularioPareja";
import { QuitarPareja } from "./QuitarPareja";
import { rutaDeFicha } from "./rutas";
import { nombreCompleto, nombreConAnios } from "./textos";
import { describirRelacion, SIN_PAREJAS } from "./textos-parejas";

type Props = {
  arbolId: ArbolId;
  persona: Persona;
  parejas: readonly ParejaDeFicha[];
  candidatos: readonly Persona[];
  puedeEditar: boolean;
};

type PropsDeFila = Pick<Props, "arbolId" | "puedeEditar"> &
  ParejaDeFicha & { ficha: Persona; onAviso: (aviso: string | undefined) => void };

function Fila({ arbolId, ficha, persona, pareja, puedeEditar, onAviso }: PropsDeFila) {
  const [cambiando, setCambiando] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  // El botón sigue en pantalla con el formulario abierto: al cerrarlo, el foco vuelve a él
  const cerrar = () => {
    setCambiando(false);
    boton.current!.focus();
  };
  const etiqueta = `Cambiar la relación con ${nombreCompleto(persona)}`;
  return (
    <li className="flex flex-col items-start gap-2">
      <Link href={rutaDeFicha({ arbolId, personaId: persona.id })} className="underline underline-offset-4">
        {nombreConAnios(persona)}
      </Link>
      <p className="text-sm opacity-70">{describirRelacion(pareja)}</p>
      {puedeEditar && (
        <button ref={boton} type="button" onClick={() => setCambiando(true)} className="rounded border px-4 py-2">{etiqueta}</button>
      )}
      {cambiando && puedeEditar && (
        <CambioDePareja
          arbolId={arbolId}
          persona={ficha}
          pareja={pareja}
          etiqueta={etiqueta}
          onAviso={onAviso}
          onGuardada={cerrar}
          onCancelar={cerrar}
        />
      )}
      {puedeEditar && <QuitarPareja arbolId={arbolId} ficha={ficha} persona={persona} parejaId={pareja.id} onAviso={onAviso} />}
    </li>
  );
}

type PropsDeLista = Omit<Props, "candidatos"> & Pick<PropsDeFila, "onAviso">;

function Lista({ arbolId, persona: ficha, parejas, puedeEditar, onAviso }: PropsDeLista) {
  if (parejas.length === 0) return <p>{SIN_PAREJAS}</p>;
  return (
    <ul aria-label="Parejas" className="flex flex-col gap-2">
      {parejas.map(({ persona, pareja }) => (
        <Fila key={pareja.id} arbolId={arbolId} ficha={ficha} persona={persona} pareja={pareja} puedeEditar={puedeEditar} onAviso={onAviso} />
      ))}
    </ul>
  );
}

/** El aviso vive aquí, por encima de la lista y del formulario, para que siga tras repintarlos (plan 004, P9). */
function Seccion({ arbolId, persona, parejas, candidatos, puedeEditar }: Props) {
  const [aviso, setAviso] = useState<string>();
  return (
    <div className="flex w-full flex-col items-start gap-4">
      {aviso && <p role="alert">{aviso}</p>}
      <Lista arbolId={arbolId} persona={persona} parejas={parejas} puedeEditar={puedeEditar} onAviso={setAviso} />
      {puedeEditar && <FormularioPareja arbolId={arbolId} persona={persona} candidatos={candidatos} onAviso={setAviso} />}
    </div>
  );
}

export function Parejas(props: Props) {
  // Cada visita nueva a la ficha empieza de cero: sin avisos ni lo escrito en la anterior
  const { bfcacheId } = useRouter();
  return <Seccion key={bfcacheId} {...props} />;
}
