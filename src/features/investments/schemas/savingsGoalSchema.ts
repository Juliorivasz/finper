import { z } from "zod";

export const savingsGoalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Ingresa un nombre para tu meta (mín. 2 caracteres)")
    .max(80, "Nombre demasiado largo"),
  category: z.enum([
    "emergency",
    "travel",
    "housing",
    "vehicle",
    "retirement",
    "tech",
    "other",
  ]),
  target_amount: z
    .number()
    .positive("El objetivo debe ser mayor a 0"),
  currency: z.enum(["ARS", "USD", "USDT", "USDC"]),
  tracking_mode: z.enum(["all_savings", "all_portfolio", "investment", "manual"]),
  linked_investment_id: z.string().nullable().optional(),
  manual_amount: z.number().min(0, "No puede ser negativo").default(0),
  target_date: z.string().nullable().optional(),
  notes: z.string().max(240).nullable().optional(),
});

export type SavingsGoalFormValues = z.infer<typeof savingsGoalSchema>;
