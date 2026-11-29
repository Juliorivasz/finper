import { Income } from "../types";
import { parseLocalDate } from "@/lib/utils";

export interface IncomeAverageMetrics {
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
 * Calcula métricas de promedios (mensual, semanal, diario y por cobro)
 * para un conjunto de ingresos dentro de un rango de fechas.
 */
export function calculateIncomeAverages(
  incomes: Income[],
  dateRange?: { from?: Date; to?: Date }
): IncomeAverageMetrics {
  if (!incomes || incomes.length === 0) {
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

  // Suma total homogénea (en ARS contravalor o amount)
  const total = incomes.reduce((acc, inc) => {
    const val = inc.amount_ars !== undefined && inc.amount_ars !== null
      ? Number(inc.amount_ars)
      : Number(inc.amount) * (Number(inc.exchange_rate) || 1);
    return acc + (val || 0);
  }, 0);

  const count = incomes.length;
  const averagePerTransaction = count > 0 ? total / count : 0;

  let diffDays = 1;
  let monthsCount = 1;

  if (dateRange?.from && dateRange?.to) {
    const from = new Date(dateRange.from);
    const to = new Date(dateRange.to);
    
    // Diferencia en días del periodo seleccionado
    const diffTime = Math.abs(to.getTime() - from.getTime());
    diffDays = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1);

    // Si coincide con meses de calendario completos (ej: día 1 al último día del mes)
    const startDay = from.getDate();
    const isFullMonths = startDay === 1;

    if (isFullMonths && diffDays >= 28) {
      const yearDiff = to.getFullYear() - from.getFullYear();
      const monthDiff = to.getMonth() - from.getMonth();
      const calculatedMonths = yearDiff * 12 + monthDiff + 1;
      monthsCount = Math.max(1, calculatedMonths);
    } else {
      // Proporción basada en el promedio de días por mes (30.44 días)
      const calculatedMonths = Number((diffDays / 30.4375).toFixed(1));
      monthsCount = Math.max(1, calculatedMonths);
    }
  } else if (incomes.length > 1) {
    // Si no hay rango explícito, calcular el span entre el primer y último ingreso
    const timestamps = incomes.map((i) => parseLocalDate(i.date).getTime());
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
