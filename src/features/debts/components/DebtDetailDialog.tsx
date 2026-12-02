"use client";

import {
  CreditCard,
  Banknote,
  Building2,
  User,
  HandCoins,
  PlusCircle,
  History,
  AlertTriangle,
} from "lucide-react";
import { formatDistanceStrict } from "date-fns";
import { es } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, parseLocalDate } from "@/lib/utils";
import { formatMoney, getEffectiveDebtPendingRate } from "@/lib/currency/ratesService";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { Currency } from "@/lib/currency/types";
import { getCardDisplayTitle } from "../utils/debtCalculations";
import { ProcessedDebt } from "./DebtTable";
import { DebtInstallmentScheduleCard } from "./DebtInstallmentScheduleCard";

interface DebtDetailDialogProps {
  debt: ProcessedDebt | null;
  today: Date;
  onClose: () => void;
  onPayDebt: (debt: ProcessedDebt) => void;
  onAddCharge: (debt: ProcessedDebt) => void;
  onViewHistory: (debt: ProcessedDebt) => void;
}

const MODALITY_META = {
  credit_card: { label: "Tarjeta de Crédito", icon: CreditCard },
  personal_loan: { label: "Préstamo Personal", icon: Banknote },
  bank_loan: { label: "Préstamo Bancario", icon: Building2 },
  simple: { label: "Compromiso / Persona", icon: User },
};

