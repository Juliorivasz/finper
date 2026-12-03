import { Currency, ExchangeRates } from "@/lib/currency/types";
import { parseLocalDate } from "@/lib/utils";
import {
  ASSET_TYPE_CONFIG,
  Investment,
  InvestmentAssetType,
  InvestmentTransaction,
  ProcessedInvestment,
  TnaProjection,
} from "../types";
import { getLiveRateForCurrency } from "./investmentCalculations";

export interface InvestmentPaceMetrics {
  contributedArs: number;
  contributedUsd: number;
  withdrawnArs: number;
  withdrawnUsd: number;
  yieldsArs: number;
  yieldsUsd: number;
  netAccumulatedArs: number;
  netAccumulatedUsd: number;
  monthlyAvgArs: number;
  monthlyAvgUsd: number;
  weeklyAvgArs: number;
  weeklyAvgUsd: number;
  dailyAvgArs: number;
  dailyAvgUsd: number;
  ticketAvgArs: number;
  ticketAvgUsd: number;
  buysCount: number;
  sellsCount: number;
  yieldsCount: number;
  monthsCount: number;
  weeksCount: number;
  daysCount: number;
  avgDaysBetweenBuys: number | null;
  buysPerMonth: number;
  isAccumulating: boolean;
}

export interface PortfolioHistoryPoint {
  dateKey: string;
  label: string;
  investedUsd: number;
  portfolioValueUsd: number;
  investedArs: number;
  portfolioValueArs: number;
  realGainUsd: number;
  nominalGainArs: number;
}

export interface MonthlyCashflowPoint {
  monthKey: string;
  label: string;
  buysArs: number;
  buysUsd: number;
  yieldsArs: number;
  yieldsUsd: number;
  sellsArs: number;
  sellsUsd: number;
  netArs: number;
  netUsd: number;
}

export interface AllocationSlice {
  key: string;
  name: string;
  valueArs: number;
  valueUsd: number;
  pct: number;
  count: number;
}

export interface PortfolioAllocations {
  byAssetType: AllocationSlice[];
  byCurrency: AllocationSlice[];
  byPlatform: AllocationSlice[];
  totalArs: number;
  totalUsd: number;
}

export interface PortfolioTnaItem {
  id: string;
  name: string;
  platform: string | null;
  currency: Currency;
  currentValueNative: number;
  currentValueArs: number;
  currentValueUsd: number;
  projection: TnaProjection;
}

export interface PortfolioTnaSummary {
  items: PortfolioTnaItem[];
  totalPrincipalArs: number;
  totalPrincipalUsd: number;
  weightedAvgTna: number;
  dailyArs: number;
  dailyUsd: number;
  monthlyArs: number;
  monthlyUsd: number;
  annualArs: number;
  annualUsd: number;
  accruedArs: number;
  accruedUsd: number;
}

