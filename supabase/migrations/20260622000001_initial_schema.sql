-- RealtyCRM Database Schema v1.0
-- PostgreSQL via Supabase

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── USERS (extends Supabase auth.users) ──────────────────────────────────────
CREATE TABLE public.users (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'sales_executive'
    CHECK (role IN ('administrator', 'sales_manager', 'sales_executive')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── PROPERTIES ───────────────────────────────────────────────────────────────
CREATE TABLE public.properties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id TEXT NOT NULL UNIQUE, -- e.g. PROP-0001
  name TEXT NOT NULL,
  type TEXT NOT NULL
    CHECK (type IN ('land', 'apartment', 'duplex', 'commercial', 'other')),
  location TEXT NOT NULL,
  price NUMERIC(15,2) NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'reserved', 'sold')),
  images TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── LEADS ────────────────────────────────────────────────────────────────────
CREATE TABLE public.leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id TEXT NOT NULL UNIQUE, -- e.g. LD-0001
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  email_address TEXT,
  preferred_location TEXT,
  budget_min NUMERIC(15,2),
  budget_max NUMERIC(15,2),
  property_type TEXT
    CHECK (property_type IN ('land', 'apartment', 'duplex', 'commercial', 'other')),
  source TEXT NOT NULL
    CHECK (source IN ('website','facebook_ads','instagram_ads','whatsapp','referral','walk_in','property_portals','other')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'archived')),
  assigned_user_id UUID REFERENCES public.users(id),
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── OPPORTUNITIES ────────────────────────────────────────────────────────────
CREATE TABLE public.opportunities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE UNIQUE,
  stage TEXT NOT NULL DEFAULT 'new_lead'
    CHECK (stage IN (
      'new_lead','contacted','interested','inspection_scheduled',
      'inspection_completed','negotiation','payment_processing',
      'closed_won','closed_lost'
    )),
  value NUMERIC(15,2),
  property_id UUID REFERENCES public.properties(id),
  lost_reason TEXT
    CHECK (lost_reason IN ('budget_issues','competitor_purchase','lost_interest','unreachable','other')),
  notes TEXT,
  assigned_user_id UUID REFERENCES public.users(id),
  stage_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── ACTIVITIES ───────────────────────────────────────────────────────────────
CREATE TABLE public.activities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  type TEXT NOT NULL
    CHECK (type IN ('phone_call','whatsapp_message','email','site_visit','meeting')),
  assigned_user_id UUID NOT NULL REFERENCES public.users(id),
  due_date TIMESTAMPTZ NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low','medium','high')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','completed','overdue')),
  notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── INSPECTIONS ──────────────────────────────────────────────────────────────
CREATE TABLE public.inspections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id),
  scheduled_date DATE NOT NULL,
  scheduled_time TIME NOT NULL,
  agent_id UUID NOT NULL REFERENCES public.users(id),
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled','completed','rescheduled','cancelled')),
  feedback TEXT
    CHECK (feedback IN ('interested','not_interested','requires_follow_up')),
  feedback_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── NOTIFICATIONS ────────────────────────────────────────────────────────────
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── WORKFLOW LOGS ────────────────────────────────────────────────────────────
CREATE TABLE public.workflow_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow TEXT NOT NULL,
  lead_id UUID REFERENCES public.leads(id),
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  outcome TEXT NOT NULL CHECK (outcome IN ('success', 'failure')),
  error TEXT
);

-- ─── AUDIT LOGS ───────────────────────────────────────────────────────────────
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── SEQUENCES for human-readable IDs ────────────────────────────────────────
CREATE SEQUENCE IF NOT EXISTS lead_seq START 1;
CREATE SEQUENCE IF NOT EXISTS property_seq START 1;

-- ─── FUNCTIONS ────────────────────────────────────────────────────────────────

