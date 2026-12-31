"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Campo } from "@/shared/components/Campo";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { reportError } from "@/shared/observability/report";
import { trail } from "@/shared/observability/track";
import { codigoApartado, olvidarCodigo } from "@/shared/utils/codigo-del-enlace";
import { salirA } from "@/shared/utils/salida";
import { elegirContrasenaAction, comprobarEnlaceAction } from "./actions";
import { ContrasenaCambiada } from "./ContrasenaCambiada";
import type { ErrorContrasena } from "./domain/contrasena";
import { EnlaceNoValido } from "./EnlaceNoValido";
import { MENSAJES_DE_CONTRASENA, MENSAJES_DE_ENTRADA, SIN_CONEXION, SIN_CONFIRMAR, SIN_GUARDAR } from "./textos";

type Comprobacion = Awaited<ReturnType<typeof comprobarEnlaceAction>>;
type Guardado = Awaited<ReturnType<typeof elegirContrasenaAction>>;
type TipoDeEnlace = Extract<Comprobacion, { ok: true }>["tipo"];
type Pantalla =
  | { paso: "formulario"; tipo: TipoDeEnlace }
  | { paso: "comprobando" }
  | { paso: "no_guardada" }
  | { paso: "sin_abrir"; aviso: string }
  | { paso: "sin_sesion"; conSesion: boolean; sinCerrar: boolean }
  | { paso: "no_valido"; conSesion: boolean };

function pantallaDe(resultado: Comprobacion): Pantalla {
  if (resultado.ok) return { paso: "formulario", tipo: resultado.tipo };
  if (resultado.motivo === "no_valido") return { paso: "no_valido", conSesion: resultado.conSesion };
  return { paso: "sin_abrir", aviso: MENSAJES_DE_ENTRADA[resultado.motivo] };
}

const TITULOS: Record<TipoDeEnlace, string> = { registro: "Elige tu contraseña", recuperacion: "Elige una contraseña nueva" };

// En un registro estos motivos solo llegan si no se pudo saber el tipo del enlace: se avisa como antes.
const AVISOS_DE_RECUPERACION = {
  limite: MENSAJES_DE_ENTRADA.limite,
  fallo: SIN_GUARDAR,
  sin_confirmar: SIN_CONFIRMAR,
  sin_conexion: SIN_CONEXION,
};

const mensajeDe = (error: ErrorContrasena | undefined, campo: ErrorContrasena["campo"]) =>
  error?.campo === campo ? MENSAJES_DE_CONTRASENA[error.motivo] : undefined;

export function FormularioContrasena() {
  // Next conserva las páginas visitadas: cada visita nueva vuelve a comprobar el enlace.
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} />;
}

/** Abre el enlace y dice qué pantalla toca. */
function useEnlace() {
  const [pantalla, setPantalla] = useState<Pantalla>({ paso: "comprobando" });
  const [intento, setIntento] = useState(0);

  // Se comprueba en el navegador: el código no viaja en la dirección, así que el servidor no lo conoce al pintar.
  useEffect(() => {
    let vigente = true;
    trail("auth", "Abrir enlace");
    comprobarEnlaceAction(codigoApartado(window)).then(
      (resultado) => vigente && setPantalla(pantallaDe(resultado)),
      (error: unknown) => {
        reportError(error, { feature: "auth" });
        if (vigente) setPantalla({ paso: "sin_abrir", aviso: SIN_CONEXION });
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

  return { pantalla, setPantalla, reintentar };
}

function Formulario() {
  const { pantalla, setPantalla, reintentar } = useEnlace();
  const [error, setError] = useState<ErrorContrasena>();
  const [aviso, setAviso] = useState<string>();
  const { enCurso, fallo, enviar } = useEnvio("auth");
  // Guardada: mientras carga la página siguiente, el formulario sigue en curso.
  const [saliendo, setSaliendo] = useState(false);
  const ocupado = enCurso || saliendo;

  const esRecuperacion = pantalla.paso === "formulario" && pantalla.tipo === "recuperacion";

  const sinLlegar = esRecuperacion ? SIN_CONFIRMAR : SIN_CONEXION;
  const problema = fallo ? sinLlegar : aviso;

  function mostrar(resultado: Guardado) {
    if (resultado.ok) {
      olvidarCodigo(window);
      setSaliendo(true);
      // Carga completa: Next guardaría en memoria las páginas visitadas, con sus datos (P12).
      return salirA(resultado.destino);
    }
    if ("campo" in resultado) return setError(resultado);
    if (resultado.motivo === "sin_sesion") {
      olvidarCodigo(window);
      return setPantalla({ paso: "sin_sesion", conSesion: resultado.conSesion, sinCerrar: resultado.sinCerrar });
    }
    if (resultado.motivo === "no_valido") return setPantalla({ paso: "no_valido", conSesion: resultado.conSesion });
    if (resultado.motivo === "no_guardada") return setPantalla({ paso: "no_guardada" });
    // El enlace no se ha gastado: el formulario se queda, para reintentar.
    setAviso(esRecuperacion ? AVISOS_DE_RECUPERACION[resultado.motivo] : SIN_CONEXION);
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (saliendo) return;
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    // Las contraseñas no se conservan pase lo que pase (RF-46).
    formulario.reset();
    trail("auth", esRecuperacion ? "Elegir contraseña nueva" : "Elegir contraseña");
    setError(undefined);
    setAviso(undefined);
    enviar(async () => mostrar(await elegirContrasenaAction(codigoApartado(window), datos)));
  }

  if (pantalla.paso === "comprobando") return <p role="status">Comprobando el enlace…</p>;
  if (pantalla.paso === "no_valido") return <EnlaceNoValido conSesion={pantalla.conSesion} />;
  if (pantalla.paso === "sin_sesion") return <ContrasenaCambiada conSesion={pantalla.conSesion} sinCerrar={pantalla.sinCerrar} />;
  if (pantalla.paso === "no_guardada") {
    return <EnlaceNoValido titulo="No se ha guardado la contraseña" explicacion="Pide otro enlace para intentarlo de nuevo." />;
  }
  if (pantalla.paso === "sin_abrir") {
    return (
      <div className="flex flex-col items-start gap-2">
        <p role="alert">{pantalla.aviso}</p>
        <button type="button" onClick={reintentar} className="rounded border px-4 py-2">Reintentar</button>
      </div>
    );
  }

  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">{TITULOS[pantalla.tipo]}</h1>
      <form method="post" noValidate onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-4">
        <Campo nombre="contrasena" etiqueta="Contraseña" valorInicial="" tipo="password" autoCompletar="new-password" obligatorio ayuda="Entre 8 y 72 caracteres." error={mensajeDe(error, "contrasena")} />
        <Campo nombre="repeticion" etiqueta="Repite la contraseña" valorInicial="" tipo="password" autoCompletar="new-password" obligatorio error={mensajeDe(error, "repeticion")} />
        {problema && <p role="alert">{problema}</p>}
        {problema === SIN_CONFIRMAR && (
          <p className="flex gap-4">
            <Link href="/entrar" className="underline">Iniciar sesión</Link>
            <Link href="/recuperar-contrasena" className="underline">Pedir otro enlace</Link>
          </p>
        )}
        <button type="submit" aria-disabled={ocupado} className="rounded border px-4 py-2 aria-disabled:opacity-50">
          Guardar contraseña
        </button>
        <p role="status">{ocupado && "Guardando…"}</p>
      </form>
    </section>
  );
}
