-- Migration 009: Tabela de avaliações de ativos (somente registro no repositório)
CREATE TABLE IF NOT EXISTS public.asset_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticker text NOT NULL,
  name text NOT NULL,
  asset_type text NOT NULL CHECK (asset_type IN ('STOCK', 'CRYPTO')),
  market text,
  evaluation_date date NOT NULL,
  is_current boolean NOT NULL DEFAULT true,
  detail_level text NOT NULL DEFAULT 'COMPLETA' CHECK (detail_level IN ('COMPLETA', 'RESUMIDA')),
  overall_score numeric NOT NULL CHECK (overall_score >= 0 AND overall_score <= 10),
  action text NOT NULL CHECK (action IN ('COMPRAR', 'ACUMULAR', 'MANTER', 'ESPERAR', 'SEGURAR', 'EVITAR', 'TROCAR')),
  verdict text,
  summary text,
  price_at_evaluation numeric,
  price_currency text NOT NULL DEFAULT 'BRL' CHECK (price_currency IN ('BRL', 'USD', 'EUR')),
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  horizons jsonb NOT NULL DEFAULT '{}'::jsonb,
  faq jsonb NOT NULL DEFAULT '[]'::jsonb,
  key_data jsonb NOT NULL DEFAULT '[]'::jsonb,
  strengths text[] NOT NULL DEFAULT '{}',
  weaknesses text[] NOT NULL DEFAULT '{}',
  risks text[] NOT NULL DEFAULT '{}',
  entry_plan text,
  position_size text,
  triggers jsonb NOT NULL DEFAULT '[]'::jsonb,
  scenarios jsonb NOT NULL DEFAULT '[]'::jsonb,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  report_md text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_asset_evaluations_ticker
  ON public.asset_evaluations (ticker);

CREATE INDEX IF NOT EXISTS idx_asset_evaluations_evaluation_date
  ON public.asset_evaluations (evaluation_date DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_asset_evaluations_current_ticker
  ON public.asset_evaluations (ticker)
  WHERE is_current;

ALTER TABLE public.asset_evaluations ENABLE ROW LEVEL SECURITY;