function toDateKey(dateInput: string | Date): string {
  const d = typeof dateInput === "string" ? parseLocalDate(dateInput) : dateInput;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isTxInRange(
  txDateStr: string,
  dateRange?: { from?: Date; to?: Date }
): boolean {
  if (!dateRange?.from && !dateRange?.to) return true;
  const d = parseLocalDate(txDateStr);
  d.setHours(0, 0, 0, 0);

  if (dateRange.from) {
    const from = new Date(dateRange.from);
    from.setHours(0, 0, 0, 0);
    if (d < from) return false;
  }
  if (dateRange.to) {
    const to = new Date(dateRange.to);
    to.setHours(23, 59, 59, 999);
    if (d > to) return false;
  }
  return true;
}

/**
 * Calcula el ritmo y promedios de ahorro/inversión (Mensual, Semanal, Diario, Ticket y Frecuencia)
 * tanto en ARS como en USD histórico congelado.
 */
export function calculateInvestmentPace(
  investments: Investment[],
  dateRange?: { from?: Date; to?: Date }
): InvestmentPaceMetrics {
  const allTxs: InvestmentTransaction[] = [];
  for (const inv of investments) {
    for (const tx of inv.investment_transactions || []) {
      if (tx.type === "valuation") continue;
      if (isTxInRange(tx.date || tx.created_at, dateRange)) {
        allTxs.push(tx);
      }
    }
  }

  let contributedArs = 0;
  let contributedUsd = 0;
  let withdrawnArs = 0;
  let withdrawnUsd = 0;
  let yieldsArs = 0;
  let yieldsUsd = 0;
  let buysCount = 0;
  let sellsCount = 0;
  let yieldsCount = 0;

  const buyTimestamps: number[] = [];

  for (const tx of allTxs) {
    const ars = Number(tx.amount_ars) || Number(tx.amount) * (Number(tx.exchange_rate) || 1);
    const usd = Number(tx.amount_usd) || 0;

    if (tx.type === "buy") {
      contributedArs += ars;
      contributedUsd += usd;
      buysCount++;
      buyTimestamps.push(parseLocalDate(tx.date || tx.created_at).getTime());
    } else if (tx.type === "sell") {
      withdrawnArs += ars;
      withdrawnUsd += usd;
      sellsCount++;
    } else if (tx.type === "yield") {
      yieldsArs += ars;
      yieldsUsd += usd;
      yieldsCount++;
    }
  }

  const netAccumulatedArs = contributedArs + yieldsArs - withdrawnArs;
  const netAccumulatedUsd = contributedUsd + yieldsUsd - withdrawnUsd;

  // Cálculo del divisor temporal consistente con gastos/ingresos
  let diffDays = 1;
  let monthsCount = 1;

  if (dateRange?.from && dateRange?.to) {
    const from = new Date(dateRange.from);
    const to = new Date(dateRange.to);
    const diffTime = Math.abs(to.getTime() - from.getTime());
    diffDays = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1);

    const isFullMonths = from.getDate() === 1;
    if (isFullMonths && diffDays >= 28) {
      const yearDiff = to.getFullYear() - from.getFullYear();
      const monthDiff = to.getMonth() - from.getMonth();
      monthsCount = Math.max(1, yearDiff * 12 + monthDiff + 1);
    } else {
      monthsCount = Math.max(1, Number((diffDays / 30.4375).toFixed(1)));
    }
  } else if (allTxs.length > 0) {
    const timestamps = allTxs.map((t) => parseLocalDate(t.date || t.created_at).getTime());
    const minTime = Math.min(...timestamps);
    const nowTime = Date.now();
    const maxTime = Math.max(nowTime, Math.max(...timestamps));
    diffDays = Math.max(1, Math.round((maxTime - minTime) / (1000 * 60 * 60 * 24)) + 1);
    monthsCount = Math.max(1, Number((diffDays / 30.4375).toFixed(1)));
  }

  const exactWeeks = diffDays / 7;
  const weeksCount = Math.max(1, Number(exactWeeks.toFixed(1)));

  const monthlyAvgArs = contributedArs / monthsCount;
  const monthlyAvgUsd = contributedUsd / monthsCount;
  const weeklyAvgArs = exactWeeks > 0 ? contributedArs / exactWeeks : contributedArs;
  const weeklyAvgUsd = exactWeeks > 0 ? contributedUsd / exactWeeks : contributedUsd;
  const dailyAvgArs = contributedArs / diffDays;
  const dailyAvgUsd = contributedUsd / diffDays;
  const ticketAvgArs = buysCount > 0 ? contributedArs / buysCount : 0;
  const ticketAvgUsd = buysCount > 0 ? contributedUsd / buysCount : 0;

  let avgDaysBetweenBuys: number | null = null;
  if (buyTimestamps.length >= 2) {
    buyTimestamps.sort((a, b) => a - b);
    const totalSpanDays =
      (buyTimestamps[buyTimestamps.length - 1] - buyTimestamps[0]) / (1000 * 60 * 60 * 24);
    avgDaysBetweenBuys = Math.max(1, Math.round(totalSpanDays / (buyTimestamps.length - 1)));
  } else if (buyTimestamps.length === 1) {
    avgDaysBetweenBuys = diffDays;
  }

  const buysPerMonth = Number((buysCount / monthsCount).toFixed(1));

  return {
    contributedArs,
    contributedUsd,
    withdrawnArs,
    withdrawnUsd,
    yieldsArs,
    yieldsUsd,
    netAccumulatedArs,
    netAccumulatedUsd,
    monthlyAvgArs,
    monthlyAvgUsd,
    weeklyAvgArs,
    weeklyAvgUsd,
    dailyAvgArs,
    dailyAvgUsd,
    ticketAvgArs,
    ticketAvgUsd,
    buysCount,
    sellsCount,
    yieldsCount,
    monthsCount,
    weeksCount,
    daysCount: diffDays,
    avgDaysBetweenBuys,
    buysPerMonth,
    isAccumulating: netAccumulatedArs >= 0,
  };
}

