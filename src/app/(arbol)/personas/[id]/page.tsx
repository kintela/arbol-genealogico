import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionFicha } from "@/features/arbol/presentation/SeccionFicha";

export default function FichaPage({ params }: PageProps<"/personas/[id]">) {
  return (
    <main>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando la ficha…</p>}>
          {params.then(({ id }) => (
            <SeccionFicha id={id} />
          ))}
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
