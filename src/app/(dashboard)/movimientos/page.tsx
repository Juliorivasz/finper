import { MovimientosList } from "@/features/dashboard/components/MovimientosList";

export default function MovimientosPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <MovimientosList />
    </div>
  );
}
