-- ─── Multi-tenant SaaS conversion, step 9: trigger fixes ────────────────────
-- Two pre-existing bugs in the 2026-07-04 auto-follow-up triggers, fixed here
-- because this migration necessarily rewrites these exact functions anyway
-- (they need company_id propagation to keep inserting valid rows):
--   1. create_inspection_followup() read NEW.assigned_user_id, but
--      `inspections` has no such column — it's `agent_id`. Every inspection
--      insert has been throwing inside this trigger since 2026-07-04.
--   2. All three functions insert into `activities.created_by`, a column
--      that was never added to the table. Same runtime error.
-- record_stage_change() is also updated to propagate company_id onto the
-- lead_stage_history rows it inserts.

ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.users(id);

CREATE OR REPLACE FUNCTION create_inspection_followup()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO activities (
    lead_id,
    company_id,
    type,
    assigned_user_id,
    due_date,
    priority,
    status,
    notes,
    created_by,
    created_at
  )
  VALUES (
    NEW.lead_id,
    NEW.company_id,
    'phone_call',
    NEW.agent_id,
    NEW.scheduled_date + INTERVAL '3 days',
    'medium',
    'pending',
    'Follow-up call after inspection on ' || TO_CHAR(NEW.scheduled_date, 'YYYY-MM-DD HH:MI'),
    NEW.agent_id,
    NOW()
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION create_negotiation_followup()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.stage = 'negotiation' AND OLD.stage != 'negotiation' THEN
    INSERT INTO activities (
      lead_id,
      company_id,
      type,
      assigned_user_id,
      due_date,
      priority,
      status,
      notes,
      created_by,
      created_at
    )
    VALUES (
      NEW.lead_id,
      NEW.company_id,
      'meeting',
      NEW.assigned_user_id,
      NOW() + INTERVAL '1 day',
      'high',
      'pending',
      'Schedule negotiation meeting with prospect',
      NEW.assigned_user_id,
      NOW()
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION create_interested_followup()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.stage = 'interested' AND OLD.stage != 'interested' THEN
    INSERT INTO activities (
      lead_id,
      company_id,
      type,
      assigned_user_id,
      due_date,
      priority,
      status,
      notes,
      created_by,
      created_at
    )
    VALUES (
      NEW.lead_id,
      NEW.company_id,
      'whatsapp_message',
      NEW.assigned_user_id,
      NOW() + INTERVAL '2 hours',
      'high',
      'pending',
      'Send property details & availability via WhatsApp',
      NEW.assigned_user_id,
      NOW()
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION record_stage_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.stage IS DISTINCT FROM NEW.stage THEN
    INSERT INTO public.lead_stage_history (opportunity_id, lead_id, company_id, from_stage, to_stage, changed_at)
    VALUES (NEW.id, NEW.lead_id, NEW.company_id, OLD.stage, NEW.stage, NOW());
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
