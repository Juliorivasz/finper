"use client";

import NumberFlow from "@number-flow/react";
import { Flame, ShieldCheck, AlertTriangle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, cn } from "@/lib/utils";
import { InflationBenchmarkSummary } from "../utils/investmentPhase3Analytics";

interface InflationBenchmarkCardProps {
  benchmark: InflationBenchmarkSummary;
  isLoading?: boolean;
  isFetching?: boolean;
  onRefresh?: () => void;
}

export function InflationBenchmarkCard({
  benchmark,
  isLoading = false,
  isFetching = false,
  onRefresh,
}: InflationBenchmarkCardProps) {
  if (isLoading) {
    return (
      <Card className="bg-card border-border shadow-sm">
        <CardContent className="p-4 text-xs text-muted-foreground animate-pulse">
          Consultando índice de Inflación IPC Argentina (INDEC)...
        </CardContent>
      </Card>
    );
  }

  if (!benchmark.hasIpcData) {
    return null;
  }

  const hasCapital = benchmark.historicalInvestedArs > 0;
  const isWin = benchmark.beatsInflation;

  return (
    <Card className="bg-card border-border shadow-sm overflow-x-hidden">
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle className="text-base sm:text-lg font-bold text-foreground flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              Benchmark vs Inflación Argentina (IPC)
            </CardTitle>
            <Badge variant="muted" size="sm" className="text-[10px]">
              Último dato ({benchmark.latestMonthLabel}): {benchmark.latestMonthlyPct}% · Interanual:{" "}
              {benchmark.interannualPct}%
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Ajusta cada aporte por la inflación acumulada INDEC desde su fecha exacta hasta hoy.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {hasCapital && (
            <Badge
              variant={isWin ? "success" : "danger"}
              className="gap-1.5 py-1 px-2.5 text-xs"
            >
              {isWin ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isWin ? "Superás al IPC" : "Debajo del IPC"} ({isWin ? "+" : ""}
                {benchmark.realGainVsIpcPct}%)
              </span>
            </Badge>
          )}
          {onRefresh && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRefresh}
              disabled={isFetching}
              className="h-8 w-8 text-muted-foreground cursor-pointer"
              title="Actualizar dato IPC"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", isFetching && "animate-spin")} />
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {!hasCapital ? (
          <p className="text-xs text-muted-foreground">
            Cuando registres aportes activos, aquí verás si tu rendimiento en pesos logra ganarle a la inflación.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-muted/15 p-3 rounded-lg border border-border/50">
              {/* Valor actual en ARS */}
              <div className="flex flex-col min-w-0">
                <span className="text-xs text-muted-foreground font-medium truncate">
                  Cartera Actual (ARS)
                </span>
                <span className="text-lg sm:text-xl font-extrabold text-foreground mt-0.5 truncate">
                  <NumberFlow
                    value={benchmark.currentPortfolioArs}
                    locales="es-AR"
                    format={{ style: "currency", currency: "ARS", minimumFractionDigits: 2 }}
                  />
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  Aportado nominal: ${formatCurrency(benchmark.historicalInvestedArs)}
                </span>
              </div>

              {/* Empate Inflación (IPC) */}
              <div className="flex flex-col min-w-0 sm:border-l border-border/60 sm:pl-3 pt-2 sm:pt-0 border-t sm:border-t-0">
                <span className="text-xs text-muted-foreground font-medium truncate">
                  Empate Inflación (IPC)
                </span>
                <span className="text-lg sm:text-xl font-extrabold text-amber-500 mt-0.5 truncate">
                  <NumberFlow
                    value={benchmark.inflationAdjustedRequiredArs}
                    locales="es-AR"
                    format={{ style: "currency", currency: "ARS", minimumFractionDigits: 2 }}
                  />
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  IPC acumulado sobre tus aportes: +{benchmark.impliedInflationPct}%
                </span>
              </div>

              {/* Resultado Real vs IPC */}
              <div className="flex flex-col min-w-0 sm:border-l border-border/60 sm:pl-3 pt-2 sm:pt-0 border-t sm:border-t-0">
                <span className="text-xs text-muted-foreground font-medium truncate">
                  Ganancia Real vs IPC
                </span>
                <span
                  className={cn(
                    "text-lg sm:text-xl font-extrabold mt-0.5 truncate",
                    isWin ? "text-emerald-500" : "text-red-500"
                  )}
                >
                  <NumberFlow
                    value={benchmark.realGainVsIpcArs}
                    locales="es-AR"
                    format={{ style: "currency", currency: "ARS", minimumFractionDigits: 2 }}
                  />
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  {isWin
                    ? "Tu capital creció por encima de los precios"
                    : "Perdiste poder adquisitivo frente al IPC"}
                </span>
              </div>
            </div>

            {benchmark.usesRecentEstimate && (
              <p className="text-[11px] text-muted-foreground">
                * Fuente: ArgentinaDatos (INDEC). Para días posteriores al último mes publicado se proyecta el promedio IPC de los últimos 3 meses.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
