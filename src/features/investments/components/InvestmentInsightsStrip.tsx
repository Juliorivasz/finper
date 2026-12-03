"use client";

import { Sparkles, Radio, RefreshCw, Loader2, CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, cn } from "@/lib/utils";
import { formatMoney } from "@/lib/currency/ratesService";
import { Currency } from "@/lib/currency/types";
import { ProcessedInvestment } from "../types";

interface InvestmentInsightsStripProps {
  investment: ProcessedInvestment;
  isSyncingCrypto?: boolean;
  onSyncCrypto?: (inv: ProcessedInvestment) => void;
}

export function InvestmentInsightsStrip({
  investment,
  isSyncingCrypto = false,
  onSyncCrypto,
}: InvestmentInsightsStripProps) {
  const currency = (investment.currency as Currency) || "ARS";
  const tna = investment.tnaProjection;
  const crypto = investment.liveCryptoEstimate;

  if (!tna && !crypto) return null;

  return (
    <div className="space-y-2.5">
      {/* Proyección Automática de TNA */}
      {tna && (
        <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/25 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              Proyección Automática (TNA {tna.tna}%)
            </span>
            {tna.daysUntilMaturity !== null && (
              <Badge
                variant={tna.isMatured ? "warning" : "muted"}
                size="sm"
                className="text-[10px] gap-1"
              >
                <CalendarClock className="w-3 h-3" />
                {tna.isMatured
                  ? "Vencimiento alcanzado"
                  : `Vence en ${tna.daysUntilMaturity} día(s)`}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] uppercase text-muted-foreground">Diario</span>
              <span className="font-bold text-emerald-500 truncate">
                +{formatMoney(tna.dailyYieldNative, currency)}
              </span>
            </div>
            <div className="flex flex-col min-w-0 border-l border-border/60 pl-2">
              <span className="text-[10px] uppercase text-muted-foreground">Mensual</span>
              <span className="font-bold text-emerald-500 truncate">
                +{formatMoney(tna.monthlyYieldNative, currency)}
              </span>
            </div>
            <div className="flex flex-col min-w-0 border-l border-border/60 pl-2">
              <span className="text-[10px] uppercase text-muted-foreground">Anual</span>
              <span className="font-bold text-foreground truncate">
                +{formatMoney(tna.annualYieldNative, currency)}
              </span>
            </div>
          </div>

          {tna.daysSinceLastEvent > 0 && tna.accruedEstimatedNative > 0 && (
            <p className="text-[11px] text-muted-foreground pt-1.5 border-t border-border/50">
              Devengado estimado ({tna.daysSinceLastEvent}d desde último mov.):{" "}
              <strong className="text-foreground">
                +{formatMoney(tna.accruedEstimatedNative, currency)}
              </strong>
            </p>
          )}
        </div>
      )}

      {/* Cotización Cripto en Vivo desde Binance */}
      {crypto && (
        <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/25 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              Binance en Vivo ({crypto.ticker})
            </span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              1 {crypto.ticker} ={" "}
              <strong className="text-foreground">US$ {formatCurrency(crypto.unitPriceUsd)}</strong>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] text-muted-foreground">
                Valuación estimada ({crypto.quantity} {crypto.ticker}):
              </span>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <strong className="text-sm text-foreground">
                  {formatMoney(crypto.estimatedValueNative, currency)}
                </strong>
                <span
                  className={cn(
                    "text-[11px] font-semibold",
                    crypto.deltaNative >= 0 ? "text-emerald-500" : "text-red-500"
                  )}
                >
                  ({crypto.deltaNative >= 0 ? "+" : ""}
                  {crypto.deltaPct}%)
                </span>
              </div>
            </div>

            {onSyncCrypto && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSyncingCrypto}
                onClick={() => onSyncCrypto(investment)}
                className="h-8 px-2.5 text-xs gap-1.5 shrink-0 cursor-pointer border-blue-500/40 hover:bg-blue-500/10"
              >
                {isSyncingCrypto ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-blue-500" />
                )}
                Sincronizar valor
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
