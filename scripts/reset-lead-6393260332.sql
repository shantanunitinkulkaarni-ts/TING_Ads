-- Reset lead with phone 6393260332
-- Run this in Supabase SQL Editor

-- Find the lead ID
SELECT id, name, phone, status, intent, preferred_areas, budget_min, budget_max 
FROM leads 
WHERE phone = '6393260332';

-- If lead exists, run these to reset:
-- 1. Delete appointments
DELETE FROM appointments WHERE lead_id = '6393260332';

-- 2. Delete messages
DELETE FROM messages WHERE lead_id = '6393260332';

-- 3. Reset the lead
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
WHERE phone = '6393260332';
