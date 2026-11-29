"use client";

import { useQuery } from '@tanstack/react-query';
import { fetchLiveExchangeRates } from './ratesService';
import { ExchangeRates } from './types';

export function useExchangeRates() {
  const { data, isLoading, isError, refetch } = useQuery<ExchangeRates>({
    queryKey: ['exchange-rates'],
    queryFn: fetchLiveExchangeRates,
    staleTime: 1000 * 60 * 5, // 5 minutos de caché fresca
    gcTime: 1000 * 60 * 30, // 30 minutos en memoria
    refetchOnWindowFocus: false,
  });

  return {
    rates: data || {
      blue: 1695,
      oficial: 1625,
      mep: 1660,
      usdt: 1750,
      usdc: 1750,
      lastUpdated: new Date().toISOString(),
    },
    isLoading,
    isError,
    refetch,
  };
}
