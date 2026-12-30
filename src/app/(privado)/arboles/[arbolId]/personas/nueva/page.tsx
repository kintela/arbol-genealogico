import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionAlta } from "@/features/arbol/presentation/SeccionAlta";

export default function NuevaFichaPage({ params }: PageProps<"/arboles/[arbolId]/personas/nueva">) {
  return (
    <main>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando el formulario…</p>}>
          {params.then(({ arbolId }) => (
            <SeccionAlta arbolId={arbolId} />
          ))}
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
