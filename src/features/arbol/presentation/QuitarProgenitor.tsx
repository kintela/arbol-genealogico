"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { trail } from "@/shared/observability/track";
import type { ArbolId } from "../domain/arbol-id";
import type { Persona } from "../domain/persona";
import type { PersonaId } from "../domain/persona-id";
import { quitarProgenitorAction } from "./actions";
import { SesionCerrada } from "./SesionCerrada";
import { sustitutoDelFormulario } from "./sustituto";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { mensajeDeRechazo, nombreCompleto } from "./textos";

type Props = { arbolId: ArbolId; hijoId: PersonaId; progenitor: Persona };

type Rechazo = Extract<Awaited<ReturnType<typeof quitarProgenitorAction>>, { ok: false }>["motivo"];

export function QuitarProgenitor(props: Props) {
  // Cada visita nueva a la ficha empieza de cero: sin el fallo de la anterior
  const { bfcacheId } = useRouter();
  return <Control key={bfcacheId} {...props} />;
}

function Control({ arbolId, hijoId, progenitor }: Props) {
  const { enCurso, fallo, enviar } = useEnvio("arbol");
  const [rechazo, setRechazo] = useState<Rechazo>();

  function quitar() {
    setRechazo(undefined);
    enviar(async () => {
      trail("arbol", "Quitar progenitor");
      const resultado = await quitarProgenitorAction(arbolId, hijoId, progenitor.id);
      if (!resultado.ok) setRechazo(resultado.motivo);
    });
  }

  const sustituto = sustitutoDelFormulario(rechazo, arbolId);
  if (sustituto) return sustituto;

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
      {rechazo === "sin_sesion" && <SesionCerrada />}
      {rechazo === "sin_permiso" && <p role="alert">{mensajeDeRechazo(rechazo)}</p>}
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
