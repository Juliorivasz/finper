import { Currency, ExchangeRates } from "@/lib/currency/types";
import { IpcMonthEntry } from "@/lib/currency/inflationService";
import { parseLocalDate } from "@/lib/utils";
import {
  Investment,
  ProcessedInvestment,
  ProcessedSavingsGoal,
  SavingsGoal,
} from "../types";
import { getLiveRateForCurrency } from "./investmentCalculations";
import {
  InvestmentPaceMetrics,
  PortfolioHistoryPoint,
} from "./investmentAnalytics";

export interface InflationBenchmarkSummary {
  hasIpcData: boolean;
  latestMonthLabel: string;
  latestMonthlyPct: number;
  interannualPct: number;
  currentPortfolioArs: number;
  historicalInvestedArs: number;
  inflationAdjustedRequiredArs: number;
  impliedInflationPct: number;
  realGainVsIpcArs: number;
  realGainVsIpcPct: number;
  beatsInflation: boolean;
  usesRecentEstimate: boolean;
}

export interface PortfolioHistoryWithIpcPoint extends PortfolioHistoryPoint {
  ipcAdjustedArs: number;
}

export interface MaturityAlertItem {
  investment: ProcessedInvestment;
  maturityDateStr: string;
  daysUntilMaturity: number;
  isExpired: boolean;
  estimatedMaturityYieldNative: number;
}

function getDaysInMonth(year: number, monthZeroBased: number): number {
  return new Date(year, monthZeroBased + 1, 0).getDate();
}

