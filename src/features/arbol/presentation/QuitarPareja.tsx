"use client";

import { useId, useRef, useState } from "react";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { trail } from "@/shared/observability/track";
import type { ArbolId } from "../domain/arbol-id";
import type { ParejaId } from "../domain/pareja-id";
import type { Persona } from "../domain/persona";
import { quitarParejaAction } from "./actions";
import { SesionCerrada } from "./SesionCerrada";
import { sustitutoDelFormulario } from "./sustituto";
import { mensajeDeRechazo, nombreCompleto } from "./textos";
import { ID_TITULO_PAREJAS, PAREJA_YA_NO_EXISTE, preguntaAlQuitar } from "./textos-parejas";

type Props = {
  arbolId: ArbolId;
  ficha: Persona;
  persona: Persona;
  parejaId: ParejaId;
  /** Para lo que tiene que seguir a la vista aunque al repintar desaparezca la fila. */
  onAviso: (aviso: string | undefined) => void;
};

type SinDestino = "arbol_no_disponible" | "ficha_no_disponible";

type PropsDeConfirmacion = Props & {
  onCancelar: () => void;
  onRespondida: () => void;
  onSinDestino: (motivo: SinDestino) => void;
};

/** Lo que hace falta para enviar la retirada y repartir la respuesta. */
function useRetirada({ arbolId, ficha, persona, parejaId, onAviso, onRespondida, onSinDestino }: PropsDeConfirmacion) {
  const { enCurso, fallo, enviar } = useEnvio("arbol");
  const [sinSesion, setSinSesion] = useState(false);

  function terminar(aviso?: string) {
    onAviso(aviso);
    onRespondida();
    // La fila desaparece o cambia al repintar: el foco va a algo que sigue en pantalla
    document.getElementById(ID_TITULO_PAREJAS)!.focus();
  }

  function confirmar() {
    setSinSesion(false);
    onAviso(undefined);
    enviar(async () => {
      trail("arbol", "Quitar pareja");
      const datos = new FormData();
      datos.set("parejaId", parejaId);
      // La otra persona distingue «ya la quitaron» de «la han vuelto a crear» (plan 004, P11)
      datos.set("otraId", persona.id);
      const resultado = await quitarParejaAction(arbolId, ficha.id, datos);
      if (resultado.ok) terminar();
      else if (resultado.motivo === "sin_permiso") terminar(mensajeDeRechazo(resultado.motivo));
      else if (resultado.motivo === "pareja_no_disponible") terminar(PAREJA_YA_NO_EXISTE);
      else if (resultado.motivo === "sin_sesion") setSinSesion(true);
      else onSinDestino(resultado.motivo);
    });
  }

  return { enCurso, fallo, sinSesion, confirmar };
}

/** Se monta al preguntar: así cada pregunta empieza sin el fallo de la anterior. */
function Confirmacion(props: PropsDeConfirmacion) {
  const { enCurso, fallo, sinSesion, confirmar } = useRetirada(props);
  const pregunta = useId();
  const clases = "rounded border px-4 py-2 aria-disabled:opacity-50";

  return (
    <div role="group" aria-labelledby={pregunta} className="flex flex-col items-start gap-2">
      <p id={pregunta}>{preguntaAlQuitar(nombreCompleto(props.persona), nombreCompleto(props.ficha))}</p>
      {sinSesion && <SesionCerrada />}
      {fallo && (
        <>
          <p role="alert">No se ha podido confirmar que se haya quitado. Comprueba tu conexión.</p>
          <button type="button" onClick={confirmar} className={clases}>Reintentar</button>
        </>
      )}
      <div className="flex gap-2">
        {/* Al preguntar, el foco va a la respuesta que no cambia nada. Ya enviada, no se puede cancelar */}
        <button type="button" autoFocus aria-disabled={enCurso} onClick={enCurso ? undefined : props.onCancelar} className={clases}>
          Cancelar
        </button>
        <button type="button" aria-disabled={enCurso} onClick={confirmar} className={clases}>Quitar pareja</button>
      </div>
      <p role="status">{enCurso && "Quitando la pareja…"}</p>
    </div>
  );
}

/** Quitar una pareja borra también sus datos: antes se pregunta, en la propia página (plan 004, P12). */
export function QuitarPareja(props: Props) {
  const [preguntando, setPreguntando] = useState(false);
  const [sinDestino, setSinDestino] = useState<SinDestino>();
  const boton = useRef<HTMLButtonElement>(null);

  function cancelar() {
    setPreguntando(false);
    boton.current!.focus();
  }

  const sustituto = sustitutoDelFormulario(sinDestino, props.arbolId);
  if (sustituto) return sustituto;

  return (
    <>
      <button ref={boton} type="button" onClick={() => setPreguntando(true)} className="rounded border px-4 py-2">
        Quitar a {nombreCompleto(props.persona)} como pareja
      </button>
      {preguntando && (
        <Confirmacion {...props} onCancelar={cancelar} onRespondida={() => setPreguntando(false)} onSinDestino={setSinDestino} />
      )}
    </>
  );
}
