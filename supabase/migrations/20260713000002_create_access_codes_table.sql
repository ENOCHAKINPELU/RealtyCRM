-- ─── Multi-tenant SaaS conversion, step 2: access_codes table ───────────────
-- One-time, company-scoped license extension codes. The super-admin generates
-- one after confirming an out-of-band bank transfer; the company redeems it
-- in-app via the redeem_access_code() RPC (added in the RLS migration).

CREATE TABLE public.access_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  extends_days INTEGER NOT NULL DEFAULT 30,
  issued_by UUID NOT NULL REFERENCES public.users(id),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  redeemed_at TIMESTAMPTZ,
  redeemed_by UUID REFERENCES public.users(id),
  notes TEXT
);

CREATE INDEX idx_access_codes_company ON public.access_codes(company_id);

-- At most one unredeemed code per company at a time, to avoid double-issue
-- confusion (and a redemption race where two codes both extend access).
CREATE UNIQUE INDEX idx_access_codes_one_pending_per_company
  ON public.access_codes(company_id) WHERE redeemed_at IS NULL;
