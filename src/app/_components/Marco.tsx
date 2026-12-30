import { Suspense, type ReactNode } from "react";
import { SesionAbierta } from "@/features/auth/SesionAbierta";
import { AvisoDePruebas } from "@/shared/components/AvisoDePruebas";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";

/** Lo que llevan todas las pantallas: el aviso de la versión en pruebas y, con sesión, cómo cerrarla (RF-9). */
export function Marco({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6">
      <AvisoDePruebas />
      <FeatureBoundary feature="auth">
        <Suspense>
          <SesionAbierta />
        </Suspense>
      </FeatureBoundary>
      {children}
    </div>
  );
}
