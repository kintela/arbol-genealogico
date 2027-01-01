"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Campo } from "@/shared/components/Campo";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { trail } from "@/shared/observability/track";
import type { ArbolId } from "../domain/arbol-id";
import type { Pareja } from "../domain/pareja";
import type { Persona } from "../domain/persona";
import { anadirParejaAction, cambiarParejaAction } from "./actions";
import { Desplegable } from "./Desplegable";
import { SesionCerrada } from "./SesionCerrada";
import { sustitutoDelFormulario } from "./sustituto";
import { mensajeDeRechazo, nombreCompleto, nombreConAnios } from "./textos";
import {
  mensajesDePareja, mensajeSobreLaPareja, NOMBRES_DE_TIPO, PAREJA_YA_NO_EXISTE, SIN_CANDIDATOS, type MensajesDePareja,
} from "./textos-parejas";

const FORMATO_DE_FECHA = "Formato: AAAA, AAAA-MM o AAAA-MM-DD.";
const TIPOS = Object.entries(NOMBRES_DE_TIPO).map(([valor, texto]) => ({ valor, texto }));

type SinDestino = "sin_sesion" | "arbol_no_disponible" | "ficha_no_disponible";

type RechazoDeCampos = Parameters<typeof mensajesDePareja>[0] & { readonly motivo: "datos_no_validos" };

/** Lo que comparten los dos formularios: el envío, los errores de cada campo y lo que deja sin formulario. */
function useEnvioDePareja(onAviso: (aviso: string | undefined) => void) {
  const { enCurso, fallo, enviar } = useEnvio("arbol");
  const [mensajes, setMensajes] = useState<MensajesDePareja>({});
  const [sinDestino, setSinDestino] = useState<SinDestino>();

  /** Trata los rechazos comunes; los propios de cada formulario se los pasa a `propio`. */
  function repartir<M extends string>(
    rechazo: RechazoDeCampos | { readonly motivo: M | SinDestino | "sin_permiso" },
    propio: (motivo: Exclude<M, RechazoDeCampos["motivo"]>) => void,
  ) {
    if ("errores" in rechazo) setMensajes(mensajesDePareja(rechazo));
    else if (rechazo.motivo === "sin_permiso") onAviso(mensajeDeRechazo("sin_permiso"));
    else if (esSinDestino(rechazo.motivo)) setSinDestino(rechazo.motivo);
    else propio(rechazo.motivo as Exclude<M, RechazoDeCampos["motivo"]>);
  }

  function alEnviar(guardar: (formulario: HTMLFormElement) => Promise<void>) {
    return (evento: FormEvent<HTMLFormElement>) => {
      evento.preventDefault();
      const formulario = evento.currentTarget;
      setMensajes({});
      setSinDestino(undefined);
      onAviso(undefined);
      enviar(() => guardar(formulario));
    };
  }

  return { enCurso, fallo, mensajes, setMensajes, sinDestino, repartir, alEnviar };
}

function esSinDestino(motivo: string): motivo is SinDestino {
  return motivo === "sin_sesion" || motivo === "arbol_no_disponible" || motivo === "ficha_no_disponible";
}

type ValoresDeRelacion = { readonly tipo: string; readonly inicio: string; readonly fin: string };

const EN_BLANCO: ValoresDeRelacion = { tipo: "", inicio: "", fin: "" };

/** Los campos que comparten el alta y el cambio. */
function CamposDeRelacion({ valores, mensajes }: { valores: ValoresDeRelacion; mensajes: MensajesDePareja }) {
  return (
    <>
      <Desplegable nombre="tipo" etiqueta="Tipo de relación" sinElegir="Elige un tipo" opciones={TIPOS} valorInicial={valores.tipo} error={mensajes.tipo} />
      <Campo nombre="inicio" etiqueta="Fecha de inicio" valorInicial={valores.inicio} ayuda={FORMATO_DE_FECHA} error={mensajes.inicio} />
      <Campo nombre="fin" etiqueta="Fecha de fin" valorInicial={valores.fin} ayuda={FORMATO_DE_FECHA} error={mensajes.fin} />
    </>
  );
}

type Envio = Pick<ReturnType<typeof useEnvioDePareja>, "enCurso" | "fallo" | "sinDestino">;

/** Lo que va bajo los campos: la sesión cerrada, el fallo de conexión, los botones y el envío en curso. */
function Pie({ enCurso, fallo, sinDestino, accion, children }: Envio & { accion: string; children?: ReactNode }) {
  return (
    <>
      {sinDestino === "sin_sesion" && <SesionCerrada />}
      {fallo && (
        <div className="flex flex-col items-start gap-2">
          <p role="alert">No se ha podido confirmar el guardado. Comprueba tu conexión.</p>
          <button type="submit" className="rounded border px-4 py-2">Reintentar</button>
        </div>
      )}
      <div className="flex gap-2">
        <button type="submit" aria-disabled={enCurso} className="rounded border px-4 py-2 aria-disabled:opacity-50">
          {accion}
        </button>
        {children}
      </div>
      <p role="status">{enCurso && "Guardando la pareja…"}</p>
    </>
  );
}

