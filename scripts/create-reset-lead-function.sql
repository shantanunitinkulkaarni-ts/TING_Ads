-- Safe stored procedure to reset a lead
-- Run this in Supabase SQL Editor
-- Only grants UPDATE permission on leads table to reset specific lead

-- Drop if exists (for re-running)
DROP FUNCTION IF EXISTS reset_lead_by_phone(text);

-- Create the function
CREATE OR REPLACE FUNCTION reset_lead_by_phone(target_phone text)
RETURNS TABLE (
  success boolean,
  message text,
  lead_id uuid
)
LANGUAGE plpgsql
AS $$
DECLARE
  target_lead_id uuid;
BEGIN
  -- Find the lead
  SELECT id INTO target_lead_id FROM leads WHERE phone = target_phone;
  
  IF target_lead_id IS NULL THEN
    RETURN QUERY SELECT false, 'Lead not found', NULL::uuid;
    RETURN;
  END IF;
  
  -- Delete appointments
  DELETE FROM appointments WHERE lead_id = target_lead_id;
  
  -- Delete messages
  DELETE FROM messages WHERE lead_id = target_lead_id;
  
  -- Reset the lead
  UPDATE leads SET
    intent = NULL, 
    property_category = NULL, 
    preferred_areas = ARRAY[]::text[],
    budget_min = NULL, 
    budget_max = NULL, 
    timeline = NULL, 
    family_size = NULL,
    special_requirements = NULL, 
    ai_score = 0, 
    status = 'new', 
    temperature = 'new',
    matched_property_id = NULL, 
    notes = NULL, 
    assigned_to = NULL,
    opted_in = false, 
    opt_in_at = NULL, 
    opt_in_source = NULL,
    consent_confirmed = false, 
    consent_confirmed_at = NULL,
    last_nudge_at = NULL, 
    window_nudge_count = 0, 
    nurture_state = 'active',
    template_touches = 0, 
    last_template_at = NULL, 
    language = 'en',
    pending_appointment_time = NULL, 
    pending_appointment_property_id = NULL,
    pending_appointment_set_at = NULL, 
    conversation_summary = NULL,
    conversation_summary_message_count = NULL, 
    updated_at = NOW()
  WHERE id = target_lead_id;
  
  RETURN QUERY SELECT true, 'Lead reset successfully', target_lead_id;
END;
$$;

-- Grant execute permission to authenticated users (you can call this from your app or SQL)
GRANT EXECUTE ON FUNCTION reset_lead_by_phone(text) TO authenticated;

-- Test it
-- SELECT * FROM reset_lead_by_phone('6393260332');
