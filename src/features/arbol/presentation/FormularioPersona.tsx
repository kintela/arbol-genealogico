"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { trail } from "@/shared/observability/track";
import type { ErroresPersona, Persona } from "../domain/persona";
import { crearPersonaAction, editarPersonaAction } from "./actions";
import { CampoFicha } from "./CampoFicha";
import { FichaNoDisponible } from "./FichaNoDisponible";
import { useEnvio } from "./hooks/useEnvio";
import { mensajeDeRechazo, mensajeDeVinculoIncompatible, mensajesDeErrores, type MotivoConTexto } from "./textos";

const FORMATO_DE_FECHA = "Formato: AAAA, AAAA-MM o AAAA-MM-DD.";
const CAMPOS = [
  { nombre: "nombre", etiqueta: "Nombre", obligatorio: true },
  { nombre: "apellidos", etiqueta: "Apellidos" },
  { nombre: "nacimiento", etiqueta: "Fecha de nacimiento", ayuda: FORMATO_DE_FECHA },
  { nombre: "defuncion", etiqueta: "Fecha de defunción", ayuda: FORMATO_DE_FECHA },
] as const;

type Props = { persona?: Persona };
type DatosRechazados = { errores: ErroresPersona; vinculo?: Parameters<typeof mensajeDeVinculoIncompatible>[0] };

/** Sin `persona` crea una ficha; con ella, la edita. */
export function FormularioPersona({ persona }: Props) {
  // Al editar, cada visita nueva empieza desde los datos: sin borradores ni errores de la anterior
  const { bfcacheId } = useRouter();
  return <Formulario key={persona && bfcacheId} persona={persona} />;
}

function Formulario({ persona }: Props) {
  const router = useRouter();
  const { enCurso, fallo, enviar } = useEnvio();
  const [datosRechazados, setDatosRechazados] = useState<DatosRechazados>({ errores: {} });
  const [rechazo, setRechazo] = useState<MotivoConTexto>();

  async function guardarFicha(formulario: HTMLFormElement) {
    trail("arbol", "Guardar ficha");
    const datos = new FormData(formulario);
    const resultado = persona ? await editarPersonaAction(persona.id, datos) : await crearPersonaAction(datos);
    if (resultado.ok) {
      // Next conserva oculta esta página: al volver, la ficha nueva tiene que estar vacía
      if (!persona) formulario.reset();
      router.push(`/personas/${"id" in resultado ? resultado.id : persona?.id}`);
    } else if (resultado.motivo === "datos_no_validos") setDatosRechazados(resultado);
    else setRechazo(resultado.motivo);
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    setDatosRechazados({ errores: {} });
    setRechazo(undefined);
    enviar(() => guardarFicha(formulario));
  }

  if (rechazo === "ficha_no_disponible") return <FichaNoDisponible />;
  const { errores, vinculo } = datosRechazados;
  const mensajes = mensajesDeErrores(errores);
  if (vinculo) mensajes.nacimiento = mensajeDeVinculoIncompatible(vinculo);

  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">{persona ? "Editar ficha" : "Nueva ficha"}</h1>
      <form noValidate onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-4">
        {CAMPOS.map((campo) => (
          <CampoFicha key={campo.nombre} {...campo} valorInicial={persona?.[campo.nombre] ?? ""} error={mensajes[campo.nombre]} />
        ))}
        {rechazo && <p role="alert">{mensajeDeRechazo(rechazo)}</p>}
        {fallo && (
          <div className="flex flex-col items-start gap-2">
            <p role="alert">No se ha podido confirmar el guardado. Comprueba tu conexión.</p>
            <button type="submit" className="rounded border px-4 py-2">Reintentar</button>
          </div>
        )}
        <button type="submit" aria-disabled={enCurso} className="rounded border px-4 py-2 aria-disabled:opacity-50">
          Guardar ficha
        </button>
        <p role="status">{enCurso && "Guardando la ficha…"}</p>
      </form>
    </section>
  );
}
