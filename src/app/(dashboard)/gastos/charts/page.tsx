"use client";

import { AdvancedExpenseCharts } from "@/features/expenses/components/AdvancedExpenseCharts";

export default function ExpensesChartsPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <AdvancedExpenseCharts />
    </div>
  );
}