-- Auto-generate lead_id
CREATE OR REPLACE FUNCTION generate_lead_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.lead_id IS NULL OR NEW.lead_id = '' THEN
    NEW.lead_id := 'LD-' || LPAD(nextval('lead_seq')::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_lead_id
  BEFORE INSERT ON public.leads
  FOR EACH ROW EXECUTE FUNCTION generate_lead_id();

-- Auto-generate property_id
CREATE OR REPLACE FUNCTION generate_property_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.property_id IS NULL OR NEW.property_id = '' THEN
    NEW.property_id := 'PROP-' || LPAD(nextval('property_seq')::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_property_id
  BEFORE INSERT ON public.properties
  FOR EACH ROW EXECUTE FUNCTION generate_property_id();

-- Update updated_at on row change
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER opportunities_updated_at BEFORE UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER properties_updated_at BEFORE UPDATE ON public.properties FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER activities_updated_at BEFORE UPDATE ON public.activities FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER inspections_updated_at BEFORE UPDATE ON public.inspections FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Update opportunity stage timestamp
CREATE OR REPLACE FUNCTION update_stage_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.stage IS DISTINCT FROM NEW.stage THEN
    NEW.stage_updated_at = NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER opp_stage_updated_at
  BEFORE UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION update_stage_timestamp();

-- Sync property status with opportunity stage
CREATE OR REPLACE FUNCTION sync_property_status()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.property_id IS NOT NULL THEN
    IF NEW.stage = 'payment_processing' THEN
      UPDATE public.properties SET status = 'reserved' WHERE id = NEW.property_id;
    ELSIF NEW.stage = 'closed_won' THEN
      UPDATE public.properties SET status = 'sold' WHERE id = NEW.property_id;
    ELSIF OLD.stage IN ('payment_processing', 'closed_won') AND NEW.stage NOT IN ('payment_processing', 'closed_won') THEN
      UPDATE public.properties SET status = 'available' WHERE id = NEW.property_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_property_on_stage
  AFTER UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION sync_property_status();

-- Mark overdue activities
CREATE OR REPLACE FUNCTION mark_overdue_activities()
RETURNS void AS $$
BEGIN
  UPDATE public.activities
  SET status = 'overdue'
  WHERE status = 'pending'
    AND due_date < NOW();
END;
$$ LANGUAGE plpgsql;

-- ─── ROW-LEVEL SECURITY ───────────────────────────────────────────────────────

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_logs ENABLE ROW LEVEL SECURITY;

-- Helper: get current user's role
CREATE OR REPLACE FUNCTION get_user_role(uid UUID)
RETURNS TEXT AS $$
  SELECT role FROM public.users WHERE id = uid;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Users: all authenticated users can read; admins can write
CREATE POLICY "users_select" ON public.users FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "users_insert" ON public.users FOR INSERT WITH CHECK (get_user_role(auth.uid()) = 'administrator');
CREATE POLICY "users_update" ON public.users FOR UPDATE USING (get_user_role(auth.uid()) = 'administrator' OR auth.uid() = id);

-- Properties: all authenticated can read; admin & manager can write
CREATE POLICY "properties_select" ON public.properties FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "properties_write" ON public.properties FOR ALL USING (get_user_role(auth.uid()) IN ('administrator','sales_manager'));

-- Leads: admins/managers see all; executives see only assigned
CREATE POLICY "leads_select_all" ON public.leads FOR SELECT
  USING (get_user_role(auth.uid()) IN ('administrator','sales_manager'));
CREATE POLICY "leads_select_own" ON public.leads FOR SELECT
  USING (get_user_role(auth.uid()) = 'sales_executive' AND assigned_user_id = auth.uid());
CREATE POLICY "leads_insert" ON public.leads FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "leads_update" ON public.leads FOR UPDATE
  USING (get_user_role(auth.uid()) IN ('administrator','sales_manager') OR assigned_user_id = auth.uid());

-- Opportunities: same scoping as leads
CREATE POLICY "opps_select_all" ON public.opportunities FOR SELECT
  USING (get_user_role(auth.uid()) IN ('administrator','sales_manager'));
CREATE POLICY "opps_select_own" ON public.opportunities FOR SELECT
  USING (
    get_user_role(auth.uid()) = 'sales_executive' AND
    assigned_user_id = auth.uid()
  );
CREATE POLICY "opps_write" ON public.opportunities FOR ALL USING (auth.uid() IS NOT NULL);

-- Activities: all authenticated
CREATE POLICY "activities_select" ON public.activities FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "activities_write" ON public.activities FOR ALL USING (auth.uid() IS NOT NULL);

-- Inspections: all authenticated
CREATE POLICY "inspections_select" ON public.inspections FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "inspections_write" ON public.inspections FOR ALL USING (auth.uid() IS NOT NULL);

-- Notifications: own only
CREATE POLICY "notifications_own" ON public.notifications FOR ALL USING (user_id = auth.uid());

-- Audit logs: admins only
CREATE POLICY "audit_logs_admin" ON public.audit_logs FOR SELECT USING (get_user_role(auth.uid()) = 'administrator');
CREATE POLICY "audit_logs_insert" ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Workflow logs: admins and managers
CREATE POLICY "workflow_logs_read" ON public.workflow_logs FOR SELECT USING (get_user_role(auth.uid()) IN ('administrator','sales_manager'));
CREATE POLICY "workflow_logs_insert" ON public.workflow_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ─── INDEXES ──────────────────────────────────────────────────────────────────
CREATE INDEX idx_leads_assigned_user ON public.leads(assigned_user_id);
CREATE INDEX idx_leads_source ON public.leads(source);
CREATE INDEX idx_leads_status ON public.leads(status);
CREATE INDEX idx_leads_created_at ON public.leads(created_at DESC);
CREATE INDEX idx_opportunities_stage ON public.opportunities(stage);
CREATE INDEX idx_opportunities_lead ON public.opportunities(lead_id);
CREATE INDEX idx_activities_lead ON public.activities(lead_id);
CREATE INDEX idx_activities_status ON public.activities(status);
CREATE INDEX idx_activities_due_date ON public.activities(due_date);
CREATE INDEX idx_inspections_lead ON public.inspections(lead_id);
CREATE INDEX idx_notifications_user ON public.notifications(user_id, read_at);
