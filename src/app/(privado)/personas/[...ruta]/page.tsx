import { FichaNoDisponible } from "@/features/arbol/presentation/FichaNoDisponible";

/** Los enlaces guardados de la versión en memoria: sus fichas ya no existen (spec 002, casos límite). */
export default function EnlaceAntiguoPage() {
  return (
    <main>
      <FichaNoDisponible />
    </main>
  );
}
