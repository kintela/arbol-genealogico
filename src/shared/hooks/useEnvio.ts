// Un hook es una función, siempre con nombre use..., que le da al componente de REact memoria y otras capacidades de React.
// Este hook Gestiona el envío de algo al servidor: si está en curso, si falló y que no se envíe dos veces. 
// Usa tres hooks de React:useTransition, useState y useRef

import { useRef, useState, useTransition } from "react";
import { reportError } from "@/shared/observability/report";

/** Envía una operación al servidor, dice si está en curso y captura el fallo de red. */
export function useEnvio(feature: string) {
  const [enCurso, iniciar] = useTransition();//da enCurso (true mientras se envía) e iniciar (para lanzar la operación).
  const [fallo, setFallo] = useState(false);//guarda si hubo fallo. Al cambiarlo, se repinta la pantalla.

  // `enCurso` llega con el siguiente pintado: el cerrojo frena ya la segunda pulsación
  // guarda ocupado en .current. También se conserva, pero cambiarlo no repinta.
  const ocupado = useRef(false);

  function enviar(operacion: () => Promise<void>) {
    if (ocupado.current) return;
    ocupado.current = true;
    setFallo(false);
    iniciar(async () => {
      try {
        await operacion();
      } catch (error) {
        reportError(error, { feature });
        setFallo(true);
      } finally {
        ocupado.current = false;
      }
    });
  }

  return { enCurso, fallo, enviar };
}
