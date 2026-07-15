-- ─── Multi-tenant SaaS conversion, step 8: RLS policy rewrite ───────────────
-- Every policy below is scoped by company_id in addition to whatever it
-- checked before. This is the migration that actually creates tenant
-- isolation — everything before it was preparation.
--
-- Also tightens three pre-existing policies that were far broader than
-- intended (any authenticated user, any role, any tenant): users_select,
-- leads_insert, opps_write. Left as-is they'd still be broad post-migration,
-- just broad-per-tenant instead of broad-globally — not acceptable given
-- they're being touched anyway.

-- ═══ USERS ═══
-- users_select was `auth.uid() IS NOT NULL` — any authenticated user could
-- read every user row platform-wide. Fixed to same-company-or-self.
DROP POLICY IF EXISTS "users_select" ON public.users;
CREATE POLICY "users_select" ON public.users FOR SELECT
  USING (auth.uid() = id OR company_id = get_user_company_id(auth.uid()));

DROP POLICY IF EXISTS "users_insert" ON public.users;
CREATE POLICY "users_insert" ON public.users FOR INSERT
  WITH CHECK (
    get_user_role(auth.uid()) = 'administrator'
    AND company_id = get_user_company_id(auth.uid())
    AND role <> 'super_admin'
  );
-- (In practice, both real user-creation paths — invite and self-serve signup
-- — go through service-role routes that bypass RLS entirely, exactly like
-- the existing invite route already does. This policy is defense-in-depth
-- against a direct PostgREST call, not the primary guard.)

DROP POLICY IF EXISTS "users_update" ON public.users;
CREATE POLICY "users_update" ON public.users FOR UPDATE
  USING (
    (get_user_role(auth.uid()) = 'administrator' AND company_id = get_user_company_id(auth.uid()))
    OR auth.uid() = id
  );

-- RLS predicates can't restrict which *columns* of an already-permitted row
-- get changed. Without this guard, any user could self-promote their role or
-- rewrite their own company_id to another tenant's UUID and read that
-- tenant's data through every other "company_id = get_user_company_id(...)"
-- policy below — i.e. this closes a full cross-tenant breach vector, not
-- just a permissions nicety.
CREATE OR REPLACE FUNCTION prevent_self_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.uid() = OLD.id
     AND (NEW.role IS DISTINCT FROM OLD.role OR NEW.company_id IS DISTINCT FROM OLD.company_id) THEN
    RAISE EXCEPTION 'cannot self-modify role or company_id';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_no_self_escalation ON public.users;
CREATE TRIGGER users_no_self_escalation
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION prevent_self_privilege_escalation();

-- ═══ LEADS ═══
DROP POLICY IF EXISTS "leads_select_all" ON public.leads;
CREATE POLICY "leads_select_all" ON public.leads FOR SELECT
  USING (
    company_id = get_user_company_id(auth.uid())
    AND company_is_active(company_id)
    AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager')
  );

DROP POLICY IF EXISTS "leads_select_own" ON public.leads;
CREATE POLICY "leads_select_own" ON public.leads FOR SELECT
  USING (
    company_id = get_user_company_id(auth.uid())
    AND company_is_active(company_id)
    AND get_user_role(auth.uid()) = 'sales_executive'
    AND assigned_user_id = auth.uid()
  );

-- leads_insert was `auth.uid() IS NOT NULL` — any authenticated user, any
-- tenant, could insert a lead into any company. Fixed to same-company-only.
DROP POLICY IF EXISTS "leads_insert" ON public.leads;
CREATE POLICY "leads_insert" ON public.leads FOR INSERT
  WITH CHECK (company_id = get_user_company_id(auth.uid()));

DROP POLICY IF EXISTS "leads_update" ON public.leads;
CREATE POLICY "leads_update" ON public.leads FOR UPDATE
  USING (
    company_id = get_user_company_id(auth.uid())
    AND company_is_active(company_id)
    AND (get_user_role(auth.uid()) IN ('administrator', 'sales_manager') OR assigned_user_id = auth.uid())
  );

