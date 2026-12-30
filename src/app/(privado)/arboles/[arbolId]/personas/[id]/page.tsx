import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionFicha } from "@/features/arbol/presentation/SeccionFicha";

export default function FichaPage({ params }: PageProps<"/arboles/[arbolId]/personas/[id]">) {
  return (
    <main>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando la ficha…</p>}>
          {params.then(({ arbolId, id }) => (
            <SeccionFicha arbolId={arbolId} id={id} />
          ))}
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
