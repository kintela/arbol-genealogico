import { Suspense } from "react";
import { FormularioPersona } from "@/features/arbol/presentation/FormularioPersona";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";

export default function NuevaFichaPage() {
  return (
    <main>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando el formulario…</p>}>
          <FormularioPersona />
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
