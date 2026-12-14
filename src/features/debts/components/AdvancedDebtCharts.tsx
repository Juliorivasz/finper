"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileDateFilterButton } from "@/components/ui/mobile-date-filter";
import { useGetDebts } from "../hooks/useDebts";
import { parseLocalDate } from "@/lib/utils";
import {
  calculateDebtSnapshotAtDate,
  generateDebtTimeSeries,
} from "../utils/debtTimelineCalculations";
import { calculateDebtVelocityAndAverages } from "../utils/debtAveragesCalculations";
import { DebtChartsFilterBar } from "./DebtChartsFilterBar";
import { DebtBalanceMetricsCard } from "./DebtBalanceMetricsCard";
import { DebtVelocityPanel } from "./DebtVelocityPanel";
import { DebtEvolutionChart } from "./DebtEvolutionChart";
import { DebtEntityBarChart } from "./DebtEntityBarChart";
import { DebtLiquidationDonutChart } from "./DebtLiquidationDonutChart";
import { DebtMonthlyDueCard } from "./DebtMonthlyDueCard";

export function AdvancedDebtCharts() {
  const router = useRouter();
  const { data: debts, isLoading } = useGetDebts();

  // Fecha actual como string "YYYY-MM-DD"
  const todayStr = useMemo(() => {
    const now = new Date();
    return now.toISOString().split("T")[0];
  }, []);

  // Estados de filtrado y corte temporal
  const [typeFilter, setTypeFilter] = useState<"all" | "payable" | "receivable">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "paid">("all");
  const [rangeFilter, setRangeFilter] = useState<"30d" | "90d" | "this_year" | "all">("all");
  const [cutoffDateStr, setCutoffDateStr] = useState<string>(todayStr);

  const isTodayCutoff = cutoffDateStr === todayStr;

  // Foto acumulada calculada para la fecha de corte seleccionada
  const cutoffDate = useMemo(() => parseLocalDate(cutoffDateStr), [cutoffDateStr]);

  const snapshot = useMemo(() => {
    if (!debts) {
      return {
        totalOriginal: 0,
        totalPaid: 0,
        totalPending: 0,
        paidPercentage: 0,
        pendingPercentage: 0,
        totalPagar: 0,
        totalCobrar: 0,
        items: [],
      };
    }
    return calculateDebtSnapshotAtDate(debts, cutoffDate, typeFilter, statusFilter);
  }, [debts, cutoffDate, typeFilter, statusFilter]);

  // Serie de tiempo para el gráfico de evolución interactivo
  const timeSeries = useMemo(() => {
    if (!debts) return [];
    return generateDebtTimeSeries(debts, typeFilter, statusFilter, rangeFilter);
  }, [debts, typeFilter, statusFilter, rangeFilter]);

  // Métricas de velocidad, frecuencia y promedios según rango seleccionado
  const velocityMetrics = useMemo(() => {
    if (!debts) return calculateDebtVelocityAndAverages([]);
    let from: Date | undefined = undefined;
    const to = new Date(cutoffDate);
    to.setHours(23, 59, 59, 999);

    if (rangeFilter === "30d") {
      from = new Date(to);
      from.setDate(from.getDate() - 29);
      from.setHours(0, 0, 0, 0);
    } else if (rangeFilter === "90d") {
      from = new Date(to);
      from.setDate(from.getDate() - 89);
      from.setHours(0, 0, 0, 0);
    } else if (rangeFilter === "this_year") {
      from = new Date(to.getFullYear(), 0, 1);
      from.setHours(0, 0, 0, 0);
    }

    return calculateDebtVelocityAndAverages(debts, {
      typeFilter,
      dateRange: from ? { from, to } : undefined,
    });
  }, [debts, typeFilter, rangeFilter, cutoffDate]);

  if (isLoading) {
    return (
      <div className="p-12 text-center text-muted-foreground animate-pulse text-sm">
        Cargando análisis avanzado de deudas...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado + Filtro rápido de fecha de corte en esquina superior derecha (mobile) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" onClick={() => router.push("/deudas")} className="shrink-0 cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground truncate">Análisis de Deudas</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 truncate">Explora tus datos financieros en detalle.</p>
          </div>
        </div>
        <MobileDateFilterButton
          mode="single"
          selectedDate={cutoffDate}
          onDateChange={(date) => {
            if (date) {
              const y = date.getFullYear();
              const m = String(date.getMonth() + 1).padStart(2, "0");
              const d = String(date.getDate()).padStart(2, "0");
              setCutoffDateStr(`${y}-${m}-${d}`);
            }
          }}
          onClear={() => setCutoffDateStr(todayStr)}
          isActive={!isTodayCutoff}
          clearLabel="Hoy"
          headerTitle="Foto acumulada al"
        />
      </div>

      {/* 1. Barra de Filtros y Control de Corte Temporal */}
      <DebtChartsFilterBar
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        rangeFilter={rangeFilter}
        onRangeFilterChange={setRangeFilter}
        cutoffDateStr={cutoffDateStr}
        onCutoffDateChange={setCutoffDateStr}
        onResetToToday={() => setCutoffDateStr(todayStr)}
        isTodayCutoff={isTodayCutoff}
      />

      {/* 2. Métricas de Balance y Porcentaje Detallado de Amortización */}
      <DebtBalanceMetricsCard
        snapshot={snapshot}
        cutoffDateStr={cutoffDateStr}
        isTodayCutoff={isTodayCutoff}
        typeFilter={typeFilter}
      />

      {/* 2.5 Ritmo, Frecuencia y Promedio Comparativo de Endeudamiento */}
      <DebtVelocityPanel
        metrics={velocityMetrics}
        scopeLabel={
          typeFilter === "receivable"
            ? "Cuentas por cobrar"
            : rangeFilter === "30d"
            ? "Últimos 30 días"
            : rangeFilter === "90d"
            ? "Últimos 90 días"
            : rangeFilter === "this_year"
            ? "Este año"
            : "Histórico completo"
        }
      />

      {/* 3. Gráfico Interactivo de Evolución Temporal */}
      <DebtEvolutionChart
        data={timeSeries}
        cutoffDateStr={cutoffDateStr}
        onSelectCutoffDate={(dateKey) => setCutoffDateStr(dateKey)}
      />

      {/* 3.5 Proyección de vencimientos mensuales (cuánto pagar/cobrar cada mes) */}
      <DebtMonthlyDueCard debts={debts ?? []} typeFilter={typeFilter} />

      {/* 4. Gráficos de Balance por Entidad y Proporción de Liquidación */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DebtEntityBarChart
          items={snapshot.items}
          cutoffDateStr={cutoffDateStr}
        />
        <DebtLiquidationDonutChart
          totalPaid={snapshot.totalPaid}
          totalPending={snapshot.totalPending}
          totalOriginal={snapshot.totalOriginal}
          paidPercentage={snapshot.paidPercentage}
          pendingPercentage={snapshot.pendingPercentage}
          cutoffDateStr={cutoffDateStr}
        />
      </div>
    </div>
  );
}
