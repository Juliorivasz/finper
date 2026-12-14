import { Debt } from "../types";
import { calculateOverdueInterest, parseLocalDate } from "@/lib/utils";
import {
  addCalendarMonths,
  calculateInstallmentMetrics,
  getCardDisplayTitle,
  resolveInstallmentsPaid,
} from "./debtCalculations";

export type DebtDirection = "payable" | "receivable";

export interface MonthlyDueItem {
  debtId: string;
  title: string;
  entity: string;
  type: DebtDirection;
  /** Fecha estimada de vencimiento de la cuota/deuda (YYYY-MM-DD). */
  dueDateISO: string;
  /** Capital de la cuota convertido a ARS. */
  capitalArs: number;
  /** Interés por mora en ARS (solo si está vencida y tiene TNA). */
  interestArs: number;
  amountArs: number;
  isOverdue: boolean;
  installmentNumber: number | null;
  installmentsTotal: number | null;
}

export interface MonthlyDueBucket {
  monthKey: string; // YYYY-MM
  label: string; // "Dic 26"
  longLabel: string; // "Diciembre 2026"
  items: MonthlyDueItem[];
  totalPayable: number;
  totalReceivable: number;
  overduePayable: number;
  overdueReceivable: number;
}

export interface UndatedDebtItem {
  debtId: string;
  title: string;
  type: DebtDirection;
  amountArs: number;
}

export interface MonthlyDueProjection {
  buckets: MonthlyDueBucket[];
  undated: UndatedDebtItem[];
}

export interface MonthlyDueOptions {
  today: Date;
  typeFilter: "all" | DebtDirection;
  /** Cotización a ARS por unidad de la moneda de la deuda (inyectada para mantener la función pura). */
  getRateToArs: (debt: Debt) => number;
}

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function createBucket(year: number, monthIndex: number): MonthlyDueBucket {
  const name = MONTH_NAMES[monthIndex];
  return {
    monthKey: `${year}-${String(monthIndex + 1).padStart(2, "0")}`,
    label: `${name.slice(0, 3)} ${String(year).slice(2)}`,
    longLabel: `${name} ${year}`,
    items: [],
    totalPayable: 0,
    totalReceivable: 0,
    overduePayable: 0,
    overdueReceivable: 0,
  };
}

/**
 * Entidad que agrupa la deuda en el gráfico: banco/emisor para tarjetas y préstamos,
 * o la descripción para deudas simples.
 */
export function resolveDebtEntity(debt: Debt): string {
  const bank = debt.card_bank?.trim();
  if (bank) return bank;
  const alias = debt.card_alias?.trim();
  if (alias) return alias;
  return debt.description?.trim() || "Sin nombre";
}

/** Saldo pendiente en la moneda original (abonos restan; los cargos ya están en amount). */
function getPendingOriginal(debt: Debt): { paid: number; pending: number } {
  const paid = (debt.debt_payments || [])
    .filter((p) => p.movement_type !== "charge")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  return { paid, pending: Math.max(0, (Number(debt.amount) || 0) - paid) };
}

/**
 * Divide el saldo pendiente de una deuda en vencimientos mensuales (moneda original).
 * La primera cuota absorbe cualquier pago parcial; las siguientes valen una cuota completa.
 */
function splitIntoDueDates(
  debt: Debt,
  paid: number,
  pending: number
): Array<{ date: Date; amount: number; installmentNumber: number | null }> {
  const anchor = parseLocalDate(debt.due_date);
  const total = Math.max(1, Number(debt.installments_total) || 1);

  if (total <= 1) {
    return [{ date: anchor, amount: pending, installmentNumber: null }];
  }

  const paidCount = resolveInstallmentsPaid(debt, paid);
  const metrics = calculateInstallmentMetrics(Number(debt.amount) || 0, total, paidCount);
  const remaining = metrics.remainingInstallments;

  if (remaining <= 0) {
    return [{ date: anchor, amount: pending, installmentNumber: total }];
  }

  const result: Array<{ date: Date; amount: number; installmentNumber: number | null }> = [];
  const firstAmount = Math.max(0, pending - (remaining - 1) * metrics.installmentAmount);

  for (let k = 0; k < remaining; k++) {
    const amount = k === 0 ? firstAmount : Math.min(metrics.installmentAmount, pending);
    if (amount < 0.01) continue;
    result.push({
      date: addCalendarMonths(anchor, k),
      amount,
      installmentNumber: metrics.currentInstallment + k,
    });
  }
  return result;
}

