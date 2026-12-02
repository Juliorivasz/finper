"use client";

import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { parseLocalDate, calculateOverdueInterest } from "@/lib/utils";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getEffectiveDebtPendingRate } from "@/lib/currency/ratesService";
import { useGetDebts, useDeleteDebt, Debt } from "../hooks/useDebts";
import { calculateInstallmentMetrics, resolveInstallmentsPaid } from "../utils/debtCalculations";
import { calculateDebtVelocityAndAverages } from "../utils/debtAveragesCalculations";
import { DebtSummaryCards } from "./DebtSummaryCards";
import { DebtVelocityPanel } from "./DebtVelocityPanel";
import { DebtFilterBar } from "./DebtFilterBar";
import { DebtTable, ProcessedDebt } from "./DebtTable";
import { DebtMobileList } from "./DebtMobileList";
import { DebtDetailDialog } from "./DebtDetailDialog";
import { DebtPaymentHistoryDialog } from "./DebtPaymentHistoryDialog";
import { MobileDateFilterButton } from "@/components/ui/mobile-date-filter";
import { DebtPaymentDialog, DebtToPayInfo } from "./DebtPaymentDialog";
import { DebtAddChargeDialog } from "./DebtAddChargeDialog";
import { DebtDeleteDialog } from "./DebtDeleteDialog";

const ITEMS_PER_PAGE = 8;

