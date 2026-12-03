"use client";

import { PlusCircle, ArrowDownLeft, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { formatMoney } from "@/lib/currency/ratesService";
import { Currency } from "@/lib/currency/types";
import {
  ASSET_TYPE_CONFIG,
  InvestmentTxType,
  ProcessedInvestment,
} from "../types";

interface InvestmentMobileListProps {
  investments: ProcessedInvestment[];
  onSelectInvestment: (inv: ProcessedInvestment) => void;
  onAction: (inv: ProcessedInvestment, type: InvestmentTxType) => void;
  onDeleteInvestment: (id: string) => void;
}

export function InvestmentMobileList({
  investments,
  onSelectInvestment,
  onAction,
  onDeleteInvestment,
}: InvestmentMobileListProps) {
  return (
    <div className="md:hidden divide-y divide-border bg-background">
      {investments.map((inv) => {
        const currency = (inv.currency as Currency) || "ARS";
        const isForeign = currency !== "ARS";
        const isRealPos = inv.realGainUsd >= 0;
        const cfg = ASSET_TYPE_CONFIG[inv.asset_type];

        return (
          <div
            key={inv.id}
            onClick={() => onSelectInvestment(inv)}
            className="p-4 space-y-3 bg-card hover:bg-muted/25 transition-colors cursor-pointer"
          >
            <div className="flex justify-between items-start gap-2">
              <div className="flex-1 min-w-0 pr-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-base text-foreground truncate">
                    {inv.name}
                  </span>
                  {inv.ticker && (
                    <Badge variant="outline" size="sm" className="text-[10px]">
                      {inv.ticker}
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>{cfg.shortLabel}</span>
                  {inv.platform && <span>• {inv.platform}</span>}
                  {inv.expected_tna && <span>• TNA {inv.expected_tna}%</span>}
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0">
                <span className="font-bold text-foreground text-base whitespace-nowrap">
                  {formatMoney(inv.current_value, currency)}
                </span>
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                  {isForeign
                    ? `≈ $${formatCurrency(inv.currentValueArs)}`
                    : `≈ US$ ${formatCurrency(inv.currentValueUsd)}`}
                </span>
                {inv.liveCryptoEstimate?.needsSync && (
                  <span className="text-[10px] font-medium text-blue-500 whitespace-nowrap mt-0.5">
                    Binance: {formatMoney(inv.liveCryptoEstimate.estimatedValueNative, currency)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50">
              <div className="flex items-center gap-1.5">
                {inv.status === "closed" ? (
                  <Badge variant="muted" size="sm">Rescatada</Badge>
                ) : inv.invested_amount_usd > 0 ? (
                  <Badge variant={isRealPos ? "success" : "danger"} size="sm">
                    Real USD: {isRealPos ? "+" : ""}
                    {inv.realGainPct}%
                  </Badge>
                ) : null}
              </div>

              <div
                className="flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 px-2 text-primary border-primary/30 cursor-pointer"
                  onClick={() => onAction(inv, "buy")}
                >
                  <PlusCircle className="h-4 w-4 mr-1" />
                  <span className="text-xs">Aportar</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 px-2 text-muted-foreground hover:text-blue-500 cursor-pointer"
                  onClick={() => onAction(inv, "valuation")}
                  title="Actualizar valor"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
                {inv.current_value > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 px-2 text-emerald-500 cursor-pointer"
                    onClick={() => onAction(inv, "sell")}
                    title="Retirar"
                  >
                    <ArrowDownLeft className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 px-2 text-muted-foreground hover:text-red-500 cursor-pointer"
                  onClick={() => onDeleteInvestment(inv.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
