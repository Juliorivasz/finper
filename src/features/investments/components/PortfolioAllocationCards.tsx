"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DonutChart } from "@/components/ui/DonutChart";
import { formatCurrency } from "@/lib/utils";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { AllocationSlice, PortfolioAllocations } from "../utils/investmentAnalytics";

interface PortfolioAllocationCardsProps {
  allocations: PortfolioAllocations;
}

type AllocationTab = "asset" | "currency" | "platform";

const SLICE_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
];

export function PortfolioAllocationCards({ allocations }: PortfolioAllocationCardsProps) {
  const [activeTab, setActiveTab] = useState<AllocationTab>("asset");
  const { displayCurrency } = useCurrencyStore();
  const isUsd = displayCurrency === "USD";
  const prefix = isUsd ? "US$ " : "$";

  const activeSlices: AllocationSlice[] = useMemo(() => {
    if (activeTab === "currency") return allocations.byCurrency;
    if (activeTab === "platform") return allocations.byPlatform;
    return allocations.byAssetType;
  }, [activeTab, allocations]);

  const totalValue = isUsd ? allocations.totalUsd : allocations.totalArs;

  const donutData = useMemo(
    () =>
      activeSlices.map((s) => ({
        name: s.name,
        value: isUsd ? s.valueUsd : s.valueArs,
      })),
    [activeSlices, isUsd]
  );

  const tabTitles: Record<AllocationTab, string> = {
    asset: "Por Tipo",
    currency: "Por Moneda",
    platform: "Por Plataforma",
  };

  return (
    <Card className="bg-card border-border shadow-sm overflow-x-hidden">
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="text-base sm:text-lg font-bold text-foreground">
            Distribución de Cartera
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Cómo está repartido tu patrimonio activo actual ({isUsd ? "USD" : "ARS"}).
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-muted/40 border border-border self-start sm:self-auto shrink-0 flex-wrap">
          {(["asset", "currency", "platform"] as AllocationTab[]).map((tab) => (
            <Button
              key={tab}
              type="button"
              variant={activeTab === tab ? "default" : "ghost"}
              size="sm"
              className="h-8 px-2.5 text-xs cursor-pointer"
              onClick={() => setActiveTab(tab)}
            >
              {tabTitles[tab]}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent>
        {activeSlices.length === 0 ? (
          <div className="h-[240px] flex items-center justify-center text-sm text-muted-foreground">
            No hay posiciones activas para mostrar distribución.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
            <div className="h-[260px] w-full">
              <DonutChart
                data={donutData}
                totalValue={totalValue}
                centerText="Cartera"
                currencyPrefix={prefix}
                emptyMessage="Sin posiciones activas"
              />
            </div>

            <div className="space-y-2.5 min-w-0">
              {activeSlices.map((slice, idx) => {
                const color = SLICE_COLORS[idx % SLICE_COLORS.length];
                const amount = isUsd ? slice.valueUsd : slice.valueArs;
                return (
                  <div
                    key={slice.key}
                    className="p-2.5 rounded-lg bg-muted/15 border border-border/50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <span className="font-semibold text-foreground truncate">
                          {slice.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          ({slice.count})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="font-bold text-foreground">
                          {prefix}
                          {formatCurrency(amount)}
                        </span>
                        <span className="text-[11px] font-semibold text-muted-foreground w-11 text-right">
                          {slice.pct}%
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, slice.pct)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
