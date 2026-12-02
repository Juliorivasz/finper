"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { Currency } from "@/lib/currency/types";
import {
  SavingsGoal,
  SavingsGoalCategory,
  SavingsGoalStatus,
  SavingsGoalTrackingMode,
} from "../types";

export interface SavingsGoalsQueryResult {
  goals: SavingsGoal[];
  tableMissing: boolean;
}

export function useGetSavingsGoals() {
  return useQuery<SavingsGoalsQueryResult>({
    queryKey: ["savings-goals"],
    queryFn: async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const { data, error } = await supabase
        .from("savings_goals")
        .select("*")
        .eq("user_id", user.id)
        .order("status", { ascending: true })
        .order("created_at", { ascending: false });

      if (error) {
        if (
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          error.message?.includes("does not exist")
        ) {
          return { goals: [], tableMissing: true };
        }
        throw new Error(error.message);
      }

      return { goals: (data || []) as SavingsGoal[], tableMissing: false };
    },
  });
}

export interface UpsertSavingsGoalPayload {
  id?: string;
  name: string;
  category: SavingsGoalCategory;
  target_amount: number;
  currency: Currency;
  tracking_mode: SavingsGoalTrackingMode;
  linked_investment_id?: string | null;
  manual_amount?: number;
  target_date?: string | null;
  status?: SavingsGoalStatus;
  notes?: string | null;
}

export function useUpsertSavingsGoal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpsertSavingsGoalPayload) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const record = {
        user_id: user.id,
        name: payload.name.trim(),
        category: payload.category,
        target_amount: Number(payload.target_amount.toFixed(2)),
        currency: payload.currency,
        tracking_mode: payload.tracking_mode,
        linked_investment_id:
          payload.tracking_mode === "investment"
            ? payload.linked_investment_id || null
            : null,
        manual_amount:
          payload.tracking_mode === "manual"
            ? Number((payload.manual_amount || 0).toFixed(2))
            : 0,
        target_date: payload.target_date || null,
        status: payload.status || "active",
        notes: payload.notes?.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (payload.id) {
        const { data, error } = await supabase
          .from("savings_goals")
          .update(record)
          .eq("id", payload.id)
          .eq("user_id", user.id)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return data as SavingsGoal;
      }

      const { data, error } = await supabase
        .from("savings_goals")
        .insert([record])
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as SavingsGoal;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["savings-goals"] });
    },
  });
}

export function useDeleteSavingsGoal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const { error } = await supabase
        .from("savings_goals")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw new Error(error.message);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["savings-goals"] });
    },
  });
}
