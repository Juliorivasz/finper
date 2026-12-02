"use client";

import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, PlusCircle, ArrowDownLeft, Sparkles, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FormField } from "@/components/ui/form-field";
import { AnimatedAmountInput } from "@/components/ui/animated-amount-input";
import { Currency } from "@/lib/currency/types";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { formatMoney } from "@/lib/currency/ratesService";
import { formatCurrency } from "@/lib/utils";
import {
  investmentMovementSchema,
  InvestmentMovementValues,
} from "../schemas/investmentSchema";
import { useAddInvestmentMovement } from "../hooks/useInvestments";
import { Investment, InvestmentTxType } from "../types";
import { getLiveRateForCurrency } from "../utils/investmentCalculations";

interface InvestmentMovementDialogProps {
  investment: Investment | null;
  initialType: InvestmentTxType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TX_META: Record<
  InvestmentTxType,
  { title: string; amountLabel: string; balanceLabel: string; buttonLabel: string; icon: typeof PlusCircle }
> = {
  buy: {
    title: "Sumar Aporte / Compra",
    amountLabel: "Monto a aportar",
    balanceLabel: "Descontar este aporte de mi Saldo Disponible",
    buttonLabel: "Registrar Aporte",
    icon: PlusCircle,
  },
  sell: {
    title: "Rescatar / Retirar",
    amountLabel: "Monto a retirar",
    balanceLabel: "Sumar este retiro a mi Saldo Disponible",
    buttonLabel: "Registrar Retiro",
    icon: ArrowDownLeft,
  },
  yield: {
    title: "Registrar Rendimiento / Interés",
    amountLabel: "Ganancia generada",
    balanceLabel: "Acreditar en Saldo Disponible (si no, se reinvierte)",
    buttonLabel: "Guardar Rendimiento",
    icon: Sparkles,
  },
  valuation: {
    title: "Actualizar Valor Actual",
    amountLabel: "Nuevo valor total actual",
    balanceLabel: "",
    buttonLabel: "Actualizar Valuación",
    icon: RefreshCw,
  },
};

export function InvestmentMovementDialog({
  investment,
  initialType,
  open,
  onOpenChange,
}: InvestmentMovementDialogProps) {
  const { mutate: addMovement, isPending } = useAddInvestmentMovement();
  const { rates } = useExchangeRates();

  const todayStr = new Date(
    new Date().getTime() - new Date().getTimezoneOffset() * 60000
  )
    .toISOString()
    .split("T")[0];

  const currency: Currency = (investment?.currency as Currency) || "ARS";
  const isForeign = currency !== "ARS";
  const liveRate = getLiveRateForCurrency(currency, rates);

  const [customRate, setCustomRate] = useState<number>(liveRate);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<InvestmentMovementValues>({
    resolver: zodResolver(investmentMovementSchema),
    defaultValues: {
      type: initialType,
      amount: "" as unknown as number,
      date: todayStr,
      affects_balance: initialType === "buy" || initialType === "sell",
      notes: "",
    },
  });

  useEffect(() => {
    if (open && investment) {
      setCustomRate(liveRate);
      reset({
        type: initialType,
        amount:
          initialType === "valuation"
            ? Number(investment.current_value)
            : ("" as unknown as number),
        date: todayStr,
        affects_balance: initialType === "buy" || initialType === "sell",
        notes: "",
      });
    }
  }, [open, investment, initialType, liveRate, reset, todayStr]);

  if (!investment) return null;

  const meta = TX_META[initialType];
  const Icon = meta.icon;

  const onSubmit = (data: InvestmentMovementValues) => {
    const amountNum = Number(data.amount);
    if (initialType !== "valuation" && amountNum <= 0) {
      toast.error("El monto debe ser mayor a 0");
      return;
    }
    if (initialType === "sell" && amountNum > Number(investment.current_value) + 0.01) {
      toast.error(
        `No puedes retirar más del saldo actual (${formatMoney(investment.current_value, currency)})`
      );
      return;
    }

    const effectiveRate = isForeign ? Number(customRate) || liveRate : 1;

    addMovement(
      {
        investment,
        type: initialType,
        amount: amountNum,
        quantity: data.quantity ? Number(data.quantity) : null,
        exchange_rate: effectiveRate,
        usd_blue_rate: rates.blue || 1350,
        affects_balance: initialType === "valuation" ? false : data.affects_balance,
        date: data.date,
        notes: data.notes || null,
      },
      {
        onSuccess: () => {
          toast.success("Movimiento registrado en el historial");
          onOpenChange(false);
        },
        onError: (err) => {
          toast.error(`Error al guardar: ${err.message}`);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md overflow-x-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Icon className="w-5 h-5 text-primary" />
            {meta.title}
          </DialogTitle>
          <p className="text-xs text-muted-foreground truncate">
            {investment.name} · Actual: {formatMoney(investment.current_value, currency)}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 pt-1">
          {initialType === "sell" && investment.current_value > 0 && (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setValue("amount", Number(investment.current_value))}
                className="h-7 px-2.5 text-xs cursor-pointer"
              >
                Retirar todo ({formatMoney(investment.current_value, currency)})
              </Button>
            </div>
          )}

          <FormField
            label={`${meta.amountLabel} (${currency})`}
            error={errors.amount?.message}
            required
          >
            <Controller
              name="amount"
              control={control}
              render={({ field }) => (
                <AnimatedAmountInput value={field.value} onChange={field.onChange} autoFocus />
              )}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-2.5">
            <FormField label="Fecha" error={errors.date?.message} required>
              <Input type="date" {...register("date")} />
            </FormField>

            {isForeign ? (
              <FormField label={`Cotización (1 ${currency})`} hint="Editable">
                <Input
                  type="number"
                  step="0.01"
                  value={customRate || ""}
                  onChange={(e) => setCustomRate(Number(e.target.value) || 0)}
                />
              </FormField>
            ) : (
              <FormField label="Ref. Dólar Blue" hint="Auto">
                <Input
                  type="text"
                  disabled
                  value={`$${formatCurrency(rates.blue || 1350)}`}
                  className="bg-muted/30"
                />
              </FormField>
            )}
          </div>

          <FormField label="Nota" hint="Opcional">
            <Input
              placeholder={
                initialType === "valuation"
                  ? "Ej: Cierre de mes, precio actual..."
                  : "Ej: Aporte mensual, intereses acreditados..."
              }
              {...register("notes")}
            />
          </FormField>

          {initialType !== "valuation" && (
            <div className="flex items-center gap-2 pt-0.5">
              <Checkbox id="mov_affects_balance" {...register("affects_balance")} />
              <Label
                htmlFor="mov_affects_balance"
                className="text-xs cursor-pointer font-normal text-muted-foreground select-none"
              >
                {meta.balanceLabel}
              </Label>
            </div>
          )}

          <Button type="submit" className="w-full h-11 cursor-pointer" disabled={isPending}>
            {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {meta.buttonLabel}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
