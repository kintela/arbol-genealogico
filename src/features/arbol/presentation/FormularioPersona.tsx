"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { trail } from "@/shared/observability/track";
import type { ArbolId } from "../domain/arbol-id";
import type { ErroresPersona, Persona } from "../domain/persona";
import { crearPersonaAction, editarPersonaAction } from "./actions";
import { Campo } from "@/shared/components/Campo";
import { rutaDeFicha } from "./rutas";
import { SesionCerrada } from "./SesionCerrada";
import { sustitutoDelFormulario } from "./sustituto";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { mensajeDeRechazo, mensajeDeVinculoIncompatible, mensajesDeErrores, type MotivoConTexto } from "./textos";

const FORMATO_DE_FECHA = "Formato: AAAA, AAAA-MM o AAAA-MM-DD.";
const CAMPOS = [
  { nombre: "nombre", etiqueta: "Nombre", obligatorio: true },
  { nombre: "apellidos", etiqueta: "Apellidos" },
  { nombre: "nacimiento", etiqueta: "Fecha de nacimiento", ayuda: FORMATO_DE_FECHA },
  { nombre: "defuncion", etiqueta: "Fecha de defunción", ayuda: FORMATO_DE_FECHA },
] as const;

type Props = { arbolId: ArbolId; persona?: Persona };
type DatosRechazados = {
  errores: ErroresPersona;
  vinculo?: Parameters<typeof mensajeDeVinculoIncompatible>[0];
  nombrados?: Parameters<typeof mensajesDeErrores>[1];
};

/** Sin `persona` crea una ficha; con ella, la edita. */
export function FormularioPersona({ arbolId, persona }: Props) {
  // Al editar, cada visita nueva empieza desde los datos: sin borradores ni errores de la anterior
  const { bfcacheId } = useRouter();
  return <Formulario key={persona && bfcacheId} arbolId={arbolId} persona={persona} />;
}

function Formulario({ arbolId, persona }: Props) {
  const router = useRouter();
  const { enCurso, fallo, enviar } = useEnvio("arbol");
  const [datosRechazados, setDatosRechazados] = useState<DatosRechazados>({ errores: {} });
  const [rechazo, setRechazo] = useState<MotivoConTexto | "sin_sesion" | "arbol_no_disponible">();

  /** La respuesta y la ficha que hay que abrir si se ha guardado. */
  async function enviarDatos(datos: FormData) {
    if (persona) return { resultado: await editarPersonaAction(arbolId, persona.id, datos), personaId: persona.id };
    const resultado = await crearPersonaAction(arbolId, datos);
    return { resultado, personaId: resultado.ok ? resultado.id : undefined };
  }

  async function guardarFicha(formulario: HTMLFormElement) {
    trail("arbol", "Guardar ficha");
    const datos = new FormData(formulario);
    const { resultado, personaId } = await enviarDatos(datos);
    if (resultado.ok) {
      // Next conserva oculta esta página: al volver, la ficha nueva tiene que estar vacía
      if (!persona) formulario.reset();
      router.push(rutaDeFicha({ arbolId, personaId: personaId! }));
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

  const sustituto = sustitutoDelFormulario(rechazo, arbolId);
  if (sustituto) return sustituto;
  const { errores, vinculo, nombrados } = datosRechazados;
  const mensajes = mensajesDeErrores(errores, nombrados);
  if (vinculo) mensajes.nacimiento = mensajeDeVinculoIncompatible(vinculo);

  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">{persona ? "Editar ficha" : "Nueva ficha"}</h1>
      <form method="post" noValidate onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-4">
        {CAMPOS.map((campo) => (
          <Campo key={campo.nombre} {...campo} valorInicial={persona?.[campo.nombre] ?? ""} error={mensajes[campo.nombre]} />
        ))}
        {rechazo === "sin_sesion" && <SesionCerrada />}
        {rechazo && rechazo !== "sin_sesion" && rechazo !== "arbol_no_disponible" && <p role="alert">{mensajeDeRechazo(rechazo)}</p>}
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
