import { Currency, ExchangeRates } from './types';
import { formatCurrency } from '@/lib/utils';

const RATES_CACHE_KEY = 'finper_exchange_rates_v2';
export const RATES_TTL_MS = 1000 * 60 * 60; // 1 hora

const DEFAULT_RATES: ExchangeRates = {
  blue: 1695,
  blueCompra: 1675,
  oficial: 1625,
  oficialCompra: 1585,
  mep: 1660,
  mepCompra: 1650,
  tarjeta: 2112.5,
  usdt: 1750,
  usdc: 1750,
  lastUpdated: new Date().toISOString(),
};

export function clearCachedExchangeRates() {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(RATES_CACHE_KEY);
    } catch {}
  }
}

/**
 * Consulta las tasas en tiempo real desde:
 * 1. Binance Official API (USDT y USDC en ARS)
 * 2. DolarApi (Dólar Blue, Oficial y MEP - compra y venta)
 * Usa caché local de 1 hora para evitar consultas redundantes al recargar.
 */
export async function fetchLiveExchangeRates(): Promise<ExchangeRates> {
  // Verificar caché local válida (< 1 hora)
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(RATES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { rates: ExchangeRates; updatedAt: number };
        if (parsed?.rates && Date.now() - parsed.updatedAt < RATES_TTL_MS - 5000) {
          return parsed.rates;
        }
      }
    } catch {}
  }

  const rates: ExchangeRates = { ...DEFAULT_RATES };

  // 1. Consultar DolarApi para mercados tradicionales
  try {
    const resDolar = await fetch('https://dolarapi.com/v1/dolares', {
      cache: 'no-store',
    });
    if (resDolar.ok) {
      const dataDolar = await resDolar.json();
      const blue = dataDolar.find((d: any) => d.casa === 'blue');
      const oficial = dataDolar.find((d: any) => d.casa === 'oficial');
      const bolsa = dataDolar.find((d: any) => d.casa === 'bolsa');
      const tarjeta = dataDolar.find((d: any) => d.casa === 'tarjeta');

      if (blue?.venta) rates.blue = Number(blue.venta);
      if (blue?.compra) rates.blueCompra = Number(blue.compra);
      if (oficial?.venta) rates.oficial = Number(oficial.venta);
      if (oficial?.compra) rates.oficialCompra = Number(oficial.compra);
      if (bolsa?.venta) rates.mep = Number(bolsa.venta);
      if (bolsa?.compra) rates.mepCompra = Number(bolsa.compra);
      if (tarjeta?.venta) {
        rates.tarjeta = Number(tarjeta.venta);
      } else if (rates.oficial > 0) {
        rates.tarjeta = Number((rates.oficial * 1.3).toFixed(2));
      }
    }
  } catch (error) {
    console.warn('Error al consultar DolarApi:', error);
  }

  // 2. Consultar Binance Official API para USDT
  try {
    const resUsdt = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=USDTARS', {
      cache: 'no-store',
    });
    if (resUsdt.ok) {
      const dataUsdt = await resUsdt.json();
      if (dataUsdt?.price) {
        rates.usdt = Number(Number(dataUsdt.price).toFixed(2));
      }
    }
  } catch (error) {
    console.warn('Error al consultar Binance USDT:', error);
  }

  // 3. Consultar Binance Official API para USDC
  try {
    const resUsdc = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=USDCARS', {
      cache: 'no-store',
    });
    if (resUsdc.ok) {
      const dataUsdc = await resUsdc.json();
      if (dataUsdc?.price) {
        rates.usdc = Number(Number(dataUsdc.price).toFixed(2));
      }
    }
  } catch (error) {
    console.warn('Error al consultar Binance USDC:', error);
  }

  rates.lastUpdated = new Date().toISOString();

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(
        RATES_CACHE_KEY,
        JSON.stringify({ rates, updatedAt: Date.now() })
      );
    } catch {}
  }

  return rates;
}

/**
 * Convierte un monto en cualquier divisa a Pesos Argentinos (ARS)
 */
export function convertToArs(amount: number, currency: Currency, rate: number): number {
  if (currency === 'ARS') return amount;
  return Number((amount * rate).toFixed(2));
}

/**
 * Formatea un importe financiero según su divisa
 */
