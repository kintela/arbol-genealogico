import { FormularioEntrar } from "@/features/auth/FormularioEntrar";
import { FeatureBoundary } from "@/shared/components/FeatureBoundary";

export default function EntrarPage() {
  return (
    <main>
      <FeatureBoundary feature="auth">
        <FormularioEntrar />
      </FeatureBoundary>
    </main>
  );
}
