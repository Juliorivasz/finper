"use client";

import {
  PlusCircle,
  ArrowDownLeft,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  History,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, parseLocalDate, cn } from "@/lib/utils";
import { formatMoney } from "@/lib/currency/ratesService";
import { Currency } from "@/lib/currency/types";
import {
  ASSET_TYPE_CONFIG,
  InvestmentTxType,
  ProcessedInvestment,
} from "../types";
import { InvestmentInsightsStrip } from "./InvestmentInsightsStrip";

interface InvestmentDetailDialogProps {
  investment: ProcessedInvestment | null;
  onClose: () => void;
  onAction: (inv: ProcessedInvestment, type: InvestmentTxType) => void;
  isSyncingCrypto?: boolean;
  onSyncCrypto?: (inv: ProcessedInvestment) => void;
}

const TX_LABELS: Record<InvestmentTxType, string> = {
  buy: "Aporte / Compra",
  sell: "Retiro / Rescate",
  yield: "Rendimiento",
  valuation: "Valuación",
};

export function InvestmentDetailDialog({
  investment,
  onClose,
  onAction,
  isSyncingCrypto = false,
  onSyncCrypto,
}: InvestmentDetailDialogProps) {
  if (!investment) return null;

  const currency = (investment.currency as Currency) || "ARS";
  const cfg = ASSET_TYPE_CONFIG[investment.asset_type];
  const isRealPos = investment.realGainUsd >= 0;
  const isNominalPos = investment.nominalGainArs >= 0;

  const sortedTxs = [...(investment.investment_transactions || [])].sort(
    (a, b) =>
      new Date(b.date || b.created_at).getTime() - new Date(a.date || a.created_at).getTime()
  );

  return (
    <Dialog open={!!investment} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex items-center gap-1.5 flex-wrap pr-6">
            <Badge variant="outline" size="sm">{cfg.label}</Badge>
            <Badge variant="muted" size="sm">{currency}</Badge>
            {investment.ticker && (
              <Badge variant="default" size="sm">{investment.ticker}</Badge>
            )}
            {investment.status === "closed" && (
              <Badge variant="muted" size="sm">Rescatada</Badge>
            )}
          </div>
          <DialogTitle className="text-lg font-bold break-words">
            {investment.name}
          </DialogTitle>
          {investment.platform && (
            <p className="text-xs text-muted-foreground">
              Plataforma / Entidad: <strong className="text-foreground">{investment.platform}</strong>
            </p>
          )}
        </DialogHeader>

        <div className="space-y-3.5 pt-1">
          {/* Resumen Principal + Comparativo Anti-Inflación (ARS vs USD Real) */}
          <div className="p-3 rounded-xl bg-muted/25 border border-border space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase text-muted-foreground">Valor Actual</span>
                <span className="text-lg font-extrabold text-foreground truncate">
                  {formatMoney(investment.current_value, currency)}
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  ${formatCurrency(investment.currentValueArs)} ARS · US$ {formatCurrency(investment.currentValueUsd)}
                </span>
              </div>
              <div className="flex flex-col min-w-0 border-l border-border/60 pl-3">
                <span className="text-[10px] uppercase text-muted-foreground">Aportado Histórico</span>
                <span className="text-lg font-bold text-muted-foreground truncate">
                  {formatMoney(investment.invested_amount, currency)}
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  ${formatCurrency(investment.invested_amount_ars)} ARS · US$ {formatCurrency(investment.invested_amount_usd)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
              <div className="p-2 rounded-lg bg-background/80 border border-border/60 flex flex-col">
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-500" />
                  Ganancia Real (USD)
                </span>
                <span className={cn("font-bold text-sm mt-0.5", isRealPos ? "text-emerald-500" : "text-red-500")}>
                  {isRealPos ? "+" : ""}US$ {formatCurrency(investment.realGainUsd)} ({isRealPos ? "+" : ""}{investment.realGainPct}%)
                </span>
              </div>

              <div className="p-2 rounded-lg bg-background/80 border border-border/60 flex flex-col">
                <span className="text-[10px] text-muted-foreground">Ganancia Nominal (ARS)</span>
                <span className={cn("font-bold text-sm mt-0.5", isNominalPos ? "text-emerald-500" : "text-red-500")}>
                  {isNominalPos ? "+" : ""}${formatCurrency(investment.nominalGainArs)} ({isNominalPos ? "+" : ""}{investment.nominalGainPct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Metadatos adicionales */}
          {(investment.expected_tna || investment.maturity_date || investment.quantity !== 1) && (
            <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-muted/10 border border-border/60 text-xs">
              {investment.expected_tna && (
                <div className="flex flex-col">
                  <span className="text-[10px] text-muted-foreground uppercase">TNA %</span>
                  <span className="font-semibold text-foreground">{investment.expected_tna}%</span>
                </div>
              )}
              {investment.maturity_date && (
                <div className="flex flex-col">
                  <span className="text-[10px] text-muted-foreground uppercase">Vencimiento</span>
                  <span className="font-semibold text-foreground">
                    {parseLocalDate(investment.maturity_date).toLocaleDateString("es-AR")}
                  </span>
                </div>
              )}
              {investment.quantity !== 1 && (
                <div className="flex flex-col">
                  <span className="text-[10px] text-muted-foreground uppercase">Unidades</span>
                  <span className="font-semibold text-foreground">{investment.quantity}</span>
                </div>
              )}
            </div>
          )}

          {/* Proyección TNA y Cotización Cripto en Vivo (Fase 2) */}
          <InvestmentInsightsStrip
            investment={investment}
            isSyncingCrypto={isSyncingCrypto}
            onSyncCrypto={onSyncCrypto}
          />

          {/* Historial Inmutable (Registro en el Tiempo) */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              Registro Histórico ({sortedTxs.length})
            </h4>

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {sortedTxs.map((tx) => {
                const isOutflowToAsset = tx.type === "buy";
                const isYield = tx.type === "yield";
                const isVal = tx.type === "valuation";

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-background border border-border/70 text-xs gap-2"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-semibold text-foreground truncate">
                        {TX_LABELS[tx.type]}
                        {tx.notes ? ` · ${tx.notes}` : ""}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {parseLocalDate(tx.date).toLocaleDateString("es-AR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                        {" · "}
                        Ref. USD ${formatCurrency(tx.usd_reference_rate)}
                      </span>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      <span
                        className={cn(
                          "font-bold whitespace-nowrap",
                          isYield
                            ? "text-emerald-500"
                            : isVal
                            ? "text-blue-500"
                            : isOutflowToAsset
                            ? "text-foreground"
                            : "text-amber-500"
                        )}
                      >
                        {formatMoney(tx.amount, (tx.currency as Currency) || currency)}
                      </span>
                      <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                        US$ {formatCurrency(tx.amount_usd)} · ${formatCurrency(tx.amount_ars)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Acciones rápidas al pie */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              className="h-9 px-2.5 text-xs gap-1 cursor-pointer"
              onClick={() => {
                onClose();
                onAction(investment, "buy");
              }}
            >
              <PlusCircle className="w-3.5 h-3.5" /> Aportar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 px-2.5 text-xs gap-1 cursor-pointer"
              onClick={() => {
                onClose();
                onAction(investment, "valuation");
              }}
            >
              <RefreshCw className="w-3.5 h-3.5 text-blue-500" /> Act. valor
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 px-2.5 text-xs gap-1 cursor-pointer"
              onClick={() => {
                onClose();
                onAction(investment, "yield");
              }}
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-500" /> Rendim.
            </Button>
            {investment.current_value > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 px-2.5 text-xs gap-1 cursor-pointer"
                onClick={() => {
                  onClose();
                  onAction(investment, "sell");
                }}
              >
                <ArrowDownLeft className="w-3.5 h-3.5 text-amber-500" /> Retirar
              </Button>
            )}
          </div>

          <Button type="button" variant="ghost" size="sm" onClick={onClose} className="h-9 text-xs cursor-pointer">
            Cerrar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