export function formatMoney(amount: number, currency: Currency = 'ARS'): string {
  const formatted = formatCurrency(amount);
  switch (currency) {
    case 'USD':
      return `US$ ${formatted}`;
    case 'USDT':
      return `${formatted} USDT`;
    case 'USDC':
      return `${formatted} USDC`;
    case 'ARS':
    default:
      return `$${formatted}`;
  }
}

/**
 * Convierte un importe en ARS a la divisa de visualización elegida por el usuario
 */
export function getDisplayAmount(
  amountArs: number,
  displayCurrency: 'ARS' | 'USD',
  blueRate: number = 1350
): { amount: number; currency: 'ARS' | 'USD' } {
  if (displayCurrency === 'USD') {
    const rate = blueRate > 0 ? blueRate : 1350;
    return {
      amount: Number((amountArs / rate).toFixed(2)),
      currency: 'USD',
    };
  }
  return {
    amount: amountArs,
    currency: 'ARS',
  };
}

/**
 * Resuelve la divisa, cotización y contravalor real en ARS de un movimiento de deuda (abono o cargo),
 * contemplando retrocompatibilidad con abonos antiguos donde Postgres dejó exchange_rate=1 / amount_ars=null.
 */
export function resolveDebtPaymentCurrencyInfo(
  payment: {
    amount: number;
    currency?: Currency | string | null;
    exchange_rate?: number | null;
    amount_ars?: number | null;
  },
  parentDebt: {
    currency?: Currency | string | null;
    exchange_rate?: number | null;
  }
): { currency: Currency; exchangeRate: number; amountArs: number } {
  const amount = Number(payment.amount) || 0;
  const parentCurrency = (parentDebt.currency as Currency) || 'ARS';
  const parentRate = Number(parentDebt.exchange_rate) || 1;
  const debtIsForeign = parentCurrency !== 'ARS';

  const pRate = Number(payment.exchange_rate) || 0;
  const hasExplicitArs = payment.amount_ars !== undefined && payment.amount_ars !== null;
  const rawArs = hasExplicitArs ? Number(payment.amount_ars) : null;

  // Caso retrocompatible: deuda en moneda extranjera pero pago guardado sin tasa (rate <= 1 y sin conversión real)
  if (debtIsForeign && pRate <= 1 && (rawArs === null || rawArs === amount)) {
    const effectiveRate = parentRate > 1 ? parentRate : 1;
    return {
      currency: parentCurrency,
      exchangeRate: effectiveRate,
      amountArs: Number((amount * effectiveRate).toFixed(2)),
    };
  }

  const effectiveCurrency: Currency = debtIsForeign
    ? parentCurrency
    : ((payment.currency as Currency) || 'ARS');

  const effectiveRate = effectiveCurrency === 'ARS' ? 1 : (pRate > 0 ? pRate : parentRate);
  const amountArs =
    rawArs !== null
      ? rawArs
      : Number((amount * effectiveRate).toFixed(2));

  return {
    currency: effectiveCurrency,
    exchangeRate: effectiveRate,
    amountArs,
  };
}

/**
 * Devuelve la tasa de Dólar Tarjeta en vivo (Oficial Venta + impuestos vigentes).
 */
export function getLiveTarjetaRate(rates: ExchangeRates): number {
  if (rates.tarjeta && rates.tarjeta > 0) return rates.tarjeta;
  const oficial = rates.oficial > 0 ? rates.oficial : 1625;
  return Number((oficial * 1.3).toFixed(2));
}

/**
 * Calcula el % de impuestos implícito en el Dólar Tarjeta vigente respecto al Oficial Venta.
 * (Por defecto ~30% RG 5617 en Argentina).
 */
export function getDefaultCardTaxPct(rates: ExchangeRates): number {
  const oficial = rates.oficial > 0 ? rates.oficial : 0;
  const tarjeta = rates.tarjeta && rates.tarjeta > 0 ? rates.tarjeta : 0;
  if (oficial > 0 && tarjeta >= oficial) {
    return Math.round(((tarjeta / oficial) - 1) * 100);
  }
  return 30;
}

/**
 * Extrae el porcentaje de impuestos guardado en rate_type (ej. "tarjeta_tax:51" o "tarjeta").
 */
export function parseCardTaxPctFromRateType(
  rateType: string | null | undefined,
  rates: ExchangeRates
): number {
  if (rateType && rateType.startsWith('tarjeta_tax:')) {
    const parsed = Number(rateType.slice('tarjeta_tax:'.length));
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 300) {
      return parsed;
    }
  }
  return getDefaultCardTaxPct(rates);
}

