"use client";

import { useState, useEffect } from "react";
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Pencil,
  Info,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { formatCurrency, parseLocalDate, cn } from "@/lib/utils";
import { formatMoney } from "@/lib/currency/ratesService";
import { Currency } from "@/lib/currency/types";
import { useUpdateDebtSchedule } from "../hooks/useDebts";
import {
  calculateInstallmentMetrics,
  resolveInstallmentsPaid,
  buildEstimatedInstallmentSchedule,
} from "../utils/debtCalculations";
import { ProcessedDebt } from "./DebtTable";

interface DebtInstallmentScheduleCardProps {
  debt: ProcessedDebt;
  onPayNextInstallment: () => void;
}

export function DebtInstallmentScheduleCard({
  debt,
  onPayNextInstallment,
}: DebtInstallmentScheduleCardProps) {
  const { mutate: updateSchedule, isPending: isSaving } = useUpdateDebtSchedule();

  const [isEditingDates, setIsEditingDates] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);

  const toDateInputVal = (iso?: string | null) => {
    if (!iso) return "";
    const d = parseLocalDate(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const [dueDateInput, setDueDateInput] = useState(() => toDateInputVal(debt.due_date));
  const [closingDayInput, setClosingDayInput] = useState<string>(() =>
    debt.statement_closing_date ? String(debt.statement_closing_date) : ""
  );

  useEffect(() => {
    setDueDateInput(toDateInputVal(debt.due_date));
    setClosingDayInput(debt.statement_closing_date ? String(debt.statement_closing_date) : "");
    setIsEditingDates(false);
  }, [debt.id, debt.due_date, debt.statement_closing_date]);

  const currency: Currency = (debt.currency as Currency) || "ARS";
  const isForeign = currency !== "ARS";
  const rate = Number(debt.exchange_rate) || 1;
  const hasInstallments = Boolean(debt.installments_total && debt.installments_total > 1);
  const isCreditCard = debt.modality === "credit_card";

  const paidInstallments = resolveInstallmentsPaid(debt, debt.paid || 0);
  const metrics = hasInstallments
    ? calculateInstallmentMetrics(debt.amount, debt.installments_total, paidInstallments)
    : null;
  const schedule = hasInstallments
    ? buildEstimatedInstallmentSchedule(debt, debt.paid || 0, debt.pending)
    : [];

  const nextInstallmentAmount =
    metrics && !metrics.isCompleted
      ? metrics.remainingInstallments === 1
        ? debt.pending
        : Math.min(debt.pending, metrics.installmentAmount)
      : 0;

  const handleSaveSchedule = () => {
    const closingNum = closingDayInput ? Number(closingDayInput) : null;
    if (closingNum !== null && (closingNum < 1 || closingNum > 31)) {
      toast.error("El día de cierre debe estar entre 1 y 31");
      return;
    }

    updateSchedule(
      {
        debt_id: debt.id,
        due_date: dueDateInput ? new Date(dueDateInput + "T12:00:00").toISOString() : null,
        statement_closing_date: closingNum,
      },
      {
        onSuccess: () => {
          toast.success("Fechas de cierre y vencimiento actualizadas");
          setIsEditingDates(false);
        },
        onError: (err) => {
          toast.error(`Error al actualizar fechas: ${err.message}`);
        },
      }
    );
  };

  return (
    <div className="space-y-2.5">
      {/* 1. Próxima Cuota a Pagar (si está en cuotas) */}
      {hasInstallments && metrics && (
        <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-foreground">
                  {metrics.isCompleted || debt.pending <= 0
                    ? "Plan de cuotas completado"
                    : "Próxima cuota a pagar"}
                </span>
                <Badge
                  variant={metrics.isCompleted || debt.pending <= 0 ? "success" : "default"}
                  size="sm"
                  className="text-[10px]"
                >
                  {metrics.isCompleted || debt.pending <= 0
                    ? `${debt.installments_total}/${debt.installments_total} pagadas`
                    : `Cuota ${metrics.currentInstallment} de ${debt.installments_total}`}
                </Badge>
              </div>

              {!metrics.isCompleted && debt.pending > 0 && (
                <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                  <span className="text-lg font-extrabold text-primary">
                    {formatMoney(nextInstallmentAmount, currency)}
                  </span>
                  {isForeign && (
                    <span className="text-xs text-muted-foreground">
                      ≈ ${formatCurrency(nextInstallmentAmount * rate)} ARS
                    </span>
                  )}
                </div>
              )}
            </div>

            {!metrics.isCompleted && debt.pending > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={onPayNextInstallment}
                className="h-8 px-2.5 text-xs gap-1 shrink-0 cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5" />
                Pagar cuota
              </Button>
            )}
          </div>

          {/* Barra de avance de cuotas */}
          <div className="space-y-1">
            <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${Math.min(100, metrics.progressPercent)}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-muted-foreground">
              <span>{metrics.paidInstallments} pagada(s)</span>
              <span>{metrics.remainingInstallments} restante(s)</span>
            </div>
          </div>

          {/* Desplegable de cronograma estimado */}
          <button
            type="button"
            onClick={() => setShowSchedule((prev) => !prev)}
            className="w-full flex items-center justify-between pt-1.5 border-t border-primary/15 text-xs text-primary hover:underline cursor-pointer"
          >
            <span>
              {showSchedule
                ? "Ocultar cronograma estimado"
                : `Ver cronograma estimado (${debt.installments_total} cuotas)`}
            </span>
            {showSchedule ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showSchedule && (
            <div className="max-h-40 overflow-y-auto divide-y divide-border/50 rounded-lg border border-border/70 bg-background/90">
              {schedule.map((item) => (
                <div
                  key={item.number}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 text-xs gap-2",
                    item.status === "next" && "bg-primary/10 font-medium"
                  )}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {item.status === "paid" ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <CalendarClock
                        className={cn(
                          "w-3.5 h-3.5 shrink-0",
                          item.status === "next" ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                    )}
                    <span className="truncate">
                      Cuota {item.number}
                      {item.status === "next" && " (Próxima)"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[11px] text-muted-foreground">
                      {item.estimatedLabel}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(item.amount, currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Fechas de Cierre y Vencimiento (Editables mes a mes) */}
      <div className="p-3 rounded-xl bg-muted/20 border border-border/70 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
            Cierre y Vencimiento
          </span>
          {debt.pending > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsEditingDates((prev) => !prev)}
              className="h-7 px-2 text-xs text-primary hover:text-primary cursor-pointer gap-1"
            >
              <Pencil className="w-3 h-3" />
              {isEditingDates ? "Cancelar" : "Ajustar fechas"}
            </Button>
          )}
        </div>

        {!isEditingDates ? (
          <>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(isCreditCard || debt.statement_closing_date) && (
                <div className="flex flex-col bg-background/70 p-2 rounded-lg border border-border/60">
                  <span className="text-[10px] text-muted-foreground uppercase">Cierre aprox.</span>
                  <span className="font-semibold text-foreground mt-0.5">
                    {debt.statement_closing_date
                      ? `Día ~${debt.statement_closing_date}`
                      : "Sin definir"}
                  </span>
                </div>
              )}
              <div
                className={cn(
                  "flex flex-col bg-background/70 p-2 rounded-lg border border-border/60",
                  !(isCreditCard || debt.statement_closing_date) && "col-span-2"
                )}
              >
                <span className="text-[10px] text-muted-foreground uppercase">
                  Próximo vencimiento
                </span>
                <span className="font-semibold text-foreground mt-0.5">
                  {debt.due_date
                    ? `${parseLocalDate(debt.due_date).toLocaleDateString("es-AR", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}${hasInstallments || isCreditCard ? " (aprox.)" : ""}`
                    : "Sin fecha definida"}
                </span>
              </div>
            </div>

            {(hasInstallments || isCreditCard) && (
              <p className="text-[11px] text-muted-foreground flex items-start gap-1.5 leading-snug">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-muted-foreground/80" />
                <span>
                  El cierre y vencimiento varían cada mes según el resumen de tu entidad. Puedes ajustarlos aquí cuando recibas el resumen.
                </span>
              </p>
            )}
          </>
        ) : (
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-2 gap-2">
              <FormField label="Día cierre aprox.">
                <Input
                  type="number"
                  min={1}
                  max={31}
                  placeholder="Ej: 25"
                  value={closingDayInput}
                  onChange={(e) => setClosingDayInput(e.target.value)}
                  className="h-9 bg-background"
                />
              </FormField>
              <FormField label="Próx. vencimiento">
                <Input
                  type="date"
                  value={dueDateInput}
                  onChange={(e) => setDueDateInput(e.target.value)}
                  className="h-9 bg-background"
                />
              </FormField>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditingDates(false)}
                className="h-8 text-xs cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving}
                onClick={handleSaveSchedule}
                className="h-8 text-xs cursor-pointer"
              >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                Guardar fechas
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
