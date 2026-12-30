import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionMisArboles } from "@/features/arbol/presentation/SeccionMisArboles";

export default function ArbolesPage() {
  return (
    <main className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">Mis árboles</h1>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando tus árboles…</p>}>
          <SeccionMisArboles />
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