function buildMonthKey(year: number, monthZeroBased: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, "0")}`;
}

/**
 * Calcula el factor compuesto de inflación IPC entre dos fechas (`fromDate` → `toDate`).
 * Ej.: un factor de 1.15 significa +15% de inflación acumulada en ese tramo.
 * Si `toDate` supera el último mes publicado por el INDEC, proyecta suavemente usando
 * el promedio de los últimos 3 meses publicados para no subestimar meses recientes.
 */
export function calculateCompoundInflationFactor(
  ipcMap: Map<string, number>,
  fallbackMonthlyPct: number,
  fromDate: Date,
  toDate: Date
): { factor: number; usedEstimate: boolean } {
  if (toDate.getTime() <= fromDate.getTime()) {
    return { factor: 1, usedEstimate: false };
  }

  let factor = 1;
  let usedEstimate = false;

  const startY = fromDate.getFullYear();
  const startM = fromDate.getMonth();
  const endY = toDate.getFullYear();
  const endM = toDate.getMonth();

  const getRateForMonth = (y: number, m: number): number => {
    const key = buildMonthKey(y, m);
    const exact = ipcMap.get(key);
    if (exact !== undefined) return exact;
    usedEstimate = true;
    return fallbackMonthlyPct;
  };

  // Caso 1: Mismo mes calendario (prorrateo diario compuesto)
  if (startY === endY && startM === endM) {
    const dim = getDaysInMonth(startY, startM);
    const days = Math.max(0, toDate.getDate() - fromDate.getDate());
    const monthlyRate = getRateForMonth(startY, startM) / 100;
    factor = Math.pow(1 + monthlyRate, days / dim);
    return { factor, usedEstimate };
  }

  // Caso 2: Múltiples meses
  // 2a. Fracción restante del mes inicial
  const startDim = getDaysInMonth(startY, startM);
  const startRemainingDays = Math.max(0, startDim - fromDate.getDate());
  if (startRemainingDays > 0) {
    const r = getRateForMonth(startY, startM) / 100;
    factor *= Math.pow(1 + r, startRemainingDays / startDim);
  }

  // 2b. Meses intermedios completos
  let curY = startY;
  let curM = startM + 1;
  if (curM > 11) {
    curM = 0;
    curY += 1;
  }

  while (curY < endY || (curY === endY && curM < endM)) {
    const r = getRateForMonth(curY, curM) / 100;
    factor *= 1 + r;
    curM += 1;
    if (curM > 11) {
      curM = 0;
      curY += 1;
    }
  }

  // 2c. Fracción transcurrida del mes final
  const endDim = getDaysInMonth(endY, endM);
  const endElapsedDays = Math.max(0, toDate.getDate());
  if (endElapsedDays > 0) {
    const r = getRateForMonth(endY, endM) / 100;
    factor *= Math.pow(1 + r, endElapsedDays / endDim);
  }

  return { factor, usedEstimate };
}

function prepareIpcLookup(ipcSeries: IpcMonthEntry[]) {
  const ipcMap = new Map<string, number>();
  for (const item of ipcSeries) {
    ipcMap.set(item.monthKey, item.valor);
  }

  const latest = ipcSeries.length > 0 ? ipcSeries[ipcSeries.length - 1] : null;
  const last3 = ipcSeries.slice(-3);
  const fallbackMonthlyPct =
    last3.length > 0
      ? Number((last3.reduce((s, e) => s + e.valor, 0) / last3.length).toFixed(2))
      : 0;

  const last12 = ipcSeries.slice(-12);
  let interannualFactor = 1;
  for (const item of last12) {
    interannualFactor *= 1 + item.valor / 100;
  }
  const interannualPct = Number(((interannualFactor - 1) * 100).toFixed(1));

  let latestMonthLabel = "";
  if (latest) {
    const d = parseLocalDate(latest.fecha);
    latestMonthLabel = d.toLocaleDateString("es-AR", {
      month: "short",
      year: "numeric",
    });
  }

  return {
    ipcMap,
    latest,
    latestMonthLabel,
    fallbackMonthlyPct,
    interannualPct,
  };
}

/**
 * Compara la cartera actual en ARS contra el capital histórico ajustado por
 * inflación acumulada IPC (INDEC) desde la fecha exacta de cada aporte.
 */
export function calculateInflationBenchmark(
  investments: Investment[],
  processedCurrent: ProcessedInvestment[],
  ipcSeries: IpcMonthEntry[]
): InflationBenchmarkSummary {
  const active = processedCurrent.filter((i) => i.status === "active" && i.current_value > 0);
  const currentPortfolioArs = Number(
    active.reduce((sum, i) => sum + i.currentValueArs, 0).toFixed(2)
  );
  const historicalInvestedArs = Number(
    active.reduce((sum, i) => sum + (Number(i.invested_amount_ars) || 0), 0).toFixed(2)
  );

  if (!ipcSeries || ipcSeries.length === 0) {
    return {
      hasIpcData: false,
      latestMonthLabel: "",
      latestMonthlyPct: 0,
      interannualPct: 0,
      currentPortfolioArs,
      historicalInvestedArs,
      inflationAdjustedRequiredArs: historicalInvestedArs,
      impliedInflationPct: 0,
      realGainVsIpcArs: currentPortfolioArs - historicalInvestedArs,
      realGainVsIpcPct:
        historicalInvestedArs > 0
          ? Number((((currentPortfolioArs - historicalInvestedArs) / historicalInvestedArs) * 100).toFixed(1))
          : 0,
      beatsInflation: currentPortfolioArs >= historicalInvestedArs,
      usesRecentEstimate: false,
    };
  }

  const { ipcMap, latest, latestMonthLabel, fallbackMonthlyPct, interannualPct } =
    prepareIpcLookup(ipcSeries);
  const today = new Date();
  let usesRecentEstimate = false;
  let totalInflationAdjustedArs = 0;

  const activeIds = new Set(active.map((i) => i.id));

  for (const inv of investments) {
    if (!activeIds.has(inv.id)) continue;

    const sortedTxs = [...(inv.investment_transactions || [])].sort(
      (a, b) =>
        parseLocalDate(a.date || a.created_at).getTime() -
        parseLocalDate(b.date || b.created_at).getTime()
    );

    // Seguimos el capital aportado en lotes para descontar proporcionalmente en retiros
    let runningNative = 0;
    const lots: Array<{ date: Date; amountArs: number }> = [];

    for (const tx of sortedTxs) {
      const txDate = parseLocalDate(tx.date || tx.created_at);
      const amt = Number(tx.amount) || 0;
      const amtArs =
        Number(tx.amount_ars) || amt * (Number(tx.exchange_rate) || 1);

      if (tx.type === "buy") {
        runningNative += amt;
        lots.push({ date: txDate, amountArs: amtArs });
      } else if (tx.type === "sell") {
        const ratio = runningNative > 0 ? Math.min(1, amt / runningNative) : 1;
        runningNative = Math.max(0, runningNative - amt);
        for (const lot of lots) {
          lot.amountArs = Math.max(0, lot.amountArs * (1 - ratio));
        }
      } else if (tx.type === "yield" && !tx.affects_balance) {
        runningNative += amt;
      } else if (tx.type === "valuation") {
        runningNative = amt;
      }
    }

    // Fallback si una posición no tuviera transacciones registradas
    if (lots.length === 0 && Number(inv.invested_amount_ars) > 0) {
      lots.push({
        date: parseLocalDate(inv.created_at),
        amountArs: Number(inv.invested_amount_ars),
      });
    }

    for (const lot of lots) {
      if (lot.amountArs <= 0.01) continue;
      const { factor, usedEstimate } = calculateCompoundInflationFactor(
        ipcMap,
        fallbackMonthlyPct,
        lot.date,
        today
      );
      if (usedEstimate) usesRecentEstimate = true;
      totalInflationAdjustedArs += lot.amountArs * factor;
    }
  }

  const inflationAdjustedRequiredArs = Number(totalInflationAdjustedArs.toFixed(2));
  const impliedInflationPct =
    historicalInvestedArs > 0
      ? Number(
          (
            ((inflationAdjustedRequiredArs - historicalInvestedArs) /
              historicalInvestedArs) *
            100
          ).toFixed(1)
        )
      : 0;

  const realGainVsIpcArs = Number(
    (currentPortfolioArs - inflationAdjustedRequiredArs).toFixed(2)
  );
  const realGainVsIpcPct =
    inflationAdjustedRequiredArs > 0
      ? Number(((realGainVsIpcArs / inflationAdjustedRequiredArs) * 100).toFixed(1))
      : 0;

  return {
    hasIpcData: true,
    latestMonthLabel,
    latestMonthlyPct: latest?.valor ?? 0,
    interannualPct,
    currentPortfolioArs,
    historicalInvestedArs,
    inflationAdjustedRequiredArs,
    impliedInflationPct,
    realGainVsIpcArs,
    realGainVsIpcPct,
    beatsInflation: realGainVsIpcArs >= 0,
    usesRecentEstimate,
  };
}

/**
 * Agrega a cada punto de la serie histórica la línea de "Empate Inflación (IPC)" en ARS
 * para visualizar directamente si la cartera superó al IPC a lo largo del tiempo.
 */
export function enrichHistoryWithIpc(
  points: PortfolioHistoryPoint[],
  investments: Investment[],
  ipcSeries: IpcMonthEntry[]
): PortfolioHistoryWithIpcPoint[] {
  if (!points || points.length === 0) return [];
  if (!ipcSeries || ipcSeries.length === 0) {
    return points.map((p) => ({ ...p, ipcAdjustedArs: p.investedArs }));
  }

  const { ipcMap, fallbackMonthlyPct } = prepareIpcLookup(ipcSeries);

  // Recopilamos todos los flujos ordenados para calcular lotes hasta cada fecha del gráfico
  const allTxs = investments
    .flatMap((inv) =>
      (inv.investment_transactions || []).map((tx) => ({
        invId: inv.id,
        dateKey: (tx.date || tx.created_at).slice(0, 10),
        date: parseLocalDate(tx.date || tx.created_at),
        tx,
      }))
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  return points.map((pt) => {
    const pointDate = parseLocalDate(pt.dateKey);
    const perInv = new Map<
      string,
      { runningNative: number; lots: Array<{ date: Date; amountArs: number }> }
    >();

    for (const item of allTxs) {
      if (item.dateKey > pt.dateKey) break;
      const st = perInv.get(item.invId) || { runningNative: 0, lots: [] };
      const amt = Number(item.tx.amount) || 0;
      const amtArs =
        Number(item.tx.amount_ars) || amt * (Number(item.tx.exchange_rate) || 1);

      if (item.tx.type === "buy") {
        st.runningNative += amt;
        st.lots.push({ date: item.date, amountArs: amtArs });
      } else if (item.tx.type === "sell") {
        const ratio = st.runningNative > 0 ? Math.min(1, amt / st.runningNative) : 1;
        st.runningNative = Math.max(0, st.runningNative - amt);
        if (st.runningNative < 0.01) {
          st.runningNative = 0;
          st.lots = [];
        } else {
          for (const lot of st.lots) {
            lot.amountArs = Math.max(0, lot.amountArs * (1 - ratio));
          }
        }
      } else if (item.tx.type === "yield" && !item.tx.affects_balance) {
        st.runningNative += amt;
      } else if (item.tx.type === "valuation") {
        st.runningNative = amt;
      }

      perInv.set(item.invId, st);
    }

    let adjustedArs = 0;
    for (const st of perInv.values()) {
      for (const lot of st.lots) {
        if (lot.amountArs <= 0.01) continue;
        const { factor } = calculateCompoundInflationFactor(
          ipcMap,
          fallbackMonthlyPct,
          lot.date,
          pointDate
        );
        adjustedArs += lot.amountArs * factor;
      }
    }

    return {
      ...pt,
      ipcAdjustedArs: Number(adjustedArs.toFixed(2)),
    };
  });
}

/**
 * Convierte un monto en ARS hacia cualquier divisa objetivo usando tasas en vivo.
 */
function convertArsToTargetCurrency(
  amountArs: number,
  targetCurrency: Currency,
  rates: ExchangeRates
): number {
  if (targetCurrency === "ARS") return Number(amountArs.toFixed(2));
  const rate = getLiveRateForCurrency(targetCurrency, rates);
  return rate > 0 ? Number((amountArs / rate).toFixed(2)) : 0;
}

/**
 * Enriquece las Metas de Ahorro con progreso en tiempo real, monto restante,
 * ahorro mensual necesario y estimación de cumplimiento según el ritmo actual.
 */
export function processSavingsGoals(
  goals: SavingsGoal[],
  processedInvestments: ProcessedInvestment[],
  rates: ExchangeRates,
  paceMetrics?: InvestmentPaceMetrics
): ProcessedSavingsGoal[] {
  const activeInv = processedInvestments.filter(
    (i) => i.status === "active" && i.current_value > 0
  );

  const totalPortfolioArs = activeInv.reduce((sum, i) => sum + i.currentValueArs, 0);
  const totalSavingsArs = activeInv
    .filter((i) => i.category === "savings" || i.asset_type === "savings_account")
    .reduce((sum, i) => sum + i.currentValueArs, 0);

  const invMap = new Map(processedInvestments.map((i) => [i.id, i]));
  const today = new Date();

  return goals.map((goal) => {
    const goalCurr = (goal.currency as Currency) || "USD";
    const target = Number(goal.target_amount) || 0;
    let currentNative = 0;
    let linkedInvestmentName: string | null = null;

    if (goal.tracking_mode === "manual") {
      currentNative = Number(goal.manual_amount) || 0;
    } else if (goal.tracking_mode === "all_savings") {
      currentNative = convertArsToTargetCurrency(totalSavingsArs, goalCurr, rates);
    } else if (goal.tracking_mode === "all_portfolio") {
      currentNative = convertArsToTargetCurrency(totalPortfolioArs, goalCurr, rates);
    } else if (goal.tracking_mode === "investment" && goal.linked_investment_id) {
      const linked = invMap.get(goal.linked_investment_id);
      if (linked) {
        linkedInvestmentName = linked.name;
        if (linked.status === "active" && linked.current_value > 0) {
          currentNative =
            linked.currency === goalCurr
              ? Number(linked.current_value)
              : convertArsToTargetCurrency(linked.currentValueArs, goalCurr, rates);
        }
      }
    }

    const remainingNative = Math.max(0, Number((target - currentNative).toFixed(2)));
    const progressPct =
      target > 0
        ? Math.min(100, Number(((currentNative / target) * 100).toFixed(1)))
        : 0;
    const isReached = goal.status === "completed" || (target > 0 && currentNative >= target);

    let monthsUntilTarget: number | null = null;
    let requiredMonthlyNative: number | null = null;

    if (goal.target_date && !isReached) {
      const targetDate = parseLocalDate(goal.target_date);
      const diffDays = Math.ceil(
        (targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      monthsUntilTarget = Math.max(0, Number((diffDays / 30.4375).toFixed(1)));
      if (remainingNative > 0) {
        requiredMonthlyNative =
          monthsUntilTarget >= 1
            ? Number((remainingNative / monthsUntilTarget).toFixed(2))
            : remainingNative;
      }
    }

    // Estimación de meses a ritmo actual de aportes
    let estimatedMonthsAtCurrentPace: number | null = null;
    if (!isReached && remainingNative > 0 && paceMetrics) {
      const paceMonthlyNative =
        goalCurr === "ARS" ? paceMetrics.monthlyAvgArs : paceMetrics.monthlyAvgUsd;
      if (paceMonthlyNative > 0) {
        estimatedMonthsAtCurrentPace = Math.max(
          1,
          Math.ceil(remainingNative / paceMonthlyNative)
        );
      }
    }

    return {
      ...goal,
      currentAmountNative: Number(currentNative.toFixed(2)),
      remainingNative,
      progressPct,
      isReached,
      linkedInvestmentName,
      monthsUntilTarget,
      requiredMonthlyNative,
      estimatedMonthsAtCurrentPace,
    };
  });
}

/**
 * Detecta posiciones activas vencidas o próximas a vencer (ventana configurable, 7 días por defecto).
 */
export function getUpcomingMaturityAlerts(
  processedInvestments: ProcessedInvestment[],
  windowDays = 7
): MaturityAlertItem[] {
  const now = new Date();
  const todayMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();

  const alerts: MaturityAlertItem[] = [];

  for (const inv of processedInvestments) {
    if (inv.status !== "active" || inv.current_value <= 0 || !inv.maturity_date) {
      continue;
    }

    const matDate = parseLocalDate(inv.maturity_date);
    const matMidnight = new Date(
      matDate.getFullYear(),
      matDate.getMonth(),
      matDate.getDate()
    ).getTime();

    const daysUntilMaturity = Math.round(
      (matMidnight - todayMidnight) / (1000 * 60 * 60 * 24)
    );

    if (daysUntilMaturity <= windowDays) {
      const estimatedMaturityYieldNative =
        inv.tnaProjection?.accruedEstimatedNative ?? 0;

      alerts.push({
        investment: inv,
        maturityDateStr: inv.maturity_date,
        daysUntilMaturity,
        isExpired: daysUntilMaturity <= 0,
        estimatedMaturityYieldNative,
      });
    }
  }

  return alerts.sort((a, b) => a.daysUntilMaturity - b.daysUntilMaturity);
}
