-- Automatic follow-up creation when inspection is scheduled
CREATE OR REPLACE FUNCTION create_inspection_followup()
RETURNS TRIGGER AS $$
BEGIN
  -- Create a follow-up activity 3 days after inspection date
  INSERT INTO activities (
    lead_id,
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
    'phone_call',
    NEW.assigned_user_id,
    NEW.scheduled_date + INTERVAL '3 days',
    'medium',
    'pending',
    'Follow-up call after inspection on ' || TO_CHAR(NEW.scheduled_date, 'YYYY-MM-DD HH:MI'),
    NEW.assigned_user_id,
    NOW()
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_inspection_followup ON inspections;
CREATE TRIGGER trigger_inspection_followup
AFTER INSERT ON inspections
FOR EACH ROW
EXECUTE FUNCTION create_inspection_followup();

-- Automatic follow-up when opportunity moves to negotiation stage
CREATE OR REPLACE FUNCTION create_negotiation_followup()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger if stage changed TO negotiation
  IF NEW.stage = 'negotiation' AND OLD.stage != 'negotiation' THEN
    INSERT INTO activities (
      lead_id,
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

DROP TRIGGER IF EXISTS trigger_negotiation_followup ON opportunities;
CREATE TRIGGER trigger_negotiation_followup
AFTER UPDATE ON opportunities
FOR EACH ROW
EXECUTE FUNCTION create_negotiation_followup();

-- Automatic follow-up when lead is moved to interested stage
CREATE OR REPLACE FUNCTION create_interested_followup()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger if stage changed TO interested
  IF NEW.stage = 'interested' AND OLD.stage != 'interested' THEN
    INSERT INTO activities (
      lead_id,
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

DROP TRIGGER IF EXISTS trigger_interested_followup ON opportunities;
CREATE TRIGGER trigger_interested_followup
AFTER UPDATE ON opportunities
FOR EACH ROW
EXECUTE FUNCTION create_interested_followup();