export function DebtList() {
  const { data: debts, isLoading } = useGetDebts();
  const { mutate: deleteDebt, isPending: isDeleting } = useDeleteDebt();
  const { rates } = useExchangeRates();

  // Modales
  const [selectedDebtId, setSelectedDebtId] = useState<string | null>(null);
  const [debtToDelete, setDebtToDelete] = useState<string | null>(null);
  const [debtToPay, setDebtToPay] = useState<DebtToPayInfo | null>(null);
  const [debtToAddCharge, setDebtToAddCharge] = useState<Debt | null>(null);
  const [debtHistoryToView, setDebtHistoryToView] = useState<ProcessedDebt | null>(null);

  // Filtros y Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [modalityFilter, setModalityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("due_date_asc");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: undefined,
    to: undefined,
  });

  // Procesamiento de datos de deuda e intereses
  const processedDebts = useMemo<ProcessedDebt[]>(() => {
    if (!debts) return [];

    return debts.map((debt) => {
      const sortedPayments = [...(debt.debt_payments || [])].sort(
        (a, b) => parseLocalDate(b.date || b.created_at).getTime() - parseLocalDate(a.date || a.created_at).getTime()
      );

      // Los pagos ('payment') restan; si hay 'charge', ya están en debt.amount
      const paid = sortedPayments
        .filter((p) => p.movement_type !== "charge")
        .reduce((sum, p) => sum + Number(p.amount), 0);

      const basePending = Math.max(0, debt.amount - paid);

      let interest = 0;
      let finalPending = basePending;
      let daysLate = 0;

      if (basePending > 0) {
        const result = calculateOverdueInterest(basePending, debt.due_date, debt.interest_rate);
        interest = result.interestAmount;
        finalPending = result.totalAmount;
        daysLate = result.daysOverdue;
      }

      return {
        ...debt,
        debt_payments: sortedPayments,
        paid,
        pending: finalPending,
        originalPending: basePending,
        interestAmount: interest,
        daysLate,
      };
    });
  }, [debts]);

  // Filtro y ordenamiento
  const filteredAndSortedDebts = useMemo(() => {
    let result = [...processedDebts];

    if (typeFilter !== "all") {
      result = result.filter((d) => d.type === typeFilter);
    }

    if (modalityFilter !== "all") {
      result = result.filter((d) => (d.modality || "simple") === modalityFilter);
    }

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter((d) =>
        d.description?.toLowerCase().includes(lower) ||
        d.card_alias?.toLowerCase().includes(lower) ||
        d.card_bank?.toLowerCase().includes(lower)
      );
    }

    if (dateRange.from || dateRange.to) {
      result = result.filter((d) => {
        const refDate = parseLocalDate(d.due_date || d.created_at);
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
        return true;
      });
    }

    result.sort((a, b) => {
      const aIsPending = a.pending > 0;
      const bIsPending = b.pending > 0;
      if (aIsPending && !bIsPending) return -1;
      if (!aIsPending && bIsPending) return 1;

      if (sortBy === "amount_desc") return b.pending - a.pending;
      if (sortBy === "amount_asc") return a.pending - b.pending;
      if (sortBy === "due_date_asc") {
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return parseLocalDate(a.due_date).getTime() - parseLocalDate(b.due_date).getTime();
      }
      if (sortBy === "created_desc") {
        return new Date(b.created_at || "").getTime() - new Date(a.created_at || "").getTime();
      }
      return 0;
    });

    return result;
  }, [processedDebts, typeFilter, modalityFilter, searchTerm, sortBy, dateRange]);

  // Totales homogeneizados en ARS (tarjetas USD valuadas en vivo a Oficial + impuestos)
  const { porPagar, porCobrar } = useMemo(() => {
    return processedDebts.reduce(
      (acc, debt) => {
        const { rate } = getEffectiveDebtPendingRate(debt, rates);
        const pendingArs = debt.currency && debt.currency !== "ARS" ? debt.pending * rate : debt.pending;
        if (debt.type === "payable") acc.porPagar += pendingArs;
        else acc.porCobrar += pendingArs;
        return acc;
      },
      { porPagar: 0, porCobrar: 0 }
    );
  }, [processedDebts, rates]);

  // Métricas granulares de endeudamiento, frecuencia y carga de cuotas
  const velocityMetrics = useMemo(() => {
    const scope =
      typeFilter === "receivable"
        ? "receivable"
        : typeFilter === "payable"
        ? "payable"
        : "all";
    return calculateDebtVelocityAndAverages(debts || [], { typeFilter: scope });
  }, [debts, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedDebts.length / ITEMS_PER_PAGE));
  const paginatedDebts = useMemo(() => {
    return filteredAndSortedDebts.slice(
      (currentPage - 1) * ITEMS_PER_PAGE,
      currentPage * ITEMS_PER_PAGE
    );
  }, [filteredAndSortedDebts, currentPage]);

  const selectedDebt = useMemo(
    () => processedDebts.find((d) => d.id === selectedDebtId) || null,
    [processedDebts, selectedDebtId]
  );

  const handleOpenPay = (debt: ProcessedDebt) => {
    const paidInstallments = resolveInstallmentsPaid(debt, debt.paid || 0);
    const installmentMetrics = debt.installments_total && debt.installments_total > 1
      ? calculateInstallmentMetrics(debt.amount, debt.installments_total, paidInstallments)
      : undefined;

    const { historicalRate } = getEffectiveDebtPendingRate(debt, rates);

    setDebtToPay({
      id: debt.id,
      pendingAmount: debt.pending,
      currency: debt.currency || "ARS",
      debtExchangeRate: historicalRate,
      debtModality: debt.modality,
      debtRateType: debt.rate_type,
      debtType: debt.type,
      dueDate: debt.due_date,
      installmentAmount: installmentMetrics?.installmentAmount,
      currentInstallment: installmentMetrics?.currentInstallment,
      paidInstallments,
      totalInstallments: debt.installments_total,
      allowsCapitalAmortization: debt.allows_capital_amortization,
    });
  };

  const confirmDelete = () => {
    if (!debtToDelete) return;
    deleteDebt(debtToDelete, {
      onSuccess: () => {
        toast.success("Compromiso eliminado correctamente");
        setDebtToDelete(null);
        if (paginatedDebts.length === 1 && currentPage > 1) {
          setCurrentPage((prev) => prev - 1);
        }
      },
      onError: (err) => {
        toast.error(`Error al eliminar: ${err.message}`);
        setDebtToDelete(null);
      },
    });
  };

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  if (isLoading) {
    return <div className="text-center p-12 text-muted-foreground animate-pulse text-sm">Cargando tus deudas y compromisos...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Encabezado + Filtro rápido de fecha en esquina superior derecha (mobile) */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Gestión de Deudas</h1>
          <p className="text-sm text-muted-foreground">Lleva el control exacto de a quién le debes y quién te debe dinero.</p>
        </div>
        <MobileDateFilterButton
          dateRange={dateRange}
          onDateRangeChange={(range) => {
            setDateRange(range);
            setCurrentPage(1);
          }}
          onClear={() => {
            setDateRange({ from: undefined, to: undefined });
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Diálogos modales desacoplados */}
      <DebtDeleteDialog
        debtId={debtToDelete}
        isDeleting={isDeleting}
        onConfirm={confirmDelete}
        onClose={() => setDebtToDelete(null)}
      />

      <DebtPaymentDialog
        debtToPay={debtToPay}
        onClose={() => setDebtToPay(null)}
      />

      <DebtAddChargeDialog
        debt={debtToAddCharge}
        open={!!debtToAddCharge}
        onOpenChange={(open) => !open && setDebtToAddCharge(null)}
      />

      <DebtPaymentHistoryDialog
        debt={debtHistoryToView}
        onClose={() => setDebtHistoryToView(null)}
      />

      <DebtDetailDialog
        debt={selectedDebt}
        today={today}
        onClose={() => setSelectedDebtId(null)}
        onPayDebt={handleOpenPay}
        onAddCharge={setDebtToAddCharge}
        onViewHistory={setDebtHistoryToView}
      />

      {/* Tarjetas KPI */}
      <DebtSummaryCards porPagar={porPagar} porCobrar={porCobrar} />

      {/* Ritmo de Endeudamiento, Frecuencia y Cuotas */}
      <DebtVelocityPanel
        metrics={velocityMetrics}
        scopeLabel={typeFilter === "receivable" ? "Cuentas por cobrar" : "Compromisos por pagar"}
      />

      {/* Filtros */}
      <DebtFilterBar
        searchTerm={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setCurrentPage(1);
        }}
        typeFilter={typeFilter}
        onTypeFilterChange={(val) => {
          setTypeFilter(val);
          setCurrentPage(1);
        }}
        modalityFilter={modalityFilter}
        onModalityFilterChange={(val) => {
          setModalityFilter(val);
          setCurrentPage(1);
        }}
        sortBy={sortBy}
        onSortByChange={(val) => {
          setSortBy(val);
          setCurrentPage(1);
        }}
        hasDateFilter={Boolean(dateRange.from || dateRange.to)}
        onClearFilters={() => {
          setSearchTerm("");
          setTypeFilter("all");
          setModalityFilter("all");
          setSortBy("due_date_asc");
          setDateRange({ from: undefined, to: undefined });
          setCurrentPage(1);
        }}
        resultsCount={filteredAndSortedDebts.length}
      />

      {/* Contenido / Listado */}
      {processedDebts.length === 0 ? (
        <EmptyState title="No tienes deudas registradas" description="Usa el botón '+' para agregar una nueva tarjeta o préstamo." />
      ) : filteredAndSortedDebts.length === 0 ? (
        <EmptyState title="No se encontraron deudas" description="Prueba modificando tus términos de búsqueda o filtros." />
      ) : (
        <Card className="overflow-hidden">
          <DebtTable
            debts={paginatedDebts}
            today={today}
            onSelectDebt={(debt) => setSelectedDebtId(debt.id)}
            onViewHistory={setDebtHistoryToView}
            onPayDebt={handleOpenPay}
            onAddCharge={setDebtToAddCharge}
            onDeleteDebt={setDebtToDelete}
          />
          <DebtMobileList
            debts={paginatedDebts}
            today={today}
            onSelectDebt={(debt) => setSelectedDebtId(debt.id)}
            onViewHistory={setDebtHistoryToView}
            onPayDebt={handleOpenPay}
            onAddCharge={setDebtToAddCharge}
            onDeleteDebt={setDebtToDelete}
          />
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </Card>
      )}
    </div>
  );
}
