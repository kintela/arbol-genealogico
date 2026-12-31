"use client";

import { useState } from "react";
import { useEnvio } from "@/shared/hooks/useEnvio";
import { trail } from "@/shared/observability/track";
import { salirA } from "@/shared/utils/salida";
import { cerrarSesionAction } from "./actions";
import { SESION_SIN_CERRAR } from "./textos";

export function CerrarSesion() {
  const { enCurso, fallo, enviar } = useEnvio("auth");
  const [sinConfirmar, setSinConfirmar] = useState(false);

  function cerrar() {
    trail("auth", "Cerrar sesión");
    setSinConfirmar(false);
    enviar(async () => {
      const resultado = await cerrarSesionAction();
      if (!resultado.ok) return setSinConfirmar(true);
      // Carga completa: así no queda en memoria ninguna página con datos (RF-10, P12).
      salirA(resultado.destino);
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button type="button" onClick={cerrar} aria-disabled={enCurso} className="rounded border px-4 py-2 aria-disabled:opacity-50">
        Cerrar sesión
      </button>
      {(fallo || sinConfirmar) && (
        <div className="flex flex-col items-end gap-2">
          <p role="alert">{SESION_SIN_CERRAR}</p>
          <button type="button" onClick={cerrar} className="rounded border px-4 py-2">Reintentar</button>
        </div>
      )}
      <p role="status">{enCurso && "Cerrando la sesión…"}</p>
    </div>
  );
}
