"use client";

import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { MonthlyCashflowPoint } from "../utils/investmentAnalytics";

interface InvestmentCashflowBarChartProps {
  data: MonthlyCashflowPoint[];
}

export function InvestmentCashflowBarChart({ data }: InvestmentCashflowBarChartProps) {
  const { displayCurrency } = useCurrencyStore();
  const isUsd = displayCurrency === "USD";
  const prefix = isUsd ? "US$ " : "$";

  const chartData = useMemo(
    () =>
      data.map((m) => ({
        label: m.label,
        aportes: isUsd ? m.buysUsd : m.buysArs,
        rendimientos: isUsd ? m.yieldsUsd : m.yieldsArs,
        rescates: isUsd ? m.sellsUsd : m.sellsArs,
      })),
    [data, isUsd]
  );

  return (
    <Card className="bg-card border-border shadow-sm overflow-x-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="text-base sm:text-lg font-bold text-foreground">
          Flujo Mensual ({isUsd ? "USD Históricos" : "ARS Históricos"})
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Aportes, rendimientos acreditados y rescates agrupados mes a mes.
        </p>
      </CardHeader>

      <CardContent>
        {chartData.length === 0 ? (
          <div className="h-[250px] flex items-center justify-center text-sm text-muted-foreground text-center px-4">
            Sin flujos registrados en el rango seleccionado.
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
              >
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
                      aportes: "Aportes",
                      rendimientos: "Rendimientos",
                      rescates: "Rescates",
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
                    if (val === "aportes") return "Aportes";
                    if (val === "rendimientos") return "Rendimientos";
                    return "Rescates";
                  }}
                  wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                />
                <Bar dataKey="aportes" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="rendimientos" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="rescates" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
