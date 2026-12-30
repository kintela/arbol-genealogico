"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Campo } from "@/shared/components/Campo";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { trail } from "@/shared/observability/track";
import type { ArbolId } from "../domain/arbol-id";
import { crearArbolAction, renombrarArbolAction } from "./actions";
import { ArbolNoDisponible } from "./ArbolNoDisponible";
import { rutaDeArbol, RUTA_DE_MIS_ARBOLES } from "./rutas";
import { SesionCerrada } from "./SesionCerrada";
import { mensajeDeLimiteDeArboles, MENSAJES_DE_NOMBRE_DE_ARBOL, SOLO_EL_PROPIETARIO } from "./textos";

type Resultado = Awaited<ReturnType<typeof crearArbolAction> | ReturnType<typeof renombrarArbolAction>>;
type Rechazo = Extract<Resultado, { ok: false }>;
type Arbol = { id: ArbolId; nombre: string };

const CREAR = {
  titulo: "Nuevo árbol",
  boton: "Crear árbol",
  rastro: "Crear árbol",
  enCurso: "Creando el árbol…",
  fallo: "No se ha podido confirmar la creación. Comprueba tu conexión.",
};

const CAMBIAR: typeof CREAR = {
  titulo: "Cambiar el nombre",
  boton: "Guardar nombre",
  rastro: "Renombrar árbol",
  enCurso: "Guardando el nombre…",
  fallo: "No se ha podido confirmar el guardado. Comprueba tu conexión.",
};

/** Sin `arbol` crea uno; con él, le cambia el nombre. */
export function FormularioArbol({ arbol }: { arbol?: Arbol }) {
  // Next conserva las páginas visitadas: cada visita nueva, o un nombre ya cambiado, empieza de cero
  const { bfcacheId } = useRouter();
  return <Formulario key={JSON.stringify([bfcacheId, arbol?.nombre])} arbol={arbol} />;
}

/** Lo que acompaña al campo cuando el motivo no es del nombre escrito. */
function Aviso({ rechazo }: { rechazo: Rechazo | undefined }) {
  if (rechazo?.motivo === "sin_sesion") return <SesionCerrada />;
  if (rechazo?.motivo === "sin_permiso") return <p role="alert">{SOLO_EL_PROPIETARIO}</p>;
  if (rechazo?.motivo !== "limite_de_arboles") return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <p role="alert">{mensajeDeLimiteDeArboles(rechazo.limite)}</p>
      <Link href={RUTA_DE_MIS_ARBOLES} className="underline">Ir a Mis árboles</Link>
    </div>
  );
}

function Formulario({ arbol }: { arbol?: Arbol }) {
  const router = useRouter();
  const { enCurso, fallo, enviar } = useEnvio("arbol");
  const [rechazo, setRechazo] = useState<Rechazo>();
  const textos = arbol ? CAMBIAR : CREAR;
  const error = rechazo?.motivo === "datos_no_validos" ? rechazo.errores.nombre : undefined;

  async function guardar(formulario: HTMLFormElement, datos: FormData) {
    const resultado = arbol ? await renombrarArbolAction(arbol.id, datos) : await crearArbolAction(datos);
    if (!resultado.ok) return setRechazo(resultado);
    // Next conserva oculta esta página: al volver a crear, el campo tiene que estar vacío
    if (!arbol) formulario.reset();
    router.push(arbol ? rutaDeArbol(arbol.id) : RUTA_DE_MIS_ARBOLES);
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    trail("arbol", textos.rastro);
    setRechazo(undefined);
    enviar(() => guardar(formulario, datos));
  }

  if (rechazo?.motivo === "arbol_no_disponible") return <ArbolNoDisponible />;

  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">{textos.titulo}</h1>
      <form method="post" noValidate onSubmit={alEnviar} className="flex w-full max-w-md flex-col items-start gap-4">
        <Campo
          nombre="nombre"
          etiqueta="Nombre del árbol"
          valorInicial={arbol?.nombre ?? ""}
          obligatorio
          error={error && MENSAJES_DE_NOMBRE_DE_ARBOL[error]}
        />
        <Aviso rechazo={rechazo} />
        {fallo && <p role="alert">{textos.fallo}</p>}
        <button type="submit" aria-disabled={enCurso} className="rounded border px-4 py-2 aria-disabled:opacity-50">
          {textos.boton}
        </button>
        <p role="status">{enCurso && textos.enCurso}</p>
      </form>
      {arbol && (
        <Link href={rutaDeArbol(arbol.id)} className="underline underline-offset-4">Volver a la lista</Link>
      )}
    </section>
  );
}