/**
 * Proyecta cuánto vence cada mes, desde el mes actual hasta la última cuota pendiente.
 * - Lo vencido se acumula en el mes actual sumando el interés por mora (TNA).
 * - Las deudas sin fecha de vencimiento se devuelven aparte en `undated`.
 * - Los meses intermedios sin vencimientos se incluyen con total 0 para mantener la escala temporal.
 */
export function buildMonthlyDueProjection(
  debts: Debt[],
  { today, typeFilter, getRateToArs }: MonthlyDueOptions
): MonthlyDueProjection {
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const currentMonthKey = toMonthKey(todayStart);
  const itemsByMonth = new Map<string, MonthlyDueItem[]>();
  const undated: UndatedDebtItem[] = [];

  for (const debt of debts) {
    if (debt.status === "paid") continue;
    if (typeFilter !== "all" && debt.type !== typeFilter) continue;

    const { paid, pending } = getPendingOriginal(debt);
    if (pending < 0.01) continue;

    const rate = Number(getRateToArs(debt)) || 1;
    const title = getCardDisplayTitle(debt);

    if (!debt.due_date) {
      undated.push({ debtId: debt.id, title, type: debt.type, amountArs: pending * rate });
      continue;
    }

    const installmentsTotal = Number(debt.installments_total) > 1 ? Number(debt.installments_total) : null;

    for (const due of splitIntoDueDates(debt, paid, pending)) {
      const dueDateISO = toISODate(due.date);
      const isOverdue = due.date < todayStart;
      const capitalArs = due.amount * rate;
      const interestArs = isOverdue
        ? calculateOverdueInterest(capitalArs, dueDateISO, debt.interest_rate).interestAmount
        : 0;
      const monthKey = isOverdue ? currentMonthKey : toMonthKey(due.date);

      const item: MonthlyDueItem = {
        debtId: debt.id,
        title,
        entity: resolveDebtEntity(debt),
        type: debt.type,
        dueDateISO,
        capitalArs,
        interestArs,
        amountArs: capitalArs + interestArs,
        isOverdue,
        installmentNumber: due.installmentNumber,
        installmentsTotal,
      };

      const list = itemsByMonth.get(monthKey);
      if (list) list.push(item);
      else itemsByMonth.set(monthKey, [item]);
    }
  }

  if (itemsByMonth.size === 0) return { buckets: [], undated };

  const lastKey = [...itemsByMonth.keys()].sort().at(-1)!;
  const [lastYear, lastMonth] = lastKey.split("-").map(Number);

  const buckets: MonthlyDueBucket[] = [];
  let year = todayStart.getFullYear();
  let monthIndex = todayStart.getMonth();

  while (year < lastYear || (year === lastYear && monthIndex <= lastMonth - 1)) {
    const bucket = createBucket(year, monthIndex);
    const items = (itemsByMonth.get(bucket.monthKey) || []).sort((a, b) =>
      a.dueDateISO.localeCompare(b.dueDateISO)
    );
    bucket.items = items;
    for (const item of items) {
      if (item.type === "payable") {
        bucket.totalPayable += item.amountArs;
        if (item.isOverdue) bucket.overduePayable += item.amountArs;
      } else {
        bucket.totalReceivable += item.amountArs;
        if (item.isOverdue) bucket.overdueReceivable += item.amountArs;
      }
    }
    buckets.push(bucket);

    monthIndex++;
    if (monthIndex > 11) {
      monthIndex = 0;
      year++;
    }
  }

  return { buckets, undated };
}

// ---------------------------------------------------------------------------
// Series para el gráfico apilado
// ---------------------------------------------------------------------------

export const MAX_COLORED_ENTITIES = 7;
export const OTHER_ENTITY = "Otras";

