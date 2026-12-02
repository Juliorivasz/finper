import { z } from "zod";

export const investmentSchema = z.object({
  name: z.string().min(1, "El nombre es obligatorio"),
  ticker: z.string().max(15, "Máximo 15 caracteres").optional().nullable(),
  asset_type: z.enum([
    "savings_account",
    "fixed_term",
    "fci",
    "crypto",
    "cedear_stock",
    "bond",
    "other",
  ] as const),
  platform: z.string().optional().nullable(),
  currency: z.enum(["ARS", "USD", "USDT", "USDC"] as const).optional(),
  exchange_rate: z.number().positive().optional(),
  rate_type: z.string().optional(),
  amount: z
    .number({ message: "El monto es obligatorio" })
    .positive("El monto debe ser mayor a 0"),
  quantity: z.number().positive().optional().nullable(),
  expected_tna: z.number().min(0).max(2000).optional().nullable(),
  maturity_date: z.string().optional().nullable(),
  date: z.string().min(1, "La fecha es requerida"),
  affects_balance: z.boolean(),
  notes: z.string().optional().nullable(),
});

export type InvestmentFormValues = z.infer<typeof investmentSchema>;

export const investmentMovementSchema = z.object({
  type: z.enum(["buy", "sell", "yield", "valuation"] as const),
  amount: z
    .number({ message: "Ingresa un monto válido" })
    .min(0, "El monto no puede ser negativo"),
  quantity: z.number().min(0).optional().nullable(),
  date: z.string().min(1, "La fecha es requerida"),
  affects_balance: z.boolean(),
  notes: z.string().optional().nullable(),
});

export type InvestmentMovementValues = z.infer<typeof investmentMovementSchema>;