-- ═══ PROPERTIES ═══
DROP POLICY IF EXISTS "properties_select" ON public.properties;
CREATE POLICY "properties_select" ON public.properties FOR SELECT
  USING (company_id = get_user_company_id(auth.uid()) AND company_is_active(company_id));

DROP POLICY IF EXISTS "properties_write" ON public.properties;
CREATE POLICY "properties_write" ON public.properties FOR ALL
  USING (
    company_id = get_user_company_id(auth.uid())
    AND company_is_active(company_id)
    AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager')
  )
  WITH CHECK (
    company_id = get_user_company_id(auth.uid())
    AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager')
  );

-- ═══ OPPORTUNITIES ═══
DROP POLICY IF EXISTS "opps_select_all" ON public.opportunities;
CREATE POLICY "opps_select_all" ON public.opportunities FOR SELECT
  USING (
    company_id = get_user_company_id(auth.uid())
    AND company_is_active(company_id)
    AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager')
  );

DROP POLICY IF EXISTS "opps_select_own" ON public.opportunities;
CREATE POLICY "opps_select_own" ON public.opportunities FOR SELECT
  USING (
    company_id = get_user_company_id(auth.uid())
    AND company_is_active(company_id)
    AND get_user_role(auth.uid()) = 'sales_executive'
    AND assigned_user_id = auth.uid()
  );

-- opps_write was `auth.uid() IS NOT NULL` — any authenticated user, any
-- role, any tenant, could insert/update/delete any opportunity. Fixed to
-- same-company-only (role tightening beyond that is unrelated pre-existing
-- scope and not part of this migration).
DROP POLICY IF EXISTS "opps_write" ON public.opportunities;
CREATE POLICY "opps_write" ON public.opportunities FOR ALL
  USING (company_id = get_user_company_id(auth.uid()) AND company_is_active(company_id))
  WITH CHECK (company_id = get_user_company_id(auth.uid()));

-- ═══ ACTIVITIES ═══
DROP POLICY IF EXISTS "activities_select" ON public.activities;
CREATE POLICY "activities_select" ON public.activities FOR SELECT
  USING (company_id = get_user_company_id(auth.uid()) AND company_is_active(company_id));

DROP POLICY IF EXISTS "activities_write" ON public.activities;
CREATE POLICY "activities_write" ON public.activities FOR ALL
  USING (company_id = get_user_company_id(auth.uid()) AND company_is_active(company_id))
  WITH CHECK (company_id = get_user_company_id(auth.uid()));

-- ═══ INSPECTIONS ═══
DROP POLICY IF EXISTS "inspections_select" ON public.inspections;
CREATE POLICY "inspections_select" ON public.inspections FOR SELECT
  USING (company_id = get_user_company_id(auth.uid()) AND company_is_active(company_id));

DROP POLICY IF EXISTS "inspections_write" ON public.inspections;
CREATE POLICY "inspections_write" ON public.inspections FOR ALL
  USING (company_id = get_user_company_id(auth.uid()) AND company_is_active(company_id))
  WITH CHECK (company_id = get_user_company_id(auth.uid()));

-- ═══ NOTIFICATIONS ═══
DROP POLICY IF EXISTS "notifications_own" ON public.notifications;
CREATE POLICY "notifications_own" ON public.notifications FOR ALL
  USING (user_id = auth.uid() AND company_id = get_user_company_id(auth.uid()))
  WITH CHECK (user_id = auth.uid() AND company_id = get_user_company_id(auth.uid()));

-- ═══ AUDIT LOGS ═══
DROP POLICY IF EXISTS "audit_logs_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_admin" ON public.audit_logs FOR SELECT
  USING (company_id = get_user_company_id(auth.uid()) AND get_user_role(auth.uid()) = 'administrator');

DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_insert" ON public.audit_logs FOR INSERT
  WITH CHECK (company_id = get_user_company_id(auth.uid()));

