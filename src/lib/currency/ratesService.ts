import { Currency, ExchangeRates } from './types';
import { formatCurrency } from '@/lib/utils';

const RATES_CACHE_KEY = 'finper_exchange_rates_v1';
export const RATES_TTL_MS = 1000 * 60 * 60; // 1 hora

const DEFAULT_RATES: ExchangeRates = {
  blue: 1695,
  blueCompra: 1675,
  oficial: 1625,
  oficialCompra: 1585,
  mep: 1660,
  mepCompra: 1650,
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

      if (blue?.venta) rates.blue = Number(blue.venta);
      if (blue?.compra) rates.blueCompra = Number(blue.compra);
      if (oficial?.venta) rates.oficial = Number(oficial.venta);
      if (oficial?.compra) rates.oficialCompra = Number(oficial.compra);
      if (bolsa?.venta) rates.mep = Number(bolsa.venta);
      if (bolsa?.compra) rates.mepCompra = Number(bolsa.compra);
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
