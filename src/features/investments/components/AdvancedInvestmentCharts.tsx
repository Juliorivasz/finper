"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarIcon, X } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MobileDateFilterButton } from "@/components/ui/mobile-date-filter";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { useCryptoPrices } from "@/lib/currency/useCryptoPrices";
import { useInflationData } from "@/lib/currency/useInflationData";
import { useGetInvestments } from "../hooks/useInvestments";
import { ASSET_TYPE_CONFIG } from "../types";
import {
  processInvestment,
  calculatePortfolioSummary,
} from "../utils/investmentCalculations";
import {
  calculateInvestmentPace,
  buildPortfolioHistorySeries,
  buildMonthlyInvestmentFlows,
  buildPortfolioAllocations,
  calculatePortfolioTnaSummary,
} from "../utils/investmentAnalytics";
import {
  calculateInflationBenchmark,
  enrichHistoryWithIpc,
  getUpcomingMaturityAlerts,
} from "../utils/investmentPhase3Analytics";
import { InvestmentSummaryCard } from "./InvestmentSummaryCard";
import { InvestmentMaturityBanner } from "./InvestmentMaturityBanner";
import { InflationBenchmarkCard } from "./InflationBenchmarkCard";
import { InvestmentPacePanel } from "./InvestmentPacePanel";
import { PortfolioEvolutionChart } from "./PortfolioEvolutionChart";
import { InvestmentCashflowBarChart } from "./InvestmentCashflowBarChart";
import { PortfolioAllocationCards } from "./PortfolioAllocationCards";
import { TnaProjectionPanel } from "./TnaProjectionPanel";

const TYPE_OPTIONS = [
  { value: "all", label: "Todos los activos" },
  ...Object.entries(ASSET_TYPE_CONFIG).map(([value, cfg]) => ({
    value,
    label: cfg.shortLabel,
  })),
];

const PERIOD_OPTIONS = [
  { value: "all_time", label: "Todo el Histórico" },
  { value: "this_year", label: "Este Año" },
  { value: "last_90_days", label: "Últimos 90 días" },
  { value: "last_30_days", label: "Últimos 30 días" },
  { value: "custom", label: "Personalizado" },
];

