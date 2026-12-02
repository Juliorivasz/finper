import { IncomeList } from "@/features/incomes/components/IncomeList";

export const metadata = {
  title: "Ingresos | Finper",
  description: "Gestiona tus ingresos y fuentes de dinero.",
};

export default function IncomesPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <IncomeList />
    </div>
  );
}