interface PositionReplayState {
  currency: Currency;
  currentNative: number;
  investedArs: number;
  investedUsd: number;
  lastExchangeRate: number;
  lastUsdRefRate: number;
}

/**
 * Reconstruye la curva histórica acumulada de Capital Aportado vs Valor de Cartera
 * en USD Real (poder adquisitivo) y en ARS Nominal a partir de todas las transacciones.
 */
export function buildPortfolioHistorySeries(
  investments: Investment[],
  processedCurrent: ProcessedInvestment[],
  rates: ExchangeRates,
  dateRange?: { from?: Date; to?: Date }
): PortfolioHistoryPoint[] {
  if (!investments || investments.length === 0) return [];

  interface ReplayEvent {
    dateKey: string;
    createdAtMs: number;
    investmentId: string;
    currency: Currency;
    tx: InvestmentTransaction;
  }

  const events: ReplayEvent[] = [];
  for (const inv of investments) {
    const currency = (inv.currency as Currency) || "ARS";
    for (const tx of inv.investment_transactions || []) {
      events.push({
        dateKey: toDateKey(tx.date || tx.created_at),
        createdAtMs: new Date(tx.created_at || tx.date).getTime(),
        investmentId: inv.id,
        currency,
        tx,
      });
    }
  }

  if (events.length === 0) return [];

  events.sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    return a.createdAtMs - b.createdAtMs;
  });

  const blueFallback = rates.blue > 0 ? rates.blue : 1350;
  const states = new Map<string, PositionReplayState>();

  const computeTotalsFromState = (useLiveRates = false) => {
    let investedArs = 0;
    let investedUsd = 0;
    let valueArs = 0;
    let valueUsd = 0;

    for (const st of states.values()) {
      if (st.currentNative <= 0.005 && st.investedArs <= 0.005) continue;
      investedArs += st.investedArs;
      investedUsd += st.investedUsd;

      const usdRef = useLiveRates ? blueFallback : st.lastUsdRefRate || blueFallback;
      const fxRate = useLiveRates
        ? getLiveRateForCurrency(st.currency, rates)
        : st.currency === "ARS"
        ? 1
        : st.lastExchangeRate || usdRef;

      if (st.currency === "ARS") {
        valueArs += st.currentNative;
        valueUsd += usdRef > 0 ? st.currentNative / usdRef : 0;
      } else {
        valueUsd += st.currentNative;
        valueArs += st.currentNative * fxRate;
      }
    }

    return {
      investedArs: Number(investedArs.toFixed(2)),
      investedUsd: Number(investedUsd.toFixed(2)),
      portfolioValueArs: Number(valueArs.toFixed(2)),
      portfolioValueUsd: Number(valueUsd.toFixed(2)),
      realGainUsd: Number((valueUsd - investedUsd).toFixed(2)),
      nominalGainArs: Number((valueArs - investedArs).toFixed(2)),
    };
  };

  // Agrupamos eventos por dateKey
  const byDate = new Map<string, ReplayEvent[]>();
  for (const ev of events) {
    const list = byDate.get(ev.dateKey) || [];
    list.push(ev);
    byDate.set(ev.dateKey, list);
  }

  const sortedDateKeys = Array.from(byDate.keys()).sort();
  const fromKey = dateRange?.from ? toDateKey(dateRange.from) : null;
  const toKey = dateRange?.to ? toDateKey(dateRange.to) : null;
  const todayKey = toDateKey(new Date());

  const points: PortfolioHistoryPoint[] = [];
  let addedPreRangeAnchor = false;

  const formatLabel = (dk: string, isToday = false) => {
    if (isToday) return "Hoy";
    const d = parseLocalDate(dk);
    return d.toLocaleDateString("es-AR", { day: "2-digit", month: "short" });
  };

  for (const dk of sortedDateKeys) {
    // Si estamos entrando al rango y había saldo acumulado previo, insertamos punto de arranque
    if (fromKey && !addedPreRangeAnchor && dk >= fromKey) {
      if (states.size > 0 && dk > fromKey) {
        const snap = computeTotalsFromState(false);
        if (snap.portfolioValueUsd > 0 || snap.investedUsd > 0) {
          points.push({
            dateKey: fromKey,
            label: formatLabel(fromKey),
            ...snap,
          });
        }
      }
      addedPreRangeAnchor = true;
    }

    const dayEvents = byDate.get(dk) || [];
    for (const ev of dayEvents) {
      const tx = ev.tx;
      const st = states.get(ev.investmentId) || {
        currency: ev.currency,
        currentNative: 0,
        investedArs: 0,
        investedUsd: 0,
        lastExchangeRate: Number(tx.exchange_rate) || 1,
        lastUsdRefRate: Number(tx.usd_reference_rate) || blueFallback,
      };

      const amt = Number(tx.amount) || 0;
      const amtArs = Number(tx.amount_ars) || amt * (Number(tx.exchange_rate) || 1);
      const amtUsd = Number(tx.amount_usd) || 0;

      if (Number(tx.exchange_rate) > 0) st.lastExchangeRate = Number(tx.exchange_rate);
      if (Number(tx.usd_reference_rate) > 0) st.lastUsdRefRate = Number(tx.usd_reference_rate);

      if (tx.type === "buy") {
        st.currentNative += amt;
        st.investedArs += amtArs;
        st.investedUsd += amtUsd;
      } else if (tx.type === "sell") {
        const sellRatio = st.currentNative > 0 ? Math.min(1, amt / st.currentNative) : 1;
        st.currentNative = Math.max(0, st.currentNative - amt);
        if (st.currentNative < 0.01) {
          st.currentNative = 0;
          st.investedArs = 0;
          st.investedUsd = 0;
        } else {
          st.investedArs = Math.max(0, st.investedArs * (1 - sellRatio));
          st.investedUsd = Math.max(0, st.investedUsd * (1 - sellRatio));
        }
      } else if (tx.type === "yield") {
        if (!tx.affects_balance) {
          st.currentNative += amt;
        }
      } else if (tx.type === "valuation") {
        st.currentNative = amt;
      }

      states.set(ev.investmentId, st);
    }

    if (fromKey && dk < fromKey) continue;
    if (toKey && dk > toKey) continue;

    const snap = computeTotalsFromState(dk === todayKey);
    points.push({
      dateKey: dk,
      label: formatLabel(dk, dk === todayKey),
      ...snap,
    });
  }

  // Punto "Hoy" con valuación viva exacta (si "Hoy" entra dentro del rango seleccionado)
  const includeToday = (!fromKey || todayKey >= fromKey) && (!toKey || todayKey <= toKey);
  if (includeToday && processedCurrent.length > 0) {
    const active = processedCurrent.filter((i) => i.status === "active" && i.current_value > 0);
    const livePortfolioArs = Number(
      active.reduce((acc, i) => acc + i.currentValueArs, 0).toFixed(2)
    );
    const livePortfolioUsd = Number(
      active.reduce((acc, i) => acc + i.currentValueUsd, 0).toFixed(2)
    );
    const liveInvestedArs = Number(
      active.reduce((acc, i) => acc + (Number(i.invested_amount_ars) || 0), 0).toFixed(2)
    );
    const liveInvestedUsd = Number(
      active.reduce((acc, i) => acc + (Number(i.invested_amount_usd) || 0), 0).toFixed(2)
    );

    const todayPoint: PortfolioHistoryPoint = {
      dateKey: todayKey,
      label: "Hoy",
      investedArs: liveInvestedArs,
      investedUsd: liveInvestedUsd,
      portfolioValueArs: livePortfolioArs,
      portfolioValueUsd: livePortfolioUsd,
      realGainUsd: Number((livePortfolioUsd - liveInvestedUsd).toFixed(2)),
      nominalGainArs: Number((livePortfolioArs - liveInvestedArs).toFixed(2)),
    };

    const lastIdx = points.length - 1;
    if (lastIdx >= 0 && points[lastIdx].dateKey === todayKey) {
      points[lastIdx] = todayPoint;
    } else {
      points.push(todayPoint);
    }
  }

  return points;
}

