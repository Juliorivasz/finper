"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, parseLocalDate } from "@/lib/utils";
import { formatMoney, resolveDebtPaymentCurrencyInfo } from "@/lib/currency/ratesService";
import { Currency } from "@/lib/currency/types";
import { ProcessedDebt } from "./DebtTable";
import { History, ArrowUpRight, ArrowDownLeft } from "lucide-react";

interface DebtPaymentHistoryDialogProps {
  debt: ProcessedDebt | null;
  onClose: () => void;
}

export function DebtPaymentHistoryDialog({
  debt,
  onClose,
}: DebtPaymentHistoryDialogProps) {
  if (!debt) return null;

  const debtCurrency: Currency = (debt.currency as Currency) || "ARS";
  const isForeignDebt = debtCurrency !== "ARS";
  const payments = debt.debt_payments || [];
  const sortedMovements = [...payments].sort((a, b) => {
    return new Date(b.date || b.created_at).getTime() - new Date(a.date || a.created_at).getTime();
  });

  const totalPaidArs = sortedMovements
    .filter((m) => m.movement_type !== "charge")
    .reduce((acc, m) => acc + resolveDebtPaymentCurrencyInfo(m, debt).amountArs, 0);

  const chargeMovements = sortedMovements.filter((m) => m.movement_type === "charge");
  const totalChargesNative = chargeMovements.reduce((acc, m) => acc + Number(m.amount || 0), 0);
  const totalChargesArs = chargeMovements.reduce(
    (acc, m) => acc + resolveDebtPaymentCurrencyInfo(m, debt).amountArs,
    0
  );
  const totalDebtHistoricalArs =
    debt.amount_ars !== undefined && debt.amount_ars !== null
      ? Number(debt.amount_ars)
      : Number(debt.amount) * (Number(debt.exchange_rate) || 1);
  const avgHistoricalRate =
    Number(debt.amount) > 0 ? totalDebtHistoricalArs / Number(debt.amount) : Number(debt.exchange_rate) || 1;
  const initialTrancheNative = Math.max(0, Number((Number(debt.amount) - totalChargesNative).toFixed(2)));
  const initialTrancheArs = Math.max(0, Number((totalDebtHistoricalArs - totalChargesArs).toFixed(2)));
  const initialTrancheRate =
    initialTrancheNative > 0 ? initialTrancheArs / initialTrancheNative : avgHistoricalRate;

  return (
    <Dialog open={!!debt} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md overflow-x-hidden p-4 sm:p-6">
        <DialogHeader className="min-w-0 pr-6 text-left">
          <DialogTitle className="flex items-center gap-2 text-base">
            <History className="w-5 h-5 text-primary shrink-0" />
            <span className="truncate">Historial de Movimientos</span>
          </DialogTitle>
          <p
            className="text-xs text-muted-foreground break-words [overflow-wrap:anywhere] line-clamp-2"
            title={debt.description}
          >
            {debt.description}
          </p>
        </DialogHeader>

        <div className="py-1 space-y-3.5 min-w-0 w-full">
          <div className="grid grid-cols-2 bg-muted/30 p-3 rounded-lg border border-border gap-3 min-w-0">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] text-muted-foreground truncate">
                Capital Histórico Total
              </span>
              <span className="text-sm font-bold text-foreground truncate">
                {formatMoney(debt.amount, debtCurrency)}
              </span>
              {isForeignDebt && (
                <span className="text-[11px] text-muted-foreground break-words">
                  Hist. ${formatCurrency(totalDebtHistoricalArs)} · Prom. ${formatCurrency(avgHistoricalRate)}
                </span>
              )}
            </div>
            <div className="flex flex-col items-end min-w-0 border-l border-border/60 pl-3">
              <span className="text-[11px] text-muted-foreground truncate">Total Abonado</span>
              <span className="text-sm font-bold text-emerald-500 truncate">
                {formatMoney(debt.paid || 0, debtCurrency)}
              </span>
              {isForeignDebt && totalPaidArs > 0 && (
                <span className="text-[11px] text-muted-foreground truncate">
                  ≈ ${formatCurrency(totalPaidArs)} ARS
                </span>
              )}
            </div>
          </div>

          {sortedMovements.length === 0 && initialTrancheNative <= 0 ? (
            <p className="text-sm text-center text-muted-foreground py-6">
              No hay movimientos registrados para esta deuda.
            </p>
          ) : (
            <div className="space-y-2 max-h-[340px] overflow-y-auto overflow-x-hidden pr-1 min-w-0">
              {sortedMovements.map((mov) => {
                const isCharge = mov.movement_type === "charge";
                const date = parseLocalDate(mov.date || mov.created_at);
                const resolved = resolveDebtPaymentCurrencyInfo(mov, debt);
                const showRateDetails = resolved.currency !== "ARS";

                return (
                  <div
                    key={mov.id}
                    className="flex justify-between items-start bg-background p-3 rounded-md border border-border gap-2.5 min-w-0"
                  >
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          isCharge ? "bg-red-500/10 text-red-500" : "bg-emerald-500/10 text-emerald-500"
                        }`}
                      >
                        {isCharge ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : (
                          <ArrowDownLeft className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex flex-col flex-1 min-w-0">
                        <span className="text-xs font-medium text-foreground break-words [overflow-wrap:anywhere] leading-snug">
                          {mov.description || (isCharge ? "Consumo de tarjeta" : "Abono")}
                        </span>
                        <span className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-1.5 mt-0.5">
                          <span>
                            {date.toLocaleDateString("es-AR", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                          {showRateDetails && (
                            <span className="opacity-80">
                              · Tasa ${formatCurrency(resolved.exchangeRate)}
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0 max-w-[42%]">
                      <span
                        className={`text-sm font-bold whitespace-nowrap ${
                          isCharge ? "text-red-500" : "text-emerald-500"
                        }`}
                      >
                        {isCharge ? "+" : "-"}
                        {formatMoney(mov.amount, resolved.currency)}
                      </span>
                      {showRateDetails && (
                        <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                          ≈ ${formatCurrency(resolved.amountArs)} ARS
                        </span>
                      )}
                      {mov.installment_number && (
                        <Badge variant="outline" className="text-[10px] py-0 px-1 mt-0.5">
                          Cuota {mov.installment_number}
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Registro histórico del alta inicial de la deuda */}
              {initialTrancheNative > 0 && (
                <div className="flex justify-between items-start bg-muted/20 p-3 rounded-md border border-dashed border-border gap-2.5 min-w-0">
                  <div className="flex items-start gap-2.5 flex-1 min-w-0">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 bg-muted text-muted-foreground">
                      <ArrowUpRight className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col flex-1 min-w-0">
                      <span className="text-xs font-medium text-foreground break-words [overflow-wrap:anywhere] leading-snug">
                        Deuda inicial registrada
                      </span>
                      <span className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-1.5 mt-0.5">
                        <span>
                          {parseLocalDate(debt.created_at).toLocaleDateString("es-AR", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        {isForeignDebt && (
                          <span className="opacity-80">
                            · Tasa hist. ${formatCurrency(initialTrancheRate)}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0 max-w-[42%]">
                    <span className="text-sm font-bold whitespace-nowrap text-foreground">
                      +{formatMoney(initialTrancheNative, debtCurrency)}
                    </span>
                    {isForeignDebt && (
                      <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                        ≈ ${formatCurrency(initialTrancheArs)} ARS
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
