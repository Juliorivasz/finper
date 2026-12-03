import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { DebtFormValues, DebtChargeValues } from "../schemas/debtSchema";
import { Debt, DebtPayment, DebtModality, DebtCardBrand, DebtMovementType } from "../types";
import { Currency } from "@/lib/currency/types";

export type { Debt, DebtPayment, DebtModality, DebtCardBrand, DebtMovementType };

export function useGetDebts() {
  return useQuery({
    queryKey: ["debts"],
    queryFn: async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) throw new Error("No user found");

      const { data, error } = await supabase
        .from("debts")
        .select("*, debt_payments(*)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw new Error(error.message);
      return data as Debt[];
    },
  });
}

/**
 * Hook para obtener las tarjetas registradas previamente por el usuario
 */
export function useGetSavedCards() {
  const { data: debts } = useGetDebts();
  
  if (!debts) return [];
  
  const cardsMap = new Map<string, {
    bank: string;
    brand: string;
    alias: string;
    lastDigits: string;
    closingDate?: number | null;
  }>();

  for (const debt of debts) {
    if (debt.modality === "credit_card" && debt.card_bank && debt.card_brand) {
      const key = `${debt.card_bank}-${debt.card_brand}-${debt.card_last_digits || ''}`;
      if (!cardsMap.has(key)) {
        cardsMap.set(key, {
          bank: debt.card_bank,
          brand: debt.card_brand,
          alias: debt.card_alias || `${debt.card_brand} ${debt.card_bank}`,
          lastDigits: debt.card_last_digits || "",
          closingDate: debt.statement_closing_date,
        });
      }
    }
  }

  return Array.from(cardsMap.values());
}

export function useCreateDebt() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (newDebt: DebtFormValues) => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) throw new Error("No user found");

      const currency = newDebt.currency || "ARS";
      const exchange_rate = newDebt.exchange_rate || 1;
      const amount_ars = newDebt.amount_ars !== undefined
        ? newDebt.amount_ars
        : (currency === "ARS" ? newDebt.amount : newDebt.amount * exchange_rate);

      const { data, error } = await supabase
        .from("debts")
        .insert([{
          user_id: user.id,
          type: newDebt.type,
          amount: newDebt.amount,
          currency,
          exchange_rate,
          amount_ars,
          rate_type: newDebt.rate_type || "ars",
          description: newDebt.description,
          due_date: newDebt.due_date || null,
          interest_rate: newDebt.interest_rate || null,
          status: "pending",
          modality: newDebt.modality || "simple",
          card_alias: newDebt.card_alias || null,
          card_bank: newDebt.card_bank || null,
          card_brand: newDebt.card_brand || null,
          card_last_digits: newDebt.card_last_digits || null,
          statement_closing_date: newDebt.statement_closing_date || null,
          installments_total: newDebt.installments_total || 1,
          installments_paid: newDebt.installments_paid || 0,
          allows_capital_amortization: newDebt.allows_capital_amortization || false,
        }])
        .select();

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["debts"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}

/**
 * Registra un abono/pago a una deuda con soporte multimoneda y cotización congelada
 */
