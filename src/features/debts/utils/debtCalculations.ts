import { Debt } from "../types";
import { parseLocalDate } from "@/lib/utils";

export interface InstallmentMetrics {
  installmentAmount: number;
  paidInstallments: number;
  remainingInstallments: number;
  currentInstallment: number;
  progressPercent: number;
  isCompleted: boolean;
}

export interface EstimatedInstallmentItem {
  number: number;
  amount: number;
  status: "paid" | "next" | "upcoming";
  estimatedLabel: string;
  isApproximate: boolean;
}

/**
 * Determina cuántas cuotas ya fueron cubiertas combinando installments_paid,
 * pagos con installment_number y el monto real abonado.
 */
export function resolveInstallmentsPaid(
  debt: Pick<Debt, "amount" | "installments_total" | "installments_paid" | "debt_payments">,
  paidAmount: number
): number {
  const safeTotal = Math.max(1, Number(debt.installments_total) || 1);
  const totalAmount = Number(debt.amount) || 0;
  if (totalAmount <= 0) return 0;

  // Si el saldo ya fue cubierto prácticamente en su totalidad
  if (totalAmount - paidAmount < 0.01) {
    return safeTotal;
  }

  const installmentAmount = totalAmount / safeTotal;
  const paidByAmount = Math.floor((paidAmount + 0.01) / installmentAmount);

  const paymentNumbers = (debt.debt_payments || [])
    .filter((p) => p.movement_type !== "charge" && p.installment_number)
    .map((p) => Number(p.installment_number) || 0);

  const maxExplicitNumber = paymentNumbers.length > 0 ? Math.max(...paymentNumbers) : 0;
  const storedPaid = Number(debt.installments_paid) || 0;

  return Math.min(safeTotal, Math.max(0, storedPaid, paidByAmount, maxExplicitNumber));
}

/**
 * Calcula las métricas de un plan de cuotas.
 */
export function calculateInstallmentMetrics(
  amount: number,
  installmentsTotal: number = 1,
  installmentsPaid: number = 0
): InstallmentMetrics {
  const safeTotal = Math.max(1, installmentsTotal);
  const safePaid = Math.min(safeTotal, Math.max(0, installmentsPaid));
  const installmentAmount = amount / safeTotal;
  const remainingInstallments = Math.max(0, safeTotal - safePaid);
  const isCompleted = remainingInstallments === 0;
  const currentInstallment = isCompleted ? safeTotal : Math.min(safeTotal, safePaid + 1);
  const progressPercent = Math.round((safePaid / safeTotal) * 100);

  return {
    installmentAmount,
    paidInstallments: safePaid,
    remainingInstallments,
    currentInstallment,
    progressPercent,
    isCompleted,
  };
}

/**
 * Suma N meses calendario manteniendo un día válido (ej. 31 Ene + 1 mes -> 28 Feb).
 */
export function addCalendarMonths(baseDate: Date, monthsToAdd: number): Date {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth() + monthsToAdd;
  const day = baseDate.getDate();

  const targetFirst = new Date(year, month, 1);
  const lastDayOfTargetMonth = new Date(
    targetFirst.getFullYear(),
    targetFirst.getMonth() + 1,
    0
  ).getDate();

  return new Date(
    targetFirst.getFullYear(),
    targetFirst.getMonth(),
    Math.min(day, lastDayOfTargetMonth)
  );
}

/**
 * Sugiere la fecha aproximada del próximo vencimiento (en formato YYYY-MM-DD)
 * avanzando 1 mes desde la fecha actual de vencimiento o desde hoy.
 */
