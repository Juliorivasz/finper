"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { ExchangeRates } from "@/lib/currency/types";
import { getDefaultCardTaxPct } from "@/lib/currency/ratesService";
import { cn, formatCurrency } from "@/lib/utils";
import { Input } from "@/components/ui/input";

interface UsdCardTaxStripProps {
  rates: ExchangeRates;
  taxPct: number;
  onTaxPctChange: (pct: number) => void;
  amount: number;
}

export function UsdCardTaxStrip({
  rates,
  taxPct,
  onTaxPctChange,
  amount,
}: UsdCardTaxStripProps) {
  const defaultTaxPct = getDefaultCardTaxPct(rates);
  const [isCustom, setIsCustom] = useState(
    taxPct !== defaultTaxPct && taxPct !== 51 && taxPct !== 0
  );

  const oficial = rates.oficial > 0 ? rates.oficial : 1625;
  const effectiveRate = Number((oficial * (1 + taxPct / 100)).toFixed(2));
  const estimatedArs = amount > 0 ? Number((amount * effectiveRate).toFixed(2)) : 0;

  const pillClass = (active: boolean) =>
    cn(
      "px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap",
      active
        ? "bg-primary text-primary-foreground border-primary"
        : "bg-background text-muted-foreground border-border hover:text-foreground"
    );

  return (
    <div className="p-2.5 rounded-xl bg-amber-500/8 border border-amber-500/30 space-y-1.5 text-xs">
      <div className="flex items-start gap-1.5 text-[11px] text-foreground leading-snug">
        <Info className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
        <span>
          <strong>Tasa flotante:</strong> no se congela hoy; se calcula al{" "}
          <strong>Oficial del día de pago + impuestos</strong>.
        </span>
      </div>

      {/* Presets de impuestos en 1 sola línea compacta */}
      <div className="flex items-center flex-wrap gap-1">
        <button
          type="button"
          onClick={() => {
            setIsCustom(false);
            onTaxPctChange(defaultTaxPct);
          }}
          className={pillClass(!isCustom && taxPct === defaultTaxPct)}
        >
          Tarjeta +{defaultTaxPct}%
        </button>
        <button
          type="button"
          onClick={() => {
            setIsCustom(false);
            onTaxPctChange(51);
          }}
          className={pillClass(!isCustom && taxPct === 51)}
        >
          Digitales +51%
        </button>
        <button
          type="button"
          onClick={() => {
            setIsCustom(false);
            onTaxPctChange(0);
          }}
          className={pillClass(!isCustom && taxPct === 0)}
        >
          Pago USD (0%)
        </button>
        <button
          type="button"
          onClick={() => setIsCustom(true)}
          className={pillClass(isCustom)}
        >
          Otro %
        </button>
        {isCustom && (
          <div className="flex items-center gap-1 ml-0.5">
            <Input
              type="number"
              min={0}
              max={200}
              step="0.5"
              value={taxPct}
              onChange={(e) => onTaxPctChange(Math.max(0, Number(e.target.value) || 0))}
              className="h-6 w-16 px-1.5 text-[11px] bg-background"
              aria-label="Porcentaje de impuestos"
            />
            <span className="text-[11px] text-muted-foreground">%</span>
          </div>
        )}
      </div>

      {/* Referencia en vivo hoy */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground pt-0.5 border-t border-border/50">
        <span className="truncate">
          Hoy: Of. ${formatCurrency(oficial)}
          {taxPct > 0 ? ` + ${taxPct}%` : ""} ={" "}
          <strong className="text-foreground">${formatCurrency(effectiveRate)}</strong>
        </span>
        {estimatedArs > 0 && (
          <span className="font-semibold text-foreground whitespace-nowrap shrink-0">
            ≈ ${formatCurrency(estimatedArs)}
          </span>
        )}
      </div>
    </div>
  );
}
