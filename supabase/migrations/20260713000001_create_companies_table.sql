-- ─── Multi-tenant SaaS conversion, step 1: companies table ──────────────────
-- The tenant boundary for the whole application. Every business table gets a
-- company_id FK added in later migrations in this series.

CREATE TABLE public.companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  -- 'exempt' = permanently active, never locked by the trial/licensing gate
  -- (used for the platform operator's own company).
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exempt')),
  trial_ends_at TIMESTAMPTZ NOT NULL,
  access_expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Seed the existing single-tenant data as tenant #1, exempt from the
-- trial/licensing lock (it's the platform operator's own company).
INSERT INTO public.companies (name, status, trial_ends_at, access_expires_at)
VALUES ('E-Tech Solutions', 'exempt', NOW(), NOW());
