"use client";

import { PlusCircle, ArrowDownLeft, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/utils";
import { formatMoney } from "@/lib/currency/ratesService";
import { Currency } from "@/lib/currency/types";
import {
  ASSET_TYPE_CONFIG,
  InvestmentTxType,
  ProcessedInvestment,
} from "../types";

interface InvestmentTableProps {
  investments: ProcessedInvestment[];
  onSelectInvestment: (inv: ProcessedInvestment) => void;
  onAction: (inv: ProcessedInvestment, type: InvestmentTxType) => void;
  onDeleteInvestment: (id: string) => void;
}

export function InvestmentTable({
  investments,
  onSelectInvestment,
  onAction,
  onDeleteInvestment,
}: InvestmentTableProps) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-6 py-4">Activo / Entidad</TableHead>
            <TableHead className="px-6 py-4">Tipo</TableHead>
            <TableHead className="px-6 py-4 text-right">Aportado</TableHead>
            <TableHead className="px-6 py-4 text-right">Valor Actual</TableHead>
            <TableHead className="px-6 py-4 text-right">Real (USD)</TableHead>
            <TableHead className="px-6 py-4 text-center w-40">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {investments.map((inv) => {
            const currency = (inv.currency as Currency) || "ARS";
            const isForeign = currency !== "ARS";
            const isRealPos = inv.realGainUsd >= 0;
            const cfg = ASSET_TYPE_CONFIG[inv.asset_type];

            return (
              <TableRow
                key={inv.id}
                className="group cursor-pointer"
                onClick={() => onSelectInvestment(inv)}
              >
                <TableCell className="px-6 py-4 max-w-[230px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-foreground truncate">
                      {inv.name}
                    </span>
                    {inv.ticker && (
                      <Badge variant="outline" size="sm" className="text-[10px] shrink-0">
                        {inv.ticker}
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground block truncate mt-0.5">
                    {inv.platform || "Sin plataforma"}
                    {inv.tnaProjection
                      ? ` · TNA ${inv.tnaProjection.tna}% (~+${formatMoney(inv.tnaProjection.monthlyYieldNative, currency)}/mes)`
                      : inv.expected_tna
                      ? ` · TNA ${inv.expected_tna}%`
                      : ""}
                  </span>
                </TableCell>

                <TableCell className="px-6 py-4">
                  <div className="flex flex-col items-start gap-1">
                    <Badge variant="muted" size="sm">
                      {cfg.shortLabel}
                    </Badge>
                    {inv.status === "closed" && (
                      <Badge variant="outline" size="sm" className="text-[10px]">
                        Rescatada
                      </Badge>
                    )}
                  </div>
                </TableCell>

                <TableCell className="px-6 py-4 text-right">
                  <div className="flex flex-col items-end">
                    <span className="text-sm text-muted-foreground">
                      {formatMoney(inv.invested_amount, currency)}
                    </span>
                    <span className="text-[11px] text-muted-foreground/80">
                      US$ {formatCurrency(inv.invested_amount_usd)} hist.
                    </span>
                  </div>
                </TableCell>

                <TableCell className="px-6 py-4 text-right">
                  <div className="flex flex-col items-end">
                    <span className="font-bold text-foreground text-sm">
                      {formatMoney(inv.current_value, currency)}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {isForeign
                        ? `≈ $${formatCurrency(inv.currentValueArs)}`
                        : `≈ US$ ${formatCurrency(inv.currentValueUsd)}`}
                    </span>
                    {inv.liveCryptoEstimate?.needsSync && (
                      <span className="text-[10px] font-medium text-blue-500 mt-0.5">
                        Binance: {formatMoney(inv.liveCryptoEstimate.estimatedValueNative, currency)}
                      </span>
                    )}
                  </div>
                </TableCell>

                <TableCell className="px-6 py-4 text-right">
                  {inv.invested_amount_usd > 0 && inv.status === "active" ? (
                    <div className="flex flex-col items-end gap-0.5">
                      <Badge variant={isRealPos ? "success" : "danger"} size="sm">
                        {isRealPos ? "+" : ""}
                        {inv.realGainPct}%
                      </Badge>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {isRealPos ? "+" : ""}US$ {formatCurrency(inv.realGainUsd)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>

                <TableCell
                  className="px-6 py-4 text-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-primary hover:bg-primary/10 cursor-pointer"
                      onClick={() => onAction(inv, "buy")}
                      title="Sumar aporte / compra"
                    >
                      <PlusCircle className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-blue-500 hover:bg-blue-500/10 cursor-pointer"
                      onClick={() => onAction(inv, "valuation")}
                      title="Actualizar valor actual"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                    {inv.current_value > 0 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-emerald-500 hover:bg-emerald-500/10 cursor-pointer"
                        onClick={() => onAction(inv, "sell")}
                        title="Rescatar / Retirar"
                      >
                        <ArrowDownLeft className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                      onClick={() => onDeleteInvestment(inv.id)}
                      title="Eliminar posición"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
