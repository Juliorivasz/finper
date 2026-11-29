import NumberFlow from "@number-flow/react";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getDisplayAmount } from "@/lib/currency/ratesService";
import { IncomeAverageMetrics } from "../utils/incomeCalculations";

interface IncomeSummaryCardProps {
  ingresosMes: number;
  balanceTotal: number;
  isBalanceLoading: boolean;
  isFiltered?: boolean;
  rangeMetrics?: IncomeAverageMetrics;
}

export function IncomeSummaryCard({
  ingresosMes,
  balanceTotal,
  isBalanceLoading,
  isFiltered = false,
  rangeMetrics,
}: IncomeSummaryCardProps) {
  const { displayCurrency } = useCurrencyStore();
  const { rates } = useExchangeRates();
  const blueRate = rates?.blue || 1350;

  const rawTotal = isFiltered && rangeMetrics ? rangeMetrics.total : ingresosMes;
  const showAverages = isFiltered && rangeMetrics && rangeMetrics.count > 0;

  const total = getDisplayAmount(rawTotal, displayCurrency, blueRate);
  const monthlyAvg = getDisplayAmount(rangeMetrics?.monthlyAverage || 0, displayCurrency, blueRate);
  const weeklyAvg = getDisplayAmount(rangeMetrics?.weeklyAverage || 0, displayCurrency, blueRate);
  const dailyAvg = getDisplayAmount(rangeMetrics?.dailyAverage || 0, displayCurrency, blueRate);
  const perTxAvg = getDisplayAmount(rangeMetrics?.averagePerTransaction || 0, displayCurrency, blueRate);
  const balance = getDisplayAmount(balanceTotal, displayCurrency, blueRate);

  return (
    <div className="bg-card p-4 rounded-xl border border-border shadow-sm mb-6 space-y-3.5">
      {/* 1. Totales Principales (2 Columnas) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/20 p-3.5 rounded-lg border border-border/60">
        {/* Total Ingresos */}
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider truncate">
            {isFiltered ? "Ingresos del Periodo" : "Ingresos del Mes"}
          </span>
          <span className="text-xl sm:text-2xl font-extrabold text-emerald-500 mt-0.5">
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
          <span className="text-xs text-muted-foreground mt-0.5">
            {showAverages ? `${rangeMetrics.count} cobro(s) registrados` : "Total acumulado"}
          </span>
        </div>

        {/* Balance Total */}
        <div className="flex flex-col sm:border-l border-border/70 sm:pl-4 pt-2 sm:pt-0 border-t sm:border-t-0">
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider truncate">
            Balance Total Disponible
          </span>
          <span
            className={`text-xl sm:text-2xl font-extrabold mt-0.5 ${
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
          <span className="text-xs text-muted-foreground mt-0.5">
            Disponible neto en cuenta
          </span>
        </div>
      </div>

      {/* 2. Ritmo de Ingresos: Columnas simultáneas de promedios */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-0.5">
          Ritmo y Promedios de Ingreso
        </span>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 bg-muted/10 p-3 rounded-lg border border-border/50">
          {/* Promedio Mensual */}
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Promedio Mensual
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5">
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
              {showAverages ? `~${rangeMetrics.monthsCount} mes(es)` : "Equiv. mensual"}
            </span>
          </div>

          {/* Promedio Semanal */}
          <div className="flex flex-col border-l border-border/60 pl-2.5 sm:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Promedio Semanal
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5">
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
              {showAverages ? `~${rangeMetrics.weeksCount} sem.` : "Ritmo semanal"}
            </span>
          </div>

          {/* Promedio Diario */}
          <div className="flex flex-col border-t sm:border-t-0 sm:border-l border-border/60 pt-2 sm:pt-0 sm:pl-2.5 lg:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Promedio Diario
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5">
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
              {showAverages ? `${rangeMetrics.daysCount} días` : "Por día"}
            </span>
          </div>

          {/* Promedio por Cobro (Ticket) */}
          <div className="flex flex-col border-t sm:border-t-0 border-l border-border/60 pt-2 sm:pt-0 pl-2.5 sm:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Por Cobro (Ticket)
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5">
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
              {showAverages ? `${rangeMetrics.count} cobro(s)` : "Ticket prom."}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
