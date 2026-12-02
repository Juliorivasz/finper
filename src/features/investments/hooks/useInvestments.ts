"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { Currency } from "@/lib/currency/types";
import {
  Investment,
  InvestmentAssetType,
  InvestmentTxType,
  ASSET_TYPE_CONFIG,
} from "../types";
import { computeFrozenArsAndUsd } from "../utils/investmentCalculations";

export function useGetInvestments() {
  return useQuery<Investment[]>({
    queryKey: ["investments"],
    queryFn: async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const { data, error } = await supabase
        .from("investments")
        .select("*, investment_transactions(*)")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (error) {
        // Degradación elegante si el usuario aún no ejecutó la migración SQL
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          error.message?.includes("does not exist")
        ) {
          return [];
        }
        throw new Error(error.message);
      }

      return (data || []) as Investment[];
    },
  });
}

export interface CreateInvestmentPayload {
  name: string;
  ticker?: string | null;
  asset_type: InvestmentAssetType;
  platform?: string | null;
  currency: Currency;
  exchange_rate: number;
  usd_blue_rate: number;
  amount: number;
  quantity?: number | null;
  expected_tna?: number | null;
  maturity_date?: string | null;
  date: string;
  affects_balance: boolean;
  notes?: string | null;
}

export function useCreateInvestment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateInvestmentPayload) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const category = ASSET_TYPE_CONFIG[payload.asset_type].defaultCategory;
      const effectiveRate = payload.currency === "ARS" ? 1 : Number(payload.exchange_rate) || 1;
      const { amountArs, amountUsd, usdRefRate } = computeFrozenArsAndUsd(
        payload.amount,
        payload.currency,
        effectiveRate,
        payload.usd_blue_rate
      );

      // 1. Crear posición
      const { data: investment, error: invError } = await supabase
        .from("investments")
        .insert([
          {
            user_id: user.id,
            name: payload.name.trim(),
            ticker: payload.ticker?.trim().toUpperCase() || null,
            category,
            asset_type: payload.asset_type,
            platform: payload.platform?.trim() || null,
            currency: payload.currency,
            quantity: payload.quantity && payload.quantity > 0 ? payload.quantity : 1,
            invested_amount: payload.amount,
            current_value: payload.amount,
            invested_amount_ars: amountArs,
            invested_amount_usd: amountUsd,
            expected_tna: payload.expected_tna || null,
            maturity_date: payload.maturity_date || null,
            status: "active",
            notes: payload.notes?.trim() || null,
          },
        ])
        .select()
        .single();

      if (invError) throw new Error(invError.message);

      // 2. Registrar movimiento inicial congelado (ARS + USD histórico)
      const { error: txError } = await supabase
        .from("investment_transactions")
        .insert([
          {
            investment_id: investment.id,
            user_id: user.id,
            type: "buy",
            amount: payload.amount,
            quantity: payload.quantity && payload.quantity > 0 ? payload.quantity : 1,
            currency: payload.currency,
            exchange_rate: effectiveRate,
            usd_reference_rate: usdRefRate,
            amount_ars: amountArs,
            amount_usd: amountUsd,
            affects_balance: payload.affects_balance,
            date: payload.date,
            notes: payload.notes?.trim() || "Aporte inicial",
          },
        ]);

      if (txError) throw new Error(txError.message);

      return investment as Investment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["investments"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}

export interface AddInvestmentMovementPayload {
  investment: Investment;
  type: InvestmentTxType;
  amount: number;
  quantity?: number | null;
  exchange_rate: number;
  usd_blue_rate: number;
  affects_balance: boolean;
  date: string;
  notes?: string | null;
}

export function useAddInvestmentMovement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: AddInvestmentMovementPayload) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const inv = payload.investment;
      const currency = (inv.currency as Currency) || "ARS";
      const effectiveRate = currency === "ARS" ? 1 : Number(payload.exchange_rate) || 1;

      const { amountArs, amountUsd, usdRefRate } = computeFrozenArsAndUsd(
        payload.amount,
        currency,
        effectiveRate,
        payload.usd_blue_rate
      );

      // 1. Insertar registro histórico inmutable
      const { error: txError } = await supabase
        .from("investment_transactions")
        .insert([
          {
            investment_id: inv.id,
            user_id: user.id,
            type: payload.type,
            amount: payload.amount,
            quantity: payload.quantity ?? null,
            currency,
            exchange_rate: effectiveRate,
            usd_reference_rate: usdRefRate,
            amount_ars: amountArs,
            amount_usd: amountUsd,
            affects_balance: payload.type === "valuation" ? false : payload.affects_balance,
            date: payload.date,
            notes: payload.notes?.trim() || null,
          },
        ]);

      if (txError) throw new Error(txError.message);

      // 2. Actualizar estado consolidado de la posición
      const prevInvested = Number(inv.invested_amount) || 0;
      const prevCurrent = Number(inv.current_value) || 0;
      const prevInvestedArs = Number(inv.invested_amount_ars) || 0;
      const prevInvestedUsd = Number(inv.invested_amount_usd) || 0;
      const prevQty = Number(inv.quantity) || 1;

      const patch: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };

      if (payload.type === "buy") {
        patch.invested_amount = Number((prevInvested + payload.amount).toFixed(2));
        patch.current_value = Number((prevCurrent + payload.amount).toFixed(2));
        patch.invested_amount_ars = Number((prevInvestedArs + amountArs).toFixed(2));
        patch.invested_amount_usd = Number((prevInvestedUsd + amountUsd).toFixed(2));
        if (payload.quantity && payload.quantity > 0) {
          patch.quantity = prevQty + payload.quantity;
        }
        patch.status = "active";
      } else if (payload.type === "sell") {
        const sellRatio = prevCurrent > 0 ? Math.min(1, payload.amount / prevCurrent) : 1;
        const newCurrent = Math.max(0, Number((prevCurrent - payload.amount).toFixed(2)));
        const isClosed = newCurrent < 0.01;

        patch.current_value = isClosed ? 0 : newCurrent;
        patch.invested_amount = isClosed
          ? 0
          : Math.max(0, Number((prevInvested * (1 - sellRatio)).toFixed(2)));
        patch.invested_amount_ars = isClosed
          ? 0
          : Math.max(0, Number((prevInvestedArs * (1 - sellRatio)).toFixed(2)));
        patch.invested_amount_usd = isClosed
          ? 0
          : Math.max(0, Number((prevInvestedUsd * (1 - sellRatio)).toFixed(2)));
        if (payload.quantity && payload.quantity > 0) {
          patch.quantity = isClosed ? 0 : Math.max(0, prevQty - payload.quantity);
        }
        patch.status = isClosed ? "closed" : "active";
      } else if (payload.type === "yield") {
        // Si se reinvierte (NO se acredita al saldo líquido), aumenta el valor actual del activo
        if (!payload.affects_balance) {
          patch.current_value = Number((prevCurrent + payload.amount).toFixed(2));
        }
      } else if (payload.type === "valuation") {
        patch.current_value = Number(payload.amount.toFixed(2));
        patch.status = payload.amount < 0.01 ? "closed" : "active";
      }

      const { data: updated, error: updateError } = await supabase
        .from("investments")
        .update(patch)
        .eq("id", inv.id)
        .select()
        .single();

      if (updateError) throw new Error(updateError.message);
      return updated as Investment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["investments"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}

export function useDeleteInvestment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const { error } = await supabase.from("investments").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["investments"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}
