import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionEdicion } from "@/features/arbol/presentation/SeccionEdicion";

export default function EditarFichaPage({ params }: PageProps<"/personas/[id]/editar">) {
  return (
    <main>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando la ficha…</p>}>
          {params.then(({ id }) => (
            <SeccionEdicion id={id} />
          ))}
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
