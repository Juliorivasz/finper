"use client";

import { CalendarClock, AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/currency/ratesService";
import { Currency } from "@/lib/currency/types";
import { cn } from "@/lib/utils";
import { ProcessedInvestment } from "../types";
import { MaturityAlertItem } from "../utils/investmentPhase3Analytics";

interface InvestmentMaturityBannerProps {
  alerts: MaturityAlertItem[];
  /** Si se pasa, hace click directo sobre la posición en /inversiones; si no, redirige a /inversiones */
  onSelectInvestment?: (inv: ProcessedInvestment) => void;
}

export function InvestmentMaturityBanner({
  alerts,
  onSelectInvestment,
}: InvestmentMaturityBannerProps) {
  const router = useRouter();

  if (!alerts || alerts.length === 0) return null;

  const expiredCount = alerts.filter((a) => a.isExpired).length;
  const hasExpired = expiredCount > 0;

  return (
    <div
      className={cn(
        "rounded-xl p-3.5 sm:p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3",
        hasExpired
          ? "bg-amber-500/10 border-amber-500/45 text-amber-600 dark:text-amber-400"
          : "bg-blue-500/10 border-blue-500/35 text-blue-600 dark:text-blue-400"
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {hasExpired ? (
          <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
        ) : (
          <CalendarClock className="w-5 h-5 mt-0.5 shrink-0" />
        )}
        <div className="min-w-0 space-y-1">
          <h3 className="font-semibold text-sm text-foreground">
            {hasExpired
              ? `${expiredCount} inversión${expiredCount > 1 ? "es" : ""} vencida${expiredCount > 1 ? "s" : ""} o lista${expiredCount > 1 ? "s" : ""} para renovar/rescatar`
              : `${alerts.length} vencimiento${alerts.length > 1 ? "s" : ""} de inversión en los próximos 7 días`}
          </h3>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {alerts.slice(0, 3).map((item) => {
              const curr = (item.investment.currency as Currency) || "ARS";
              const statusTxt =
                item.daysUntilMaturity < 0
                  ? `venció hace ${Math.abs(item.daysUntilMaturity)}d`
                  : item.daysUntilMaturity === 0
                  ? "vence HOY"
                  : `en ${item.daysUntilMaturity}d`;

              return (
                <button
                  key={item.investment.id}
                  type="button"
                  onClick={() =>
                    onSelectInvestment
                      ? onSelectInvestment(item.investment)
                      : router.push("/inversiones")
                  }
                  className="text-left hover:underline cursor-pointer"
                >
                  <strong className="text-foreground">{item.investment.name}</strong> ({statusTxt} ·{" "}
                  {formatMoney(item.investment.current_value, curr)})
                </button>
              );
            })}
            {alerts.length > 3 && (
              <span className="text-muted-foreground">+{alerts.length - 3} más</span>
            )}
          </div>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full sm:w-auto shrink-0 cursor-pointer bg-background/80"
        onClick={() =>
          onSelectInvestment
            ? onSelectInvestment(alerts[0].investment)
            : router.push("/inversiones")
        }
      >
        {onSelectInvestment ? "Revisar vencimiento" : "Ver inversiones"}
      </Button>
    </div>
  );
}
