"use client";

import NumberFlow from "@number-flow/react";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getDisplayAmount } from "@/lib/currency/ratesService";
import { ExpenseAverageMetrics } from "../utils/expenseCalculations";

interface ExpenseSummaryCardProps {
  gastosMes: number;
  balanceTotal: number;
  isBalanceLoading: boolean;
  isFiltered?: boolean;
  rangeMetrics?: ExpenseAverageMetrics;
}

export function ExpenseSummaryCard({
  gastosMes,
  balanceTotal,
  isBalanceLoading,
  isFiltered = false,
  rangeMetrics,
}: ExpenseSummaryCardProps) {
  const { displayCurrency } = useCurrencyStore();
  const { rates } = useExchangeRates();
  const blueRate = rates?.blue || 1350;

  const rawTotal = isFiltered && rangeMetrics ? rangeMetrics.total : gastosMes;
  const showAverages = Boolean(rangeMetrics && rangeMetrics.count > 0);

  const total = getDisplayAmount(rawTotal, displayCurrency, blueRate);
  const monthlyAvg = getDisplayAmount(rangeMetrics?.monthlyAverage || 0, displayCurrency, blueRate);
  const weeklyAvg = getDisplayAmount(rangeMetrics?.weeklyAverage || 0, displayCurrency, blueRate);
  const dailyAvg = getDisplayAmount(rangeMetrics?.dailyAverage || 0, displayCurrency, blueRate);
  const perTxAvg = getDisplayAmount(rangeMetrics?.averagePerTransaction || 0, displayCurrency, blueRate);
  const balance = getDisplayAmount(balanceTotal, displayCurrency, blueRate);

  return (
    <div className="bg-card p-4 rounded-xl border border-border shadow-sm mb-6 space-y-3.5 overflow-x-hidden">
      {/* 1. Totales Principales (2 Columnas) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/20 p-3.5 rounded-lg border border-border/60">
        {/* Total Gastos */}
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider truncate">
            {isFiltered ? "Gastos del Periodo" : "Gastos del Mes"}
          </span>
          <span className="text-xl sm:text-2xl font-extrabold text-red-500 mt-0.5 truncate">
            {isBalanceLoading ? (
              "..."
            ) : (
              <NumberFlow
                value={total.amount}
                locales="es-AR"
                format={{ style: "currency", currency: total.currency, minimumFractionDigits: 2 }}
              />
            )}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5 truncate">
            {showAverages && rangeMetrics
              ? `${rangeMetrics.count} gasto(s) ${isFiltered ? "en el rango" : "registrados"}`
              : "Total del mes actual"}
          </span>
        </div>

        {/* Balance Total */}
        <div className="flex flex-col min-w-0 sm:border-l border-border/70 sm:pl-4 pt-2 sm:pt-0 border-t sm:border-t-0">
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider truncate">
            Balance Total Disponible
          </span>
          <span
            className={`text-xl sm:text-2xl font-extrabold mt-0.5 truncate ${
              balanceTotal > 0
                ? "text-emerald-500"
                : balanceTotal < 0
                ? "text-red-500"
                : "text-foreground"
            }`}
          >
            {isBalanceLoading ? (
              "..."
            ) : (
              <NumberFlow
                value={balance.amount}
                locales="es-AR"
                format={{ style: "currency", currency: balance.currency, minimumFractionDigits: 2 }}
              />
            )}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5 truncate">
            Disponible neto en cuenta
          </span>
        </div>
      </div>

      {/* 2. Ritmo de Gastos: 4 Columnas Simultáneas */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-0.5">
          Ritmo y Promedios de Gasto {isFiltered ? "(Rango)" : "(Histórico)"}
        </span>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 bg-muted/10 p-3 rounded-lg border border-border/50">
          {/* Promedio Mensual */}
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Promedio Mensual
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
              {isBalanceLoading || !showAverages ? (
                "—"
              ) : (
                <NumberFlow
                  value={monthlyAvg.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: monthlyAvg.currency, minimumFractionDigits: 2 }}
                />
              )}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              {showAverages && rangeMetrics ? `~${rangeMetrics.monthsCount} mes(es)` : "Costo de vida"}
            </span>
          </div>

          {/* Promedio Semanal */}
          <div className="flex flex-col min-w-0 border-l border-border/60 pl-2.5 sm:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Promedio Semanal
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
              {isBalanceLoading || !showAverages ? (
                "—"
              ) : (
                <NumberFlow
                  value={weeklyAvg.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: weeklyAvg.currency, minimumFractionDigits: 2 }}
                />
              )}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              {showAverages && rangeMetrics ? `~${rangeMetrics.weeksCount} sem.` : "Ritmo semanal"}
            </span>
          </div>

          {/* Promedio Diario */}
          <div className="flex flex-col min-w-0 border-t lg:border-t-0 lg:border-l border-border/60 pt-2 lg:pt-0 lg:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Promedio Diario
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
              {isBalanceLoading || !showAverages ? (
                "—"
              ) : (
                <NumberFlow
                  value={dailyAvg.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: dailyAvg.currency, minimumFractionDigits: 2 }}
                />
              )}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              {showAverages && rangeMetrics ? `${rangeMetrics.daysCount} días` : "Por día"}
            </span>
          </div>

          {/* Ticket Promedio */}
          <div className="flex flex-col min-w-0 border-t lg:border-t-0 border-l border-border/60 pt-2 lg:pt-0 pl-2.5 sm:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Ticket Promedio
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
              {isBalanceLoading || !showAverages ? (
                "—"
              ) : (
                <NumberFlow
                  value={perTxAvg.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: perTxAvg.currency, minimumFractionDigits: 2 }}
                />
              )}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              {showAverages && rangeMetrics ? `${rangeMetrics.count} compra(s)` : "Por compra"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