export interface MonthlyDueSeries {
  /** Clave de datos en el gráfico (segura para Recharts). */
  dataKey: string;
  type: DebtDirection;
  entity: string;
  /** Índice de color categórico (0..6) o null para "Otras". */
  colorIndex: number | null;
  total: number;
}

export interface MonthlyDueChartData {
  series: MonthlyDueSeries[];
  rows: Array<Record<string, number | string>>;
}

/**
 * Agrupa los vencimientos por entidad (banco / descripción). Las 7 entidades con mayor monto total
 * reciben un color propio; el resto se pliega en "Otras" por dirección (pagar / cobrar).
 * El color se asigna por orden alfabético de entidad dentro del top, de modo que no cambia
 * al reordenarse por montos.
 */
export function buildMonthlyDueChartData(buckets: MonthlyDueBucket[]): MonthlyDueChartData {
  const totals = new Map<string, { type: DebtDirection; entity: string; total: number }>();
  for (const bucket of buckets) {
    for (const item of bucket.items) {
      const key = `${item.type}|${item.entity}`;
      const prev = totals.get(key);
      if (prev) prev.total += item.amountArs;
      else totals.set(key, { type: item.type, entity: item.entity, total: item.amountArs });
    }
  }

  const ranked = [...totals.entries()].sort((a, b) => b[1].total - a[1].total);
  const topKeys = new Set(ranked.slice(0, MAX_COLORED_ENTITIES).map(([key]) => key));
  const topSortedByName = ranked
    .filter(([key]) => topKeys.has(key))
    .sort((a, b) => a[1].entity.localeCompare(b[1].entity, "es"));

  const series: MonthlyDueSeries[] = topSortedByName.map(([, info], index) => ({
    dataKey: `s${index}`,
    type: info.type,
    entity: info.entity,
    colorIndex: index,
    total: info.total,
  }));
  const keyToDataKey = new Map(topSortedByName.map(([key], index) => [key, `s${index}`]));

  for (const type of ["payable", "receivable"] as DebtDirection[]) {
    const rest = ranked.filter(([key, info]) => !topKeys.has(key) && info.type === type);
    if (rest.length > 0) {
      series.push({
        dataKey: `other_${type}`,
        type,
        entity: OTHER_ENTITY,
        colorIndex: null,
        total: rest.reduce((sum, [, info]) => sum + info.total, 0),
      });
    }
  }

  const rows = buckets.map((bucket) => {
    const row: Record<string, number | string> = {
      monthKey: bucket.monthKey,
      label: bucket.label,
    };
    for (const s of series) row[s.dataKey] = 0;
    for (const item of bucket.items) {
      const dataKey =
        keyToDataKey.get(`${item.type}|${item.entity}`) ?? `other_${item.type}`;
      row[dataKey] = (Number(row[dataKey]) || 0) + item.amountArs;
    }
    return row;
  });

  return { series, rows };
}

export interface MonthlyDueKpis {
  currentMonth: { label: string; total: number; overdue: number } | null;
  peakMonth: { label: string; total: number } | null;
  monthlyAverage: number;
  monthsCount: number;
}

/** KPIs del flujo de vencimientos para una dirección (pagar o cobrar). */
export function calculateMonthlyDueKpis(
  buckets: MonthlyDueBucket[],
  direction: DebtDirection
): MonthlyDueKpis {
  if (buckets.length === 0) {
    return { currentMonth: null, peakMonth: null, monthlyAverage: 0, monthsCount: 0 };
  }
  const totalOf = (b: MonthlyDueBucket) =>
    direction === "payable" ? b.totalPayable : b.totalReceivable;
  const overdueOf = (b: MonthlyDueBucket) =>
    direction === "payable" ? b.overduePayable : b.overdueReceivable;

  const first = buckets[0];
  const peak = buckets.reduce((max, b) => (totalOf(b) > totalOf(max) ? b : max), first);
  const sum = buckets.reduce((acc, b) => acc + totalOf(b), 0);

  return {
    currentMonth: { label: first.longLabel, total: totalOf(first), overdue: overdueOf(first) },
    peakMonth: totalOf(peak) > 0 ? { label: peak.longLabel, total: totalOf(peak) } : null,
    monthlyAverage: sum / buckets.length,
    monthsCount: buckets.length,
  };
}
