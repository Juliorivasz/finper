import { Income } from "@/features/incomes/types";
import { Expense } from "@/features/expenses/types";
import { Debt } from "@/features/debts/types";
import { parseLocalDate } from "@/lib/utils";
import { resolveDebtPaymentCurrencyInfo } from "@/lib/currency/ratesService";

export type GlobalAveragesWindow = "30d" | "90d" | "this_year" | "all";
export type FinancialHealthStatus = "healthy" | "tight" | "deficit" | "neutral";

export interface GlobalFinancialMetrics {
  // Flujo neto global (Capacidad real de ahorro / déficit)
  netTotal: number;
  netMonthlyAvg: number;
  netWeeklyAvg: number;
  netDailyAvg: number;
  savingsRate: number; // Porcentaje de entradas retenidas

  // Desglose promedio mensual de los 3 ámbitos
  inflowMonthlyAvg: number;
  expenseMonthlyAvg: number;
  debtPaidMonthlyAvg: number;

  // Totales del periodo (en ARS)
  totalInflows: number;
  totalExpenses: number;
  totalDebtPaid: number;

  // Proporciones respecto al ingreso promedio
  expenseSharePct: number;
  debtPaidSharePct: number;
  savingsSharePct: number;

  // Carga de cuotas activas vs ingreso mensual (DTI)
  activeMonthlyInstallmentLoad: number;
  debtToIncomeRatio: number;

  // Semáforo de salud financiera
  healthStatus: FinancialHealthStatus;
  healthReason: string;
  hasData: boolean;

  // Ventana temporal
  daysCount: number;
  weeksCount: number;
  monthsCount: number;
}

function toArs(item: { amount: number; amount_ars?: number; exchange_rate?: number }, fallbackRate = 1): number {
  if (item.amount_ars !== undefined && item.amount_ars !== null) {
    return Number(item.amount_ars) || 0;
  }
  const rate = Number(item.exchange_rate) || fallbackRate || 1;
  return (Number(item.amount) || 0) * rate;
}

/**
 * Calcula el pulso financiero global consolidando Ingresos, Gastos y Deudas
 * en promedios por mes, semana y día, homogeneizados en ARS.
 */
