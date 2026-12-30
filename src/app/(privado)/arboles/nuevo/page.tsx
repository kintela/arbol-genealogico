import { FormularioArbol } from "@/features/arbol/presentation/FormularioArbol";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";

export default function NuevoArbolPage() {
  return (
    <main>
      <FeatureBoundary feature="arbol">
        <FormularioArbol />
      </FeatureBoundary>
    </main>
  );
}