export function useCreateDebtPayment() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({
      debt_id,
      amount,
      currency = "ARS",
      exchange_rate = 1,
      amount_ars,
      installment_number,
      description,
      isFullSettlement = false,
      nextInstallmentsPaid,
      nextDueDate,
    }: {
      debt_id: string;
      amount: number;
      currency?: Currency;
      exchange_rate?: number;
      amount_ars?: number;
      installment_number?: number | null;
      description?: string | null;
      isFullSettlement?: boolean;
      nextInstallmentsPaid?: number;
      nextDueDate?: string | null;
    }) => {
      const supabase = createClient();
      const effectiveRate = currency === "ARS" ? 1 : (Number(exchange_rate) || 1);
      const effectiveArs =
        amount_ars !== undefined
          ? Number(amount_ars)
          : Number((amount * effectiveRate).toFixed(2));
      
      const { data, error } = await supabase
        .from("debt_payments")
        .insert([{
          debt_id,
          amount,
          currency,
          exchange_rate: effectiveRate,
          amount_ars: effectiveArs,
          date: new Date().toISOString(),
          movement_type: "payment",
          installment_number: installment_number || null,
          description: description || null,
        }])
        .select();

      if (error) throw new Error(error.message);

      const debtPatch: Record<string, any> = {};
      if (isFullSettlement) {
        debtPatch.status = "paid";
      }
      if (nextInstallmentsPaid !== undefined) {
        debtPatch.installments_paid = nextInstallmentsPaid;
      }
      if (nextDueDate !== undefined && !isFullSettlement) {
        debtPatch.due_date = nextDueDate;
      }

      if (Object.keys(debtPatch).length > 0) {
        await supabase
          .from("debts")
          .update(debtPatch)
          .eq("id", debt_id);
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["debts"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}

/**
 * Actualiza las fechas estimadas de cierre y próximo vencimiento de una deuda/tarjeta
 * (útil porque en tarjetas y préstamos estas fechas cambian mes a mes según el resumen)
 */
export function useUpdateDebtSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      debt_id,
      due_date,
      statement_closing_date,
    }: {
      debt_id: string;
      due_date?: string | null;
      statement_closing_date?: number | null;
    }) => {
      const supabase = createClient();
      const patch: Record<string, any> = {};
      if (due_date !== undefined) patch.due_date = due_date || null;
      if (statement_closing_date !== undefined) {
        patch.statement_closing_date = statement_closing_date || null;
      }

      const { data, error } = await supabase
        .from("debts")
        .update(patch)
        .eq("id", debt_id)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["debts"] });
    },
  });
}

/**
 * Suma un consumo a una tarjeta de crédito o amplía el capital de una deuda
 */
export function useAddDebtCharge() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      debt_id,
      amount,
      description,
      currentDebtAmount,
      currency = "ARS",
      exchange_rate = 1,
      currentDebtAmountArs,
    }: DebtChargeValues & {
      currentDebtAmount: number;
      currency?: Currency;
      exchange_rate?: number;
      currentDebtAmountArs?: number;
    }) => {
      const supabase = createClient();
      const effectiveRate = currency === "ARS" ? 1 : (Number(exchange_rate) || 1);
      const chargeArs = Number((amount * effectiveRate).toFixed(2));

      // 1. Registrar el movimiento de cargo
      const { error: paymentError } = await supabase
        .from("debt_payments")
        .insert([{
          debt_id,
          amount,
          currency,
          exchange_rate: effectiveRate,
          amount_ars: chargeArs,
          date: new Date().toISOString(),
          movement_type: "charge",
          description,
        }]);

      if (paymentError) throw new Error(paymentError.message);

      // 2. Aumentar el capital acumulado de la deuda y actualizar el histórico ponderado en ARS
      const newTotal = currentDebtAmount + amount;
      const baseArs =
        currentDebtAmountArs !== undefined && currentDebtAmountArs !== null
          ? Number(currentDebtAmountArs)
          : Number((currentDebtAmount * effectiveRate).toFixed(2));
      const newTotalArs = Number((baseArs + chargeArs).toFixed(2));
      const weightedHistoricalRate =
        currency === "ARS"
          ? 1
          : newTotal > 0
          ? Number((newTotalArs / newTotal).toFixed(2))
          : effectiveRate;

      const { data, error: updateError } = await supabase
        .from("debts")
        .update({
          amount: newTotal,
          amount_ars: newTotalArs,
          exchange_rate: weightedHistoricalRate,
          status: "pending",
        })
        .eq("id", debt_id)
        .select();

      if (updateError) throw new Error(updateError.message);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["debts"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}

export function useDeleteDebt() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const { error } = await supabase
        .from("debts")
        .delete()
        .eq("id", id);

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["debts"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
}
