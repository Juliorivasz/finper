import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { Income, CreateIncomeInput } from "../types";

const supabase = createClient();

export function useGetIncomes() {
  return useQuery({
    queryKey: ["incomes"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const { data, error } = await supabase
        .from("incomes")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: false }).order("created_at", { ascending: false });

      if (error) throw error;
      return data as Income[];
    },
  });
}

export function useCreateIncome() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateIncomeInput) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No autenticado");

      const currency = input.currency || "ARS";
      const exchange_rate = input.exchange_rate || 1;
      const amount_ars = input.amount_ars !== undefined ? input.amount_ars : (currency === "ARS" ? input.amount : input.amount * exchange_rate);

      const { data, error } = await supabase
        .from("incomes")
        .insert([{
          ...input,
          currency,
          exchange_rate,
          amount_ars,
          rate_type: input.rate_type || "ars",
          user_id: user.id
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incomes"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}

export function useDeleteIncome() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("incomes")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incomes"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}
