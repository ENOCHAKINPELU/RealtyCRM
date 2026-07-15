-- ─── Multi-tenant SaaS conversion, step 6: enforce company_id ───────────────
-- Defensive check that the backfill actually covered every row, THEN lock
-- company_id to NOT NULL (all tables except users, which stays nullable for
-- the super_admin role — enforced instead by the two-column CHECK below).

DO $$
DECLARE
  remaining INT;
BEGIN
  SELECT
    (SELECT count(*) FROM public.leads WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.properties WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.opportunities WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.activities WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.inspections WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.notifications WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.workflow_logs WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.audit_logs WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.lead_stage_history WHERE company_id IS NULL) +
    (SELECT count(*) FROM public.users WHERE company_id IS NULL)
  INTO remaining;

  IF remaining > 0 THEN
    RAISE EXCEPTION 'Backfill incomplete: % rows still have NULL company_id', remaining;
  END IF;
END $$;

ALTER TABLE public.leads ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.properties ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.opportunities ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.activities ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.inspections ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.notifications ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.workflow_logs ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.audit_logs ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.lead_stage_history ALTER COLUMN company_id SET NOT NULL;
-- users.company_id intentionally stays nullable (NULL only for super_admin).

CREATE INDEX idx_users_company_id ON public.users(company_id);
CREATE INDEX idx_leads_company_id ON public.leads(company_id);
CREATE INDEX idx_properties_company_id ON public.properties(company_id);
CREATE INDEX idx_opportunities_company_id ON public.opportunities(company_id);
CREATE INDEX idx_activities_company_id ON public.activities(company_id);
CREATE INDEX idx_inspections_company_id ON public.inspections(company_id);
CREATE INDEX idx_notifications_company_id ON public.notifications(company_id);
CREATE INDEX idx_workflow_logs_company_id ON public.workflow_logs(company_id);
CREATE INDEX idx_audit_logs_company_id ON public.audit_logs(company_id);
CREATE INDEX idx_lead_stage_history_company_id ON public.lead_stage_history(company_id);

-- Add the super_admin role and enforce it can only exist without a company,
-- while every other role must belong to exactly one company.
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE public.users ADD CONSTRAINT users_role_check
  CHECK (role IN ('super_admin', 'administrator', 'sales_manager', 'sales_executive'));

ALTER TABLE public.users ADD CONSTRAINT users_role_company_id_check
  CHECK (
    (role = 'super_admin' AND company_id IS NULL)
    OR (role <> 'super_admin' AND company_id IS NOT NULL)
  );
