"use client";

import { useEffect } from "react";

const alRestaurar = (evento: PageTransitionEvent) => {
  if (evento.persisted) window.location.reload();
};

/** Al volver atrás, el navegador puede restaurar la página tal cual estaba: hay que pedirla de nuevo (RF-10). */
export function RecargarAlVolver() {
  useEffect(() => {
    window.addEventListener("pageshow", alRestaurar);
    return () => window.removeEventListener("pageshow", alRestaurar);
  }, []);
  return null;
}
