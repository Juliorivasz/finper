"use client";

import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { TrendingUp } from "lucide-react";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getDisplayAmount } from "@/lib/currency/ratesService";
import { formatCurrency } from "@/lib/utils";

interface DashboardHeroBalanceProps {
  balanceTotal: number;
  investmentsTotalArs?: number;
  deudaTotalArs?: number;
  isLoading: boolean;
}

export function DashboardHeroBalance({
  balanceTotal,
  investmentsTotalArs = 0,
  deudaTotalArs = 0,
  isLoading,
}: DashboardHeroBalanceProps) {
  const { displayCurrency } = useCurrencyStore();
  const { rates } = useExchangeRates();

  const isPositive = balanceTotal > 0;
  const isNegative = balanceTotal < 0;

  const blueRate = rates?.blue || 1350;
  const currSym = displayCurrency === "USD" ? "US$ " : "$";
  const usdEquivalent = balanceTotal / (blueRate > 0 ? blueRate : 1);

  const displayValue = displayCurrency === "USD" ? usdEquivalent : balanceTotal;
  const activeCurrency = displayCurrency === "USD" ? "USD" : "ARS";

  const hasInvestments = investmentsTotalArs > 0;
  const netWorthArs = balanceTotal + investmentsTotalArs - deudaTotalArs;
  const invDisp = getDisplayAmount(investmentsTotalArs, displayCurrency, blueRate);
  const netWorthDisp = getDisplayAmount(netWorthArs, displayCurrency, blueRate);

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

      {!isLoading && hasInvestments && (
        <div className="mt-4 pt-3 border-t border-border/60 w-full max-w-md flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs">
          <Link
            href="/inversiones"
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
            <span>Inversiones y Ahorros:</span>
            <strong className="text-foreground">
              {currSym}
              {formatCurrency(invDisp.amount)}
            </strong>
          </Link>
          <span className="text-border hidden sm:inline">|</span>
          <span className="text-muted-foreground">
            Patrimonio Neto:{" "}
            <strong className={netWorthArs >= 0 ? "text-emerald-500" : "text-red-500"}>
              {currSym}
              {formatCurrency(netWorthDisp.amount)}
            </strong>
          </span>
        </div>
      )}
    </div>
  );
}
