"use client";

import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { useCreateDebtPayment } from "../hooks/useDebts";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { AnimatedAmountInput } from "@/components/ui/animated-amount-input";
import { Currency } from "@/lib/currency/types";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import {
  convertToArs,
  formatMoney,
  isFloatingUsdCardDebt,
  parseCardTaxPctFromRateType,
} from "@/lib/currency/ratesService";
import { formatCurrency } from "@/lib/utils";
import { Loader2, Coins, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { DebtModality } from "../types";
import { suggestNextMonthDueDate } from "../utils/debtCalculations";
import { PaymentRateSelector, PaymentRateMode } from "./PaymentRateSelector";

interface PaymentFormProps {
  debtId: string;
  maxAmount: number;
  currency?: Currency;
  debtExchangeRate?: number;
  debtModality?: DebtModality;
  debtRateType?: string | null;
  debtType?: "payable" | "receivable";
  dueDate?: string | null;
  installmentAmount?: number;
  currentInstallment?: number;
  paidInstallments?: number;
  totalInstallments?: number;
  allowsCapitalAmortization?: boolean;
  onSuccessCallback?: () => void;
}

interface PaymentValues {
  amount: number;
  description?: string;
  installment_number?: number;
  next_due_date?: string;
}

const RATE_MODE_LABELS: Record<PaymentRateMode, string> = {
  tarjeta: "Oficial + Imp.",
  blue: "Blue",
  mep: "MEP",
  oficial: "Oficial",
  binance_usdt: "Binance USDT",
  binance_usdc: "Binance USDC",
  original: "Tasa original",
  custom: "Manual",
};

export function PaymentForm({
  debtId,
  maxAmount,
  currency = "ARS",
  debtExchangeRate = 1,
  debtModality,
  debtRateType,
  debtType = "payable",
  dueDate,
  installmentAmount,
  currentInstallment,
  paidInstallments = 0,
  totalInstallments,
  onSuccessCallback,
}: PaymentFormProps) {
  const { mutate: addPayment, isPending } = useCreateDebtPayment();
  const { rates } = useExchangeRates();
  const isForeign = currency !== "ARS";
  const isFloatingUsdCard = isFloatingUsdCardDebt({ modality: debtModality, currency });
  const hasMultiInstallments = Boolean(totalInstallments && totalInstallments > 1);

  const [cardTaxPct, setCardTaxPct] = useState<number>(() =>
    parseCardTaxPctFromRateType(debtRateType, rates)
  );

  const getDefaultMode = (): PaymentRateMode => {
    if (isFloatingUsdCard) return "tarjeta";
    if (currency === "USDT") return "binance_usdt";
    if (currency === "USDC") return "binance_usdc";
    if (currency === "USD") {
      if (debtRateType === "mep") return "mep";
      if (debtRateType === "oficial") return "oficial";
      return "blue";
    }
    return "blue";
  };

  const getLiveRateForCurrency = (): number => {
    if (isFloatingUsdCard) {
      const pct = parseCardTaxPctFromRateType(debtRateType, rates);
      return Number(((rates.oficial || 1625) * (1 + pct / 100)).toFixed(2));
    }
    if (currency === "USDT") return rates.usdt || debtExchangeRate || 1;
    if (currency === "USDC") return rates.usdc || debtExchangeRate || 1;
    if (currency === "USD") {
      if (debtRateType === "mep") return rates.mep || debtExchangeRate || 1;
      if (debtRateType === "oficial") return rates.oficial || debtExchangeRate || 1;
      return rates.blue || debtExchangeRate || 1;
    }
    return 1;
  };

  const [rateMode, setRateMode] = useState<PaymentRateMode>(getDefaultMode);
  const [exchangeRate, setExchangeRate] = useState<number>(() =>
    isForeign ? getLiveRateForCurrency() : 1
  );

  // Mantener sincronizada la tasa automática mientras el usuario no haya elegido Manual u Original
  useEffect(() => {
    if (!isForeign) {
      setExchangeRate(1);
      return;
    }
    if (rateMode === "tarjeta") {
      setExchangeRate(Number(((rates.oficial || 1625) * (1 + cardTaxPct / 100)).toFixed(2)));
    } else if (rateMode === "blue") setExchangeRate(rates.blue);
    else if (rateMode === "mep") setExchangeRate(rates.mep);
    else if (rateMode === "oficial") setExchangeRate(rates.oficial);
    else if (rateMode === "binance_usdt") setExchangeRate(rates.usdt);
    else if (rateMode === "binance_usdc") setExchangeRate(rates.usdc);
  }, [isForeign, rateMode, cardTaxPct, rates]);

  const {
    control,
    handleSubmit,
    register,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PaymentValues>({
    defaultValues: {
      amount: "" as unknown as number,
      installment_number: currentInstallment || undefined,
      next_due_date: hasMultiInstallments ? suggestNextMonthDueDate(dueDate) : "",
    },
  });

  const watchedAmount = Number(watch("amount")) || 0;
  const isWatchedFullSettlement = watchedAmount > 0 && maxAmount - watchedAmount < 0.01;

  const onSubmit = (data: PaymentValues) => {
    const amountNum = Number(data.amount);
    if (amountNum <= 0 || amountNum > maxAmount + 0.01) {
      toast.error(
        `El monto debe ser entre 0.01 y ${formatMoney(maxAmount, currency)}`
      );
      return;
    }

    const effectiveRate = isForeign ? Number(exchangeRate) || 0 : 1;
    if (isForeign && effectiveRate <= 0) {
      toast.error("Ingresa una cotización válida mayor a 0");
      return;
    }

    const clampedAmount = Math.min(amountNum, maxAmount);
    const amountArs = convertToArs(clampedAmount, currency, effectiveRate);
    const isFullSettlement = maxAmount - clampedAmount < 0.01;

    const baseDesc =
      data.description?.trim() ||
      (data.installment_number
        ? `Pago Cuota ${data.installment_number}`
        : isFullSettlement
        ? "Liquidación total"
        : "Abono");

    const rateLabel =
      rateMode === "tarjeta"
        ? cardTaxPct > 0
          ? `Oficial + ${cardTaxPct}% imp.`
          : "Oficial (sin imp.)"
        : RATE_MODE_LABELS[rateMode];

    const finalDescription = isForeign
      ? `${baseDesc} · ${rateLabel} ($${formatCurrency(effectiveRate)})`
      : baseDesc;

    let nextInstallmentsPaid: number | undefined = undefined;
    if (hasMultiInstallments && totalInstallments) {
      if (isFullSettlement) {
        nextInstallmentsPaid = totalInstallments;
      } else if (installmentAmount && installmentAmount > 0) {
        const coveredNow = Math.max(
          data.installment_number ? 1 : 0,
          Math.floor((clampedAmount + 0.01) / installmentAmount)
        );
        if (coveredNow > 0) {
          nextInstallmentsPaid = Math.min(totalInstallments, paidInstallments + coveredNow);
        }
      }
    }

    const nextDueDate =
      hasMultiInstallments && !isFullSettlement && data.next_due_date
        ? new Date(data.next_due_date + "T12:00:00").toISOString()
        : undefined;

    addPayment(
      {
        debt_id: debtId,
        amount: clampedAmount,
        currency,
        exchange_rate: effectiveRate,
        amount_ars: amountArs,
        installment_number: data.installment_number || null,
        description: finalDescription,
        isFullSettlement,
        nextInstallmentsPaid,
        nextDueDate,
      },
      {
        onSuccess: () => {
          toast.success(
            isFullSettlement
              ? "Deuda saldada y descontada del balance"
              : "Abono registrado y reflejado en tu balance"
          );
          reset();
          onSuccessCallback?.();
        },
        onError: (err) => {
          toast.error(`Error al registrar abono: ${err.message}`);
        },
      }
    );
  };

  const handlePayInstallmentPreset = () => {
    if (installmentAmount) {
      const amountToPay = Number(Math.min(maxAmount, installmentAmount).toFixed(2));
      setValue("amount", amountToPay);
      if (currentInstallment) {
        setValue("installment_number", currentInstallment);
        setValue("description", `Pago Cuota ${currentInstallment}`);
      }
    }
  };

  const handleSettleFullPreset = () => {
    setValue("amount", Number(maxAmount.toFixed(2)));
    setValue("description", "Liquidación total");
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {/* Accesos rápidos: Cuota y/o Saldar todo */}
      <div className="p-2.5 bg-muted/20 border border-border rounded-lg flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col min-w-0">
          <span className="text-[11px] font-medium text-muted-foreground">
            {installmentAmount && totalInstallments && totalInstallments > 1
              ? `Cuota ${currentInstallment || 1} de ${totalInstallments} (${formatMoney(installmentAmount, currency)})`
              : "Saldo pendiente"}
          </span>
          <span className="text-sm font-bold text-foreground truncate">
            {formatMoney(maxAmount, currency)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {installmentAmount && totalInstallments && totalInstallments > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePayInstallmentPreset}
              className="h-8 px-2.5 text-xs gap-1 cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 text-primary" />
              Cuota
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSettleFullPreset}
            className="h-8 px-2.5 text-xs gap-1 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
            Saldar todo
          </Button>
        </div>
      </div>

      {/* Selector opcional de cotización (API o Manual) para deudas en divisa extranjera */}
      {isForeign && (
        <PaymentRateSelector
          currency={currency}
          debtExchangeRate={debtExchangeRate}
          debtType={debtType}
          isFloatingUsdCard={isFloatingUsdCard}
          cardTaxPct={cardTaxPct}
          onCardTaxPctChange={setCardTaxPct}
          amount={watchedAmount}
          rateMode={rateMode}
          exchangeRate={exchangeRate}
          onRateModeChange={(mode, newRate) => {
            setRateMode(mode);
            setExchangeRate(newRate);
          }}
          onManualRateChange={(rate) => setExchangeRate(rate)}
        />
      )}

      <FormField
        label={`Monto del abono (${currency})`}
        hint={`Máx: ${formatMoney(maxAmount, currency)}`}
        error={errors.amount ? "Ingresa un monto válido" : undefined}
        required
      >
        <Controller
          name="amount"
          control={control}
          rules={{ required: true, min: 0.01, max: maxAmount + 0.01 }}
          render={({ field }) => (
            <AnimatedAmountInput value={field.value} onChange={field.onChange} autoFocus />
          )}
        />
      </FormField>

      {hasMultiInstallments && !isWatchedFullSettlement ? (
        <div className="grid grid-cols-2 gap-2.5">
          <FormField label="Detalle o nota" hint="Opcional">
            <Input
              placeholder="Ej: Pago cuota..."
              {...register("description")}
            />
          </FormField>
          <FormField label="Próx. venc. (aprox.)" hint="Opcional">
            <Input type="date" {...register("next_due_date")} />
          </FormField>
        </div>
      ) : (
        <FormField label="Detalle o nota" hint="Opcional">
          <Input
            placeholder="Ej: Pago transferencia, abono quincenal..."
            {...register("description")}
          />
        </FormField>
      )}

      <Button
        type="submit"
        className="w-full h-11 text-sm font-semibold rounded-xl shadow-md shadow-primary/20 hover:shadow-primary/30 cursor-pointer"
        disabled={isPending}
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Registrando abono...
          </>
        ) : debtType === "receivable" ? (
          "Guardar Cobro"
        ) : (
          "Guardar Abono"
        )}
      </Button>
    </form>
  );
}
