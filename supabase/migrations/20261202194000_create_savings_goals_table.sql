-- ==============================================================================
-- Migración: Metas de Ahorro e Inversión (Fase 3 - Módulo Inversiones)
-- Permite definir objetivos en ARS/USD/USDT/USDC vinculados a ahorros,
-- cartera total, una posición específica o monto manual.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'emergency' CHECK (
    category IN ('emergency', 'travel', 'housing', 'vehicle', 'retirement', 'tech', 'other')
  ),
  target_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('ARS', 'USD', 'USDT', 'USDC')),
  tracking_mode TEXT NOT NULL DEFAULT 'all_savings' CHECK (
    tracking_mode IN ('all_savings', 'all_portfolio', 'investment', 'manual')
  ),
  linked_investment_id UUID DEFAULT NULL REFERENCES public.investments(id) ON DELETE SET NULL,
  manual_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  target_date DATE DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  notes TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Row Level Security (RLS)
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own savings goals" ON public.savings_goals;
CREATE POLICY "Users can manage their own savings goals"
  ON public.savings_goals
  FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Índices de rendimiento
CREATE INDEX IF NOT EXISTS idx_savings_goals_user_id ON public.savings_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_savings_goals_status ON public.savings_goals(status);
CREATE INDEX IF NOT EXISTS idx_savings_goals_linked_inv ON public.savings_goals(linked_investment_id);
