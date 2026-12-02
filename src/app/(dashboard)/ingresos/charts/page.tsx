"use client";

import { AdvancedIncomeCharts } from "@/features/incomes/components/AdvancedIncomeCharts";

export default function IncomesChartsPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <AdvancedIncomeCharts />
    </div>
  );
}
