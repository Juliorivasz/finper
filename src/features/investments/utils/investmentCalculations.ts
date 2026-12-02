import { Currency, ExchangeRates } from "@/lib/currency/types";
import { normalizeCryptoTicker } from "@/lib/currency/cryptoPricesService";
import { parseLocalDate } from "@/lib/utils";
import {
  Investment,
  LiveCryptoEstimate,
  ProcessedInvestment,
  PortfolioSummary,
  TnaProjection,
} from "../types";

/**
 * Obtiene la tasa en vivo correspondiente a la moneda de la inversión.
 */
export function getLiveRateForCurrency(currency: Currency, rates: ExchangeRates): number {
  switch (currency) {
    case "USD":
      return rates.blue || 1350;
    case "USDT":
      return rates.usdt || rates.blue || 1350;
    case "USDC":
      return rates.usdc || rates.blue || 1350;
    case "ARS":
    default:
      return 1;
  }
}

/**
 * Congela simultáneamente el valor histórico en ARS y en USD (poder adquisitivo real)
 * de cualquier operación, incluso cuando la operación se realizó en pesos argentinos.
 */
export function computeFrozenArsAndUsd(
  amount: number,
  currency: Currency,
  exchangeRate: number,
  usdBlueReferenceRate: number
): { amountArs: number; amountUsd: number; usdRefRate: number } {
  const safeUsdRef = usdBlueReferenceRate > 0 ? usdBlueReferenceRate : 1350;
  if (currency === "ARS") {
    return {
      amountArs: Number(amount.toFixed(2)),
      amountUsd: Number((amount / safeUsdRef).toFixed(2)),
      usdRefRate: safeUsdRef,
    };
  }
  const safeRate = exchangeRate > 0 ? exchangeRate : safeUsdRef;
  return {
    amountArs: Number((amount * safeRate).toFixed(2)),
    amountUsd: Number(amount.toFixed(2)),
    usdRefRate: safeRate,
  };
}

/**
 * Calcula la proyección automática de intereses basada en la TNA (Tasa Nominal Anual)
 * de la posición activa: diario, mensual (30d), anual (365d) y devengado desde el último evento.
 */