/**
 * Determina si una deuda corresponde a una Tarjeta de Crédito en Dólares (USD),
 * cuya cotización en ARS NO se fija al momento de compra sino al pagar el resumen.
 */
export function isFloatingUsdCardDebt(debt: {
  modality?: string | null;
  currency?: string | null;
}): boolean {
  return debt.modality === 'credit_card' && debt.currency === 'USD';
}

/**
 * Devuelve tanto la tasa actual en vivo (`rate`) como la tasa histórica al endeudarse (`historicalRate`)
 * para cualquier deuda:
 * - Tarjeta en USD: tasa actual = Oficial Venta * (1 + taxPct / 100).
 * - Otras deudas en USD: tasa actual según su tipo elegido (Blue, MEP u Oficial; por defecto Blue).
 * - Deudas en USDT / USDC: tasa actual en vivo de Binance.
 * - Siempre conserva `historicalRate` (tasa promedio ponderada al momento de endeudarse) para registro histórico.
 */
export function getEffectiveDebtPendingRate(
  debt: {
    modality?: string | null;
    currency?: string | null;
    amount?: number | null;
    amount_ars?: number | null;
    exchange_rate?: number | null;
    rate_type?: string | null;
  },
  rates: ExchangeRates
): {
  rate: number;
  historicalRate: number;
  isFloating: boolean;
  isUsdCard: boolean;
  taxPct: number;
  label: string;
} {
  const currency = (debt.currency as Currency) || 'ARS';
  if (currency === 'ARS') {
    return {
      rate: 1,
      historicalRate: 1,
      isFloating: false,
      isUsdCard: false,
      taxPct: 0,
      label: 'ARS',
    };
  }

  // Tasa histórica promedio ponderada al momento de contraer la deuda (y sus ampliaciones)
  const amt = Number(debt.amount) || 0;
  const amtArs = debt.amount_ars !== undefined && debt.amount_ars !== null ? Number(debt.amount_ars) : 0;
  const historicalRate =
    amt > 0 && amtArs > 0
      ? Number((amtArs / amt).toFixed(2))
      : Number(debt.exchange_rate) || 1;

  if (isFloatingUsdCardDebt(debt)) {
    const oficial = rates.oficial > 0 ? rates.oficial : historicalRate || 1625;
    const taxPct = parseCardTaxPctFromRateType(debt.rate_type, rates);
    const rate =
      debt.rate_type === 'tarjeta' && rates.tarjeta && rates.tarjeta > 0
        ? rates.tarjeta
        : Number((oficial * (1 + taxPct / 100)).toFixed(2));
    const label = taxPct > 0 ? `Oficial + ${taxPct}% imp.` : 'Oficial (sin imp.)';
    return { rate, historicalRate, isFloating: true, isUsdCard: true, taxPct, label };
  }

  if (currency === 'USDT') {
    const rate = rates.usdt > 0 ? rates.usdt : historicalRate;
    return { rate, historicalRate, isFloating: true, isUsdCard: false, taxPct: 0, label: 'Binance hoy' };
  }

  if (currency === 'USDC') {
    const rate = rates.usdc > 0 ? rates.usdc : historicalRate;
    return { rate, historicalRate, isFloating: true, isUsdCard: false, taxPct: 0, label: 'Binance hoy' };
  }

  // Otras deudas en USD (persona, préstamo personal, bancario): respeta el mercado elegido en vivo
  const rt = debt.rate_type || 'blue';
  if (rt === 'mep') {
    return {
      rate: rates.mep > 0 ? rates.mep : historicalRate,
      historicalRate,
      isFloating: true,
      isUsdCard: false,
      taxPct: 0,
      label: 'MEP hoy',
    };
  }
  if (rt === 'oficial') {
    return {
      rate: rates.oficial > 0 ? rates.oficial : historicalRate,
      historicalRate,
      isFloating: true,
      isUsdCard: false,
      taxPct: 0,
      label: 'Oficial hoy',
    };
  }

  return {
    rate: rates.blue > 0 ? rates.blue : historicalRate,
    historicalRate,
    isFloating: true,
    isUsdCard: false,
    taxPct: 0,
    label: 'Blue hoy',
  };
}
