"use client";

import { useState, useMemo } from "react";
import NumberFlow from "@number-flow/react";
import { Activity, TrendingUp, TrendingDown, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, formatCurrency } from "@/lib/utils";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getDisplayAmount } from "@/lib/currency/ratesService";
import { Income } from "@/features/incomes/types";
import { Expense } from "@/features/expenses/types";
import { Debt } from "@/features/debts/types";
import {
  calculateGlobalFinancialMetrics,
  GlobalAveragesWindow,
} from "../utils/globalAveragesCalculations";

const WINDOW_OPTIONS: { value: GlobalAveragesWindow; label: string }[] = [
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" },
  { value: "this_year", label: "Año" },
  { value: "all", label: "Todo" },
];

interface DashboardGlobalAveragesCardProps {
  incomes: Income[];
  expenses: Expense[];
  debts: Debt[];
  isLoading: boolean;
}

export function DashboardGlobalAveragesCard({
  incomes,
  expenses,
  debts,
  isLoading,
}: DashboardGlobalAveragesCardProps) {
  const [window, setWindow] = useState<GlobalAveragesWindow>("90d");
  const { displayCurrency } = useCurrencyStore();
  const { rates } = useExchangeRates();
  const blueRate = rates?.blue || 1350;
  const currSym = displayCurrency === "USD" ? "US$ " : "$";

  const metrics = useMemo(
    () => calculateGlobalFinancialMetrics(incomes, expenses, debts, window),
    [incomes, expenses, debts, window]
  );

  const netMonth = getDisplayAmount(metrics.netMonthlyAvg, displayCurrency, blueRate);
  const netWeek = getDisplayAmount(metrics.netWeeklyAvg, displayCurrency, blueRate);
  const netDay = getDisplayAmount(metrics.netDailyAvg, displayCurrency, blueRate);
  const inflowMonth = getDisplayAmount(metrics.inflowMonthlyAvg, displayCurrency, blueRate);
  const expenseMonth = getDisplayAmount(metrics.expenseMonthlyAvg, displayCurrency, blueRate);
  const debtPaidMonth = getDisplayAmount(metrics.debtPaidMonthlyAvg, displayCurrency, blueRate);

  const netColorClass =
    metrics.netTotal > 0
      ? "text-emerald-500"
      : metrics.netTotal < 0
      ? "text-red-500"
      : "text-foreground";

  const expenseOfInflowPct =
    metrics.totalInflows > 0
      ? Math.round((metrics.totalExpenses / metrics.totalInflows) * 100)
      : 0;

  return (
    <Card className="bg-card border-border shadow-sm overflow-x-hidden">
      <CardContent className="p-4 sm:p-5 space-y-4">
        {/* Encabezado: Título, Semáforo y Ventana */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/70">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Activity className="w-4 h-4 text-primary shrink-0" />
              <h2 className="text-sm sm:text-base font-semibold text-foreground">
                Pulso Financiero Global
              </h2>
              {!isLoading && metrics.healthStatus === "healthy" && (
                <Badge variant="success" size="sm" className="gap-1">
                  <TrendingUp className="w-3 h-3" /> Superávit saludable
                </Badge>
              )}
              {!isLoading && metrics.healthStatus === "tight" && (
                <Badge variant="warning" size="sm" className="gap-1">
                  <AlertTriangle className="w-3 h-3" /> Margen ajustado
                </Badge>
              )}
              {!isLoading && metrics.healthStatus === "deficit" && (
                <Badge variant="danger" size="sm" className="gap-1">
                  <TrendingDown className="w-3 h-3" /> Déficit promedio
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {isLoading ? "Analizando tus finanzas..." : metrics.healthReason}
            </p>
          </div>

          {/* Selector compacto de ventana temporal */}
          <div className="inline-flex items-center p-0.5 bg-muted/50 rounded-lg border border-border self-start sm:self-auto shrink-0">
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setWindow(opt.value)}
                className={cn(
                  "px-2.5 h-8 text-xs font-semibold rounded-md transition-all cursor-pointer",
                  window === opt.value
                    ? "bg-background text-foreground shadow-2xs border border-border/80"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Fila 1: Flujo Neto Promedio (4 columnas simultáneas) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 bg-muted/15 p-3 rounded-lg border border-border/50">
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Neto / Mes
            </span>
            <span className={cn("text-base sm:text-xl font-bold mt-0.5 truncate", netColorClass)}>
              {isLoading ? (
                "..."
              ) : (
                <NumberFlow
                  value={netMonth.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: netMonth.currency, minimumFractionDigits: 2 }}
                />
              )}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              Ahorro prom. (~{metrics.monthsCount}m)
            </span>
          </div>

          <div className="flex flex-col min-w-0 border-l border-border/60 pl-2.5 sm:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Neto / Semana
            </span>
            <span className={cn("text-base sm:text-xl font-bold mt-0.5 truncate", netColorClass)}>
              {isLoading ? (
                "..."
              ) : (
                <NumberFlow
                  value={netWeek.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: netWeek.currency, minimumFractionDigits: 2 }}
                />
              )}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              Ritmo (~{metrics.weeksCount} sem.)
            </span>
          </div>

          <div className="flex flex-col min-w-0 border-t lg:border-t-0 lg:border-l border-border/60 pt-2 lg:pt-0 lg:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Neto / Día
            </span>
            <span className={cn("text-base sm:text-xl font-bold mt-0.5 truncate", netColorClass)}>
              {isLoading ? (
                "..."
              ) : (
                <NumberFlow
                  value={netDay.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: netDay.currency, minimumFractionDigits: 2 }}
                />
              )}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              En {metrics.daysCount} día(s)
            </span>
          </div>

          <div className="flex flex-col min-w-0 border-t lg:border-t-0 border-l border-border/60 pt-2 lg:pt-0 pl-2.5 sm:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Tasa de Ahorro
            </span>
            <span className={cn("text-base sm:text-xl font-bold mt-0.5 truncate", netColorClass)}>
              {isLoading ? "..." : metrics.hasData ? `${metrics.savingsRate}%` : "—"}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              De tus entradas
            </span>
          </div>
        </div>

        {/* Fila 2: Radiografía del Promedio Mensual (Cruce de los 3 módulos) */}
        <div className="space-y-2">
          {/* Barra proporcional de distribución */}
          <div className="w-full h-2 rounded-full bg-muted/60 overflow-hidden flex">
            {metrics.expenseSharePct > 0 && (
              <div
                className="h-full bg-red-500 transition-all duration-500"
                style={{ width: `${metrics.expenseSharePct}%` }}
                title={`Gastos: ${metrics.expenseSharePct}%`}
              />
            )}
            {metrics.debtPaidSharePct > 0 && (
              <div
                className="h-full bg-amber-500 transition-all duration-500"
                style={{ width: `${metrics.debtPaidSharePct}%` }}
                title={`Pagos de deuda: ${metrics.debtPaidSharePct}%`}
              />
            )}
            {metrics.savingsSharePct > 0 && (
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${metrics.savingsSharePct}%` }}
                title={`Ahorro neto: ${metrics.savingsSharePct}%`}
              />
            )}
          </div>

          {/* Leyenda con montos mensuales promedio */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                Entradas/mes:{" "}
                <strong className="text-foreground">
                  {currSym}
                  {formatCurrency(inflowMonth.amount)}
                </strong>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                Gastos/mes:{" "}
                <strong className="text-foreground">
                  {currSym}
                  {formatCurrency(expenseMonth.amount)}
                </strong>
                {metrics.totalInflows > 0 && (
                  <span className="text-[11px]">({expenseOfInflowPct}%)</span>
                )}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                Pagos deuda/mes:{" "}
                <strong className="text-foreground">
                  {currSym}
                  {formatCurrency(debtPaidMonth.amount)}
                </strong>
              </span>
            </div>

            {metrics.debtToIncomeRatio > 0 && (
              <span
                className={cn(
                  "text-[11px] font-medium",
                  metrics.debtToIncomeRatio > 30 ? "text-amber-500" : "text-muted-foreground"
                )}
              >
                Cuotas activas: {metrics.debtToIncomeRatio}% de tu ingreso
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
