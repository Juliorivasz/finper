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
      <DialogContent className="sm:max-w-md overflow-x-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <History className="w-5 h-5 text-primary" />
            Historial de Movimientos
          </DialogTitle>
          <p className="text-xs text-muted-foreground truncate">{debt.description}</p>
        </DialogHeader>

        <div className="py-2 space-y-4">
          <div className="flex justify-between items-center bg-muted/30 p-3 rounded-lg border border-border gap-3">
            <div className="flex flex-col min-w-0">
              <span className="text-xs text-muted-foreground">Capital Histórico Total</span>
              <span className="text-sm font-bold text-foreground truncate">
                {formatMoney(debt.amount, debtCurrency)}
              </span>
              {isForeignDebt && (
                <span className="text-[11px] text-muted-foreground truncate">
                  Hist. ${formatCurrency(totalDebtHistoricalArs)} · Prom. ${formatCurrency(avgHistoricalRate)}
                </span>
              )}
            </div>
            <div className="flex flex-col items-end min-w-0">
              <span className="text-xs text-muted-foreground">Total Abonado</span>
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
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {sortedMovements.map((mov) => {
                const isCharge = mov.movement_type === "charge";
                const date = parseLocalDate(mov.date || mov.created_at);
                const resolved = resolveDebtPaymentCurrencyInfo(mov, debt);
                const showRateDetails = resolved.currency !== "ARS";

                return (
                  <div
                    key={mov.id}
                    className="flex justify-between items-center bg-background p-3 rounded-md border border-border gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          isCharge ? "bg-red-500/10 text-red-500" : "bg-emerald-500/10 text-emerald-500"
                        }`}
                      >
                        {isCharge ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : (
                          <ArrowDownLeft className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-medium text-foreground truncate">
                          {mov.description || (isCharge ? "Consumo de tarjeta" : "Abono")}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {date.toLocaleDateString("es-AR", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                          {showRateDetails && (
                            <span className="ml-1.5 opacity-80">
                              · Tasa ${formatCurrency(resolved.exchangeRate)}
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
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
                <div className="flex justify-between items-center bg-muted/20 p-3 rounded-md border border-dashed border-border gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-muted text-muted-foreground">
                      <ArrowUpRight className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-medium text-foreground truncate">
                        Deuda inicial registrada
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {parseLocalDate(debt.created_at).toLocaleDateString("es-AR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                        {isForeignDebt && (
                          <span className="ml-1.5 opacity-80">
                            · Tasa hist. ${formatCurrency(initialTrancheRate)}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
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