/**
 * Agrupa flujos mensuales de Aportes, Rendimientos y Rescates en ARS y USD.
 */
export function buildMonthlyInvestmentFlows(
  investments: Investment[],
  dateRange?: { from?: Date; to?: Date }
): MonthlyCashflowPoint[] {
  const buckets = new Map<string, MonthlyCashflowPoint>();

  for (const inv of investments) {
    for (const tx of inv.investment_transactions || []) {
      if (tx.type === "valuation") continue;
      const txDateStr = tx.date || tx.created_at;
      if (!isTxInRange(txDateStr, dateRange)) continue;

      const d = parseLocalDate(txDateStr);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("es-AR", { month: "short", year: "2-digit" });

      const existing = buckets.get(monthKey) || {
        monthKey,
        label,
        buysArs: 0,
        buysUsd: 0,
        yieldsArs: 0,
        yieldsUsd: 0,
        sellsArs: 0,
        sellsUsd: 0,
        netArs: 0,
        netUsd: 0,
      };

      const ars = Number(tx.amount_ars) || Number(tx.amount) * (Number(tx.exchange_rate) || 1);
      const usd = Number(tx.amount_usd) || 0;

      if (tx.type === "buy") {
        existing.buysArs += ars;
        existing.buysUsd += usd;
      } else if (tx.type === "yield") {
        existing.yieldsArs += ars;
        existing.yieldsUsd += usd;
      } else if (tx.type === "sell") {
        existing.sellsArs += ars;
        existing.sellsUsd += usd;
      }

      existing.netArs = existing.buysArs + existing.yieldsArs - existing.sellsArs;
      existing.netUsd = existing.buysUsd + existing.yieldsUsd - existing.sellsUsd;

      buckets.set(monthKey, existing);
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      ...m,
      buysArs: Number(m.buysArs.toFixed(2)),
      buysUsd: Number(m.buysUsd.toFixed(2)),
      yieldsArs: Number(m.yieldsArs.toFixed(2)),
      yieldsUsd: Number(m.yieldsUsd.toFixed(2)),
      sellsArs: Number(m.sellsArs.toFixed(2)),
      sellsUsd: Number(m.sellsUsd.toFixed(2)),
      netArs: Number(m.netArs.toFixed(2)),
      netUsd: Number(m.netUsd.toFixed(2)),
    }));
}

