// Es un try/catch para una parte de la pantalla. 
// "Límite" traduce error boundary: si algo de lo que envuelve falla, solo esa sección muestra un error y el resto de la página sigue funcionando
"use client";//El componente también se ejecuta en el navegador, porque tiene que responder a un clic

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";

/** Aísla un fallo al leer el árbol; «Reintentar» vuelve a pedir los datos al servidor. 
 * 
 * captura los fallos al pintar, no los que ocurren en un clic ni los rechazos como "ciclo". 
 * Esos no son errores inesperados: llegan en el resultado de la acción.
*/
export function LimiteArbol({ children, mensaje }: { children: ReactNode; mensaje?: string }) {
  const router = useRouter();//Es el objeto de Next para navegar.
  return (
//FeatureBoundary es el componente común que captura el error, y LimiteArbol solo lo configura:
//feature="arbol": etiqueta el error en Sentry, para saber qué parte falló.
//onRetry: qué hacer al pulsar "Reintentar". Es una función que se ejecuta con el clic, como un manejador de eventos en POO.
//Por qué hace falta refresh(): 
// si el fallo fue al leer el árbol en el servidor, volver a pintar lo mismo daría el mismo error. 
// Hay que pedir los datos otra vez.
    <FeatureBoundary feature="arbol" mensaje={mensaje} onRetry={() => router.refresh()}>
      {children}
    </FeatureBoundary>
  );
}


