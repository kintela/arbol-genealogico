import { FormularioEmail } from "@/features/auth/FormularioEmail";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";

export default function RecuperarContrasenaPage() {
  return (
    <main>
      <FeatureBoundary feature="auth">
        <FormularioEmail peticion="recuperacion" />
      </FeatureBoundary>
    </main>
  );
}
