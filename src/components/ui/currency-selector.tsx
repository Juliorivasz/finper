"use client";

import { useEffect, useState } from "react";
import { Currency, RateSource } from "@/lib/currency/types";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { convertToArs, formatMoney } from "@/lib/currency/ratesService";
import { formatCurrency, cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Badge } from "@/components/ui/badge";
import { ArrowRightLeft } from "lucide-react";

interface CurrencySelectorProps {
  currency: Currency;
  onCurrencyChange: (c: Currency) => void;
  exchangeRate: number;
  onExchangeRateChange: (rate: number) => void;
  rateType?: string;
  onRateTypeChange?: (type: string) => void;
  amount: number;
  /** Oculta el selector de cotización fija (ej. tarjeta USD cuya tasa flota hasta el pago) */
  hideRatePicker?: boolean;
}

const CURRENCIES: { id: Currency; label: string; badge: string }[] = [
  { id: "ARS", label: "ARS", badge: "$" },
  { id: "USD", label: "USD", badge: "US$" },
  { id: "USDT", label: "USDT", badge: "₮" },
  { id: "USDC", label: "USDC", badge: "Ⓒ" },
];

export function CurrencySelector({
  currency,
  onCurrencyChange,
  exchangeRate,
  onExchangeRateChange,
  rateType = "blue",
  onRateTypeChange,
  amount,
  hideRatePicker = false,
}: CurrencySelectorProps) {
  const { rates } = useExchangeRates();
  const [isManual, setIsManual] = useState(rateType === "custom");

  // Al cambiar la moneda, sugerir la tasa predeterminada (salvo cuando el padre maneja tasa flotante)
  useEffect(() => {
    if (hideRatePicker) return;
    if (currency === "ARS") {
      onExchangeRateChange(1);
      onRateTypeChange?.("ars");
      setIsManual(false);
    } else if (currency === "USDT") {
      onExchangeRateChange(rates.usdt);
      onRateTypeChange?.("binance_usdt");
      setIsManual(false);
    } else if (currency === "USDC") {
      onExchangeRateChange(rates.usdc);
      onRateTypeChange?.("binance_usdc");
      setIsManual(false);
    } else if (currency === "USD") {
      onExchangeRateChange(rates.blue);
      onRateTypeChange?.("blue");
      setIsManual(false);
    }
  }, [currency, rates, hideRatePicker]);

  const handleSelectRateSource = (source: RateSource) => {
    if (source === "custom") {
      setIsManual(true);
      onRateTypeChange?.("custom");
    } else {
      setIsManual(false);
      onRateTypeChange?.(source);
      if (source === "blue") onExchangeRateChange(rates.blue);
      if (source === "oficial") onExchangeRateChange(rates.oficial);
      if (source === "mep") onExchangeRateChange(rates.mep);
      if (source === "binance_usdt") onExchangeRateChange(rates.usdt);
      if (source === "binance_usdc") onExchangeRateChange(rates.usdc);
    }
  };

  const amountArs = convertToArs(amount || 0, currency, exchangeRate || 1);

  return (
    <div className="space-y-2.5">
      {/* 1. Selector de Moneda */}
      <div className="flex bg-muted/30 p-1 rounded-lg border border-border gap-1">
        {CURRENCIES.map((c) => {
          const isSelected = currency === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onCurrencyChange(c.id)}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer select-none",
                isSelected
                  ? "bg-background text-foreground shadow-xs font-semibold border border-border/80"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
              )}
            >
              <span className="font-bold text-[11px] opacity-70">{c.badge}</span>
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>

      {/* 2. Opciones de cotización si la moneda NO es ARS y no está en modo flotante */}
      {currency !== "ARS" && !hideRatePicker && (
        <div className="p-3 bg-muted/15 rounded-xl border border-border/70 space-y-2.5">
          <div className="flex justify-between items-center text-xs">
            <span className="text-muted-foreground font-medium">Cotización / Tipo de cambio</span>
            {currency.startsWith("USD") && !currency.includes("T") && !currency.includes("C") ? (
              <span className="text-[11px] text-muted-foreground">Fuente: DolarApi</span>
            ) : (
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                Fuente Oficial: Binance
              </span>
            )}
          </div>

          {/* Opciones según la divisa */}
          <div className="flex flex-wrap gap-1.5">
            {currency === "USD" && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectRateSource("blue")}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer",
                    !isManual && rateType === "blue"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  Blue (${formatCurrency(rates.blue)})
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectRateSource("mep")}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer",
                    !isManual && rateType === "mep"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  MEP (${formatCurrency(rates.mep)})
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectRateSource("oficial")}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer",
                    !isManual && rateType === "oficial"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  Oficial (${formatCurrency(rates.oficial)})
                </button>
              </>
            )}

            {currency === "USDT" && (
              <button
                type="button"
                onClick={() => handleSelectRateSource("binance_usdt")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer",
                  !isManual && rateType === "binance_usdt"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:text-foreground"
                )}
              >
                Binance USDT (${formatCurrency(rates.usdt)})
              </button>
            )}

            {currency === "USDC" && (
              <button
                type="button"
                onClick={() => handleSelectRateSource("binance_usdc")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer",
                  !isManual && rateType === "binance_usdc"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:text-foreground"
                )}
              >
                Binance USDC (${formatCurrency(rates.usdc)})
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSelectRateSource("custom")}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer",
                isManual
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border hover:text-foreground"
              )}
            >
              Manual
            </button>
          </div>

          {/* Input de tasa manual si se activa */}
          {isManual && (
            <div className="pt-1">
              <FormField label="Valor de 1 unidad en ARS ($)" required>
                <Input
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="Ej: 1720.00"
                  value={exchangeRate || ""}
                  onChange={(e) => onExchangeRateChange(Number(e.target.value) || 0)}
                  className="h-9 bg-background"
                />
              </FormField>
            </div>
          )}

          {/* Vista previa de la conversión a Pesos */}
          {amount > 0 && (
            <div className="flex items-center justify-between p-2 rounded-lg bg-background/80 border border-border/60 text-xs">
              <span className="text-muted-foreground flex items-center gap-1">
                <ArrowRightLeft className="w-3.5 h-3.5 text-primary" />
                Equivalente en Pesos:
              </span>
              <span className="font-bold text-foreground">
                ${formatCurrency(amountArs)} ARS
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
