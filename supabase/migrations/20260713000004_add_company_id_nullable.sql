-- ─── Multi-tenant SaaS conversion, step 4: add company_id (nullable) ────────
-- Nullable for now; backfilled in the next migration, then locked to NOT NULL
-- (except on users, which stays nullable for the super_admin role) after that.

ALTER TABLE public.users ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.leads ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.properties ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.opportunities ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.activities ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.inspections ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.notifications ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.workflow_logs ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.audit_logs ADD COLUMN company_id UUID REFERENCES public.companies(id);
ALTER TABLE public.lead_stage_history ADD COLUMN company_id UUID REFERENCES public.companies(id);
