import { Marco } from "@/app/_components/Marco";
import { RecargarAlVolver } from "@/shared/components/RecargarAlVolver";

export default function PrivadoLayout({ children }: LayoutProps<"/">) {
  return (
    <Marco>
      <RecargarAlVolver />
      {children}
    </Marco>
  );
}
