import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionNombre } from "@/features/arbol/presentation/SeccionNombre";

export default function NombreDelArbolPage({ params }: PageProps<"/arboles/[arbolId]/nombre">) {
  return (
    <main>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando el formulario…</p>}>
          {params.then(({ arbolId }) => (
            <SeccionNombre arbolId={arbolId} />
          ))}
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
