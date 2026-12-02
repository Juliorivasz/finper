"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  X,
  CalendarIcon,
  Loader2,
  PieChart as PieChartIcon,
  Radio,
  RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { MobileDateFilterButton } from "@/components/ui/mobile-date-filter";
import { formatCurrency, parseLocalDate } from "@/lib/utils";
import { Currency } from "@/lib/currency/types";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { useCryptoPrices } from "@/lib/currency/useCryptoPrices";
import {
  useGetInvestments,
  useDeleteInvestment,
  useAddInvestmentMovement,
} from "../hooks/useInvestments";
import { useGetSavingsGoals } from "../hooks/useSavingsGoals";
import {
  ASSET_TYPE_CONFIG,
  InvestmentTxType,
  ProcessedInvestment,
} from "../types";
import {
  processInvestment,
  calculatePortfolioSummary,
  getLiveRateForCurrency,
} from "../utils/investmentCalculations";
import { calculateInvestmentPace } from "../utils/investmentAnalytics";
import {
  getUpcomingMaturityAlerts,
  processSavingsGoals,
} from "../utils/investmentPhase3Analytics";
import { InvestmentSummaryCard } from "./InvestmentSummaryCard";
import { InvestmentMaturityBanner } from "./InvestmentMaturityBanner";
import { SavingsGoalsSection } from "./SavingsGoalsSection";
import { InvestmentTable } from "./InvestmentTable";
import { InvestmentMobileList } from "./InvestmentMobileList";
import { InvestmentDetailDialog } from "./InvestmentDetailDialog";
import { InvestmentMovementDialog } from "./InvestmentMovementDialog";

const ITEMS_PER_PAGE = 8;

const TYPE_FILTER_OPTIONS = [
  { value: "all", label: "Todos los tipos" },
  ...Object.entries(ASSET_TYPE_CONFIG).map(([value, cfg]) => ({
    value,
    label: cfg.shortLabel,
  })),
];

const STATUS_FILTER_OPTIONS = [
  { value: "active", label: "Activas" },
  { value: "all", label: "Todas" },
  { value: "closed", label: "Rescatadas" },
];

