import { FormularioContrasena } from "@/features/auth/FormularioContrasena";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";

export default function ElegirContrasenaPage() {
  return (
    <main>
      <FeatureBoundary feature="auth">
        <FormularioContrasena />
      </FeatureBoundary>
    </main>
  );
}
