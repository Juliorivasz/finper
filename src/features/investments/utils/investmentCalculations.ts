import { Currency, ExchangeRates } from "@/lib/currency/types";
import {
  Investment,
  ProcessedInvestment,
  PortfolioSummary,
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
 * Enriquece una posición con valuación actual en ARS/USD, ganancia nominal en ARS
 * y ganancia REAL en USD (poder adquisitivo frente a la inflación/devaluación).
 */
export function processInvestment(
  inv: Investment,
  rates: ExchangeRates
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
