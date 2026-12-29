"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { trail } from "@/shared/observability/track";
import type { Persona } from "../domain/persona";
import { anadirProgenitorAction } from "./actions";
import { FichaNoDisponible } from "./FichaNoDisponible";
import { useEnvio } from "./hooks/useEnvio";
import { mensajeDeRechazo, nombreCompleto, nombreConAnios, type MotivoConTexto } from "./textos";

type Props = { hijo: Persona; candidatos: readonly Persona[] };

export function AnadirProgenitor(props: Props) {
  // Cada visita nueva a la ficha empieza de cero: sin mensajes, fallos ni selección de la anterior
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ hijo, candidatos }: Props) {
  const id = useId();
  const idRechazo = `${id}rechazo`;
  const { enCurso, fallo, enviar } = useEnvio();
  const [rechazo, setRechazo] = useState<{ motivo: MotivoConTexto; progenitor?: string }>();

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const elegido = candidatos.find((persona) => persona.id === datos.get("progenitorId"));
    setRechazo(undefined);
    enviar(async () => {
      trail("arbol", "Añadir progenitor");
      const resultado = await anadirProgenitorAction(hijo.id, datos);
      if (!resultado.ok) setRechazo({ motivo: resultado.motivo, progenitor: elegido && nombreCompleto(elegido) });
    });
  }

  if (rechazo?.motivo === "ficha_no_disponible") return <FichaNoDisponible />;
  const mensaje = rechazo && mensajeDeRechazo(rechazo.motivo, rechazo.progenitor, nombreCompleto(hijo));

  return (
    <form onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-2">
      <label htmlFor={id}>Progenitor</label>
      <select id={id} name="progenitorId" className="w-full rounded border bg-transparent px-3 py-2">
        {candidatos.map((persona) => (
          <option key={persona.id} value={persona.id}>
            {nombreConAnios(persona)}
          </option>
        ))}
      </select>
      {fallo && (
        <div className="flex flex-col items-start gap-2">
          <p role="alert">No se ha podido confirmar el guardado. Comprueba tu conexión.</p>
          <button type="submit" className="rounded border px-4 py-2">
            Reintentar
          </button>
        </div>
      )}
      <button
        type="submit"
        aria-disabled={enCurso}
        aria-describedby={mensaje && idRechazo}
        className="rounded border px-4 py-2 aria-disabled:opacity-50"
      >
        Añadir progenitor
      </button>
      {mensaje && (
        <p id={idRechazo} role="alert">
          {mensaje}
        </p>
      )}
      <p role="status">{enCurso && "Añadiendo el progenitor…"}</p>
    </form>
  );
}