-- ═══ WORKFLOW LOGS ═══
DROP POLICY IF EXISTS "workflow_logs_read" ON public.workflow_logs;
CREATE POLICY "workflow_logs_read" ON public.workflow_logs FOR SELECT
  USING (company_id = get_user_company_id(auth.uid()) AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager'));

DROP POLICY IF EXISTS "workflow_logs_insert" ON public.workflow_logs;
CREATE POLICY "workflow_logs_insert" ON public.workflow_logs FOR INSERT
  WITH CHECK (company_id = get_user_company_id(auth.uid()));

-- ═══ LEAD STAGE HISTORY ═══
DROP POLICY IF EXISTS "stage_history_select" ON public.lead_stage_history;
CREATE POLICY "stage_history_select" ON public.lead_stage_history FOR SELECT
  USING (company_id = get_user_company_id(auth.uid()));

DROP POLICY IF EXISTS "stage_history_insert" ON public.lead_stage_history;
CREATE POLICY "stage_history_insert" ON public.lead_stage_history FOR INSERT
  WITH CHECK (company_id = get_user_company_id(auth.uid()));

-- ═══ COMPANIES ═══
-- "Oversight only": super_admin gets full access to the companies table
-- itself, but NO bypass clause is added to any tenant business table above
-- — a super_admin's company_id is NULL, so `company_id = get_user_company_id(...)`
-- never matches for them anywhere else. They see the company list; nothing else.
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "companies_super_admin_all" ON public.companies;
CREATE POLICY "companies_super_admin_all" ON public.companies FOR ALL
  USING (get_user_role(auth.uid()) = 'super_admin')
  WITH CHECK (get_user_role(auth.uid()) = 'super_admin');

-- Narrow carve-out: a company must be able to read its own trial/access
-- status to render the /billing-locked screen.
DROP POLICY IF EXISTS "companies_select_own" ON public.companies;
CREATE POLICY "companies_select_own" ON public.companies FOR SELECT
  USING (id = get_user_company_id(auth.uid()));

-- ═══ ACCESS CODES ═══
-- super_admin only — no direct company-admin policy. Redemption goes through
-- the SECURITY DEFINER RPC below so it can atomically row-lock, mark
-- redeemed, and extend access in one transaction (a plain UPDATE policy
-- couldn't close the double-redeem race the same way).
ALTER TABLE public.access_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "access_codes_super_admin_all" ON public.access_codes;
CREATE POLICY "access_codes_super_admin_all" ON public.access_codes FOR ALL
  USING (get_user_role(auth.uid()) = 'super_admin')
  WITH CHECK (get_user_role(auth.uid()) = 'super_admin');

CREATE OR REPLACE FUNCTION redeem_access_code(p_code TEXT)
RETURNS TIMESTAMPTZ AS $$
DECLARE
  v_row public.access_codes%ROWTYPE;
  v_new_expiry TIMESTAMPTZ;
BEGIN
  IF get_user_role(auth.uid()) <> 'administrator' THEN
    RAISE EXCEPTION 'only a company administrator may redeem an access code';
  END IF;

  SELECT * INTO v_row FROM public.access_codes
    WHERE code = p_code AND company_id = get_user_company_id(auth.uid()) AND redeemed_at IS NULL
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid or already-used code';
  END IF;

  UPDATE public.access_codes
    SET redeemed_at = NOW(), redeemed_by = auth.uid()
    WHERE id = v_row.id;

  UPDATE public.companies
    SET access_expires_at = GREATEST(access_expires_at, NOW()) + (v_row.extends_days || ' days')::INTERVAL
    WHERE id = v_row.company_id
    RETURNING access_expires_at INTO v_new_expiry;

  RETURN v_new_expiry;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ═══ PLATFORM SETTINGS ═══
-- Every company needs to see where to send payment; only super_admin can edit.
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform_settings_read_all" ON public.platform_settings;
CREATE POLICY "platform_settings_read_all" ON public.platform_settings FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "platform_settings_super_admin_write" ON public.platform_settings;
CREATE POLICY "platform_settings_super_admin_write" ON public.platform_settings FOR ALL
  USING (get_user_role(auth.uid()) = 'super_admin')
  WITH CHECK (get_user_role(auth.uid()) = 'super_admin');
