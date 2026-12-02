import { Debt } from "../types";
import { parseLocalDate } from "@/lib/utils";
import { resolveDebtPaymentCurrencyInfo } from "@/lib/currency/ratesService";

export interface DebtVelocityMetrics {
  // 1. Carga Comprometida Actual (Cuotas exigibles en deudas pendientes)
  monthlyInstallmentLoad: number;
  weeklyLoadReserve: number;
  dailyLoadReserve: number;
  activeDebtsCount: number;
  totalPendingBalance: number;

  // 2. Ritmo de Nuevo Endeudamiento (Debt Incurred Velocity)
  totalDebtIncurred: number;
  incurredEventsCount: number;
  incurredMonthlyAvg: number;
  incurredWeeklyAvg: number;
  incurredDailyAvg: number;
  avgDebtTicket: number;
  avgDaysBetweenDebts: number | null;
  debtsPerMonthFreq: number;

  // 3. Ritmo de Amortización (Pagos reales realizados)
  totalPaid: number;
  paymentsCount: number;
  paidMonthlyAvg: number;
  paidWeeklyAvg: number;
  paidDailyAvg: number;
  avgPaymentTicket: number;

  // 4. Comparativo Neto (Endeudamiento vs Amortización)
  netMonthlyDebtFlow: number; // > 0 deuda crece, < 0 desendeudamiento neto
  isDeleveraging: boolean;
  estimatedMonthsToDebtFree: number | null;

  // Ventana temporal analizada
  daysCount: number;
  weeksCount: number;
  monthsCount: number;
}

function getDebtAmountArs(debt: Debt): number {
  if (debt.amount_ars !== undefined && debt.amount_ars !== null) {
    return Number(debt.amount_ars) || 0;
  }
  const rate = Number(debt.exchange_rate) || 1;
  return (Number(debt.amount) || 0) * rate;
}

function getMovementAmountArs(
  movement: { amount: number; currency?: string; amount_ars?: number; exchange_rate?: number },
  parentDebt: Debt
): number {
  return resolveDebtPaymentCurrencyInfo(movement, parentDebt).amountArs;
}

/**
 * Calcula métricas granulares de deudas:
 * - Carga comprometida por mes/semana/día (cuotas exigibles)
 * - Velocidad y frecuencia de nuevo endeudamiento (mes/semana/día y cada cuántos días)
 * - Ritmo real de amortización (pagos por mes/semana/día)
 * - Comparativo neto (Endeudamiento vs Pagos)
 */
