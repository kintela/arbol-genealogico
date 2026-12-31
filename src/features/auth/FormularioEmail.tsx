"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Campo } from "@/shared/components/Campo";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { trail } from "@/shared/observability/track";
import { pedirEnlaceAction, recuperarAction, registrarseAction } from "./actions";
import { RevisaTuCorreo } from "./RevisaTuCorreo";
import { MENSAJES_DE_EMAIL, SIN_CONEXION } from "./textos";

const YA_TIENES = "¿Ya tienes cuenta?";
const ENVIARME = "Enviarme el enlace";

const PANTALLAS = {
  registro: { titulo: "Crear una cuenta", boton: "Registrarme", paso: "Registrarse", accion: registrarseAction, pregunta: YA_TIENES },
  reenvio: { titulo: "Pedir otro enlace", boton: ENVIARME, paso: "Pedir enlace", accion: pedirEnlaceAction, pregunta: YA_TIENES },
  recuperacion: {
    titulo: "Recuperar la contraseña",
    boton: ENVIARME,
    paso: "Recuperar contraseña",
    accion: recuperarAction,
    pregunta: "¿Recuerdas tu contraseña?",
  },
};

type Props = { peticion: keyof typeof PANTALLAS };

/** Registrarse, pedir otro enlace y recuperar la contraseña: solo piden el email y no revelan si tiene cuenta. */
export function FormularioEmail({ peticion }: Props) {
  // Next conserva las páginas visitadas: cada visita nueva empieza de cero.
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} peticion={peticion} />;
}

function Formulario({ peticion }: Props) {
  const { titulo, boton, paso, accion, pregunta } = PANTALLAS[peticion];
  const { enCurso, fallo, enviar } = useEnvio("auth");
  const [error, setError] = useState<string>();
  const [sinRespuesta, setSinRespuesta] = useState(false);
  const [enviado, setEnviado] = useState(false);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    trail("auth", paso);
    setError(undefined);
    setSinRespuesta(false);
    enviar(async () => {
      const resultado = await accion(datos);
      if (resultado.ok) return setEnviado(true);
      if (resultado.motivo === "sin_conexion") setSinRespuesta(true);
      else setError(MENSAJES_DE_EMAIL[resultado.motivo]);
    });
  }

  if (enviado) {
    const alPedirOtro = peticion === "registro" ? undefined : () => setEnviado(false);
    return <RevisaTuCorreo recuperacion={peticion === "recuperacion"} alPedirOtro={alPedirOtro} />;
  }

  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">{titulo}</h1>
      <form method="post" noValidate onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-4">
        <Campo nombre="email" etiqueta="Email" valorInicial="" tipo="email" autoCompletar="email" obligatorio error={error} />
        {(fallo || sinRespuesta) && (
          <div className="flex flex-col items-start gap-2">
            <p role="alert">{SIN_CONEXION}</p>
            <button type="submit" className="rounded border px-4 py-2">Reintentar</button>
          </div>
        )}
        <button type="submit" aria-disabled={enCurso} className="rounded border px-4 py-2 aria-disabled:opacity-50">
          {boton}
        </button>
        <p role="status">{enCurso && "Enviando…"}</p>
      </form>
      <p>
        {pregunta} <Link href="/entrar" className="underline">Iniciar sesión</Link>
      </p>
    </section>
  );
}
