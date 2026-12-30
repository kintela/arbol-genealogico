import { FormularioEmail } from "@/features/auth/FormularioEmail";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";

export default function PedirEnlacePage() {
  return (
    <main>
      <FeatureBoundary feature="auth">
        <FormularioEmail peticion="reenvio" />
      </FeatureBoundary>
    </main>
  );
}
