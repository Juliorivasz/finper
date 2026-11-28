-- ==============================================================================
-- Migración: Soporte Multimoneda Integral (ARS, USD, USDT, USDC)
-- Permite registrar transacciones en moneda extranjera manteniendo el contravalor en ARS
-- ==============================================================================

-- 1. Gastos (expenses)
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS amount_ars NUMERIC(12, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rate_type TEXT DEFAULT NULL;

UPDATE public.expenses SET amount_ars = amount WHERE amount_ars IS NULL;

-- 2. Ingresos (incomes)
ALTER TABLE public.incomes
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS amount_ars NUMERIC(12, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rate_type TEXT DEFAULT NULL;

UPDATE public.incomes SET amount_ars = amount WHERE amount_ars IS NULL;

-- 3. Deudas (debts)
ALTER TABLE public.debts
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS amount_ars NUMERIC(12, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rate_type TEXT DEFAULT NULL;

UPDATE public.debts SET amount_ars = total_amount WHERE amount_ars IS NULL;

-- 4. Pagos de Deudas (debt_payments)
ALTER TABLE public.debt_payments
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS amount_ars NUMERIC(12, 2) DEFAULT NULL;

UPDATE public.debt_payments SET amount_ars = amount WHERE amount_ars IS NULL;

-- 5. Índices de optimización
CREATE INDEX IF NOT EXISTS idx_expenses_currency ON public.expenses(currency);
CREATE INDEX IF NOT EXISTS idx_incomes_currency ON public.incomes(currency);
CREATE INDEX IF NOT EXISTS idx_debts_currency ON public.debts(currency);
