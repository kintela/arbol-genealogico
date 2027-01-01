"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { trail } from "@/shared/observability/track";
import type { ResultadoDeProgenitor } from "../application/anadir-progenitor";
import type { ArbolId } from "../domain/arbol-id";
import type { Persona } from "../domain/persona";
import { anadirProgenitorAction } from "./actions";
import { SesionCerrada } from "./SesionCerrada";
import { sustitutoDelFormulario } from "./sustituto";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { mensajeDeParejaEnLinea, mensajeDeRechazo, nombreCompleto, nombreConAnios, type MotivoConTexto } from "./textos";

type Rechazo = {
  motivo: MotivoConTexto | "sin_sesion" | "arbol_no_disponible";
  progenitor?: string;
  pareja?: Extract<ResultadoDeProgenitor, { ok: false }>["pareja"];
};

type Props = { arbolId: ArbolId; hijo: Persona; candidatos: readonly Persona[] };

export function AnadirProgenitor(props: Props) {
  // Cada visita nueva a la ficha empieza de cero: sin mensajes, fallos ni selección de la anterior
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ arbolId, hijo, candidatos }: Props) {
  const id = useId();
  const idRechazo = `${id}rechazo`;
  const { enCurso, fallo, enviar } = useEnvio("arbol");
  const [rechazo, setRechazo] = useState<Rechazo>();

  function textoDelRechazo(motivo: MotivoConTexto, { progenitor, pareja }: Pick<Rechazo, "progenitor" | "pareja">) {
    return pareja ? mensajeDeParejaEnLinea(pareja) : mensajeDeRechazo(motivo, progenitor, nombreCompleto(hijo));
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const elegido = candidatos.find((persona) => persona.id === datos.get("progenitorId"));
    setRechazo(undefined);
    enviar(async () => {
      trail("arbol", "Añadir progenitor");
      const resultado = await anadirProgenitorAction(arbolId, hijo.id, datos);
      if (resultado.ok) return;
      const pareja = "pareja" in resultado ? resultado.pareja : undefined;
      setRechazo({ motivo: resultado.motivo, progenitor: elegido && nombreCompleto(elegido), pareja });
    });
  }

  const sustituto = sustitutoDelFormulario(rechazo?.motivo, arbolId);
  if (sustituto) return sustituto;
  const sinSesion = rechazo?.motivo === "sin_sesion";
  const mensaje =
    rechazo && rechazo.motivo !== "sin_sesion" && rechazo.motivo !== "arbol_no_disponible"
      ? textoDelRechazo(rechazo.motivo, rechazo)
      : undefined;

  return (
    <form method="post" onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-2">
      <label htmlFor={id}>Progenitor</label>
      <select id={id} name="progenitorId" className="w-full rounded border bg-transparent px-3 py-2">
        {candidatos.map((persona) => (
          <option key={persona.id} value={persona.id}>
            {nombreConAnios(persona)}
          </option>
        ))}
      </select>
      {sinSesion && <SesionCerrada />}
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
