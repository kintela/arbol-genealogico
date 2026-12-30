import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionLista } from "@/features/arbol/presentation/SeccionLista";

export default function ArbolPage({ params }: PageProps<"/arboles/[arbolId]">) {
  return (
    <main>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando la lista…</p>}>
          {params.then(({ arbolId }) => (
            <SeccionLista arbolId={arbolId} />
          ))}
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
