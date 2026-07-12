-- Cleanup functions and schedule
-- Run after core schema

-- Function to delete expired data (12 months after subscription ends)
CREATE OR REPLACE FUNCTION cleanup_expired_data()
RETURNS void AS $$
DECLARE
  expired_user RECORD;
BEGIN
  -- Find users whose subscription expired more than 12 months ago
  FOR expired_user IN 
    SELECT id FROM ads_users 
    WHERE subscription_status = 'expired' 
    AND subscription_end_date < now() - INTERVAL '12 months'
  LOOP
    -- Delete leads
    DELETE FROM leads WHERE user_id = expired_user.id;
    
    -- Delete campaigns
    DELETE FROM campaigns WHERE user_id = expired_user.id;
    
    -- Delete jobs
    DELETE FROM jobs WHERE user_id = expired_user.id;
    
    -- Delete error logs
    DELETE FROM error_logs WHERE user_id = expired_user.id;
    
    -- Anonymize user (keep for financial records audit trail)
    UPDATE ads_users 
    SET 
      email = 'deleted_' || id::text || '@deleted.com',
      phone = NULL,
      business_name = 'Deleted User',
      meta_business_id = NULL,
      meta_access_token = NULL,
      meta_refresh_token = NULL,
      meta_page_id = NULL,
      meta_waba_id = NULL
    WHERE id = expired_user.id;
    
    RAISE NOTICE 'Cleaned up expired user: %', expired_user.id;
  END LOOP;
  
  -- Delete old error logs (90 days)
  DELETE FROM error_logs WHERE created_at < now() - INTERVAL '90 days' AND resolved = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user statistics
CREATE OR REPLACE FUNCTION get_user_stats(p_user_id uuid)
RETURNS TABLE (
  total_campaigns bigint,
  active_campaigns bigint,
  total_leads bigint,
  leads_today bigint,
  total_spend decimal,
  days_in_trial int
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (SELECT count(*) FROM campaigns WHERE user_id = p_user_id)::bigint,
    (SELECT count(*) FROM campaigns WHERE user_id = p_user_id AND status = 'active')::bigint,
    (SELECT count(*) FROM leads WHERE user_id = p_user_id)::bigint,
    (SELECT count(*) FROM leads WHERE user_id = p_user_id AND created_at::date = current_date)::bigint,
    COALESCE((SELECT sum(spend) FROM campaigns WHERE user_id = p_user_id), 0)::decimal,
    EXTRACT(DAY FROM now() - (SELECT trial_starts_at FROM ads_users WHERE id = p_user_id))::int;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user needs to pay
CREATE OR REPLACE FUNCTION check_trial_expired(p_user_id uuid)
RETURNS boolean AS $$
DECLARE
  user_record RECORD;
BEGIN
  SELECT * INTO user_record FROM ads_users WHERE id = p_user_id;
  
  -- If subscription is active, return false (not expired)
  IF user_record.subscription_status = 'active' THEN
    RETURN false;
  END IF;
  
  -- If trial and more than 7 days, return true (expired)
  IF user_record.subscription_status = 'trial' 
     AND user_record.trial_starts_at < now() - INTERVAL '7 days' THEN
    RETURN true;
  END IF;
  
  RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
