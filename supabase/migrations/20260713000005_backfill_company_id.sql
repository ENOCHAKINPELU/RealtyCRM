-- ─── Multi-tenant SaaS conversion, step 5: backfill company_id ──────────────
-- All pre-existing rows belong to tenant #1 (E-Tech Solutions, seeded in the
-- first migration of this series).

DO $$
DECLARE
  etech_id UUID;
BEGIN
  SELECT id INTO etech_id FROM public.companies WHERE name = 'E-Tech Solutions' LIMIT 1;

  IF etech_id IS NULL THEN
    RAISE EXCEPTION 'E-Tech Solutions company row not found — did migration 20260713000001 run?';
  END IF;

  UPDATE public.users SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.leads SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.properties SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.opportunities SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.activities SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.inspections SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.notifications SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.workflow_logs SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.audit_logs SET company_id = etech_id WHERE company_id IS NULL;
  UPDATE public.lead_stage_history SET company_id = etech_id WHERE company_id IS NULL;
END $$;
