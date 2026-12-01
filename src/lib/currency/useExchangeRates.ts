"use client";

import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  fetchLiveExchangeRates,
  clearCachedExchangeRates,
  RATES_TTL_MS,
} from './ratesService';
import { ExchangeRates } from './types';

export function useExchangeRates() {
  const { data, isLoading, isFetching, isError, refetch } = useQuery<ExchangeRates>({
    queryKey: ['exchange-rates'],
    queryFn: fetchLiveExchangeRates,
    staleTime: RATES_TTL_MS, // Caché fresca durante 1 hora
    gcTime: RATES_TTL_MS * 2, // 2 horas en memoria
    refetchInterval: RATES_TTL_MS, // Actualización automática cada 1 hora
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const forceRefresh = useCallback(() => {
    clearCachedExchangeRates();
    return refetch();
  }, [refetch]);

  return {
    rates: data || {
      blue: 1695,
      blueCompra: 1675,
      oficial: 1625,
      oficialCompra: 1585,
      mep: 1660,
      mepCompra: 1650,
      usdt: 1750,
      usdc: 1750,
      lastUpdated: new Date().toISOString(),
    },
    isLoading,
    isFetching,
    isError,
    refetch,
    forceRefresh,
  };
}
