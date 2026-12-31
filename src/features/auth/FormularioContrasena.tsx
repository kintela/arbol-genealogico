"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Campo } from "@/shared/components/Campo";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { codigoApartado, olvidarCodigo } from "@/shared/utils/codigo-del-enlace";
import { salirA } from "@/shared/utils/salida";
import { completarCuentaAction, comprobarEnlaceAction } from "./actions";
import type { ErrorContrasena } from "./domain/contrasena";
import { EnlaceNoValido } from "./EnlaceNoValido";
import { MENSAJES_DE_CONTRASENA, SIN_CONEXION } from "./textos";

type Comprobacion = Awaited<ReturnType<typeof comprobarEnlaceAction>>;
type Guardado = Awaited<ReturnType<typeof completarCuentaAction>>;
type Pantalla =
  | { paso: "comprobando" | "formulario" | "sin_conexion" | "no_guardada" }
  | { paso: "no_valido"; conSesion: boolean };

function pantallaDe(resultado: Comprobacion): Pantalla {
  if (resultado.ok) return { paso: "formulario" };
  return resultado.motivo === "no_valido" ? { paso: "no_valido", conSesion: resultado.conSesion } : { paso: "sin_conexion" };
}

const mensajeDe = (error: ErrorContrasena | undefined, campo: ErrorContrasena["campo"]) =>
  error?.campo === campo ? MENSAJES_DE_CONTRASENA[error.motivo] : undefined;

export function FormularioContrasena() {
  // Next conserva las páginas visitadas: cada visita nueva vuelve a comprobar el enlace.
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} />;
}

function Formulario() {
  const [pantalla, setPantalla] = useState<Pantalla>({ paso: "comprobando" });
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState<ErrorContrasena>();
  const [sinRespuesta, setSinRespuesta] = useState(false);
  const { enCurso, fallo, enviar } = useEnvio("auth");

  // Se comprueba en el navegador: el código no viaja en la dirección, así que el servidor no lo conoce al pintar.
  useEffect(() => {
    let vigente = true;
    trail("auth", "Abrir enlace");
    comprobarEnlaceAction(codigoApartado(window)).then(
      (resultado) => vigente && setPantalla(pantallaDe(resultado)),
      (error: unknown) => {
        reportError(error, { feature: "auth" });
        if (vigente) setPantalla({ paso: "sin_conexion" });
      },
    );
    return () => {
      vigente = false;
    };
  }, [intento]);

  function reintentar() {
    setPantalla({ paso: "comprobando" });
    setIntento((anterior) => anterior + 1);
  }

  function mostrar(resultado: Guardado) {
    if (resultado.ok) {
      olvidarCodigo(window);
      // Carga completa: Next guardaría en memoria las páginas visitadas, con sus datos (P12).
      return salirA(resultado.destino);
    }
    if ("campo" in resultado) return setError(resultado);
    if (resultado.motivo === "sin_conexion") return setSinRespuesta(true);
    setPantalla(resultado.motivo === "no_valido" ? { paso: "no_valido", conSesion: resultado.conSesion } : { paso: "no_guardada" });
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    // Las contraseñas no se conservan pase lo que pase (RF-46).
    formulario.reset();
    trail("auth", "Elegir contraseña");
    setError(undefined);
    setSinRespuesta(false);
    enviar(async () => mostrar(await completarCuentaAction(codigoApartado(window), datos)));
  }

  if (pantalla.paso === "comprobando") return <p role="status">Comprobando el enlace…</p>;
  if (pantalla.paso === "no_valido") return <EnlaceNoValido conSesion={pantalla.conSesion} />;
  if (pantalla.paso === "no_guardada") {
    return <EnlaceNoValido titulo="No se ha guardado la contraseña" explicacion="Pide otro enlace para intentarlo de nuevo." />;
  }
  if (pantalla.paso === "sin_conexion") {
    return (
      <div className="flex flex-col items-start gap-2">
        <p role="alert">{SIN_CONEXION}</p>
        <button type="button" onClick={reintentar} className="rounded border px-4 py-2">Reintentar</button>
      </div>
    );
  }

  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">Elige tu contraseña</h1>
      <form method="post" noValidate onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-4">
        <Campo nombre="contrasena" etiqueta="Contraseña" valorInicial="" tipo="password" autoCompletar="new-password" obligatorio ayuda="Entre 8 y 72 caracteres." error={mensajeDe(error, "contrasena")} />
        <Campo nombre="repeticion" etiqueta="Repite la contraseña" valorInicial="" tipo="password" autoCompletar="new-password" obligatorio error={mensajeDe(error, "repeticion")} />
        {(fallo || sinRespuesta) && <p role="alert">{SIN_CONEXION}</p>}
        <button type="submit" aria-disabled={enCurso} className="rounded border px-4 py-2 aria-disabled:opacity-50">
          Guardar contraseña
        </button>
        <p role="status">{enCurso && "Guardando…"}</p>
      </form>
    </section>
  );
}
