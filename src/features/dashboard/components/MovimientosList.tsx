"use client";

import { useState, useMemo, useEffect } from "react";
import { Search, X, CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useBalance } from "@/hooks/useBalance";
import { parseLocalDate, formatCurrency } from "@/lib/utils";
import { formatMoney } from "@/lib/currency/ratesService";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MobileDateFilterButton } from "@/components/ui/mobile-date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

const ITEMS_PER_PAGE = 8;

export function MovimientosList() {
  const { allMovimientos, isLoading } = useBalance();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<"all" | "income" | "expense" | "debt" | "investment">("all");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: undefined,
    to: undefined,
  });
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterType, dateRange]);

  const filtered = useMemo(() => {
    if (!allMovimientos) return [];

    return allMovimientos.filter((mov) => {
      const matchSearch =
        (mov.movName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (mov.description || "").toLowerCase().includes(searchTerm.toLowerCase());

      let matchFilter = true;
      if (filterType === "income")
        matchFilter =
          mov.movType === "income" ||
          mov.movType === "debt_collect" ||
          mov.movType === "investment_sell" ||
          mov.movType === "investment_yield";
      if (filterType === "expense")
        matchFilter = mov.movType === "expense" || mov.movType === "debt_charge";
      if (filterType === "debt")
        matchFilter = mov.movType === "debt_pay" || mov.movType === "debt_charge";
      if (filterType === "investment")
        matchFilter =
          mov.movType === "investment_buy" ||
          mov.movType === "investment_sell" ||
          mov.movType === "investment_yield";

      let matchDate = true;
      if (dateRange.from || dateRange.to) {
        const movDate = parseLocalDate(mov.date);
        movDate.setHours(0, 0, 0, 0);
        if (dateRange.from) {
          const fromDate = new Date(dateRange.from);
          fromDate.setHours(0, 0, 0, 0);
          if (movDate < fromDate) matchDate = false;
        }
        if (dateRange.to) {
          const toDate = new Date(dateRange.to);
          toDate.setHours(0, 0, 0, 0);
          if (movDate > toDate) matchDate = false;
        }
      }

      return matchSearch && matchFilter && matchDate;
    });
  }, [allMovimientos, searchTerm, filterType, dateRange]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginatedMovimientos = useMemo(() => {
    return filtered.slice(
      (currentPage - 1) * ITEMS_PER_PAGE,
      currentPage * ITEMS_PER_PAGE
    );
  }, [filtered, currentPage]);

  const hasActiveFilters =
    searchTerm !== "" || filterType !== "all" || dateRange.from !== undefined;

  if (isLoading) {
    return <div className="text-center p-12 text-muted-foreground">Cargando tu estado de cuenta...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Encabezado + Filtro rápido de fecha en esquina superior derecha (mobile) */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Estado de Cuenta</h1>
          <p className="text-sm text-muted-foreground">Historial completo de todas tus transacciones ordenado por fecha.</p>
        </div>
        <MobileDateFilterButton
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          onClear={() => setDateRange({ from: undefined, to: undefined })}
        />
      </div>

      {/* Filtros */}
      <div className="space-y-2">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-center w-full">
          <div className="relative w-full md:max-w-sm flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar transacción..."
              className="pl-9 bg-background w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex w-full md:w-auto items-center justify-end gap-2">
            <Select
              className="w-full sm:w-[160px]"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as any)}
              options={[
                { value: "all", label: "Todos" },
                { value: "income", label: "Entradas" },
                { value: "expense", label: "Gastos" },
                { value: "investment", label: "Inversiones" },
              ]}
            />

            {/* Selector de fecha (Desktop) */}
            <div className="hidden md:block">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-[230px] justify-start text-left font-normal bg-background cursor-pointer"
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
                <PopoverContent
                  className="w-auto p-0 max-w-[calc(100vw-20px)]"
                  align="end"
                  collisionPadding={10}
                >
                  <Calendar
                    mode="range"
                    selected={{
                      from: dateRange.from,
                      to: dateRange.to,
                    }}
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

        {/* Contador y Limpiar */}
        <div className="flex justify-between items-center w-full min-h-[32px] pt-1">
          <div>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchTerm("");
                  setFilterType("all");
                  setDateRange({ from: undefined, to: undefined });
                }}
                className="h-8 px-2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4 mr-1" /> Limpiar filtros
              </Button>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            {filtered.length} resultado(s)
          </span>
        </div>
      </div>

      {/* Listado */}
      {!allMovimientos || allMovimientos.length === 0 ? (
        <EmptyState title="No hay movimientos registrados" description="Tus ingresos, gastos y abonos aparecerán aquí." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No se encontraron movimientos" description="Prueba con otros términos de búsqueda." />
      ) : (
        <Card className="overflow-hidden">
          {/* Vista Desktop (Tabla) */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-6 py-4">Fecha</TableHead>
                  <TableHead className="px-6 py-4">Concepto</TableHead>
                  <TableHead className="px-6 py-4">Descripción</TableHead>
                  <TableHead className="px-6 py-4 text-right">Monto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedMovimientos.map((mov) => {
                  const isPositive =
                    mov.movType === "income" ||
                    mov.movType === "debt_collect" ||
                    mov.movType === "investment_sell" ||
                    mov.movType === "investment_yield";

                  return (
                    <TableRow key={mov.id}>
                      <TableCell className="px-6 py-4 whitespace-nowrap text-sm">
                        {parseLocalDate(mov.date).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="px-6 py-4 font-medium text-sm flex items-center gap-2.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isPositive ? "bg-emerald-500" : "bg-red-500"
                          }`}
                        />
                        <span className="truncate">{mov.movName}</span>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-muted-foreground max-w-[200px] truncate text-sm">
                        {mov.description || "-"}
                      </TableCell>
                      <TableCell
                        className={`px-6 py-4 font-bold text-right text-sm ${
                          isPositive ? "text-emerald-500" : "text-red-500"
                        }`}
                      >
                        {mov.currency && mov.currency !== "ARS" ? (
                          <div className="flex flex-col items-end">
                            <span>
                              {isPositive ? "+" : "-"}{formatMoney(mov.amount, mov.currency)}
                            </span>
                            <span className="text-[11px] text-muted-foreground font-normal">
                              ≈ ${formatCurrency(mov.amount_ars ?? (mov.amount * (mov.exchange_rate || 1)))}
                            </span>
                          </div>
                        ) : (
                          <span>
                            {isPositive ? "+" : "-"}${formatCurrency(mov.amount)}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Vista Mobile (Tarjetas) */}
          <div className="block md:hidden divide-y divide-border bg-background">
            {paginatedMovimientos.map((mov) => {
              const isPositive = mov.movType === "income" || mov.movType === "debt_collect";

              return (
                <div key={mov.id} className="p-4 flex flex-col gap-2">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isPositive ? "bg-emerald-500" : "bg-red-500"
                        }`}
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-foreground truncate">
                          {mov.movName}
                        </span>
                        {mov.description && (
                          <span className="text-xs text-muted-foreground truncate">
                            {mov.description}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {mov.currency && mov.currency !== "ARS" ? (
                        <div className="flex flex-col items-end">
                          <span
                            className={`font-bold whitespace-nowrap text-sm ${
                              isPositive ? "text-emerald-500" : "text-red-500"
                            }`}
                          >
                            {isPositive ? "+" : "-"}{formatMoney(mov.amount, mov.currency)}
                          </span>
                          <span className="text-[11px] text-muted-foreground font-normal">
                            ≈ ${formatCurrency(mov.amount_ars ?? (mov.amount * (mov.exchange_rate || 1)))}
                          </span>
                        </div>
                      ) : (
                        <span
                          className={`font-bold whitespace-nowrap text-sm ${
                            isPositive ? "text-emerald-500" : "text-red-500"
                          }`}
                        >
                          {isPositive ? "+" : "-"}${formatCurrency(mov.amount)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-muted-foreground pl-4.5">
                    {parseLocalDate(mov.date).toLocaleDateString()}
                  </span>
                </div>
              );
            })}
          </div>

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
