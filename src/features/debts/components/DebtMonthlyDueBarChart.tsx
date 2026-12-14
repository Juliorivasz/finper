"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import { formatCurrency } from "@/lib/utils";
import {
  MonthlyDueChartData,
  MonthlyDueSeries,
  OTHER_ENTITY,
} from "../utils/debtMonthlyDueCalculations";

interface DebtMonthlyDueBarChartProps {
  data: MonthlyDueChartData;
  incomeAverage: number | null;
  onSelectMonth: (monthKey: string) => void;
}

/** Ancho mínimo por mes para que las barras sigan legibles en horizontes largos (scroll horizontal). */
const MIN_WIDTH_PER_MONTH = 56;

export function seriesColor(series: Pick<MonthlyDueSeries, "colorIndex">): string {
  return series.colorIndex === null ? "var(--chart-other)" : `var(--chart-${series.colorIndex + 1})`;
}

export function seriesLabel(series: Pick<MonthlyDueSeries, "type" | "entity">, showDirection: boolean) {
  if (!showDirection) return series.entity;
  return `${series.type === "payable" ? "Pagar" : "Cobrar"} · ${series.entity}`;
}

function compactMoney(val: number) {
  if (val >= 1_000_000) return `$${(val / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 1 })}M`;
  if (val >= 1000) return `$${(val / 1000).toLocaleString("es-AR", { maximumFractionDigits: 0 })}k`;
  return `$${val.toLocaleString("es-AR")}`;
}

interface TooltipEntry {
  dataKey?: string | number;
  value?: number;
  color?: string;
}

function MonthlyDueTooltip({
  active,
  payload,
  label,
  seriesByKey,
  showDirection,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
  seriesByKey: Map<string, MonthlyDueSeries>;
  showDirection: boolean;
}) {
  if (!active || !payload?.length) return null;
  const entries = payload.filter((p) => Number(p.value) > 0);
  if (entries.length === 0) return null;

  const groups = (["payable", "receivable"] as const)
    .map((type) => ({
      type,
      entries: entries.filter((e) => seriesByKey.get(String(e.dataKey))?.type === type),
    }))
    .filter((g) => g.entries.length > 0);

  return (
    <div className="min-w-[200px] max-w-[280px] rounded-lg border border-border bg-background p-3 text-xs shadow-lg">
      <p className="mb-2 font-semibold text-foreground">{label}</p>
      {groups.map((group) => {
        const total = group.entries.reduce((sum, e) => sum + Number(e.value), 0);
        return (
          <div key={group.type} className="mb-2 last:mb-0 space-y-1">
            {showDirection && (
              <p className="flex justify-between gap-3 font-medium text-foreground">
                <span>{group.type === "payable" ? "A pagar" : "A cobrar"}</span>
                <span className="tabular-nums">${formatCurrency(total)}</span>
              </p>
            )}
            {group.entries.map((entry) => {
              const series = seriesByKey.get(String(entry.dataKey));
              return (
                <p key={String(entry.dataKey)} className="flex items-center justify-between gap-3 text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: entry.color }} />
                    <span className="truncate">{series?.entity ?? OTHER_ENTITY}</span>
                  </span>
                  <span className="tabular-nums text-foreground">${formatCurrency(Number(entry.value))}</span>
                </p>
              );
            })}
            {!showDirection && (
              <p className="flex justify-between gap-3 border-t border-border pt-1 font-medium text-foreground">
                <span>Total</span>
                <span className="tabular-nums">${formatCurrency(total)}</span>
              </p>
            )}
          </div>
        );
      })}
      <p className="mt-2 text-[10px] text-muted-foreground">Tocá la barra para ver el detalle</p>
    </div>
  );
}

export function DebtMonthlyDueBarChart({ data, incomeAverage, onSelectMonth }: DebtMonthlyDueBarChartProps) {
  const { series, rows } = data;
  const showDirection = new Set(series.map((s) => s.type)).size > 1;
  const seriesByKey = new Map(series.map((s) => [s.dataKey, s]));
  const minWidth = Math.max(rows.length * MIN_WIDTH_PER_MONTH, 280);

  const handleClick = (state: unknown) => {
    const monthKey = (state as { activePayload?: Array<{ payload?: { monthKey?: string } }> })
      ?.activePayload?.[0]?.payload?.monthKey;
    if (monthKey) onSelectMonth(monthKey);
  };

  return (
    <div className="space-y-3 min-w-0">
      <div className="w-full overflow-x-auto overflow-y-hidden">
        <div className="h-[300px]" style={{ minWidth }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              barGap={4}
              onClick={handleClick}
              className="cursor-pointer"
            >
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="label"
                stroke="var(--muted-foreground)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                interval={0}
              />
              <YAxis
                stroke="var(--muted-foreground)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={compactMoney}
                width={60}
              />
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.6 }}
                content={<MonthlyDueTooltip seriesByKey={seriesByKey} showDirection={showDirection} />}
              />
              {incomeAverage !== null && incomeAverage > 0 && (
                <ReferenceLine
                  y={incomeAverage}
                  stroke="var(--foreground)"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  ifOverflow="extendDomain"
                  label={{
                    value: "Ingreso prom.",
                    position: "insideTopRight",
                    fill: "var(--muted-foreground)",
                    fontSize: 11,
                  }}
                />
              )}
              {series.map((s) => (
                <Bar
                  key={s.dataKey}
                  dataKey={s.dataKey}
                  name={seriesLabel(s, showDirection)}
                  stackId={s.type}
                  fill={seriesColor(s)}
                  stroke="var(--background)"
                  strokeWidth={1}
                  maxBarSize={40}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Leyenda propia: envuelve en mobile y nunca usa color como único identificador */}
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {series.map((s) => (
          <li key={s.dataKey} className="flex min-w-0 max-w-full items-center gap-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: seriesColor(s) }} />
            <span className="truncate">{seriesLabel(s, showDirection)}</span>
          </li>
        ))}
        {incomeAverage !== null && incomeAverage > 0 && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 shrink-0 border-t-2 border-dashed border-foreground" />
            <span>Ingreso mensual promedio (${formatCurrency(incomeAverage)})</span>
          </li>
        )}
      </ul>
    </div>
  );
}
