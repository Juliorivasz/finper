"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, parseLocalDate } from "@/lib/utils";
import { MonthlyDueBucket, MonthlyDueItem } from "../utils/debtMonthlyDueCalculations";

interface DebtMonthlyDueMonthDialogProps {
  bucket: MonthlyDueBucket | null;
  onClose: () => void;
}

function formatDay(iso: string) {
  return parseLocalDate(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
}

function DueItemRow({ item }: { item: MonthlyDueItem }) {
  return (
    <li className="flex items-start justify-between gap-3 py-2.5 min-w-0">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-medium text-foreground break-words">{item.title}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          {item.installmentNumber !== null && item.installmentsTotal !== null && (
            <Badge variant="muted" size="sm">
              Cuota {item.installmentNumber}/{item.installmentsTotal}
            </Badge>
          )}
          <span>{item.isOverdue ? "Venció" : "Vence"} ~{formatDay(item.dueDateISO)}</span>
          {item.isOverdue && (
            <Badge variant="danger" size="sm">
              Vencida
            </Badge>
          )}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums text-foreground">${formatCurrency(item.amountArs)}</p>
        {item.interestArs > 0 && (
          <p className="text-[11px] tabular-nums text-muted-foreground">
            incl. mora ${formatCurrency(item.interestArs)}
          </p>
        )}
      </div>
    </li>
  );
}

export function DebtMonthlyDueMonthDialog({ bucket, onClose }: DebtMonthlyDueMonthDialogProps) {
  const groups = bucket
    ? ([
        { type: "payable", label: "A pagar", total: bucket.totalPayable },
        { type: "receivable", label: "A cobrar", total: bucket.totalReceivable },
      ] as const)
        .map((g) => ({ ...g, items: bucket.items.filter((i) => i.type === g.type) }))
        .filter((g) => g.items.length > 0)
    : [];

  return (
    <Dialog open={bucket !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Vencimientos · {bucket?.longLabel}</DialogTitle>
          <p className="text-xs text-muted-foreground">
            Montos en ARS. Fechas de cuotas futuras estimadas; deudas en USD a cotización actual.
          </p>
        </DialogHeader>

        {groups.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No hay vencimientos este mes.</p>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <section key={group.type} className="min-w-0">
                <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5">
                  <h3 className="text-sm font-semibold text-foreground">{group.label}</h3>
                  <span className="text-sm font-bold tabular-nums text-foreground">
                    ${formatCurrency(group.total)}
                  </span>
                </div>
                <ul className="divide-y divide-border">
                  {group.items.map((item, idx) => (
                    <DueItemRow key={`${item.debtId}-${item.dueDateISO}-${idx}`} item={item} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
