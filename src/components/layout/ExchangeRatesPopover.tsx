"use client";

import { RefreshCw, TrendingUp, Clock, ChevronRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useExchangeRates } from "@/lib/currency/useExchangeRates";
import { cn, formatCurrency } from "@/lib/utils";

interface ExchangeRatesPopoverProps {
  variant?: "sidebar" | "compact";
  className?: string;
}

export function ExchangeRatesPopover({
  variant = "sidebar",
  className,
}: ExchangeRatesPopoverProps) {
  const { rates, isLoading, isFetching, forceRefresh } = useExchangeRates();

  const updatedTime = (() => {
    try {
      return new Date(rates.lastUpdated).toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "--:--";
    }
  })();

  const traditionalRows = [
    {
      label: "Dólar Blue",
      compra: rates.blueCompra,
      venta: rates.blue,
      highlight: true,
    },
    {
      label: "Dólar MEP",
      compra: rates.mepCompra,
      venta: rates.mep,
      highlight: false,
    },
    {
      label: "Dólar Oficial",
      compra: rates.oficialCompra,
      venta: rates.oficial,
      highlight: false,
    },
    {
      label: "Dólar Tarjeta",
      compra: undefined,
      venta: rates.tarjeta || Number((rates.oficial * 1.3).toFixed(2)),
      highlight: false,
    },
  ];

  return (
    <Popover>
      <PopoverTrigger asChild>
        {variant === "sidebar" ? (
          <button
            type="button"
            className={cn(
              "w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-muted/30 hover:bg-muted/60 border border-border/80 transition-colors cursor-pointer group text-left",
              className
            )}
            aria-label="Ver cotizaciones del día"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-foreground truncate">
                  Cotizaciones
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  Blue{" "}
                  <strong className="text-foreground">
                    {isLoading ? "..." : `$${formatCurrency(rates.blue)}`}
                  </strong>
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-muted/40 hover:bg-muted/70 border border-border text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0",
              className
            )}
            aria-label="Ver cotizaciones del día"
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="text-muted-foreground hidden xs:inline">Blue</span>
            <span className="font-bold">
              {isLoading ? "..." : `$${Math.round(rates.blue).toLocaleString("es-AR")}`}
            </span>
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent
        side={variant === "sidebar" ? "right" : "bottom"}
        align={variant === "sidebar" ? "end" : "end"}
        sideOffset={8}
        className="w-[300px] sm:w-[320px] max-w-[calc(100vw-24px)] p-3.5 z-[70] space-y-3"
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
              Cotizaciones del Día
            </h4>
            <p className="text-[11px] text-muted-foreground">
              Actualización automática cada 1 hora
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => forceRefresh()}
            disabled={isFetching}
            className="h-8 w-8 shrink-0 cursor-pointer"
            title="Actualizar ahora"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", isFetching && "animate-spin text-primary")} />
            <span className="sr-only">Actualizar cotizaciones</span>
          </Button>
        </div>

        {/* Bloque Dólar (DolarApi) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
            <span>Dólar (DolarApi)</span>
            <div className="flex items-center gap-5 pr-1">
              <span>Compra</span>
              <span>Venta</span>
            </div>
          </div>

          <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-muted/10 overflow-hidden">
            {traditionalRows.map((row) => (
              <div
                key={row.label}
                className={cn(
                  "flex items-center justify-between px-2.5 py-2 text-xs",
                  row.highlight && "bg-emerald-500/5"
                )}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {row.highlight && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  )}
                  <span className={cn("truncate", row.highlight ? "font-semibold text-foreground" : "text-muted-foreground font-medium")}>
                    {row.label}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="text-muted-foreground w-16 text-right">
                    {row.compra ? `$${formatCurrency(row.compra)}` : "—"}
                  </span>
                  <span className="font-bold text-foreground w-16 text-right">
                    ${formatCurrency(row.venta)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bloque Cripto (Binance) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Cripto Dólar
            </span>
            <Badge variant="muted" size="sm" className="text-[10px] py-0 px-1.5 font-normal">
              Binance Spot
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg border border-border/70 bg-muted/10 flex flex-col">
              <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <span className="font-bold text-emerald-500">₮</span> USDT / ARS
              </span>
              <span className="text-sm font-bold text-foreground mt-0.5 tabular-nums">
                ${formatCurrency(rates.usdt)}
              </span>
            </div>
            <div className="p-2.5 rounded-lg border border-border/70 bg-muted/10 flex flex-col">
              <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <span className="font-bold text-blue-500">Ⓒ</span> USDC / ARS
              </span>
              <span className="text-sm font-bold text-foreground mt-0.5 tabular-nums">
                ${formatCurrency(rates.usdc)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer de sincronización */}
        <div className="flex items-center justify-between pt-1.5 border-t border-border/60 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3 shrink-0" />
            Actualizado: {updatedTime} hs
          </span>
          <span>ARS / 1 USD</span>
        </div>
      </PopoverContent>
    </Popover>
  );
}