export function suggestNextMonthDueDate(currentDueDate?: string | null): string {
  const base = currentDueDate ? parseLocalDate(currentDueDate) : new Date();
  const next = addCalendarMonths(base, 1);
  const y = next.getFullYear();
  const m = String(next.getMonth() + 1).padStart(2, "0");
  const d = String(next.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Genera el cronograma estimado de cuotas.
 * Como el cierre y vencimiento de tarjetas/bancos varían cada mes,
 * las cuotas futuras se muestran como mes estimado (~Mes Año).
 */
export function buildEstimatedInstallmentSchedule(
  debt: Debt,
  paidAmount: number,
  pendingAmount: number
): EstimatedInstallmentItem[] {
  const totalInstallments = Math.max(1, Number(debt.installments_total) || 1);
  if (totalInstallments <= 1) return [];

  const paidCount = resolveInstallmentsPaid(debt, paidAmount);
  const metrics = calculateInstallmentMetrics(Number(debt.amount) || 0, totalInstallments, paidCount);
  const anchorDate = debt.due_date ? parseLocalDate(debt.due_date) : new Date();

  const items: EstimatedInstallmentItem[] = [];

  for (let i = 1; i <= totalInstallments; i++) {
    const isPaid = i <= paidCount || pendingAmount < 0.01;
    const isNext = !isPaid && i === metrics.currentInstallment;

    let estimatedLabel = "Pagada";
    let isApproximate = false;

    if (!isPaid) {
      const monthOffset = i - metrics.currentInstallment;
      const estDate = addCalendarMonths(anchorDate, monthOffset);

      if (isNext && debt.due_date) {
        estimatedLabel = `${estDate.toLocaleDateString("es-AR", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })} (aprox.)`;
        isApproximate = true;
      } else {
        const monthText = estDate.toLocaleDateString("es-AR", {
          month: "short",
          year: "numeric",
        });
        estimatedLabel = `~${monthText.charAt(0).toUpperCase() + monthText.slice(1)}`;
        isApproximate = true;
      }
    }

    const amount =
      isNext && metrics.remainingInstallments === 1
        ? pendingAmount
        : Math.min(pendingAmount > 0 ? pendingAmount : metrics.installmentAmount, metrics.installmentAmount);

    items.push({
      number: i,
      amount: isPaid ? metrics.installmentAmount : amount,
      status: isPaid ? "paid" : isNext ? "next" : "upcoming",
      estimatedLabel,
      isApproximate,
    });
  }

  return items;
}

/**
 * Calcula el ahorro estimado de intereses al adelantar capital (amortización).
 */
export function calculatePrepaymentSavings(
  capitalToPrepay: number,
  tnaPercentage: number = 0,
  monthsRemaining: number = 1
): number {
  if (capitalToPrepay <= 0 || tnaPercentage <= 0 || monthsRemaining <= 0) {
    return 0;
  }
  const annualRate = tnaPercentage / 100;
  const monthlyRate = annualRate / 12;
  return capitalToPrepay * monthlyRate * monthsRemaining;
}

/**
 * Obtiene el balance activo neto considerando cargos (aumentos) y abonos (pagos).
 */
export function calculateDebtNetBalance(debt: Debt): {
  totalCharges: number;
  totalPayments: number;
  netPending: number;
} {
  let totalPayments = 0;
  let totalCharges = 0;

  if (debt.debt_payments && debt.debt_payments.length > 0) {
    for (const mov of debt.debt_payments) {
      const amount = Number(mov.amount) || 0;
      if (mov.movement_type === "charge") {
        totalCharges += amount;
      } else {
        totalPayments += amount;
      }
    }
  }

  const totalDebtCapital = Math.max(debt.amount, totalCharges);
  const netPending = Math.max(0, totalDebtCapital - totalPayments);

  return {
    totalCharges,
    totalPayments,
    netPending,
  };
}

/**
 * Genera el título descriptivo para una tarjeta de crédito o compromiso.
 */
export function getCardDisplayTitle(debt: Debt): string {
  if (debt.modality === "credit_card") {
    const parts: string[] = [];
    if (debt.card_brand) parts.push(`[${debt.card_brand}]`);
    if (debt.card_bank) parts.push(debt.card_bank);
    if (debt.card_alias && debt.card_alias !== debt.card_bank) parts.push(`- ${debt.card_alias}`);
    if (debt.card_last_digits) parts.push(`(•••• ${debt.card_last_digits})`);
    if (parts.length > 0) return parts.join(" ");
  }
  return debt.description;
}
