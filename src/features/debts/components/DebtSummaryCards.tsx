"use client";

import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency } from "@/lib/utils";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getDisplayAmount } from "@/lib/currency/ratesService";

interface DebtSummaryCardsProps {
  porPagar: number;
  porCobrar: number;
}

export function DebtSummaryCards({ porPagar, porCobrar }: DebtSummaryCardsProps) {
  const { displayCurrency } = useCurrencyStore();
  const { rates } = useExchangeRates();
  const blueRate = rates?.blue || 1350;
  const currSym = displayCurrency === "USD" ? "US$ " : "$";

  const pagarDisp = getDisplayAmount(porPagar, displayCurrency, blueRate);
  const cobrarDisp = getDisplayAmount(porCobrar, displayCurrency, blueRate);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <StatCard
        variant="danger"
        title="Yo debo (Por Pagar)"
        amount={`${currSym}${formatCurrency(pagarDisp.amount)}`}
        icon={<ArrowUpRight className="h-6 w-6 text-red-500" />}
      />
      <StatCard
        variant="success"
        title="Me deben (Por Cobrar)"
        amount={`${currSym}${formatCurrency(cobrarDisp.amount)}`}
        icon={<ArrowDownRight className="h-6 w-6 text-green-500" />}
      />
    </div>
  );
}