export function calculateTnaProjection(
  inv: Investment,
  rates: ExchangeRates
): TnaProjection | null {
  const tna = Number(inv.expected_tna) || 0;
  const principal = Number(inv.current_value) || 0;
  if (inv.status !== "active" || tna <= 0 || principal <= 0) return null;

  const currency = (inv.currency as Currency) || "ARS";
  const blueRate = rates.blue > 0 ? rates.blue : 1350;
  const liveRate = getLiveRateForCurrency(currency, rates);

  const toArs = (nativeAmt: number) =>
    currency === "ARS" ? nativeAmt : Number((nativeAmt * liveRate).toFixed(2));
  const toUsd = (nativeAmt: number) =>
    currency === "ARS" ? Number((nativeAmt / blueRate).toFixed(2)) : nativeAmt;

  const annualYieldNative = Number((principal * (tna / 100)).toFixed(2));
  const dailyYieldNative = Number((annualYieldNative / 365).toFixed(2));
  const monthlyYieldNative = Number((annualYieldNative / 12).toFixed(2));

  // Último evento relevante (para estimar intereses devengados desde la última actualización)
  const txs = inv.investment_transactions || [];
  let lastEventMs = parseLocalDate(inv.created_at).getTime();
  for (const tx of txs) {
    const txMs = parseLocalDate(tx.date || tx.created_at).getTime();
    if (txMs > lastEventMs) lastEventMs = txMs;
  }

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  let effectiveEndMs = todayMidnight;
  let daysUntilMaturity: number | null = null;
  let isMatured = false;

  if (inv.maturity_date) {
    const matDate = parseLocalDate(inv.maturity_date);
    const matMidnight = new Date(
      matDate.getFullYear(),
      matDate.getMonth(),
      matDate.getDate()
    ).getTime();
    daysUntilMaturity = Math.round((matMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
    isMatured = daysUntilMaturity <= 0;
    if (matMidnight < effectiveEndMs) {
      effectiveEndMs = matMidnight;
    }
  }

  const rawDays = Math.max(0, Math.floor((effectiveEndMs - lastEventMs) / (1000 * 60 * 60 * 24)));
  const accruedEstimatedNative = Number(((principal * (tna / 100) * rawDays) / 365).toFixed(2));

  return {
    tna,
    dailyYieldNative,
    monthlyYieldNative,
    annualYieldNative,
    dailyYieldArs: toArs(dailyYieldNative),
    monthlyYieldArs: toArs(monthlyYieldNative),
    annualYieldArs: toArs(annualYieldNative),
    dailyYieldUsd: toUsd(dailyYieldNative),
    monthlyYieldUsd: toUsd(monthlyYieldNative),
    annualYieldUsd: toUsd(annualYieldNative),
    daysSinceLastEvent: rawDays,
    accruedEstimatedNative,
    accruedEstimatedArs: toArs(accruedEstimatedNative),
    accruedEstimatedUsd: toUsd(accruedEstimatedNative),
    daysUntilMaturity,
    isMatured,
  };
}

/**
 * Calcula una estimación de valuación en vivo a partir del precio spot de Binance
 * para posiciones cripto con ticker y cantidad de unidades registrada (> 0).
 */
export function computeLiveCryptoEstimate(
  inv: Investment,
  cryptoPrices: Record<string, number> | undefined,
  rates: ExchangeRates
): LiveCryptoEstimate | null {
  if (inv.status !== "active" || !cryptoPrices) return null;
  if (inv.asset_type !== "crypto") return null;

  const ticker = normalizeCryptoTicker(inv.ticker);
  const qty = Number(inv.quantity) || 0;
  if (!ticker || qty <= 0) return null;

  const unitPriceUsd = cryptoPrices[ticker];
  if (!unitPriceUsd || unitPriceUsd <= 0) return null;

  const currency = (inv.currency as Currency) || "USD";
  const usdtArs = rates.usdt > 0 ? rates.usdt : rates.blue > 0 ? rates.blue : 1350;
  const blueRate = rates.blue > 0 ? rates.blue : 1350;

  const estimatedValueUsd = Number((qty * unitPriceUsd).toFixed(2));
  const estimatedValueArs = Number((estimatedValueUsd * usdtArs).toFixed(2));
  const estimatedValueNative =
    currency === "ARS"
      ? estimatedValueArs
      : currency === "USD"
      ? Number((estimatedValueUsd * (usdtArs / blueRate)).toFixed(2))
      : estimatedValueUsd;

  const currentVal = Number(inv.current_value) || 0;
  const deltaNative = Number((estimatedValueNative - currentVal).toFixed(2));
  const deltaPct =
    currentVal > 0 ? Number(((deltaNative / currentVal) * 100).toFixed(1)) : 0;

  // Consideramos que requiere sincronizar si difiere al menos 0.5% o más de $1 / US$ 0.50
  const threshold = currency === "ARS" ? 500 : 0.5;
  const needsSync = Math.abs(deltaNative) >= threshold && Math.abs(deltaPct) >= 0.5;

  return {
    ticker,
    unitPriceUsd,
    quantity: qty,
    estimatedValueNative,
    estimatedValueArs,
    estimatedValueUsd,
    deltaNative,
    deltaPct,
    needsSync,
  };
}

/**
 * Enriquece una posición con valuación actual en ARS/USD, ganancia nominal en ARS
 * y ganancia REAL en USD (poder adquisitivo frente a la inflación/devaluación).
 */
export function processInvestment(
  inv: Investment,
  rates: ExchangeRates,
  cryptoPrices?: Record<string, number>
): ProcessedInvestment {
  const currency = (inv.currency as Currency) || "ARS";
  const blueRate = rates.blue > 0 ? rates.blue : 1350;
  const liveCurrencyRate = getLiveRateForCurrency(currency, rates);

  const currentValNative = Number(inv.current_value) || 0;
  const investedNative = Number(inv.invested_amount) || 0;
  const investedArs = Number(inv.invested_amount_ars) || 0;
  const investedUsd = Number(inv.invested_amount_usd) || 0;

  const currentValueArs =
    currency === "ARS"
      ? currentValNative
      : Number((currentValNative * liveCurrencyRate).toFixed(2));

  const currentValueUsd =
    currency === "ARS"
      ? Number((currentValNative / blueRate).toFixed(2))
      : currentValNative;

  const nativeGain = currentValNative - investedNative;
  const nativeGainPct =
    investedNative > 0 ? Number(((nativeGain / investedNative) * 100).toFixed(1)) : 0;

  const nominalGainArs = currentValueArs - investedArs;
  const nominalGainPct =
    investedArs > 0 ? Number(((nominalGainArs / investedArs) * 100).toFixed(1)) : 0;

  const realGainUsd = currentValueUsd - investedUsd;
  const realGainPct =
    investedUsd > 0 ? Number(((realGainUsd / investedUsd) * 100).toFixed(1)) : 0;

  const txs = inv.investment_transactions || [];
  const totalYieldsNative = txs
    .filter((t) => t.type === "yield")
    .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);

  const tnaProjection = calculateTnaProjection(inv, rates);
  const liveCryptoEstimate = computeLiveCryptoEstimate(inv, cryptoPrices, rates);

  return {
    ...inv,
    currentValueArs,
    currentValueUsd,
    nativeGain,
    nativeGainPct,
    nominalGainArs,
    nominalGainPct,
    realGainUsd,
    realGainPct,
    totalYieldsNative,
    transactionsCount: txs.length,
    tnaProjection,
    liveCryptoEstimate,
  };
}

/**
 * Calcula los KPIs consolidados de toda la cartera de Inversiones y Ahorros.
 */
export function calculatePortfolioSummary(
  investments: ProcessedInvestment[]
): PortfolioSummary {
  const active = investments.filter((i) => i.status === "active" && i.current_value > 0);
  const closedCount = investments.filter((i) => i.status === "closed" || i.current_value <= 0).length;

  let totalCurrentArs = 0;
  let totalCurrentUsd = 0;
  let totalSavingsArs = 0;
  let totalInvestmentsArs = 0;
  let totalInvestedArs = 0;
  let totalInvestedUsd = 0;
  let arsBucketArs = 0;
  let hardCurrencyBucketArs = 0;

  for (const inv of active) {
    totalCurrentArs += inv.currentValueArs;
    totalCurrentUsd += inv.currentValueUsd;
    totalInvestedArs += Number(inv.invested_amount_ars) || 0;
    totalInvestedUsd += Number(inv.invested_amount_usd) || 0;

    if (inv.category === "savings" || inv.asset_type === "savings_account") {
      totalSavingsArs += inv.currentValueArs;
    } else {
      totalInvestmentsArs += inv.currentValueArs;
    }

    if (inv.currency === "ARS" && inv.asset_type !== "crypto" && inv.asset_type !== "cedear_stock") {
      arsBucketArs += inv.currentValueArs;
    } else {
      hardCurrencyBucketArs += inv.currentValueArs;
    }
  }

  const nominalGainArs = totalCurrentArs - totalInvestedArs;
  const nominalGainPct =
    totalInvestedArs > 0
      ? Number(((nominalGainArs / totalInvestedArs) * 100).toFixed(1))
      : 0;

  const realGainUsd = totalCurrentUsd - totalInvestedUsd;
  const realGainPct =
    totalInvestedUsd > 0
      ? Number(((realGainUsd / totalInvestedUsd) * 100).toFixed(1))
      : 0;

  const totalExposure = arsBucketArs + hardCurrencyBucketArs;
  const arsExposurePct =
    totalExposure > 0 ? Math.round((arsBucketArs / totalExposure) * 100) : 0;
  const hardCurrencyExposurePct = totalExposure > 0 ? 100 - arsExposurePct : 0;

  return {
    totalCurrentArs,
    totalCurrentUsd,
    totalSavingsArs,
    totalInvestmentsArs,
    totalInvestedArs,
    totalInvestedUsd,
    nominalGainArs,
    nominalGainPct,
    realGainUsd,
    realGainPct,
    arsExposurePct,
    hardCurrencyExposurePct,
    activeCount: active.length,
    closedCount,
  };
}
