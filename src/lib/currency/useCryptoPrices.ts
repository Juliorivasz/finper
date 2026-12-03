"use client";

import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchLiveCryptoPrices,
  clearCachedCryptoPrices,
  normalizeCryptoTicker,
  CRYPTO_PRICES_TTL_MS,
} from "./cryptoPricesService";

/**
 * Hook que consulta en vivo precios spot en USD (Binance) para los tickers cripto
 * de las posiciones activas del usuario.
 */
export function useCryptoPrices(rawTickers: Array<string | null | undefined>) {
  const queryClient = useQueryClient();

  const normalizedTickers = useMemo(() => {
    const set = new Set<string>();
    for (const raw of rawTickers) {
      const norm = normalizeCryptoTicker(raw);
      if (norm) set.add(norm);
    }
    return Array.from(set).sort();
  }, [rawTickers]);

  const queryKey = useMemo(
    () => ["crypto-prices", normalizedTickers.join(",")],
    [normalizedTickers]
  );

  const query = useQuery<Record<string, number>>({
    queryKey,
    queryFn: () => fetchLiveCryptoPrices(normalizedTickers),
    enabled: normalizedTickers.length > 0,
    staleTime: CRYPTO_PRICES_TTL_MS,
    gcTime: 1000 * 60 * 60 * 2,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const refreshPrices = async () => {
    clearCachedCryptoPrices();
    await queryClient.invalidateQueries({ queryKey: ["crypto-prices"] });
  };

  return {
    prices: query.data || {},
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    hasTickers: normalizedTickers.length > 0,
    refreshPrices,
  };
}
