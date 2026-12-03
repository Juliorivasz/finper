import { AdvancedInvestmentCharts } from "@/features/investments/components/AdvancedInvestmentCharts";

export const metadata = {
  title: "Análisis de Inversiones | Finper",
  description: "Evolución histórica patrimonial en USD/ARS, distribución y proyecciones TNA.",
};

export default function InvestmentsChartsPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-24 sm:pb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <AdvancedInvestmentCharts />
    </div>
  );
}
