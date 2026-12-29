"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { trail } from "@/shared/observability/track";
import type { Persona } from "../domain/persona";
import { quitarProgenitorAction } from "./actions";
import { FichaNoDisponible } from "./FichaNoDisponible";
import { useEnvio } from "./hooks/useEnvio";
import { nombreCompleto } from "./textos";

type Props = { hijoId: string; progenitor: Persona };

export function QuitarProgenitor(props: Props) {
  // Cada visita nueva a la ficha empieza de cero: sin el fallo de la anterior
  const { bfcacheId } = useRouter();
  return <Control key={bfcacheId} {...props} />;
}

function Control({ hijoId, progenitor }: Props) {
  const { enCurso, fallo, enviar } = useEnvio();
  const [fichaPerdida, setFichaPerdida] = useState(false);

  function quitar() {
    enviar(async () => {
      trail("arbol", "Quitar progenitor");
      const resultado = await quitarProgenitorAction(hijoId, progenitor.id);
      if (!resultado.ok) setFichaPerdida(true);
    });
  }

  if (fichaPerdida) return <FichaNoDisponible />;

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={quitar}
        aria-disabled={enCurso}
        className="rounded border px-3 py-1 text-sm aria-disabled:opacity-50"
      >
        Quitar a {nombreCompleto(progenitor)}
      </button>
      <p role="status">{enCurso && "Quitando el progenitor…"}</p>
      {fallo && (
        <>
          <p role="alert">No se ha podido confirmar que se haya quitado. Comprueba tu conexión.</p>
          <button type="button" onClick={quitar} className="rounded border px-3 py-1 text-sm">
            Reintentar
          </button>
        </>
      )}
    </div>
  );
}
