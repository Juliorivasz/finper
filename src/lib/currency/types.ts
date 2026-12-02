export type Currency = 'ARS' | 'USD' | 'USDT' | 'USDC';

export type RateSource =
  | 'blue'
  | 'oficial'
  | 'mep'
  | 'tarjeta'
  | 'binance_usdt'
  | 'binance_usdc'
  | 'custom';

export interface ExchangeRates {
  blue: number;
  blueCompra?: number;
  oficial: number;
  oficialCompra?: number;
  mep: number;
  mepCompra?: number;
  tarjeta?: number;
  usdt: number;
  usdc: number;
  lastUpdated: string;
}

export interface CurrencyMetadata {
  code: Currency;
  label: string;
  symbol: string;
  flag: string;
  isCrypto: boolean;
}

export const CURRENCY_CONFIG: Record<Currency, CurrencyMetadata> = {
  ARS: { code: 'ARS', label: 'Pesos', symbol: '$', flag: '🇦🇷', isCrypto: false },
  USD: { code: 'USD', label: 'Dólares', symbol: 'US$', flag: '🇺🇸', isCrypto: false },
  USDT: { code: 'USDT', label: 'Tether (USDT)', symbol: 'USDT', flag: '₮', isCrypto: true },
  USDC: { code: 'USDC', label: 'USD Coin (USDC)', symbol: 'USDC', flag: 'Ⓒ', isCrypto: true },
};
