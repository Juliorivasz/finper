"use client";

import { useMemo, useState } from "react";
import { CalendarRange } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getEffectiveDebtPendingRate } from "@/lib/currency/ratesService";
import { useGetIncomes } from "@/features/incomes/hooks/useIncomes";
import { calculateIncomeAverages } from "@/features/incomes/utils/incomeCalculations";
import { Debt } from "../types";
import {
  buildMonthlyDueChartData,
  buildMonthlyDueProjection,
  calculateMonthlyDueKpis,
} from "../utils/debtMonthlyDueCalculations";
import { DebtMonthlyDueKpis } from "./DebtMonthlyDueKpis";
import { DebtMonthlyDueBarChart } from "./DebtMonthlyDueBarChart";
import { DebtMonthlyDueMonthDialog } from "./DebtMonthlyDueMonthDialog";

interface DebtMonthlyDueCardProps {
  debts: Debt[];
  typeFilter: "all" | "payable" | "receivable";
}

/** Meses completos previos usados para el ingreso promedio de referencia. */
const INCOME_AVERAGE_MONTHS = 6;

export function DebtMonthlyDueCard({ debts, typeFilter }: DebtMonthlyDueCardProps) {
  const { rates } = useExchangeRates();
  const { data: incomes } = useGetIncomes();
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);

  const projection = useMemo(
    () =>
      buildMonthlyDueProjection(debts, {
        today: new Date(),
        typeFilter,
        getRateToArs: (debt) => getEffectiveDebtPendingRate(debt, rates).rate,
      }),
    [debts, typeFilter, rates]
  );

  const chartData = useMemo(() => buildMonthlyDueChartData(projection.buckets), [projection.buckets]);

  const direction = typeFilter === "receivable" ? "receivable" : "payable";
  const kpis = useMemo(
    () => calculateMonthlyDueKpis(projection.buckets, direction),
    [projection.buckets, direction]
  );

  // Ingreso promedio de los últimos N meses completos (solo tiene sentido contra lo que hay que pagar)
  const incomeAverage = useMemo(() => {
    if (direction !== "payable" || !incomes || incomes.length === 0) return null;
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth() - INCOME_AVERAGE_MONTHS, 1);
    const to = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    const inRange = incomes.filter((inc) => {
      const d = new Date(`${inc.date.split("T")[0]}T12:00:00`);
      return d >= from && d <= to;
    });
    if (inRange.length === 0) return null;
    return calculateIncomeAverages(inRange, { from, to }).monthlyAverage;
  }, [incomes, direction]);

  const selectedBucket = projection.buckets.find((b) => b.monthKey === selectedMonthKey) ?? null;
  const undatedTotal = projection.undated.reduce((sum, d) => sum + d.amountArs, 0);

  return (
    <Card className="bg-card border-border min-w-0 overflow-x-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <CalendarRange className="w-4 h-4 text-primary" />
          Vencimientos por mes
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Cuánto vence cada mes según la fecha de vencimiento y las cuotas pendientes, desde hoy hasta la última cuota.
          Lo vencido se suma al mes actual con su mora.
        </p>
      </CardHeader>

      <CardContent className="space-y-4 p-4 pt-0">
        {projection.buckets.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No hay vencimientos pendientes con fecha.
          </div>
        ) : (
          <>
            <DebtMonthlyDueKpis
              kpis={kpis}
              directionLabel={direction === "payable" ? "a pagar" : "a cobrar"}
              incomeAverage={incomeAverage}
            />
            <DebtMonthlyDueBarChart
              data={chartData}
              incomeAverage={incomeAverage}
              onSelectMonth={setSelectedMonthKey}
            />
          </>
        )}

        {projection.undated.length > 0 && (
          <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground min-w-0">
            <p className="font-medium text-foreground">
              Sin fecha de vencimiento: ${formatCurrency(undatedTotal)}
            </p>
            <p className="break-words">
              {projection.undated.map((d) => d.title).join(" · ")} — no se incluyen en el gráfico.
            </p>
          </div>
        )}
      </CardContent>

      <DebtMonthlyDueMonthDialog bucket={selectedBucket} onClose={() => setSelectedMonthKey(null)} />
    </Card>
  );
}