export function calculateGlobalFinancialMetrics(
  incomes: Income[],
  expenses: Expense[],
  debts: Debt[],
  window: GlobalAveragesWindow = "90d"
): GlobalFinancialMetrics {
  const now = new Date();
  const endTs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  ).getTime();

  let startTs: number | null = null;
  if (window === "30d") {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
    startTs = d.getTime();
  } else if (window === "90d") {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89, 0, 0, 0, 0);
    startTs = d.getTime();
  } else if (window === "this_year") {
    const d = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    startTs = d.getTime();
  }

  const isInWindow = (ts: number) => {
    if (startTs !== null && ts < startTs) return false;
    if (ts > endTs) return false;
    return true;
  };

  let totalInflows = 0;
  let totalExpenses = 0;
  let totalDebtPaid = 0;
  let activeMonthlyInstallmentLoad = 0;

  const timestamps: number[] = [];

  for (const inc of incomes || []) {
    const ts = parseLocalDate(inc.date).getTime();
    if (isInWindow(ts)) {
      totalInflows += toArs(inc);
      timestamps.push(ts);
    }
  }

  for (const exp of expenses || []) {
    const ts = parseLocalDate(exp.date).getTime();
    if (isInWindow(ts)) {
      totalExpenses += toArs(exp);
      timestamps.push(ts);
    }
  }

  for (const debt of debts || []) {
    const totalDebtArs = toArs(debt);
    let paymentsSumOriginal = 0;

    for (const mov of debt.debt_payments || []) {
      // Los cargos ('charge') no son salidas de caja real
      if (mov.movement_type === "charge") continue;

      const movArs = resolveDebtPaymentCurrencyInfo(mov, debt).amountArs;
      paymentsSumOriginal += Number(mov.amount) || 0;

      const ts = parseLocalDate(mov.date || mov.created_at).getTime();
      if (isInWindow(ts)) {
        if (debt.type === "payable") {
          totalDebtPaid += movArs;
        } else {
          totalInflows += movArs;
        }
        timestamps.push(ts);
      }
    }

    // Carga mensual exigible de deudas activas por pagar (para ratio DTI)
    if (debt.type === "payable") {
      const pendingOriginal = Math.max(0, Number(debt.amount) - paymentsSumOriginal);
      const debtRate = Number(debt.exchange_rate) || 1;
      const pendingArs = pendingOriginal < 0.01 ? 0 : pendingOriginal * debtRate;
      if (pendingArs > 0) {
        const installmentsTotal = Number(debt.installments_total) || 1;
        if (installmentsTotal > 1) {
          activeMonthlyInstallmentLoad += Math.min(pendingArs, totalDebtArs / installmentsTotal);
        } else {
          activeMonthlyInstallmentLoad += pendingArs;
        }
      }
    }
  }

  // Calcular ventana exacta en días, semanas y meses
  let daysCount = 1;
  if (startTs !== null) {
    daysCount = Math.max(1, Math.round((endTs - startTs) / (1000 * 60 * 60 * 24)));
  } else if (timestamps.length > 0) {
    const minTs = Math.min(...timestamps);
    const maxTs = Math.max(...timestamps, endTs);
    daysCount = Math.max(1, Math.round((maxTs - minTs) / (1000 * 60 * 60 * 24)) + 1);
  }

  const exactWeeks = daysCount / 7;
  const weeksCount = Math.max(1, Number(exactWeeks.toFixed(1)));
  const monthsCount = Math.max(1, Number((daysCount / 30.4375).toFixed(1)));

  const totalOutflows = totalExpenses + totalDebtPaid;
  const netTotal = totalInflows - totalOutflows;
  const hasData = totalInflows > 0 || totalOutflows > 0;

  const inflowMonthlyAvg = totalInflows / monthsCount;
  const expenseMonthlyAvg = totalExpenses / monthsCount;
  const debtPaidMonthlyAvg = totalDebtPaid / monthsCount;

  const netMonthlyAvg = netTotal / monthsCount;
  const netWeeklyAvg = exactWeeks > 0 ? netTotal / exactWeeks : netTotal;
  const netDailyAvg = daysCount > 0 ? netTotal / daysCount : netTotal;

  const savingsRate =
    totalInflows > 0
      ? Number(((netTotal / totalInflows) * 100).toFixed(1))
      : totalOutflows > 0
      ? -100
      : 0;

  // Proporciones sobre el ingreso para la barra de distribución
  const denom = Math.max(totalInflows, totalOutflows, 1);
  const expenseSharePct = hasData ? Number(((totalExpenses / denom) * 100).toFixed(1)) : 0;
  const debtPaidSharePct = hasData ? Number(((totalDebtPaid / denom) * 100).toFixed(1)) : 0;
  const savingsSharePct =
    hasData && netTotal > 0 ? Number(((netTotal / denom) * 100).toFixed(1)) : 0;

  const debtToIncomeRatio =
    inflowMonthlyAvg > 0
      ? Number(((activeMonthlyInstallmentLoad / inflowMonthlyAvg) * 100).toFixed(1))
      : 0;

  let healthStatus: FinancialHealthStatus = "neutral";
  let healthReason = "Registra ingresos y gastos para evaluar tu pulso financiero";

  if (hasData) {
    if (netTotal < 0) {
      healthStatus = "deficit";
      healthReason = "Tus salidas promedio superan a tus entradas";
    } else if (debtToIncomeRatio > 30) {
      healthStatus = "tight";
      healthReason = `Cuotas activas equivalen al ${debtToIncomeRatio}% de tu ingreso mensual`;
    } else if (savingsRate < 10) {
      healthStatus = "tight";
      healthReason = "Margen de ahorro ajustado (< 10%)";
    } else {
      healthStatus = "healthy";
      healthReason = `Retienes el ${savingsRate}% de tus entradas promedio`;
    }
  }

  return {
    netTotal,
    netMonthlyAvg,
    netWeeklyAvg,
    netDailyAvg,
    savingsRate,
    inflowMonthlyAvg,
    expenseMonthlyAvg,
    debtPaidMonthlyAvg,
    totalInflows,
    totalExpenses,
    totalDebtPaid,
    expenseSharePct,
    debtPaidSharePct,
    savingsSharePct,
    activeMonthlyInstallmentLoad,
    debtToIncomeRatio,
    healthStatus,
    healthReason,
    hasData,
    daysCount,
    weeksCount,
    monthsCount,
  };
}