export function DebtDetailDialog({
  debt,
  today,
  onClose,
  onPayDebt,
  onAddCharge,
  onViewHistory,
}: DebtDetailDialogProps) {
  const { rates } = useExchangeRates();

  if (!debt) return null;

  const currency: Currency = (debt.currency as Currency) || "ARS";
  const isForeign = currency !== "ARS";
  const rateInfo = getEffectiveDebtPendingRate(debt, rates);
  const rate = rateInfo.rate;
  const displayTitle = getCardDisplayTitle(debt);
  const modalityKey = debt.modality || "simple";
  const ModalityIcon = MODALITY_META[modalityKey].icon;

  const isOverdue =
    debt.pending > 0 && Boolean(debt.due_date) && parseLocalDate(debt.due_date!) < today;

  const paidPercent =
    debt.amount > 0
      ? Math.min(100, Math.round(((debt.paid || 0) / debt.amount) * 100))
      : 0;

  return (
    <Dialog open={!!debt} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex items-center gap-1.5 flex-wrap pr-6">
            <Badge variant="outline" size="sm" className="gap-1">
              <ModalityIcon className="w-3 h-3" />
              {MODALITY_META[modalityKey].label}
            </Badge>
            <Badge variant="muted" size="sm">
              {debt.type === "payable" ? "Yo debo" : "Me deben"}
            </Badge>
            {debt.pending <= 0 ? (
              <Badge variant="success" size="sm">Saldada</Badge>
            ) : isOverdue ? (
              <Badge variant="danger" size="sm" className="gap-1">
                <AlertTriangle className="w-3 h-3" />
                Vencida hace {formatDistanceStrict(parseLocalDate(debt.due_date!), today, { locale: es })}
              </Badge>
            ) : (
              <Badge variant="warning" size="sm">Pendiente</Badge>
            )}
            {isForeign && (
              <Badge variant="outline" size="sm" className="font-semibold">
                {currency}
              </Badge>
            )}
          </div>
          <DialogTitle className="text-lg font-bold leading-tight break-words">
            {displayTitle}
          </DialogTitle>
          {debt.description && debt.description !== displayTitle && (
            <p className="text-xs text-muted-foreground break-words">
              Concepto: {debt.description}
            </p>
          )}
        </DialogHeader>

        <div className="space-y-3.5 pt-1">
          {/* 1. Resumen de Montos y Progreso */}
          <div className="p-3 rounded-xl bg-muted/25 border border-border space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Original
                </span>
                <span className="text-sm font-bold text-foreground truncate">
                  {formatMoney(debt.amount, currency)}
                </span>
                {isForeign && (
                  <span className="text-[10px] text-muted-foreground truncate">
                    Hist. ≈ ${formatCurrency(debt.amount_ars ?? debt.amount * rateInfo.historicalRate)}
                  </span>
                )}
              </div>

              <div className="flex flex-col min-w-0 border-l border-border/60 pl-2">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Abonado
                </span>
                <span className="text-sm font-bold text-emerald-500 truncate">
                  {formatMoney(debt.paid || 0, currency)}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {paidPercent}% pagado
                </span>
              </div>

              <div className="flex flex-col min-w-0 border-l border-border/60 pl-2">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Pendiente
                </span>
                <span className="text-sm font-extrabold text-primary truncate">
                  {formatMoney(Math.max(0, debt.pending), currency)}
                </span>
                {debt.interestAmount > 0 ? (
                  <span className="text-[10px] text-red-500 font-medium truncate">
                    +{formatMoney(debt.interestAmount, currency)} mora
                  </span>
                ) : isForeign ? (
                  <span className="text-[10px] text-muted-foreground truncate">
                    ≈ ${formatCurrency(Math.max(0, debt.pending) * rate)}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${paidPercent}%` }}
              />
            </div>

            {isForeign && debt.pending > 0 && (() => {
              const pendingHistArs = debt.pending * rateInfo.historicalRate;
              const pendingLiveArs = debt.pending * rate;
              const fxDiffArs = pendingLiveArs - pendingHistArs;
              const hasDiff = Math.abs(fxDiffArs) >= 1;
              const isMoreExpensive = fxDiffArs > 0;

              return (
                <div className="p-2 rounded-lg bg-amber-500/8 border border-amber-500/25 text-[11px] text-muted-foreground space-y-1 leading-snug">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span>
                      <strong className="text-foreground">
                        {rateInfo.isUsdCard ? "Tarjeta USD (flotante):" : "Referencia cambiaria:"}
                      </strong>{" "}
                      Hist. <strong className="text-foreground">${formatCurrency(rateInfo.historicalRate)}</strong>
                      {" → "}
                      {rateInfo.label} <strong className="text-foreground">${formatCurrency(rate)}</strong>
                    </span>
                    {hasDiff && (
                      <span
                        className={
                          isMoreExpensive
                            ? "font-semibold text-red-500 whitespace-nowrap"
                            : "font-semibold text-emerald-500 whitespace-nowrap"
                        }
                      >
                        {isMoreExpensive ? "+" : "-"}${formatCurrency(Math.abs(fxDiffArs))} ARS dif.
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] opacity-85">
                    El valor final en pesos se fija recién al registrar cada pago con la tasa de ese día.
                  </p>
                </div>
              );
            })()}
          </div>

          {/* 2. Plan de Cuotas, Próxima Cuota y Fechas Editables */}
          <DebtInstallmentScheduleCard
            debt={debt}
            onPayNextInstallment={() => {
              onClose();
              onPayDebt(debt);
            }}
          />

          {/* 3. Metadatos y Detalles Técnicos */}
          <div className="grid grid-cols-2 gap-2 text-xs p-3 rounded-xl bg-muted/10 border border-border/60">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] text-muted-foreground uppercase">Fecha de registro</span>
              <span className="font-medium text-foreground">
                {parseLocalDate(debt.created_at).toLocaleDateString("es-AR", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>

            {debt.card_bank && (
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] text-muted-foreground uppercase">Entidad / Tarjeta</span>
                <span className="font-medium text-foreground truncate">
                  {debt.card_bank} {debt.card_brand ? `· ${debt.card_brand}` : ""}
                  {debt.card_last_digits ? ` (•••• ${debt.card_last_digits})` : ""}
                </span>
              </div>
            )}

            {debt.interest_rate && debt.interest_rate > 0 ? (
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] text-muted-foreground uppercase">Tasa (TNA)</span>
                <span className="font-medium text-foreground">
                  {debt.interest_rate}% anual
                </span>
              </div>
            ) : null}

            {isForeign && (
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] text-muted-foreground uppercase">Cotización de alta</span>
                <span className="font-medium text-foreground truncate">
                  1 {currency} = ${formatCurrency(rate)}
                </span>
              </div>
            )}

            {debt.allows_capital_amortization && (
              <div className="flex flex-col min-w-0 col-span-2">
                <span className="text-[10px] text-muted-foreground uppercase">Beneficio</span>
                <span className="font-medium text-emerald-500">
                  Permite amortizar a capital (descuenta intereses al adelantar)
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Acciones rápidas al pie */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
          <div className="flex items-center gap-1.5 flex-wrap">
            {debt.pending > 0 && (
              <Button
                type="button"
                size="sm"
                className="h-9 px-3 text-xs gap-1.5 cursor-pointer"
                onClick={() => {
                  onClose();
                  onPayDebt(debt);
                }}
              >
                <HandCoins className="w-3.5 h-3.5" />
                Abonar
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 px-2.5 text-xs gap-1 cursor-pointer"
              onClick={() => {
                onClose();
                onAddCharge(debt);
              }}
            >
              <PlusCircle className="w-3.5 h-3.5 text-primary" />
              Sumar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 px-2.5 text-xs gap-1 cursor-pointer"
              onClick={() => {
                onClose();
                onViewHistory(debt);
              }}
            >
              <History className="w-3.5 h-3.5" />
              Historial ({debt.debt_payments?.length || 0})
            </Button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-9 text-xs cursor-pointer"
          >
            Cerrar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
