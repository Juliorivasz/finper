"use client";

import { formatCurrency } from "@/lib/utils";
import { MonthlyDueKpis } from "../utils/debtMonthlyDueCalculations";

interface DebtMonthlyDueKpisProps {
  kpis: MonthlyDueKpis;
  directionLabel: string;
  incomeAverage: number | null;
}

function KpiTile({ title, value, hint }: { title: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 overflow-x-hidden rounded-xl border border-border bg-muted/40 p-3">
      <p className="text-[11px] font-medium text-muted-foreground truncate">{title}</p>
      <p className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate tabular-nums">
        {value}
      </p>
      {hint && <p className="text-[11px] text-muted-foreground truncate">{hint}</p>}
    </div>
  );
}

export function DebtMonthlyDueKpis({ kpis, directionLabel, incomeAverage }: DebtMonthlyDueKpisProps) {
  const current = kpis.currentMonth;
  const incomeShare =
    incomeAverage && incomeAverage > 0 && current
      ? Math.round((current.total / incomeAverage) * 100)
      : null;

  const currentHint = [
    current && current.overdue > 0 ? `Incluye $${formatCurrency(current.overdue)} vencido` : null,
    incomeShare !== null ? `${incomeShare}% de tu ingreso promedio` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      <KpiTile
        title={`Este mes ${directionLabel}${current ? ` · ${current.label}` : ""}`}
        value={`$${formatCurrency(current?.total ?? 0)}`}
        hint={currentHint || undefined}
      />
      <KpiTile
        title="Mes más cargado"
        value={kpis.peakMonth ? `$${formatCurrency(kpis.peakMonth.total)}` : "—"}
        hint={kpis.peakMonth?.label}
      />
      <KpiTile
        title="Promedio mensual"
        value={`$${formatCurrency(kpis.monthlyAverage)}`}
        hint={`Sobre ${kpis.monthsCount} ${kpis.monthsCount === 1 ? "mes" : "meses"} proyectados`}
      />
    </div>
  );
}
