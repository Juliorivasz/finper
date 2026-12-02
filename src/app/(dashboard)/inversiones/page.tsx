import { InvestmentList } from "@/features/investments/components/InvestmentList";

export const metadata = {
  title: "Inversiones y Ahorros | Finper",
  description: "Control histórico de ahorros e inversiones frente a la inflación.",
};

export default function InvestmentsPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-4 pb-24 sm:pb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <InvestmentList />
    </div>
  );
}
