"use client";

import NumberFlow from "@number-flow/react";
import { TrendingDown, TrendingUp, CalendarClock, Repeat } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getDisplayAmount } from "@/lib/currency/ratesService";
import { DebtVelocityMetrics } from "../utils/debtAveragesCalculations";

interface DebtVelocityPanelProps {
  metrics: DebtVelocityMetrics;
  scopeLabel?: string;
}

export function DebtVelocityPanel({
  metrics,
  scopeLabel = "Compromisos por pagar",
}: DebtVelocityPanelProps) {
  const { displayCurrency } = useCurrencyStore();
  const { rates } = useExchangeRates();
  const blueRate = rates?.blue || 1350;
  const currSym = displayCurrency === "USD" ? "US$ " : "$";

  const hasActivity = metrics.incurredEventsCount > 0 || metrics.paymentsCount > 0;

  // Conversión a divisa de visualización activa
  const incurredMonth = getDisplayAmount(metrics.incurredMonthlyAvg, displayCurrency, blueRate);
  const incurredWeek = getDisplayAmount(metrics.incurredWeeklyAvg, displayCurrency, blueRate);
  const incurredDay = getDisplayAmount(metrics.incurredDailyAvg, displayCurrency, blueRate);
  const debtTicket = getDisplayAmount(metrics.avgDebtTicket, displayCurrency, blueRate);

  const loadMonth = getDisplayAmount(metrics.monthlyInstallmentLoad, displayCurrency, blueRate);
  const loadWeek = getDisplayAmount(metrics.weeklyLoadReserve, displayCurrency, blueRate);
  const loadDay = getDisplayAmount(metrics.dailyLoadReserve, displayCurrency, blueRate);
  const paidMonth = getDisplayAmount(metrics.paidMonthlyAvg, displayCurrency, blueRate);
  const paymentTicket = getDisplayAmount(metrics.avgPaymentTicket, displayCurrency, blueRate);
  const netFlow = getDisplayAmount(Math.abs(metrics.netMonthlyDebtFlow), displayCurrency, blueRate);

  return (
    <Card className="bg-card border-border shadow-sm overflow-x-hidden">
      <CardContent className="p-4 space-y-4">
        {/* Encabezado y Semáforo Comparativo */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-border/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-foreground">
                Ritmo y Hábito de Endeudamiento
              </h3>
              <Badge variant="muted" size="sm" className="text-[10px] font-normal">
                {scopeLabel}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {metrics.avgDaysBetweenDebts ? (
                <>
                  Frecuencia: cada{" "}
                  <strong className="text-foreground">~{metrics.avgDaysBetweenDebts} día(s)</strong> (
                  {metrics.debtsPerMonthFreq}/mes) · Ticket prom.{" "}
                  <strong className="text-foreground">
                    {currSym}
                    {formatCurrency(debtTicket.amount)}
                  </strong>
                </>
              ) : (
                "Registra compromisos o pagos para analizar tu frecuencia y velocidad de deuda"
              )}
            </p>
          </div>

          {/* Semáforo Endeudamiento vs Amortización */}
          {hasActivity && (
            <div className="shrink-0">
              {metrics.isDeleveraging ? (
                <Badge variant="success" className="gap-1.5 py-1 px-2.5 text-xs">
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Desendeudando ({currSym}
                    {formatCurrency(netFlow.amount)}/mes)
                  </span>
                </Badge>
              ) : (
                <Badge variant="danger" className="gap-1.5 py-1 px-2.5 text-xs">
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Deuda creciendo (+{currSym}
                    {formatCurrency(netFlow.amount)}/mes)
                  </span>
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Bloque 1: Ritmo de Nuevo Endeudamiento (Mes / Semana / Día / Frecuencia) */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-0.5">
            <Repeat className="w-3.5 h-3.5 text-red-500" />
            <span>Promedio de Nuevo Endeudamiento</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 bg-muted/15 p-3 rounded-lg border border-border/50">
            {/* Por Mes */}
            <div className="flex flex-col min-w-0">
              <span className="text-xs text-muted-foreground font-medium truncate">
                Por Mes
              </span>
              <span className="text-base sm:text-lg font-bold text-red-500 mt-0.5 truncate">
                {metrics.incurredEventsCount > 0 ? (
                  <NumberFlow
                    value={incurredMonth.amount}
                    locales="es-AR"
                    format={{ style: "currency", currency: incurredMonth.currency, minimumFractionDigits: 2 }}
                  />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                ~{metrics.monthsCount} mes(es)
              </span>
            </div>

            {/* Por Semana */}
            <div className="flex flex-col min-w-0 border-l border-border/60 pl-2.5 sm:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">
                Por Semana
              </span>
              <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
                {metrics.incurredEventsCount > 0 ? (
                  <NumberFlow
                    value={incurredWeek.amount}
                    locales="es-AR"
                    format={{ style: "currency", currency: incurredWeek.currency, minimumFractionDigits: 2 }}
                  />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                ~{metrics.weeksCount} sem.
              </span>
            </div>

            {/* Por Día */}
            <div className="flex flex-col min-w-0 border-t lg:border-t-0 lg:border-l border-border/60 pt-2 lg:pt-0 lg:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">
                Por Día
              </span>
              <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
                {metrics.incurredEventsCount > 0 ? (
                  <NumberFlow
                    value={incurredDay.amount}
                    locales="es-AR"
                    format={{ style: "currency", currency: incurredDay.currency, minimumFractionDigits: 2 }}
                  />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                {metrics.daysCount} días
              </span>
            </div>

            {/* Frecuencia */}
            <div className="flex flex-col min-w-0 border-t lg:border-t-0 border-l border-border/60 pt-2 lg:pt-0 pl-2.5 sm:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">
                Frecuencia
              </span>
              <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
                {metrics.avgDaysBetweenDebts ? `Cada ${metrics.avgDaysBetweenDebts}d` : "—"}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                {metrics.incurredEventsCount} compromiso(s)
              </span>
            </div>
          </div>
        </div>

        {/* Bloque 2: Carga de Cuotas Exigibles vs Ritmo Real de Pagos */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <CalendarClock className="w-3.5 h-3.5 text-primary" />
              <span>Carga Activa vs. Ritmo de Pago</span>
            </div>
            {metrics.estimatedMonthsToDebtFree && (
              <span className="text-[11px] text-emerald-500 font-medium">
                Meta $0 en ~{metrics.estimatedMonthsToDebtFree} mes(es)
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 bg-muted/10 p-3 rounded-lg border border-border/50">
            {/* Cuotas del Mes */}
            <div className="flex flex-col min-w-0">
              <span className="text-xs text-muted-foreground font-medium truncate">
                Cuotas del Mes
              </span>
              <span className="text-base sm:text-lg font-bold text-primary mt-0.5 truncate">
                <NumberFlow
                  value={loadMonth.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: loadMonth.currency, minimumFractionDigits: 2 }}
                />
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                {metrics.activeDebtsCount} deuda(s) activa(s)
              </span>
            </div>

            {/* Apartado Semanal */}
            <div className="flex flex-col min-w-0 border-l border-border/60 pl-2.5 sm:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">
                Apartado Semanal
              </span>
              <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
                <NumberFlow
                  value={loadWeek.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: loadWeek.currency, minimumFractionDigits: 2 }}
                />
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                Reserva semanal
              </span>
            </div>

            {/* Apartado Diario */}
            <div className="flex flex-col min-w-0 border-t lg:border-t-0 lg:border-l border-border/60 pt-2 lg:pt-0 lg:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">
                Apartado Diario
              </span>
              <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
                <NumberFlow
                  value={loadDay.amount}
                  locales="es-AR"
                  format={{ style: "currency", currency: loadDay.currency, minimumFractionDigits: 2 }}
                />
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                Costo diario cuotas
              </span>
            </div>

            {/* Ritmo de Amortización (Pagos / Mes) */}
            <div className="flex flex-col min-w-0 border-t lg:border-t-0 border-l border-border/60 pt-2 lg:pt-0 pl-2.5 sm:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">
                Pagado / Mes
              </span>
              <span className="text-base sm:text-lg font-bold text-emerald-500 mt-0.5 truncate">
                {metrics.paymentsCount > 0 ? (
                  <NumberFlow
                    value={paidMonth.amount}
                    locales="es-AR"
                    format={{ style: "currency", currency: paidMonth.currency, minimumFractionDigits: 2 }}
                  />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                {metrics.paymentsCount > 0
                  ? `${metrics.paymentsCount} abono(s) · prom. ${currSym}${formatCurrency(paymentTicket.amount)}`
                  : "Sin abonos aún"}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
