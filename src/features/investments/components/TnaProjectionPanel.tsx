"use client";

import NumberFlow from "@number-flow/react";
import { Sparkles, CalendarClock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { formatMoney } from "@/lib/currency/ratesService";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { PortfolioTnaSummary } from "../utils/investmentAnalytics";

interface TnaProjectionPanelProps {
  tnaSummary: PortfolioTnaSummary;
}

export function TnaProjectionPanel({ tnaSummary }: TnaProjectionPanelProps) {
  const { displayCurrency } = useCurrencyStore();
  const isUsd = displayCurrency === "USD";
  const prefix = isUsd ? "US$ " : "$";
  const activeCurrency = isUsd ? "USD" : "ARS";

  if (tnaSummary.items.length === 0) {
    return null;
  }

  const daily = isUsd ? tnaSummary.dailyUsd : tnaSummary.dailyArs;
  const monthly = isUsd ? tnaSummary.monthlyUsd : tnaSummary.monthlyArs;
  const annual = isUsd ? tnaSummary.annualUsd : tnaSummary.annualArs;
  const accrued = isUsd ? tnaSummary.accruedUsd : tnaSummary.accruedArs;

  return (
    <Card className="bg-card border-border shadow-sm overflow-x-hidden">
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <CardTitle className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
            Proyección de Rendimientos (TNA)
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            Intereses estimados automáticamente en tus plazos fijos, FCIs y cuentas remuneradas.
          </p>
        </div>

        <Badge variant="success" size="sm" className="self-start sm:self-auto shrink-0">
          TNA Prom. Ponderada: {tnaSummary.weightedAvgTna}%
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Métricas consolidadas */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 bg-muted/15 p-3 rounded-lg border border-border/50">
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Estimado Mensual
            </span>
            <span className="text-base sm:text-lg font-bold text-emerald-500 mt-0.5 truncate">
              <NumberFlow
                value={monthly}
                locales="es-AR"
                format={{ style: "currency", currency: activeCurrency, minimumFractionDigits: 2 }}
              />
            </span>
            <span className="text-[10px] text-muted-foreground truncate">cada 30 días</span>
          </div>

          <div className="flex flex-col min-w-0 border-l border-border/60 pl-2.5 sm:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Estimado Diario
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
              <NumberFlow
                value={daily}
                locales="es-AR"
                format={{ style: "currency", currency: activeCurrency, minimumFractionDigits: 2 }}
              />
            </span>
            <span className="text-[10px] text-muted-foreground truncate">interés por día</span>
          </div>

          <div className="flex flex-col min-w-0 border-t lg:border-t-0 lg:border-l border-border/60 pt-2 lg:pt-0 lg:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Proyección Anual
            </span>
            <span className="text-base sm:text-lg font-bold text-foreground mt-0.5 truncate">
              <NumberFlow
                value={annual}
                locales="es-AR"
                format={{ style: "currency", currency: activeCurrency, minimumFractionDigits: 2 }}
              />
            </span>
            <span className="text-[10px] text-muted-foreground truncate">interés simple 365d</span>
          </div>

          <div className="flex flex-col min-w-0 border-t lg:border-t-0 border-l border-border/60 pt-2 lg:pt-0 pl-2.5 sm:pl-3">
            <span className="text-xs text-muted-foreground font-medium truncate">
              Devengado Sin Asentar
            </span>
            <span className="text-base sm:text-lg font-bold text-blue-500 mt-0.5 truncate">
              <NumberFlow
                value={accrued}
                locales="es-AR"
                format={{ style: "currency", currency: activeCurrency, minimumFractionDigits: 2 }}
              />
            </span>
            <span className="text-[10px] text-muted-foreground truncate">desde último mov.</span>
          </div>
        </div>

        {/* Detalle por activo */}
        <div className="space-y-2">
          {tnaSummary.items.map((item) => {
            const proj = item.projection;
            const monthlyDisp = isUsd ? proj.monthlyYieldUsd : proj.monthlyYieldArs;
            return (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-background border border-border/60 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-foreground truncate">{item.name}</span>
                    <Badge variant="outline" size="sm" className="text-[10px]">
                      TNA {proj.tna}%
                    </Badge>
                    {proj.daysUntilMaturity !== null && (
                      <Badge
                        variant={proj.isMatured ? "warning" : "muted"}
                        size="sm"
                        className="text-[10px] gap-1"
                      >
                        <CalendarClock className="w-3 h-3" />
                        {proj.isMatured
                          ? "Vencido"
                          : `Vence en ${proj.daysUntilMaturity}d`}
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground block mt-0.5 truncate">
                    Capital: {formatMoney(item.currentValueNative, item.currency)}
                    {item.platform ? ` · ${item.platform}` : ""}
                  </span>
                </div>

                <div className="flex items-center sm:flex-col sm:items-end justify-between shrink-0 gap-1">
                  <span className="font-bold text-emerald-500 whitespace-nowrap">
                    +{prefix}
                    {formatCurrency(monthlyDisp)}/mes
                  </span>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                    +{formatMoney(proj.dailyYieldNative, item.currency)}/día
                    {proj.daysSinceLastEvent > 0
                      ? ` · Devengado ${formatMoney(proj.accruedEstimatedNative, item.currency)}`
                      : ""}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
