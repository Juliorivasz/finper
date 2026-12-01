import { Currency, ExchangeRates } from './types';
import { formatCurrency } from '@/lib/utils';

const DEFAULT_RATES: ExchangeRates = {
  blue: 1695,
  oficial: 1625,
  mep: 1660,
  usdt: 1750,
  usdc: 1750,
  lastUpdated: new Date().toISOString(),
};

/**
 * Consulta las tasas en tiempo real desde:
 * 1. Binance Official API (USDT y USDC en ARS)
 * 2. DolarApi (Dólar Blue, Oficial y MEP)
 */
export async function fetchLiveExchangeRates(): Promise<ExchangeRates> {
  const rates: ExchangeRates = { ...DEFAULT_RATES };

  // 1. Consultar DolarApi para mercados tradicionales
  try {
    const resDolar = await fetch('https://dolarapi.com/v1/dolares', {
      next: { revalidate: 300 }, // 5 min cache
    });
    if (resDolar.ok) {
      const dataDolar = await resDolar.json();
      const blue = dataDolar.find((d: any) => d.casa === 'blue');
      const oficial = dataDolar.find((d: any) => d.casa === 'oficial');
      const bolsa = dataDolar.find((d: any) => d.casa === 'bolsa');

      if (blue?.venta) rates.blue = Number(blue.venta);
      if (oficial?.venta) rates.oficial = Number(oficial.venta);
      if (bolsa?.venta) rates.mep = Number(bolsa.venta);
    }
  } catch (error) {
    console.warn('Error al consultar DolarApi:', error);
  }

  // 2. Consultar Binance Official API para USDT
  try {
    const resUsdt = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=USDTARS');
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
    const resUsdc = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=USDCARS');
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
