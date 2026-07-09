-- ─── Migration: Comprehensive additions ──────────────────────────────────────
-- Run this in Supabase SQL Editor

-- 1. Add lead_id to notifications (used by notification API + page)
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_lead_id ON public.notifications(lead_id);

-- 2. Add notes to leads (used by QuickNoteButton)
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS notes TEXT;

-- 3. Add score to leads (0–100, auto-computed)
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS score INTEGER DEFAULT 0;

-- 4. Expand leads.property_type check constraint
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_property_type_check;
ALTER TABLE public.leads ADD CONSTRAINT leads_property_type_check
  CHECK (property_type IN ('land','apartment','duplex','bungalow','terrace','detached','semi_detached','commercial','other'));

-- 5. Expand properties.type check constraint
ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_type_check;
ALTER TABLE public.properties ADD CONSTRAINT properties_type_check
  CHECK (type IN ('land','apartment','duplex','bungalow','terrace','detached','semi_detached','commercial','other'));

-- 6. Add metadata to workflow_logs
ALTER TABLE public.workflow_logs ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- 7. Add created_at to audit_logs (original schema has `timestamp`)
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- 8. Add stage_updated_at to opportunities (already in schema but ensure it exists)
ALTER TABLE public.opportunities ADD COLUMN IF NOT EXISTS stage_updated_at TIMESTAMPTZ DEFAULT NOW();

-- 9. Lead stage history table
CREATE TABLE IF NOT EXISTS public.lead_stage_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  opportunity_id UUID NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  from_stage TEXT,
  to_stage TEXT NOT NULL,
  changed_by UUID REFERENCES public.users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_stage_history_lead ON public.lead_stage_history(lead_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_stage_history_opp ON public.lead_stage_history(opportunity_id);

-- RLS for stage history
ALTER TABLE public.lead_stage_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "stage_history_select" ON public.lead_stage_history;
CREATE POLICY "stage_history_select" ON public.lead_stage_history FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "stage_history_insert" ON public.lead_stage_history;
CREATE POLICY "stage_history_insert" ON public.lead_stage_history FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- 10. Trigger: auto-insert stage history on opportunity stage change
CREATE OR REPLACE FUNCTION record_stage_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.stage IS DISTINCT FROM NEW.stage THEN
    INSERT INTO public.lead_stage_history (opportunity_id, lead_id, from_stage, to_stage, changed_at)
    VALUES (NEW.id, NEW.lead_id, OLD.stage, NEW.stage, NOW());
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS opp_stage_history ON public.opportunities;
CREATE TRIGGER opp_stage_history
  AFTER UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION record_stage_change();

-- 11. Function to compute lead score (call manually or via cron)
CREATE OR REPLACE FUNCTION compute_lead_score(lead_uuid UUID)
RETURNS INTEGER AS $$
DECLARE
  v_budget_min NUMERIC;
  v_budget_max NUMERIC;
  v_source TEXT;
  v_activity_count INTEGER;
  v_days_since_activity INTEGER;
  v_has_inspection BOOLEAN;
  v_opp_stage TEXT;
  v_score INTEGER := 0;
BEGIN
  -- Get lead data
  SELECT budget_min, budget_max, source INTO v_budget_min, v_budget_max, v_source
  FROM public.leads WHERE id = lead_uuid;

  -- Budget score (0-25): higher budget = higher score
  IF v_budget_max IS NOT NULL THEN
    IF v_budget_max >= 100000000 THEN v_score := v_score + 25;
    ELSIF v_budget_max >= 50000000 THEN v_score := v_score + 20;
    ELSIF v_budget_max >= 20000000 THEN v_score := v_score + 15;
    ELSIF v_budget_max >= 10000000 THEN v_score := v_score + 10;
    ELSE v_score := v_score + 5;
    END IF;
  END IF;

  -- Source score (0-20): referral and walk-in convert better
  CASE v_source
    WHEN 'referral' THEN v_score := v_score + 20;
    WHEN 'walk_in' THEN v_score := v_score + 18;
    WHEN 'website' THEN v_score := v_score + 12;
    WHEN 'property_portals' THEN v_score := v_score + 10;
    WHEN 'whatsapp' THEN v_score := v_score + 8;
    WHEN 'facebook_ads' THEN v_score := v_score + 6;
    WHEN 'instagram_ads' THEN v_score := v_score + 5;
    ELSE v_score := v_score + 3;
  END CASE;

  -- Activity count score (0-25)
  SELECT COUNT(*) INTO v_activity_count FROM public.activities WHERE lead_id = lead_uuid AND status = 'completed';
  IF v_activity_count >= 5 THEN v_score := v_score + 25;
  ELSIF v_activity_count >= 3 THEN v_score := v_score + 18;
  ELSIF v_activity_count >= 1 THEN v_score := v_score + 10;
  END IF;

  -- Has inspection score (+15)
  SELECT EXISTS(SELECT 1 FROM public.inspections WHERE lead_id = lead_uuid AND status IN ('completed','scheduled'))
  INTO v_has_inspection;
  IF v_has_inspection THEN v_score := v_score + 15;
  END IF;

  -- Opportunity stage score (0-15)
  SELECT stage INTO v_opp_stage FROM public.opportunities WHERE lead_id = lead_uuid;
  CASE v_opp_stage
    WHEN 'payment_processing' THEN v_score := v_score + 15;
    WHEN 'negotiation' THEN v_score := v_score + 12;
    WHEN 'inspection_completed' THEN v_score := v_score + 10;
    WHEN 'inspection_scheduled' THEN v_score := v_score + 8;
    WHEN 'interested' THEN v_score := v_score + 5;
    WHEN 'contacted' THEN v_score := v_score + 2;
    ELSE NULL;
  END CASE;

  -- Cap at 100
  IF v_score > 100 THEN v_score := 100; END IF;

  -- Update the lead
  UPDATE public.leads SET score = v_score WHERE id = lead_uuid;

  RETURN v_score;
END;
$$ LANGUAGE plpgsql;

-- 12. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_leads_score ON public.leads(score DESC);
CREATE INDEX IF NOT EXISTS idx_inspections_scheduled_date ON public.inspections(scheduled_date, status);
CREATE INDEX IF NOT EXISTS idx_workflow_logs_outcome ON public.workflow_logs(outcome);
CREATE INDEX IF NOT EXISTS idx_workflow_logs_executed_at ON public.workflow_logs(executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_assigned_user_id ON public.leads(assigned_user_id);

-- Updated_at triggers (safe to recreate)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_leads_updated_at ON leads;
CREATE TRIGGER update_leads_updated_at BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_opportunities_updated_at ON opportunities;
CREATE TRIGGER update_opportunities_updated_at BEFORE UPDATE ON opportunities FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_properties_updated_at ON properties;
CREATE TRIGGER update_properties_updated_at BEFORE UPDATE ON properties FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
