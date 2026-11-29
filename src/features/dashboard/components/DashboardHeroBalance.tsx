"use client";

import NumberFlow from "@number-flow/react";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { formatCurrency } from "@/lib/utils";

interface DashboardHeroBalanceProps {
  balanceTotal: number;
  isLoading: boolean;
}

export function DashboardHeroBalance({
  balanceTotal,
  isLoading,
}: DashboardHeroBalanceProps) {
  const { displayCurrency } = useCurrencyStore();
  const { rates } = useExchangeRates();

  const isPositive = balanceTotal > 0;
  const isNegative = balanceTotal < 0;

  const blueRate = rates?.blue || 1350;
  const usdEquivalent = balanceTotal / (blueRate > 0 ? blueRate : 1);

  const displayValue = displayCurrency === "USD" ? usdEquivalent : balanceTotal;
  const activeCurrency = displayCurrency === "USD" ? "USD" : "ARS";

  return (
    <div className="flex flex-col items-center justify-center bg-card p-6 sm:p-8 rounded-2xl border border-border shadow-sm mb-2 relative overflow-hidden">
      <div className="absolute top-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-primary to-blue-500" />
      <span className="text-xs md:text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">
        Saldo Disponible {displayCurrency === "USD" ? "(Dólares)" : "(Pesos Arg.)"}
      </span>
      <div
        className={`text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight ${
          isPositive
            ? "text-emerald-500"
            : isNegative
            ? "text-red-500"
            : "text-foreground"
        }`}
      >
        {isLoading ? (
          "..."
        ) : (
          <NumberFlow
            value={displayValue}
            locales="es-AR"
            format={{
              style: "currency",
              currency: activeCurrency,
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }}
            animated={true}
          />
        )}
      </div>

      {!isLoading && (
        <p className="text-xs sm:text-sm text-muted-foreground mt-2 font-normal flex items-center gap-1.5">
          {displayCurrency === "USD" ? (
            <>
              ≈ ${formatCurrency(balanceTotal)} ARS
              <span className="text-[11px] opacity-75">· Blue ${blueRate}</span>
            </>
          ) : (
            <>
              ≈ US$ {formatCurrency(usdEquivalent)}
              <span className="text-[11px] opacity-75">· Blue ${blueRate}</span>
            </>
          )}
        </p>
      )}
    </div>
  );
}
