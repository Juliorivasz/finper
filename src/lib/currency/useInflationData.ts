"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchArgentinaInflationSeries,
  clearCachedInflationData,
  INFLATION_TTL_MS,
  IpcMonthEntry,
} from "./inflationService";

/**
 * Hook que provee la serie mensual de Inflación IPC Argentina (ArgentinaDatos / INDEC)
 * con caché local de 24 horas.
 */
export function useInflationData() {
  const queryClient = useQueryClient();

  const query = useQuery<IpcMonthEntry[]>({
    queryKey: ["argentina-ipc-inflation"],
    queryFn: fetchArgentinaInflationSeries,
    staleTime: INFLATION_TTL_MS,
    gcTime: INFLATION_TTL_MS * 2,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const refreshInflation = async () => {
    clearCachedInflationData();
    await queryClient.invalidateQueries({ queryKey: ["argentina-ipc-inflation"] });
  };

  return {
    ipcSeries: query.data || [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    refreshInflation,
  };
}
