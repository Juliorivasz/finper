-- ==============================================================================
-- Migración: Módulo de Inversiones y Ahorros con Registro Histórico Anti-Inflación
-- Congela contravalor en ARS y USD (poder adquisitivo real) en cada movimiento
-- ==============================================================================

-- 1. Tabla principal: Posiciones de Ahorro e Inversión
CREATE TABLE IF NOT EXISTS public.investments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  ticker TEXT DEFAULT NULL,
  category TEXT NOT NULL DEFAULT 'savings' CHECK (category IN ('savings', 'investment')),
  asset_type TEXT NOT NULL DEFAULT 'savings_account' CHECK (
    asset_type IN ('savings_account', 'fixed_term', 'fci', 'crypto', 'cedear_stock', 'bond', 'other')
  ),
  platform TEXT DEFAULT NULL,
  currency TEXT NOT NULL DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  quantity NUMERIC(18, 8) NOT NULL DEFAULT 1,
  invested_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  current_value NUMERIC(15, 2) NOT NULL DEFAULT 0,
  invested_amount_ars NUMERIC(15, 2) NOT NULL DEFAULT 0,
  invested_amount_usd NUMERIC(15, 2) NOT NULL DEFAULT 0,
  expected_tna NUMERIC(8, 2) DEFAULT NULL,
  maturity_date DATE DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  notes TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Tabla de movimientos históricos (aportes, retiros, rendimientos y valuaciones)
CREATE TABLE IF NOT EXISTS public.investment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  investment_id UUID NOT NULL REFERENCES public.investments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('buy', 'sell', 'yield', 'valuation')),
  amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  quantity NUMERIC(18, 8) DEFAULT NULL,
  currency TEXT NOT NULL DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  exchange_rate NUMERIC(12, 2) NOT NULL DEFAULT 1.00,
  usd_reference_rate NUMERIC(12, 2) NOT NULL DEFAULT 1.00,
  amount_ars NUMERIC(15, 2) NOT NULL DEFAULT 0,
  amount_usd NUMERIC(15, 2) NOT NULL DEFAULT 0,
  affects_balance BOOLEAN NOT NULL DEFAULT true,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Row Level Security (RLS)
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investment_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own investments" ON public.investments;
CREATE POLICY "Users can manage their own investments"
  ON public.investments
  FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can manage their own investment transactions" ON public.investment_transactions;
CREATE POLICY "Users can manage their own investment transactions"
  ON public.investment_transactions
  FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- 4. Índices de rendimiento
CREATE INDEX IF NOT EXISTS idx_investments_user_id ON public.investments(user_id);
CREATE INDEX IF NOT EXISTS idx_investments_status ON public.investments(status);
CREATE INDEX IF NOT EXISTS idx_investments_asset_type ON public.investments(asset_type);
CREATE INDEX IF NOT EXISTS idx_inv_tx_investment_id ON public.investment_transactions(investment_id);
CREATE INDEX IF NOT EXISTS idx_inv_tx_user_id ON public.investment_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_inv_tx_date ON public.investment_transactions(date);