/**
 * Construye las distribuciones de cartera activa por Tipo de Activo, Moneda y Plataforma.
 */
export function buildPortfolioAllocations(
  processed: ProcessedInvestment[]
): PortfolioAllocations {
  const active = processed.filter((i) => i.status === "active" && i.current_value > 0);
  const totalArs = active.reduce((acc, i) => acc + i.currentValueArs, 0);
  const totalUsd = active.reduce((acc, i) => acc + i.currentValueUsd, 0);

  const groupBy = (
    keySelector: (inv: ProcessedInvestment) => { key: string; name: string }
  ): AllocationSlice[] => {
    const map = new Map<string, { key: string; name: string; valueArs: number; valueUsd: number; count: number }>();

    for (const inv of active) {
      const { key, name } = keySelector(inv);
      const prev = map.get(key) || { key, name, valueArs: 0, valueUsd: 0, count: 0 };
      prev.valueArs += inv.currentValueArs;
      prev.valueUsd += inv.currentValueUsd;
      prev.count += 1;
      map.set(key, prev);
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        valueArs: Number(item.valueArs.toFixed(2)),
        valueUsd: Number(item.valueUsd.toFixed(2)),
        pct: totalArs > 0 ? Number(((item.valueArs / totalArs) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.valueArs - a.valueArs);
  };

  const byAssetType = groupBy((inv) => {
    const type = inv.asset_type as InvestmentAssetType;
    return {
      key: type,
      name: ASSET_TYPE_CONFIG[type]?.shortLabel || "Otro",
    };
  });

  const byCurrency = groupBy((inv) => {
    const curr = (inv.currency as Currency) || "ARS";
    const labels: Record<Currency, string> = {
      ARS: "Pesos (ARS)",
      USD: "Dólares (USD)",
      USDT: "Tether (USDT)",
      USDC: "USD Coin (USDC)",
    };
    return { key: curr, name: labels[curr] || curr };
  });

  const byPlatform = groupBy((inv) => {
    const name = inv.platform?.trim() || "Sin plataforma";
    return { key: name.toLowerCase(), name };
  });

  return {
    byAssetType,
    byCurrency,
    byPlatform,
    totalArs: Number(totalArs.toFixed(2)),
    totalUsd: Number(totalUsd.toFixed(2)),
  };
}

/**
 * Consolida la proyección de rendimiento pasivo por TNA de todas las posiciones activas con tasa.
 */
export function calculatePortfolioTnaSummary(
  processed: ProcessedInvestment[]
): PortfolioTnaSummary {
  const items: PortfolioTnaItem[] = [];
  let totalPrincipalArs = 0;
  let totalPrincipalUsd = 0;
  let weightedTnaAccumulator = 0;
  let dailyArs = 0;
  let dailyUsd = 0;
  let monthlyArs = 0;
  let monthlyUsd = 0;
  let annualArs = 0;
  let annualUsd = 0;
  let accruedArs = 0;
  let accruedUsd = 0;

  for (const inv of processed) {
    if (!inv.tnaProjection) continue;
    const proj = inv.tnaProjection;

    items.push({
      id: inv.id,
      name: inv.name,
      platform: inv.platform || null,
      currency: (inv.currency as Currency) || "ARS",
      currentValueNative: Number(inv.current_value) || 0,
      currentValueArs: inv.currentValueArs,
      currentValueUsd: inv.currentValueUsd,
      projection: proj,
    });

    totalPrincipalArs += inv.currentValueArs;
    totalPrincipalUsd += inv.currentValueUsd;
    weightedTnaAccumulator += inv.currentValueArs * proj.tna;

    dailyArs += proj.dailyYieldArs;
    dailyUsd += proj.dailyYieldUsd;
    monthlyArs += proj.monthlyYieldArs;
    monthlyUsd += proj.monthlyYieldUsd;
    annualArs += proj.annualYieldArs;
    annualUsd += proj.annualYieldUsd;
    accruedArs += proj.accruedEstimatedArs;
    accruedUsd += proj.accruedEstimatedUsd;
  }

  items.sort((a, b) => b.projection.monthlyYieldArs - a.projection.monthlyYieldArs);

  return {
    items,
    totalPrincipalArs: Number(totalPrincipalArs.toFixed(2)),
    totalPrincipalUsd: Number(totalPrincipalUsd.toFixed(2)),
    weightedAvgTna:
      totalPrincipalArs > 0
        ? Number((weightedTnaAccumulator / totalPrincipalArs).toFixed(1))
        : 0,
    dailyArs: Number(dailyArs.toFixed(2)),
    dailyUsd: Number(dailyUsd.toFixed(2)),
    monthlyArs: Number(monthlyArs.toFixed(2)),
    monthlyUsd: Number(monthlyUsd.toFixed(2)),
    annualArs: Number(annualArs.toFixed(2)),
    annualUsd: Number(annualUsd.toFixed(2)),
    accruedArs: Number(accruedArs.toFixed(2)),
    accruedUsd: Number(accruedUsd.toFixed(2)),
  };
}
