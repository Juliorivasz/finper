import { Expense } from "../types";
import { parseLocalDate } from "@/lib/utils";

export interface ExpenseAverageMetrics {
  total: number;
  count: number;
  averagePerTransaction: number;
  monthlyAverage: number;
  weeklyAverage: number;
  dailyAverage: number;
  monthsCount: number;
  weeksCount: number;
  daysCount: number;
}

/**
 * Calcula métricas de promedios de gasto (mensual, semanal, diario y por compra)
 * para un conjunto de gastos dentro de un rango de fechas.
 * Todas las cifras se homogeneizan en ARS usando amount_ars (o amount * exchange_rate).
 */
export function calculateExpenseAverages(
  expenses: Expense[],
  dateRange?: { from?: Date; to?: Date }
): ExpenseAverageMetrics {
  if (!expenses || expenses.length === 0) {
    return {
      total: 0,
      count: 0,
      averagePerTransaction: 0,
      monthlyAverage: 0,
      weeklyAverage: 0,
      dailyAverage: 0,
      monthsCount: 1,
      weeksCount: 1,
      daysCount: 1,
    };
  }

  const total = expenses.reduce((acc, exp) => {
    const val =
      exp.amount_ars !== undefined && exp.amount_ars !== null
        ? Number(exp.amount_ars)
        : Number(exp.amount) * (Number(exp.exchange_rate) || 1);
    return acc + (val || 0);
  }, 0);

  const count = expenses.length;
  const averagePerTransaction = count > 0 ? total / count : 0;

  let diffDays = 1;
  let monthsCount = 1;

  if (dateRange?.from && dateRange?.to) {
    const from = new Date(dateRange.from);
    const to = new Date(dateRange.to);

    const diffTime = Math.abs(to.getTime() - from.getTime());
    diffDays = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1);

    const startDay = from.getDate();
    const isFullMonths = startDay === 1;

    if (isFullMonths && diffDays >= 28) {
      const yearDiff = to.getFullYear() - from.getFullYear();
      const monthDiff = to.getMonth() - from.getMonth();
      const calculatedMonths = yearDiff * 12 + monthDiff + 1;
      monthsCount = Math.max(1, calculatedMonths);
    } else {
      const calculatedMonths = Number((diffDays / 30.4375).toFixed(1));
      monthsCount = Math.max(1, calculatedMonths);
    }
  } else if (expenses.length > 1) {
    const timestamps = expenses.map((e) => parseLocalDate(e.date).getTime());
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);
    diffDays = Math.max(1, Math.round((maxTime - minTime) / (1000 * 60 * 60 * 24)) + 1);
    const calculatedMonths = Number((diffDays / 30.4375).toFixed(1));
    monthsCount = Math.max(1, calculatedMonths);
  }

  const daysCount = diffDays;
  const dailyAverage = daysCount > 0 ? total / daysCount : total;

  const exactWeeks = daysCount / 7;
  const weeksCount = Math.max(1, Number(exactWeeks.toFixed(1)));
  const weeklyAverage = exactWeeks > 0 ? total / exactWeeks : total;

  const monthlyAverage = monthsCount > 0 ? total / monthsCount : total;

  return {
    total,
    count,
    averagePerTransaction,
    monthlyAverage,
    weeklyAverage,
    dailyAverage,
    monthsCount,
    weeksCount,
    daysCount,
  };
}