export function calculateDebtVelocityAndAverages(
  debts: Debt[],
  options?: {
    typeFilter?: "all" | "payable" | "receivable";
    dateRange?: { from?: Date; to?: Date };
  }
): DebtVelocityMetrics {
  const empty: DebtVelocityMetrics = {
    monthlyInstallmentLoad: 0,
    weeklyLoadReserve: 0,
    dailyLoadReserve: 0,
    activeDebtsCount: 0,
    totalPendingBalance: 0,
    totalDebtIncurred: 0,
    incurredEventsCount: 0,
    incurredMonthlyAvg: 0,
    incurredWeeklyAvg: 0,
    incurredDailyAvg: 0,
    avgDebtTicket: 0,
    avgDaysBetweenDebts: null,
    debtsPerMonthFreq: 0,
    totalPaid: 0,
    paymentsCount: 0,
    paidMonthlyAvg: 0,
    paidWeeklyAvg: 0,
    paidDailyAvg: 0,
    avgPaymentTicket: 0,
    netMonthlyDebtFlow: 0,
    isDeleveraging: true,
    estimatedMonthsToDebtFree: null,
    daysCount: 1,
    weeksCount: 1,
    monthsCount: 1,
  };

  if (!debts || debts.length === 0) return empty;

  // Para métricas de endeudamiento personal, cuando el filtro es 'all' o 'payable',
  // analizamos compromisos por pagar ('payable'). Si el usuario filtra 'receivable', analizamos lo que le deben.
  const targetType = options?.typeFilter === "receivable" ? "receivable" : "payable";
  const scopedDebts = debts.filter((d) => d.type === targetType);

  if (scopedDebts.length === 0) return empty;

  const dateRange = options?.dateRange;
  const fromTime = dateRange?.from ? new Date(dateRange.from).setHours(0, 0, 0, 0) : null;
  const toTime = dateRange?.to ? new Date(dateRange.to).setHours(23, 59, 59, 999) : null;

  const isInRange = (ts: number) => {
    if (fromTime !== null && ts < fromTime) return false;
    if (toTime !== null && ts > toTime) return false;
    return true;
  };

  let monthlyInstallmentLoad = 0;
  let activeDebtsCount = 0;
  let totalPendingBalance = 0;

  const incurredEvents: { timestamp: number; amountArs: number }[] = [];
  const paymentEvents: { timestamp: number; amountArs: number }[] = [];

  for (const debt of scopedDebts) {
    const totalDebtArs = getDebtAmountArs(debt);
    const movements = debt.debt_payments || [];

    let chargesSumArs = 0;
    let paymentsSumOriginal = 0;

    for (const mov of movements) {
      const movArs = getMovementAmountArs(mov, debt);
      const movDate = parseLocalDate(mov.date || mov.created_at);
      const movTs = movDate.getTime();

      if (mov.movement_type === "charge") {
        chargesSumArs += movArs;
        if (isInRange(movTs)) {
          incurredEvents.push({ timestamp: movTs, amountArs: movArs });
        }
      } else {
        paymentsSumOriginal += Number(mov.amount) || 0;
        if (isInRange(movTs)) {
          paymentEvents.push({ timestamp: movTs, amountArs: movArs });
        }
      }
    }

    // Capital inicial (evitando doble conteo de cargos que ya ampliaron debt.amount)
    const initialCapitalArs = Math.max(0, totalDebtArs - chargesSumArs);
    const createdTs = parseLocalDate(debt.created_at).getTime();

    if (initialCapitalArs > 0 && isInRange(createdTs)) {
      incurredEvents.push({ timestamp: createdTs, amountArs: initialCapitalArs });
    }

    // Saldo pendiente calculado sobre divisa original para evitar remanentes por variación de tasa
    const pendingOriginal = Math.max(0, Number(debt.amount) - paymentsSumOriginal);
    const debtRate = Number(debt.exchange_rate) || 1;
    const pendingArs = pendingOriginal < 0.01 ? 0 : pendingOriginal * debtRate;
    if (pendingArs > 0) {
      activeDebtsCount += 1;
      totalPendingBalance += pendingArs;

      const installmentsTotal = Number(debt.installments_total) || 1;
      if (installmentsTotal > 1) {
        const installmentArs = totalDebtArs / installmentsTotal;
        monthlyInstallmentLoad += Math.min(pendingArs, installmentArs);
      } else {
        monthlyInstallmentLoad += pendingArs;
      }
    }
  }

  // Calcular ventana temporal en días, semanas y meses
  let diffDays = 1;
  let monthsCount = 1;

  if (fromTime !== null && toTime !== null) {
    const diffTime = Math.abs(toTime - fromTime);
    diffDays = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1);
    const fromDate = new Date(fromTime);
    const toDate = new Date(toTime);
    if (fromDate.getDate() === 1 && diffDays >= 28) {
      const calculatedMonths =
        (toDate.getFullYear() - fromDate.getFullYear()) * 12 +
        (toDate.getMonth() - fromDate.getMonth()) +
        1;
      monthsCount = Math.max(1, calculatedMonths);
    } else {
      monthsCount = Math.max(1, Number((diffDays / 30.4375).toFixed(1)));
    }
  } else {
    const allTimestamps = [
      ...incurredEvents.map((e) => e.timestamp),
      ...paymentEvents.map((e) => e.timestamp),
    ];

    if (allTimestamps.length > 0) {
      const minTs = Math.min(...allTimestamps);
      const maxTs = Math.max(...allTimestamps, Date.now());
      diffDays = Math.max(1, Math.round((maxTs - minTs) / (1000 * 60 * 60 * 24)) + 1);
      monthsCount = Math.max(1, Number((diffDays / 30.4375).toFixed(1)));
    }
  }

  const daysCount = diffDays;
  const exactWeeks = daysCount / 7;
  const weeksCount = Math.max(1, Number(exactWeeks.toFixed(1)));

  // Métricas de nuevo endeudamiento
  const totalDebtIncurred = incurredEvents.reduce((acc, e) => acc + e.amountArs, 0);
  const incurredEventsCount = incurredEvents.length;
  const incurredMonthlyAvg = monthsCount > 0 ? totalDebtIncurred / monthsCount : totalDebtIncurred;
  const incurredWeeklyAvg = exactWeeks > 0 ? totalDebtIncurred / exactWeeks : totalDebtIncurred;
  const incurredDailyAvg = daysCount > 0 ? totalDebtIncurred / daysCount : totalDebtIncurred;
  const avgDebtTicket = incurredEventsCount > 0 ? totalDebtIncurred / incurredEventsCount : 0;

  const avgDaysBetweenDebts =
    incurredEventsCount > 0 ? Math.max(1, Math.round(daysCount / incurredEventsCount)) : null;
  const debtsPerMonthFreq =
    monthsCount > 0 ? Number((incurredEventsCount / monthsCount).toFixed(1)) : incurredEventsCount;

  // Métricas de amortización (pagos reales)
  const totalPaid = paymentEvents.reduce((acc, e) => acc + e.amountArs, 0);
  const paymentsCount = paymentEvents.length;
  const paidMonthlyAvg = monthsCount > 0 ? totalPaid / monthsCount : totalPaid;
  const paidWeeklyAvg = exactWeeks > 0 ? totalPaid / exactWeeks : totalPaid;
  const paidDailyAvg = daysCount > 0 ? totalPaid / daysCount : totalPaid;
  const avgPaymentTicket = paymentsCount > 0 ? totalPaid / paymentsCount : 0;

  // Comparativo neto (Flujo de deuda)
  const netMonthlyDebtFlow = incurredMonthlyAvg - paidMonthlyAvg;
  const isDeleveraging = netMonthlyDebtFlow <= 0;

  // Tiempo estimado para quedar en $0 al ritmo neto de amortización
  const netPaydownRate = paidMonthlyAvg - incurredMonthlyAvg;
  const estimatedMonthsToDebtFree =
    totalPendingBalance > 0 && netPaydownRate > 0
      ? Number((totalPendingBalance / netPaydownRate).toFixed(1))
      : null;

  // Carga de cuotas por semana y día
  const weeklyLoadReserve = monthlyInstallmentLoad / 4.345;
  const dailyLoadReserve = monthlyInstallmentLoad / 30.4375;

  return {
    monthlyInstallmentLoad,
    weeklyLoadReserve,
    dailyLoadReserve,
    activeDebtsCount,
    totalPendingBalance,
    totalDebtIncurred,
    incurredEventsCount,
    incurredMonthlyAvg,
    incurredWeeklyAvg,
    incurredDailyAvg,
    avgDebtTicket,
    avgDaysBetweenDebts,
    debtsPerMonthFreq,
    totalPaid,
    paymentsCount,
    paidMonthlyAvg,
    paidWeeklyAvg,
    paidDailyAvg,
    avgPaymentTicket,
    netMonthlyDebtFlow,
    isDeleveraging,
    estimatedMonthsToDebtFree,
    daysCount,
    weeksCount,
    monthsCount,
  };
}