export function AdvancedInvestmentCharts() {
  const router = useRouter();
  const { data: investments, isLoading } = useGetInvestments();
  const { rates } = useExchangeRates();
  const {
    ipcSeries,
    isLoading: isIpcLoading,
    isFetching: isIpcFetching,
    refreshInflation,
  } = useInflationData();

  const [timeFilter, setTimeFilter] = useState("all_time");
  const [assetTypeFilter, setAssetTypeFilter] = useState("all");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: undefined,
    to: undefined,
  });

  const cryptoTickers = useMemo(
    () =>
      (investments || [])
        .filter((i) => i.asset_type === "crypto" && i.status === "active" && i.ticker)
        .map((i) => i.ticker),
    [investments]
  );
  const { prices: cryptoPrices } = useCryptoPrices(cryptoTickers);

  const handleTimeFilterChange = (val: string) => {
    setTimeFilter(val);
    const now = new Date();
    if (val === "last_30_days") {
      const from = new Date();
      from.setDate(now.getDate() - 29);
      from.setHours(0, 0, 0, 0);
      const to = new Date();
      to.setHours(23, 59, 59, 999);
      setDateRange({ from, to });
    } else if (val === "last_90_days") {
      const from = new Date();
      from.setDate(now.getDate() - 89);
      from.setHours(0, 0, 0, 0);
      const to = new Date();
      to.setHours(23, 59, 59, 999);
      setDateRange({ from, to });
    } else if (val === "this_year") {
      setDateRange({
        from: new Date(now.getFullYear(), 0, 1),
        to: new Date(now.getFullYear(), 11, 31, 23, 59, 59),
      });
    } else if (val === "all_time") {
      setDateRange({ from: undefined, to: undefined });
    }
  };

  const handleCustomRangeSelect = (range: any) => {
    setDateRange({ from: range?.from, to: range?.to });
    setTimeFilter("custom");
  };

  const filteredRaw = useMemo(() => {
    if (!investments) return [];
    if (assetTypeFilter === "all") return investments;
    return investments.filter((inv) => inv.asset_type === assetTypeFilter);
  }, [investments, assetTypeFilter]);

  const processed = useMemo(
    () => filteredRaw.map((inv) => processInvestment(inv, rates, cryptoPrices)),
    [filteredRaw, rates, cryptoPrices]
  );

  const summary = useMemo(() => calculatePortfolioSummary(processed), [processed]);
  const paceMetrics = useMemo(
    () => calculateInvestmentPace(filteredRaw, dateRange),
    [filteredRaw, dateRange]
  );
  const historySeries = useMemo(
    () => buildPortfolioHistorySeries(filteredRaw, processed, rates, dateRange),
    [filteredRaw, processed, rates, dateRange]
  );
  const historySeriesWithIpc = useMemo(
    () => enrichHistoryWithIpc(historySeries, filteredRaw, ipcSeries),
    [historySeries, filteredRaw, ipcSeries]
  );
  const inflationBenchmark = useMemo(
    () => calculateInflationBenchmark(filteredRaw, processed, ipcSeries),
    [filteredRaw, processed, ipcSeries]
  );
  const maturityAlerts = useMemo(
    () => getUpcomingMaturityAlerts(processed, 7),
    [processed]
  );
  const monthlyFlows = useMemo(
    () => buildMonthlyInvestmentFlows(filteredRaw, dateRange),
    [filteredRaw, dateRange]
  );
  const allocations = useMemo(() => buildPortfolioAllocations(processed), [processed]);
  const tnaSummary = useMemo(() => calculatePortfolioTnaSummary(processed), [processed]);

  const scopeLabel = useMemo(() => {
    const match = PERIOD_OPTIONS.find((p) => p.value === timeFilter);
    return match ? match.label : "Personalizado";
  }, [timeFilter]);

  const hasFilters = timeFilter !== "all_time" || assetTypeFilter !== "all";

  if (isLoading) {
    return (
      <div className="p-12 text-center text-muted-foreground animate-pulse text-sm">
        Cargando analítica histórica de inversiones...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado + Filtro rápido de fecha en esquina superior derecha (mobile) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push("/inversiones")}
            className="shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground truncate">
              Análisis de Inversiones
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 truncate">
              Evolución patrimonial real en USD/ARS, ritmo de ahorro y proyecciones.
            </p>
          </div>
        </div>
        <MobileDateFilterButton
          dateRange={dateRange}
          onDateRangeChange={handleCustomRangeSelect}
          onClear={() => handleTimeFilterChange("all_time")}
          isActive={timeFilter !== "all_time"}
          clearLabel="Todo el histórico"
        />
      </div>

      {/* Barra de Filtros */}
      <Card className="p-4 bg-card border-border">
        <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-end justify-between">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end w-full lg:w-auto flex-wrap">
            <div className="w-full sm:w-44 space-y-1">
              <Label className="text-xs text-muted-foreground">Periodo</Label>
              <Select
                value={timeFilter}
                onChange={(e) => handleTimeFilterChange(e.target.value)}
                options={PERIOD_OPTIONS}
              />
            </div>

            <div className="hidden md:block w-full sm:w-[230px] space-y-1">
              <Label className="text-xs text-muted-foreground">Rango de fechas</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal bg-background cursor-pointer h-10 px-3"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate text-xs sm:text-sm">
                      {dateRange?.from ? (
                        dateRange.to ? (
                          <>
                            {format(dateRange.from, "dd/MM/yy", { locale: es })} -{" "}
                            {format(dateRange.to, "dd/MM/yy", { locale: es })}
                          </>
                        ) : (
                          format(dateRange.from, "dd/MM/yyyy", { locale: es })
                        )
                      ) : (
                        <span className="text-muted-foreground">Todo el histórico</span>
                      )}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 max-w-[calc(100vw-20px)] z-50" align="start">
                  <Calendar
                    mode="range"
                    selected={{ from: dateRange.from, to: dateRange.to }}
                    onSelect={handleCustomRangeSelect}
                    numberOfMonths={1}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="w-full sm:w-48 space-y-1">
              <Label className="text-xs text-muted-foreground">Tipo de Activo</Label>
              <Select
                value={assetTypeFilter}
                onChange={(e) => setAssetTypeFilter(e.target.value)}
                options={TYPE_OPTIONS}
              />
            </div>
          </div>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9 px-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
              onClick={() => {
                handleTimeFilterChange("all_time");
                setAssetTypeFilter("all");
              }}
            >
              <X className="w-4 h-4 mr-1" /> Limpiar filtros
            </Button>
          )}
        </div>
      </Card>

      {/* Alertas de Vencimientos próximos o vencidos */}
      <InvestmentMaturityBanner alerts={maturityAlerts} />

      {/* 1. Resumen Consolidado */}
      <InvestmentSummaryCard summary={summary} isLoading={isLoading} />

      {/* 2. Benchmark vs Inflación Argentina (IPC - INDEC) */}
      <InflationBenchmarkCard
        benchmark={inflationBenchmark}
        isLoading={isIpcLoading}
        isFetching={isIpcFetching}
        onRefresh={refreshInflation}
      />

      {/* 3. Curva Histórica de Patrimonio (USD Real vs ARS con Empate IPC) */}
      <PortfolioEvolutionChart
        data={historySeriesWithIpc}
        defaultUnit="USD"
        showIpcBenchmark={ipcSeries.length > 0}
      />

      {/* 4. Ritmo y Promedios de Ahorro/Inversión */}
      <InvestmentPacePanel metrics={paceMetrics} scopeLabel={scopeLabel} />

      {/* 5. Flujos Mensuales + Distribución */}
      <InvestmentCashflowBarChart data={monthlyFlows} />
      <PortfolioAllocationCards allocations={allocations} />

      {/* 6. Proyección Automática de TNA (si existen activos con tasa) */}
      <TnaProjectionPanel tnaSummary={tnaSummary} />
    </div>
  );
}
