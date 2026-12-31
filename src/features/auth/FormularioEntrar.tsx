"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Campo } from "@/shared/components/Campo";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { trail } from "@/shared/observability/track";
import { salirA } from "@/shared/utils/salida";
import { iniciarSesionAction } from "./actions";
import { FALTA_LA_CONTRASENA_AL_ENTRAR, MENSAJES_DE_EMAIL, MENSAJES_DE_ENTRADA, SIN_CONEXION } from "./textos";

type Errores = { email?: string; contrasena?: string; general?: string };
type Rechazo = Extract<Awaited<ReturnType<typeof iniciarSesionAction>>, { ok: false }>;

function erroresDe(rechazo: Rechazo): Errores {
  if (rechazo.motivo !== "campos") return { general: MENSAJES_DE_ENTRADA[rechazo.motivo] };
  return {
    email: rechazo.email && MENSAJES_DE_EMAIL[rechazo.email],
    contrasena: rechazo.contrasena && FALTA_LA_CONTRASENA_AL_ENTRAR,
  };
}

export function FormularioEntrar() {
  // Next conserva las páginas visitadas: cada visita nueva empieza de cero.
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} />;
}

function Formulario() {
  const { enCurso, fallo, enviar } = useEnvio("auth");
  const [errores, setErrores] = useState<Errores>({});
  const general = fallo ? SIN_CONEXION : errores.general;

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    // El email se conserva; la contraseña, no (RF-7).
    (formulario.elements.namedItem("contrasena") as HTMLInputElement).value = "";
    trail("auth", "Iniciar sesión");
    setErrores({});
    enviar(async () => {
      // La dirección se lee al enviar: así la página no depende de los parámetros para pintarse.
      const volver = new URLSearchParams(window.location.search).get("volver") ?? "";
      const resultado = await iniciarSesionAction(volver, datos);
      // Carga completa: Next guardaría en memoria las páginas visitadas, con sus datos (P12).
      if (resultado.ok) return salirA(resultado.destino);
      setErrores(erroresDe(resultado));
    });
  }

  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">Iniciar sesión</h1>
      <form method="post" noValidate onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-4">
        <Campo nombre="email" etiqueta="Email" valorInicial="" tipo="email" autoCompletar="email" obligatorio error={errores.email} />
        <Campo nombre="contrasena" etiqueta="Contraseña" valorInicial="" tipo="password" autoCompletar="current-password" obligatorio error={errores.contrasena} />
        {general && <p role="alert">{general}</p>}
        <button type="submit" aria-disabled={enCurso} className="rounded border px-4 py-2 aria-disabled:opacity-50">
          Entrar
        </button>
        <p role="status">{enCurso && "Entrando…"}</p>
      </form>
      <p>
        ¿Has olvidado la contraseña? <Link href="/recuperar-contrasena" className="underline">Recuperar la contraseña</Link>
      </p>
      <p>
        ¿No terminaste el registro? <Link href="/pedir-enlace" className="underline">Pedir otro enlace</Link>
      </p>
      <p>
        ¿No tienes cuenta? <Link href="/registro" className="underline">Crear una cuenta</Link>
      </p>
    </section>
  );
}
