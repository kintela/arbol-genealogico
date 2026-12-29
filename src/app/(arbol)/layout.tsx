import { AvisoTemporal } from "@/features/arbol/presentation/AvisoTemporal";

export default function ArbolLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6">
      <AvisoTemporal />
      {children}
    </div>
  );
}
