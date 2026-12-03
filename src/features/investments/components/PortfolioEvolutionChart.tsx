"use client";

import { useState, useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { PortfolioHistoryPoint } from "../utils/investmentAnalytics";

interface PortfolioEvolutionChartPoint extends PortfolioHistoryPoint {
  ipcAdjustedArs?: number;
}

interface PortfolioEvolutionChartProps {
  data: PortfolioEvolutionChartPoint[];
  defaultUnit?: "USD" | "ARS";
  showIpcBenchmark?: boolean;
}

export function PortfolioEvolutionChart({
  data,
  defaultUnit = "USD",
  showIpcBenchmark = false,
}: PortfolioEvolutionChartProps) {
  const [unit, setUnit] = useState<"USD" | "ARS">(defaultUnit);
  const isUsd = unit === "USD";
  const prefix = isUsd ? "US$ " : "$";
  const displayIpcLine = !isUsd && showIpcBenchmark;

  const chartData = useMemo(
    () =>
      data.map((p) => ({
        label: p.label,
        dateKey: p.dateKey,
        valor: isUsd ? p.portfolioValueUsd : p.portfolioValueArs,
        aportado: isUsd ? p.investedUsd : p.investedArs,
        ipc: p.ipcAdjustedArs ?? p.investedArs,
        ganancia: isUsd ? p.realGainUsd : p.nominalGainArs,
      })),
    [data, isUsd]
  );

  const latest = chartData.length > 0 ? chartData[chartData.length - 1] : null;
  const gainPct =
    latest && latest.aportado > 0
      ? Number(((latest.ganancia / latest.aportado) * 100).toFixed(1))
      : 0;
  const isPositive = (latest?.ganancia ?? 0) >= 0;

  return (
    <Card className="bg-card border-border shadow-sm overflow-x-hidden">
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              Evolución Histórica del Capital
            </CardTitle>
            {isUsd && (
              <Badge variant="success" size="sm" className="gap-1 text-[10px]">
                <ShieldCheck className="w-3 h-3" />
                Poder Adquisitivo Real
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Compara tu capital aportado histórico contra el valor actual de cartera en{" "}
            {isUsd ? "dólares (anti-inflación)" : "pesos nominales"}.
          </p>
        </div>

        {/* Switch rápido USD Real / ARS Nominal */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-muted/40 border border-border self-start sm:self-auto shrink-0">
          <Button
            type="button"
            variant={isUsd ? "default" : "ghost"}
            size="sm"
            className="h-8 px-2.5 text-xs cursor-pointer"
            onClick={() => setUnit("USD")}
          >
            USD Real
          </Button>
          <Button
            type="button"
            variant={!isUsd ? "default" : "ghost"}
            size="sm"
            className="h-8 px-2.5 text-xs cursor-pointer"
            onClick={() => setUnit("ARS")}
          >
            {showIpcBenchmark ? "ARS vs IPC" : "ARS Nominal"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {latest && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs px-3 py-2 rounded-lg bg-muted/15 border border-border/50">
            <span className="text-muted-foreground">
              Valor actual:{" "}
              <strong className="text-foreground">
                {prefix}
                {formatCurrency(latest.valor)}
              </strong>
            </span>
            <span className="text-muted-foreground">
              Aportado:{" "}
              <strong className="text-foreground">
                {prefix}
                {formatCurrency(latest.aportado)}
              </strong>
            </span>
            <span className={isPositive ? "text-emerald-500 font-semibold" : "text-red-500 font-semibold"}>
              Resultado: {isPositive ? "+" : ""}
              {prefix}
              {formatCurrency(latest.ganancia)} ({isPositive ? "+" : ""}
              {gainPct}%)
            </span>
          </div>
        )}

        {chartData.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground text-center px-4">
            Aún no hay movimientos registrados en el período seleccionado para graficar tu evolución.
          </div>
        ) : (
          <div className="h-[280px] sm:h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="invValueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="invCostGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "currentColor", opacity: 0.7 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "currentColor", opacity: 0.7 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => {
                    const num = Number(v);
                    if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
                    if (Math.abs(num) >= 1_000) return `${(num / 1_000).toFixed(0)}k`;
                    return `${num}`;
                  }}
                />
                <Tooltip
                  formatter={(value: any, name: any) => {
                    const labels: Record<string, string> = {
                      valor: "Valor de Cartera",
                      aportado: "Capital Aportado",
                      ipc: "Empate Inflación (IPC)",
                    };
                    return [
                      `${prefix}${formatCurrency(Number(value ?? 0))}`,
                      labels[String(name)] || String(name),
                    ];
                  }}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #333",
                    backgroundColor: "#171717",
                    color: "#fff",
                    fontSize: "12px",
                  }}
                />
                <Legend
                  formatter={(val) => {
                    if (val === "valor") return "Valor de Cartera";
                    if (val === "ipc") return "Empate Inflación (IPC)";
                    return "Capital Aportado";
                  }}
                  wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                />
                <Area
                  type="monotone"
                  dataKey="aportado"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  fill="url(#invCostGrad)"
                  dot={chartData.length <= 12 ? { r: 3 } : false}
                />
                {displayIpcLine && (
                  <Area
                    type="monotone"
                    dataKey="ipc"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    fill="none"
                    dot={false}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="valor"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#invValueGrad)"
                  dot={chartData.length <= 12 ? { r: 3.5 } : false}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
