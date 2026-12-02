"use client";

import { ArrowRightLeft } from "lucide-react";
import { Currency } from "@/lib/currency/types";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { convertToArs, getDefaultCardTaxPct } from "@/lib/currency/ratesService";
import { formatCurrency, cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";

export type PaymentRateMode =
  | "tarjeta"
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
  isFloatingUsdCard?: boolean;
  cardTaxPct?: number;
  onCardTaxPctChange?: (pct: number) => void;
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
  isFloatingUsdCard = false,
  cardTaxPct = 30,
  onCardTaxPctChange,
  amount,
  rateMode,
  exchangeRate,
  onRateModeChange,
  onManualRateChange,
}: PaymentRateSelectorProps) {
  const { rates } = useExchangeRates();
  const isManual = rateMode === "custom";
  const isTarjeta = rateMode === "tarjeta";
  const defaultTaxPct = getDefaultCardTaxPct(rates);
  const hasOriginalRate = !isFloatingUsdCard && debtExchangeRate > 1;
  const amountArs = convertToArs(amount || 0, currency, exchangeRate || 1);
  const isReceivable = debtType === "receivable";

  const calcTarjetaRate = (pct: number) =>
    Number(((rates.oficial || 1625) * (1 + pct / 100)).toFixed(2));

  const handleTaxChange = (pct: number) => {
    const safePct = Math.max(0, Math.min(300, pct));
    onCardTaxPctChange?.(safePct);
    onRateModeChange("tarjeta", calcTarjetaRate(safePct));
  };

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
          {isFloatingUsdCard
            ? "Cotización del día de pago (Tarjeta USD)"
            : "Cotización del pago"}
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
              onClick={() => onRateModeChange("tarjeta", calcTarjetaRate(cardTaxPct))}
              className={pillClass(isTarjeta)}
            >
              Oficial + Imp. (${formatCurrency(calcTarjetaRate(cardTaxPct))})
            </button>
            <button
              type="button"
              onClick={() => onRateModeChange("oficial", rates.oficial)}
              className={pillClass(rateMode === "oficial")}
            >
              Oficial (${formatCurrency(rates.oficial)})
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
              onClick={() => onRateModeChange("blue", rates.blue)}
              className={pillClass(rateMode === "blue")}
            >
              Blue (${formatCurrency(rates.blue)})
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

      {/* Selector de impuestos cuando se paga con Dólar Tarjeta (Oficial + Impuestos) */}
      {isTarjeta && currency === "USD" && (
        <div className="p-2 rounded-lg bg-amber-500/8 border border-amber-500/25 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-medium text-foreground">
              Impuestos s/ Oficial (${formatCurrency(rates.oficial)}):
            </span>
            <div className="flex items-center gap-1">
              {[
                { label: `+${defaultTaxPct}%`, val: defaultTaxPct },
                { label: "+51%", val: 51 },
                { label: "0%", val: 0 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleTaxChange(opt.val)}
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[11px] font-medium border cursor-pointer",
                    cardTaxPct === opt.val
                      ? "bg-amber-500 text-white border-amber-500"
                      : "bg-background text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
              <Input
                type="number"
                min={0}
                max={300}
                step="0.5"
                value={cardTaxPct}
                onChange={(e) => handleTaxChange(Number(e.target.value) || 0)}
                className="h-6 w-14 px-1.5 text-[11px] bg-background"
                aria-label="Porcentaje de impuestos"
              />
              <span className="text-[11px] text-muted-foreground">%</span>
            </div>
          </div>
        </div>
      )}

      {/* Input manual solo si el usuario elige ingresar tasa propia */}
      {isManual && (
        <FormField label={`Valor final de 1 ${currency} en ARS ($)`} required>
          <Input
            type="number"
            step="0.01"
            min="1"
            placeholder="Ej: 1950.00"
            value={exchangeRate || ""}
            onChange={(e) => onManualRateChange(Number(e.target.value) || 0)}
            className="h-9 bg-background"
          />
        </FormField>
      )}

      {/* Previsualización clara del impacto real en el balance + comparativa histórica */}
      <div className="p-2 rounded-lg bg-background/80 border border-border/60 text-xs space-y-1">
        <div className="flex items-center justify-between gap-2">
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
            {amount > 0 ? `$${formatCurrency(amountArs)} ARS` : "$0,00 ARS"}
          </span>
        </div>

        {debtExchangeRate > 1 && (
          <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground pt-1 border-t border-border/40">
            <span className="truncate">
              Tasa hist. al endeudarse: <strong className="text-foreground">${formatCurrency(debtExchangeRate)}</strong>
            </span>
            {amount > 0 && (() => {
              const histArs = convertToArs(amount, currency, debtExchangeRate);
              const diff = amountArs - histArs;
              if (Math.abs(diff) < 1) return null;
              const isHigher = diff > 0;
              return (
                <span
                  className={cn(
                    "font-semibold whitespace-nowrap shrink-0",
                    isReceivable
                      ? isHigher
                        ? "text-emerald-500"
                        : "text-red-500"
                      : isHigher
                      ? "text-red-500"
                      : "text-emerald-500"
                  )}
                >
                  Dif.: {isHigher ? "+" : "-"}${formatCurrency(Math.abs(diff))}
                </span>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
