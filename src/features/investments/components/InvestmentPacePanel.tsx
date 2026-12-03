"use client";

import NumberFlow from "@number-flow/react";
import { TrendingUp, TrendingDown, Repeat } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { InvestmentPaceMetrics } from "../utils/investmentAnalytics";

interface InvestmentPacePanelProps {
  metrics: InvestmentPaceMetrics;
  scopeLabel?: string;
}

export function InvestmentPacePanel({
  metrics,
  scopeLabel = "Ritmo de aportes",
}: InvestmentPacePanelProps) {
  const { displayCurrency } = useCurrencyStore();
  const isUsd = displayCurrency === "USD";
  const currSym = isUsd ? "US$ " : "$";
  const activeCurrency = isUsd ? "USD" : "ARS";

  const monthlyAvg = isUsd ? metrics.monthlyAvgUsd : metrics.monthlyAvgArs;
  const weeklyAvg = isUsd ? metrics.weeklyAvgUsd : metrics.weeklyAvgArs;
  const dailyAvg = isUsd ? metrics.dailyAvgUsd : metrics.dailyAvgArs;
  const ticketAvg = isUsd ? metrics.ticketAvgUsd : metrics.ticketAvgArs;

  const contributed = isUsd ? metrics.contributedUsd : metrics.contributedArs;
  const yields = isUsd ? metrics.yieldsUsd : metrics.yieldsArs;
  const withdrawn = isUsd ? metrics.withdrawnUsd : metrics.withdrawnArs;
  const netAccumulated = isUsd ? metrics.netAccumulatedUsd : metrics.netAccumulatedArs;

  const hasActivity = metrics.buysCount > 0 || metrics.sellsCount > 0 || metrics.yieldsCount > 0;

  return (
    <Card className="bg-card border-border shadow-sm overflow-x-hidden">
      <CardContent className="p-4 space-y-4">
        {/* Encabezado y Semáforo de Acumulación */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-border/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-foreground">
                Ritmo y Promedios de Ahorro e Inversión
              </h3>
              <Badge variant="muted" size="sm" className="text-[10px] font-normal">
                {scopeLabel}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {metrics.avgDaysBetweenBuys ? (
                <>
                  Frecuencia: cada{" "}
                  <strong className="text-foreground">~{metrics.avgDaysBetweenBuys} día(s)</strong> (
                  {metrics.buysPerMonth}/mes) · {metrics.buysCount} aporte(s)
                </>
              ) : (
                "Registra aportes para medir tu velocidad de ahorro mensual, semanal y diaria"
              )}
            </p>
          </div>

          {hasActivity && (
            <div className="shrink-0">
              {metrics.isAccumulating ? (
                <Badge variant="success" className="gap-1.5 py-1 px-2.5 text-xs">
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Acumulación neta +{currSym}
                    {formatCurrency(Math.abs(netAccumulated))}
                  </span>
                </Badge>
              ) : (
                <Badge variant="danger" className="gap-1.5 py-1 px-2.5 text-xs">
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Retiro neto -{currSym}
                    {formatCurrency(Math.abs(netAccumulated))}
                  </span>
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Promedios simultáneos: Mes / Semana / Día / Ticket */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-0.5">
            <Repeat className="w-3.5 h-3.5 text-emerald-500" />
            <span>Promedio de Aportes ({isUsd ? "USD Históricos" : "ARS Históricos"})</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 bg-muted/15 p-3 rounded-lg border border-border/50">
            <div className="flex flex-col min-w-0">
              <span className="text-xs text-muted-foreground font-medium truncate">Por Mes</span>
              <span className="text-base sm:text-lg font-bold text-emerald-500 mt-0.5 truncate">
                {metrics.buysCount > 0 ? (
                  <NumberFlow
                    value={monthlyAvg}
                    locales="es-AR"
                    format={{ style: "currency", currency: activeCurrency, minimumFractionDigits: 2 }}
                  />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                ~{metrics.monthsCount} mes(es)
              </span>
            </div>

            <div className="flex flex-col min-w-0 border-l border-border/60 pl-2.5 sm:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">Por Semana</span>
              <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
                {metrics.buysCount > 0 ? (
                  <NumberFlow
                    value={weeklyAvg}
                    locales="es-AR"
                    format={{ style: "currency", currency: activeCurrency, minimumFractionDigits: 2 }}
                  />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                ~{metrics.weeksCount} sem.
              </span>
            </div>

            <div className="flex flex-col min-w-0 border-t lg:border-t-0 lg:border-l border-border/60 pt-2 lg:pt-0 lg:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">Por Día</span>
              <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
                {metrics.buysCount > 0 ? (
                  <NumberFlow
                    value={dailyAvg}
                    locales="es-AR"
                    format={{ style: "currency", currency: activeCurrency, minimumFractionDigits: 2 }}
                  />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                {metrics.daysCount} día(s)
              </span>
            </div>

            <div className="flex flex-col min-w-0 border-t lg:border-t-0 border-l border-border/60 pt-2 lg:pt-0 pl-2.5 sm:pl-3">
              <span className="text-xs text-muted-foreground font-medium truncate">Ticket Promedio</span>
              <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
                {metrics.buysCount > 0 ? (
                  <NumberFlow
                    value={ticketAvg}
                    locales="es-AR"
                    format={{ style: "currency", currency: activeCurrency, minimumFractionDigits: 2 }}
                  />
                ) : (
                  "—"
                )}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                por cada aporte
              </span>
            </div>
          </div>
        </div>

        {/* Desglose compacto de flujos del período */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="p-2.5 rounded-lg bg-muted/10 border border-border/50 flex flex-col min-w-0">
            <span className="text-[10px] uppercase text-muted-foreground truncate">Aportes</span>
            <span className="font-bold text-foreground truncate mt-0.5">
              {currSym}
              {formatCurrency(contributed)}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-muted/10 border border-border/50 flex flex-col min-w-0">
            <span className="text-[10px] uppercase text-muted-foreground truncate">Rendimientos</span>
            <span className="font-bold text-emerald-500 truncate mt-0.5">
              +{currSym}
              {formatCurrency(yields)}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-muted/10 border border-border/50 flex flex-col min-w-0">
            <span className="text-[10px] uppercase text-muted-foreground truncate">Rescates</span>
            <span className="font-bold text-amber-500 truncate mt-0.5">
              -{currSym}
              {formatCurrency(withdrawn)}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
