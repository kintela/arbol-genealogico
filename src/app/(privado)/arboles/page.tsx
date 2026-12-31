import { Suspense } from "react";
import { LimiteArbol } from "@/features/arbol/presentation/LimiteArbol";
import { SeccionMisArboles } from "@/features/arbol/presentation/SeccionMisArboles";
import { AvisoDeSesiones } from "@/features/auth/AvisoDeSesiones";

export default function ArbolesPage({ searchParams }: PageProps<"/arboles">) {
  return (
    <main className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">Mis árboles</h1>
      <Suspense>{searchParams.then(({ aviso }) => aviso === "sesiones" && <AvisoDeSesiones />)}</Suspense>
      <LimiteArbol>
        <Suspense fallback={<p role="status">Cargando tus árboles…</p>}>
          <SeccionMisArboles />
        </Suspense>
      </LimiteArbol>
    </main>
  );
}
