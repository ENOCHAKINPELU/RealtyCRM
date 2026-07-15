-- ─── Multi-tenant SaaS conversion, step 7: RLS helpers + autofill ───────────

-- Mirrors the existing get_user_role(uid) helper.
CREATE OR REPLACE FUNCTION get_user_company_id(uid UUID)
RETURNS UUID AS $$
  SELECT company_id FROM public.users WHERE id = uid;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- A company is usable if it's exempt from licensing (the operator's own
-- company) or its access hasn't expired yet (trial or a redeemed code).
CREATE OR REPLACE FUNCTION company_is_active(cid UUID)
RETURNS BOOLEAN AS $$
  SELECT COALESCE(
    (SELECT status = 'exempt' OR access_expires_at > NOW() FROM public.companies WHERE id = cid),
    FALSE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Auto-fills company_id on insert when the app omits it, so authenticated
-- client-side inserts don't all need updating in lockstep with the NOT NULL
-- constraint (added in the previous migration). Service-role inserts (no
-- auth.uid()) must still set company_id explicitly in application code.
CREATE OR REPLACE FUNCTION set_company_id_from_user()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.company_id IS NULL THEN
    NEW.company_id := get_user_company_id(auth.uid());
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER autofill_company_id_leads BEFORE INSERT ON public.leads
  FOR EACH ROW EXECUTE FUNCTION set_company_id_from_user();
CREATE TRIGGER autofill_company_id_properties BEFORE INSERT ON public.properties
  FOR EACH ROW EXECUTE FUNCTION set_company_id_from_user();
CREATE TRIGGER autofill_company_id_opportunities BEFORE INSERT ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION set_company_id_from_user();
CREATE TRIGGER autofill_company_id_activities BEFORE INSERT ON public.activities
  FOR EACH ROW EXECUTE FUNCTION set_company_id_from_user();
CREATE TRIGGER autofill_company_id_inspections BEFORE INSERT ON public.inspections
  FOR EACH ROW EXECUTE FUNCTION set_company_id_from_user();
CREATE TRIGGER autofill_company_id_notifications BEFORE INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION set_company_id_from_user();
CREATE TRIGGER autofill_company_id_workflow_logs BEFORE INSERT ON public.workflow_logs
  FOR EACH ROW EXECUTE FUNCTION set_company_id_from_user();
CREATE TRIGGER autofill_company_id_audit_logs BEFORE INSERT ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION set_company_id_from_user();
-- lead_stage_history rows are only ever inserted by the record_stage_change()
-- trigger (fixed in migration 9), which sets company_id explicitly — no
-- autofill needed there. users rows are only ever inserted by service-role
-- routes (invite/signup), which must set company_id explicitly too.