type Props = {
  arbolId: ArbolId;
  persona: Persona;
  candidatos: readonly Persona[];
  /** Para lo que tiene que seguir a la vista aunque al repintar cambie o desaparezca el formulario. */
  onAviso: (aviso: string | undefined) => void;
};

type RechazoDeAlta = Extract<Awaited<ReturnType<typeof anadirParejaAction>>, { ok: false }>;

/** Envía el alta y reparte la respuesta entre los campos, el formulario y el aviso de la sección. */
function useAlta({ arbolId, persona, candidatos, onAviso }: Props) {
  const envio = useEnvioDePareja(onAviso);

  function mostrar(rechazo: RechazoDeAlta, formulario: HTMLFormElement, elegida?: string) {
    envio.repartir(rechazo, (motivo) => {
      const mensaje = mensajeSobreLaPareja(motivo, nombreCompleto(persona), elegida);
      if (motivo === "pareja_repetida") onAviso(mensaje);
      else envio.setMensajes({ persona: mensaje });
      // Solo se vacía la persona: el tipo y las fechas se conservan (RF-34)
      if (motivo === "persona_no_disponible") (formulario.elements.namedItem("elegidaId") as HTMLSelectElement).value = "";
    });
  }

  async function guardar(formulario: HTMLFormElement) {
    trail("arbol", "Añadir pareja");
    const datos = new FormData(formulario);
    const elegida = candidatos.find(({ id }) => id === datos.get("elegidaId"));
    const resultado = await anadirParejaAction(arbolId, persona.id, datos);
    if (resultado.ok) formulario.reset();
    else mostrar(resultado, formulario, elegida && nombreCompleto(elegida));
  }

  return { ...envio, onSubmit: envio.alEnviar(guardar) };
}

export function FormularioPareja(props: Props) {
  const { arbolId, candidatos } = props;
  const { mensajes, onSubmit, ...envio } = useAlta(props);

  const sustituto = sustitutoDelFormulario(envio.sinDestino, arbolId);
  if (sustituto) return sustituto;
  // Con un motivo en el campo de persona se queda el formulario, con lo escrito, aunque no quede a quién elegir
  if (candidatos.length === 0 && !mensajes.persona) return <p>{SIN_CANDIDATOS}</p>;
  const personas = candidatos.map((persona) => ({ valor: persona.id, texto: nombreConAnios(persona) }));

  return (
    <form method="post" noValidate onSubmit={onSubmit} className="flex w-full max-w-md flex-col items-start gap-4">
      <Desplegable nombre="elegidaId" etiqueta="Persona" sinElegir="Elige una persona" opciones={personas} error={mensajes.persona} />
      <CamposDeRelacion valores={EN_BLANCO} mensajes={mensajes} />
      <Pie {...envio} accion="Añadir pareja" />
    </form>
  );
}

type PropsDeCambio = Pick<Props, "arbolId" | "persona" | "onAviso"> & {
  pareja: Pareja;
  etiqueta: string;
  onGuardada: () => void;
  onCancelar: () => void;
};

/** Cambia el tipo y las fechas de una pareja: las personas no se cambian (RF-20). */
export function CambioDePareja({ arbolId, persona, pareja, etiqueta, onAviso, onGuardada, onCancelar }: PropsDeCambio) {
  const { mensajes, alEnviar, repartir, ...envio } = useEnvioDePareja(onAviso);
  const { tipo, inicio, fin } = pareja;

  async function guardar(formulario: HTMLFormElement) {
    trail("arbol", "Cambiar pareja");
    const resultado = await cambiarParejaAction(arbolId, persona.id, new FormData(formulario));
    if (resultado.ok) onGuardada();
    else repartir(resultado, () => onAviso(PAREJA_YA_NO_EXISTE));
  }

  const sustituto = sustitutoDelFormulario(envio.sinDestino, arbolId);
  if (sustituto) return sustituto;

  return (
    <form method="post" noValidate aria-label={etiqueta} onSubmit={alEnviar(guardar)} className="flex w-full max-w-md flex-col items-start gap-4">
      <input type="hidden" name="parejaId" value={pareja.id} />
      <CamposDeRelacion valores={{ tipo, inicio: inicio ?? "", fin: fin ?? "" }} mensajes={mensajes} />
      <Pie {...envio} accion="Guardar cambios">
        {/* Ya enviado, no se puede cancelar: como al quitar */}
        <button type="button" aria-disabled={envio.enCurso} onClick={envio.enCurso ? undefined : onCancelar} className="rounded border px-4 py-2 aria-disabled:opacity-50">
          Cancelar
        </button>
      </Pie>
    </form>
  );
}
