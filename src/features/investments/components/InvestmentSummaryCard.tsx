"use client";

import NumberFlow from "@number-flow/react";
import { ShieldCheck, TrendingUp, TrendingDown, PiggyBank } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useCurrencyStore } from "@/lib/currency/useCurrencyStore";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { getDisplayAmount } from "@/lib/currency/ratesService";
import { cn, formatCurrency } from "@/lib/utils";
import { PortfolioSummary } from "../types";

interface InvestmentSummaryCardProps {
  summary: PortfolioSummary;
  isLoading: boolean;
}

export function InvestmentSummaryCard({
  summary,
  isLoading,
}: InvestmentSummaryCardProps) {
  const { displayCurrency } = useCurrencyStore();
  const { rates } = useExchangeRates();
  const blueRate = rates?.blue || 1350;
  const currSym = displayCurrency === "USD" ? "US$ " : "$";

  const totalDisp = getDisplayAmount(summary.totalCurrentArs, displayCurrency, blueRate);
  const savingsDisp = getDisplayAmount(summary.totalSavingsArs, displayCurrency, blueRate);
  const investmentsDisp = getDisplayAmount(summary.totalInvestmentsArs, displayCurrency, blueRate);
  const investedDisp = getDisplayAmount(summary.totalInvestedArs, displayCurrency, blueRate);

  const isRealPositive = summary.realGainUsd >= 0;
  const isNominalPositive = summary.nominalGainArs >= 0;

  return (
    <div className="bg-card p-4 rounded-xl border border-border shadow-sm space-y-3.5 overflow-x-hidden">
      {/* 1. Totales Principales (Patrimonio Actual + Poder Adquisitivo Real en USD) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-muted/20 p-3.5 rounded-lg border border-border/60">
        {/* Valor Actual de Cartera */}
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider truncate flex items-center gap-1.5">
            <PiggyBank className="w-3.5 h-3.5 text-primary shrink-0" />
            Inversiones y Ahorros
          </span>
          <span className="text-xl sm:text-2xl font-extrabold text-foreground mt-0.5 truncate">
            {isLoading ? (
              "..."
            ) : (
              <NumberFlow
                value={totalDisp.amount}
                locales="es-AR"
                format={{
                  style: "currency",
                  currency: totalDisp.currency,
                  minimumFractionDigits: 2,
                }}
              />
            )}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 truncate">
            {displayCurrency === "USD"
              ? `≈ $${formatCurrency(summary.totalCurrentArs)} ARS`
              : `≈ US$ ${formatCurrency(summary.totalCurrentUsd)}`}
            {" · "}
            {summary.activeCount} activo(s)
          </span>
        </div>

        {/* Rendimiento Real en USD (Anti-Inflación) */}
        <div className="flex flex-col min-w-0 sm:border-l border-border/70 sm:pl-4 pt-2 sm:pt-0 border-t sm:border-t-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider truncate flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              Ganancia Real (USD)
            </span>
            {!isLoading && summary.totalInvestedUsd > 0 && (
              <Badge
                variant={isRealPositive ? "success" : "danger"}
                size="sm"
                className="text-[10px] shrink-0"
              >
                {isRealPositive ? "+" : ""}
                {summary.realGainPct}%
              </Badge>
            )}
          </div>
          <span
            className={cn(
              "text-xl sm:text-2xl font-extrabold mt-0.5 truncate",
              summary.totalInvestedUsd === 0
                ? "text-foreground"
                : isRealPositive
                ? "text-emerald-500"
                : "text-red-500"
            )}
          >
            {isLoading ? (
              "..."
            ) : (
              <NumberFlow
                value={summary.realGainUsd}
                locales="es-AR"
                format={{
                  style: "currency",
                  currency: "USD",
                  minimumFractionDigits: 2,
                }}
              />
            )}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 truncate">
            Aportado hist.: US$ {formatCurrency(summary.totalInvestedUsd)}
          </span>
        </div>

        {/* Rendimiento Nominal ARS */}
        <div className="flex flex-col min-w-0 lg:border-l border-border/70 lg:pl-4 pt-2 lg:pt-0 border-t lg:border-t-0 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider truncate flex items-center gap-1">
              {isNominalPositive ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-red-500 shrink-0" />
              )}
              Ganancia Nominal (ARS)
            </span>
            {!isLoading && summary.totalInvestedArs > 0 && (
              <Badge
                variant={isNominalPositive ? "success" : "danger"}
                size="sm"
                className="text-[10px] shrink-0"
              >
                {isNominalPositive ? "+" : ""}
                {summary.nominalGainPct}%
              </Badge>
            )}
          </div>
          <span
            className={cn(
              "text-xl sm:text-2xl font-extrabold mt-0.5 truncate",
              summary.totalInvestedArs === 0
                ? "text-foreground"
                : isNominalPositive
                ? "text-emerald-500"
                : "text-red-500"
            )}
          >
            {isLoading ? (
              "..."
            ) : (
              <NumberFlow
                value={summary.nominalGainArs}
                locales="es-AR"
                format={{
                  style: "currency",
                  currency: "ARS",
                  minimumFractionDigits: 2,
                }}
              />
            )}
          </span>
          <span className="text-[11px] text-muted-foreground mt-0.5 truncate">
            Aportado: {currSym}
            {formatCurrency(investedDisp.amount)}
          </span>
        </div>
      </div>

      {/* 2. Desglose Ahorro vs Inversión y Cobertura Moneda Dura vs ARS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-muted/10 border border-border/50">
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] uppercase text-muted-foreground">Ahorros / Reserva</span>
            <span className="font-bold text-foreground truncate">
              {currSym}
              {formatCurrency(savingsDisp.amount)}
            </span>
          </div>
          <div className="h-6 w-px bg-border/60 shrink-0" />
          <div className="flex flex-col items-end min-w-0">
            <span className="text-[10px] uppercase text-muted-foreground">Inversiones Activas</span>
            <span className="font-bold text-foreground truncate">
              {currSym}
              {formatCurrency(investmentsDisp.amount)}
            </span>
          </div>
        </div>

        {/* Barra de cobertura cambiaria (Moneda dura vs Pesos) */}
        <div className="flex flex-col justify-center gap-1.5 px-3 py-2 rounded-lg bg-muted/10 border border-border/50">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">
              Cobertura USD/Cripto:{" "}
              <strong className="text-emerald-500">{summary.hardCurrencyExposurePct}%</strong>
            </span>
            <span className="text-muted-foreground">
              Pesos ARS: <strong className="text-foreground">{summary.arsExposurePct}%</strong>
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden flex">
            <div
              className="h-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${summary.hardCurrencyExposurePct}%` }}
            />
            <div
              className="h-full bg-amber-500 transition-all duration-500"
              style={{ width: `${summary.arsExposurePct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
