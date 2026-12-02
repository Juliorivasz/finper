"use client";

import { ArrowRightLeft } from "lucide-react";
import { Currency } from "@/lib/currency/types";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { convertToArs } from "@/lib/currency/ratesService";
import { formatCurrency, cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";

export type PaymentRateMode =
  | "blue"
  | "mep"
  | "oficial"
  | "binance_usdt"
  | "binance_usdc"
  | "original"
  | "custom";

interface PaymentRateSelectorProps {
  currency: Currency;
  debtExchangeRate?: number;
  debtType: "payable" | "receivable";
  amount: number;
  rateMode: PaymentRateMode;
  exchangeRate: number;
  onRateModeChange: (mode: PaymentRateMode, newRate: number) => void;
  onManualRateChange: (rate: number) => void;
}

export function PaymentRateSelector({
  currency,
  debtExchangeRate = 1,
  debtType,
  amount,
  rateMode,
  exchangeRate,
  onRateModeChange,
  onManualRateChange,
}: PaymentRateSelectorProps) {
  const { rates } = useExchangeRates();
  const isManual = rateMode === "custom";
  const hasOriginalRate = debtExchangeRate > 1;
  const amountArs = convertToArs(amount || 0, currency, exchangeRate || 1);
  const isReceivable = debtType === "receivable";

  const pillClass = (active: boolean) =>
    cn(
      "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer",
      active
        ? "bg-primary text-primary-foreground border-primary"
        : "bg-background text-muted-foreground border-border hover:text-foreground"
    );

  return (
    <div className="p-3 bg-muted/15 rounded-xl border border-border/70 space-y-2.5">
      <div className="flex justify-between items-center text-xs gap-2">
        <span className="text-muted-foreground font-medium truncate">
          Cotización del pago <span className="opacity-70">(Opcional)</span>
        </span>
        <span className="text-[11px] text-muted-foreground shrink-0">
          {currency === "USD" ? "API: DolarApi" : "API: Binance"}
        </span>
      </div>

      {/* Opciones rápidas según la divisa de la deuda */}
      <div className="flex flex-wrap gap-1.5">
        {currency === "USD" && (
          <>
            <button
              type="button"
              onClick={() => onRateModeChange("blue", rates.blue)}
              className={pillClass(rateMode === "blue")}
            >
              Blue (${formatCurrency(rates.blue)})
            </button>
            <button
              type="button"
              onClick={() => onRateModeChange("mep", rates.mep)}
              className={pillClass(rateMode === "mep")}
            >
              MEP (${formatCurrency(rates.mep)})
            </button>
            <button
              type="button"
              onClick={() => onRateModeChange("oficial", rates.oficial)}
              className={pillClass(rateMode === "oficial")}
            >
              Oficial (${formatCurrency(rates.oficial)})
            </button>
          </>
        )}

        {currency === "USDT" && (
          <button
            type="button"
            onClick={() => onRateModeChange("binance_usdt", rates.usdt)}
            className={pillClass(rateMode === "binance_usdt")}
          >
            Binance (${formatCurrency(rates.usdt)})
          </button>
        )}

        {currency === "USDC" && (
          <button
            type="button"
            onClick={() => onRateModeChange("binance_usdc", rates.usdc)}
            className={pillClass(rateMode === "binance_usdc")}
          >
            Binance (${formatCurrency(rates.usdc)})
          </button>
        )}

        {hasOriginalRate && (
          <button
            type="button"
            onClick={() => onRateModeChange("original", debtExchangeRate)}
            className={pillClass(rateMode === "original")}
          >
            Original (${formatCurrency(debtExchangeRate)})
          </button>
        )}

        <button
          type="button"
          onClick={() => onRateModeChange("custom", exchangeRate)}
          className={pillClass(isManual)}
        >
          Manual
        </button>
      </div>

      {/* Input manual solo si el usuario elige ingresar tasa propia */}
      {isManual && (
        <FormField label={`Valor de 1 ${currency} en ARS ($)`} required>
          <Input
            type="number"
            step="0.01"
            min="1"
            placeholder="Ej: 1450.00"
            value={exchangeRate || ""}
            onChange={(e) => onManualRateChange(Number(e.target.value) || 0)}
            className="h-9 bg-background"
          />
        </FormField>
      )}

      {/* Previsualización clara del impacto real en el balance */}
      <div className="flex items-center justify-between p-2 rounded-lg bg-background/80 border border-border/60 text-xs gap-2">
        <span className="text-muted-foreground flex items-center gap-1 min-w-0 truncate">
          <ArrowRightLeft className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="truncate">
            {isReceivable ? "Sumará al balance:" : "Descontará del balance:"}
          </span>
        </span>
        <span
          className={cn(
            "font-bold whitespace-nowrap shrink-0",
            isReceivable ? "text-emerald-500" : "text-red-500"
          )}
        >
          {amount > 0
            ? `${isReceivable ? "+" : "-"}$${formatCurrency(amountArs)} ARS`
            : `1 ${currency} = $${formatCurrency(exchangeRate || 0)}`}
        </span>
      </div>
    </div>
  );
}