export function InvestmentList() {
  const { data: investments, isLoading } = useGetInvestments();
  const { data: goalsData } = useGetSavingsGoals();
  const { mutate: deleteInvestment, isPending: isDeleting } = useDeleteInvestment();
  const { mutateAsync: addMovement } = useAddInvestmentMovement();
  const { rates } = useExchangeRates();
  const [isSyncingCrypto, setIsSyncingCrypto] = useState(false);

  const cryptoTickers = useMemo(
    () =>
      (investments || [])
        .filter((i) => i.asset_type === "crypto" && i.status === "active" && i.ticker)
        .map((i) => i.ticker),
    [investments]
  );
  const { prices: cryptoPrices } = useCryptoPrices(cryptoTickers);

  // Filtros
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: undefined,
    to: undefined,
  });
  const [currentPage, setCurrentPage] = useState(1);

  // Modales
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [movementState, setMovementState] = useState<{
    investment: ProcessedInvestment | null;
    type: InvestmentTxType;
  }>({ investment: null, type: "buy" });
  const [idToDelete, setIdToDelete] = useState<string | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, typeFilter, statusFilter, dateRange]);

  const processed = useMemo<ProcessedInvestment[]>(() => {
    if (!investments) return [];
    return investments.map((inv) => processInvestment(inv, rates, cryptoPrices));
  }, [investments, rates, cryptoPrices]);

  const cryptoNeedingSync = useMemo(
    () => processed.filter((i) => i.liveCryptoEstimate?.needsSync),
    [processed]
  );

  const syncSingleCrypto = async (inv: ProcessedInvestment) => {
    const est = inv.liveCryptoEstimate;
    if (!est) return;
    setIsSyncingCrypto(true);
    try {
      const currency = (inv.currency as Currency) || "USD";
      const liveFx = getLiveRateForCurrency(currency, rates);
      const todayStr = new Date().toISOString().split("T")[0];
      await addMovement({
        investment: inv,
        type: "valuation",
        amount: est.estimatedValueNative,
        exchange_rate: liveFx,
        usd_blue_rate: rates.blue || 1350,
        affects_balance: false,
        date: todayStr,
        notes: `Sync Binance (${est.ticker} @ US$ ${formatCurrency(est.unitPriceUsd)})`,
      });
      toast.success(`${inv.name} actualizado al precio Binance`);
    } catch (err: any) {
      toast.error(`Error al sincronizar: ${err?.message || "Intenta nuevamente"}`);
    } finally {
      setIsSyncingCrypto(false);
    }
  };

  const syncAllCrypto = async () => {
    if (cryptoNeedingSync.length === 0) return;
    setIsSyncingCrypto(true);
    try {
      const todayStr = new Date().toISOString().split("T")[0];
      for (const inv of cryptoNeedingSync) {
        const est = inv.liveCryptoEstimate;
        if (!est) continue;
        const currency = (inv.currency as Currency) || "USD";
        const liveFx = getLiveRateForCurrency(currency, rates);
        await addMovement({
          investment: inv,
          type: "valuation",
          amount: est.estimatedValueNative,
          exchange_rate: liveFx,
          usd_blue_rate: rates.blue || 1350,
          affects_balance: false,
          date: todayStr,
          notes: `Sync Binance (${est.ticker} @ US$ ${formatCurrency(est.unitPriceUsd)})`,
        });
      }
      toast.success(`${cryptoNeedingSync.length} posición(es) cripto actualizadas con Binance`);
    } catch (err: any) {
      toast.error(`Error al sincronizar cripto: ${err?.message || "Intenta nuevamente"}`);
    } finally {
      setIsSyncingCrypto(false);
    }
  };

  const summary = useMemo(() => calculatePortfolioSummary(processed), [processed]);
  const paceMetrics = useMemo(
    () => calculateInvestmentPace(investments || []),
    [investments]
  );
  const maturityAlerts = useMemo(
    () => getUpcomingMaturityAlerts(processed, 7),
    [processed]
  );
  const processedGoals = useMemo(
    () => processSavingsGoals(goalsData?.goals || [], processed, rates, paceMetrics),
    [goalsData?.goals, processed, rates, paceMetrics]
  );

  const filtered = useMemo(() => {
    return processed.filter((inv) => {
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      if (typeFilter !== "all" && inv.asset_type !== typeFilter) return false;

      if (searchTerm) {
        const lower = searchTerm.toLowerCase();
        const matches =
          inv.name.toLowerCase().includes(lower) ||
          (inv.platform || "").toLowerCase().includes(lower) ||
          (inv.ticker || "").toLowerCase().includes(lower);
        if (!matches) return false;
      }

      if (dateRange.from || dateRange.to) {
        const refDate = parseLocalDate(inv.created_at);
        refDate.setHours(0, 0, 0, 0);
        if (dateRange.from) {
          const fromDate = new Date(dateRange.from);
          fromDate.setHours(0, 0, 0, 0);
          if (refDate < fromDate) return false;
        }
        if (dateRange.to) {
          const toDate = new Date(dateRange.to);
          toDate.setHours(0, 0, 0, 0);
          if (refDate > toDate) return false;
        }
      }

      return true;
    });
  }, [processed, searchTerm, typeFilter, statusFilter, dateRange]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginated = useMemo(
    () => filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE),
    [filtered, currentPage]
  );

  const selectedInvestment = useMemo(
    () => processed.find((i) => i.id === selectedId) || null,
    [processed, selectedId]
  );

  const hasActiveFilters =
    searchTerm !== "" ||
    typeFilter !== "all" ||
    statusFilter !== "active" ||
    dateRange.from !== undefined;

  const confirmDelete = () => {
    if (!idToDelete) return;
    deleteInvestment(idToDelete, {
      onSuccess: () => {
        toast.success("Posición eliminada de tu cartera");
        setIdToDelete(null);
      },
      onError: (err) => {
        toast.error(`Error al eliminar: ${err.message}`);
        setIdToDelete(null);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="text-center p-12 text-muted-foreground animate-pulse text-sm">
        Cargando tus inversiones y ahorros...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Encabezado + Filtro rápido de fecha en esquina superior derecha (mobile) */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Inversiones y Ahorros
          </h1>
          <p className="text-sm text-muted-foreground">
            Registro histórico de tu capital en pesos y poder adquisitivo real en dólares.
          </p>
        </div>
        <MobileDateFilterButton
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          onClear={() => setDateRange({ from: undefined, to: undefined })}
        />
      </div>

      {/* Alertas de Vencimientos próximos o vencidos */}
      <InvestmentMaturityBanner
        alerts={maturityAlerts}
        onSelectInvestment={(inv) => setSelectedId(inv.id)}
      />

      {/* KPIs Consolidados */}
      <InvestmentSummaryCard summary={summary} isLoading={isLoading} />

      {/* Aviso de sincronización en vivo con Binance (solo cuando hay cripto desactualizada) */}
      {cryptoNeedingSync.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="w-4 h-4 text-blue-500 shrink-0" />
            <span className="text-foreground">
              Tenés{" "}
              <strong>{cryptoNeedingSync.length} posición(es) cripto</strong> con cotización
              actualizada en Binance.
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSyncingCrypto}
            onClick={syncAllCrypto}
            className="h-8 px-3 text-xs gap-1.5 shrink-0 cursor-pointer border-blue-500/40 hover:bg-blue-500/15 self-start sm:self-auto"
          >
            {isSyncingCrypto ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-blue-500" />
            )}
            Sincronizar con Binance
          </Button>
        </div>
      )}

      {/* Barra de Búsqueda y Filtros */}
      <div className="space-y-2">
        <div className="flex flex-col md:flex-row gap-2.5 justify-between items-center w-full">
          <div className="relative w-full md:max-w-sm flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar activo, ticker o plataforma..."
              className="pl-9 bg-background w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex flex-col sm:flex-row w-full md:w-auto items-center justify-end gap-2">
            <Link href="/inversiones/charts" className="w-full sm:w-auto">
              <Button variant="outline" className="w-full sm:w-auto gap-2 cursor-pointer">
                <PieChartIcon className="h-4 w-4" />
                Gráficos
              </Button>
            </Link>

            <Select
              className="w-full sm:w-[155px]"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={TYPE_FILTER_OPTIONS}
            />
            <Select
              className="w-full sm:w-[130px]"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={STATUS_FILTER_OPTIONS}
            />

            {/* Selector de fecha (Desktop) */}
            <div className="hidden md:block">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-[210px] justify-start text-left font-normal bg-background cursor-pointer"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
                    {dateRange?.from ? (
                      dateRange.to ? (
                        <>
                          {format(dateRange.from, "LLL dd", { locale: es })} -{" "}
                          {format(dateRange.to, "LLL dd", { locale: es })}
                        </>
                      ) : (
                        format(dateRange.from, "LLL dd", { locale: es })
                      )
                    ) : (
                      <span className="text-muted-foreground">Filtrar por fecha</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end" collisionPadding={10}>
                  <Calendar
                    mode="range"
                    selected={{ from: dateRange.from, to: dateRange.to }}
                    onSelect={(range: any) =>
                      setDateRange({ from: range?.from, to: range?.to })
                    }
                    numberOfMonths={1}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center w-full min-h-[32px] pt-1">
          <div>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchTerm("");
                  setTypeFilter("all");
                  setStatusFilter("active");
                  setDateRange({ from: undefined, to: undefined });
                }}
                className="h-8 px-2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4 mr-1" /> Limpiar filtros
              </Button>
            )}
          </div>
          <span className="text-xs text-muted-foreground">{filtered.length} resultado(s)</span>
        </div>
      </div>

      {/* Listado */}
      {processed.length === 0 ? (
        <EmptyState
          title="Todavía no tienes ahorros ni inversiones registradas"
          description="Usa el botón '+' y elige la pestaña 'Inversiones' para registrar tu primer ahorro, plazo fijo, cripto o CEDEAR."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No se encontraron posiciones"
          description="Prueba ajustando tus filtros o cambia el estado a 'Todas'."
        />
      ) : (
        <Card className="overflow-hidden">
          <InvestmentTable
            investments={paginated}
            onSelectInvestment={(inv) => setSelectedId(inv.id)}
            onAction={(inv, type) => setMovementState({ investment: inv, type })}
            onDeleteInvestment={setIdToDelete}
          />
          <InvestmentMobileList
            investments={paginated}
            onSelectInvestment={(inv) => setSelectedId(inv.id)}
            onAction={(inv, type) => setMovementState({ investment: inv, type })}
            onDeleteInvestment={setIdToDelete}
          />
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </Card>
      )}

      {/* Metas de Ahorro (Fase 3) */}
      <SavingsGoalsSection
        goals={processedGoals}
        investments={processed}
        tableMissing={goalsData?.tableMissing ?? false}
      />

      {/* Modales */}
      <InvestmentDetailDialog
        investment={selectedInvestment}
        onClose={() => setSelectedId(null)}
        onAction={(inv, type) => setMovementState({ investment: inv, type })}
        isSyncingCrypto={isSyncingCrypto}
        onSyncCrypto={syncSingleCrypto}
      />

      <InvestmentMovementDialog
        investment={movementState.investment}
        initialType={movementState.type}
        open={!!movementState.investment}
        onOpenChange={(open) =>
          !open && setMovementState({ investment: null, type: "buy" })
        }
      />

      <Dialog open={!!idToDelete} onOpenChange={(open) => !open && setIdToDelete(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Eliminar posición</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Se eliminará esta inversión junto con todo su historial de movimientos. Si afectó tu saldo disponible, ese monto volverá a reflejarse en tu balance.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setIdToDelete(null)} className="cursor-pointer">
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={isDeleting}
              className="cursor-pointer"
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              Eliminar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
