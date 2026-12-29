import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionLista } from "@/features/arbol/presentation/SeccionLista";

export default function ListaPage() {
  return (
    <main>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando la lista…</p>}>
          <SeccionLista />
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
