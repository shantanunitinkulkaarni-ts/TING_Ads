-- Function to increment campaign leads count
CREATE OR REPLACE FUNCTION increment_campaign_leads(campaign_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE campaigns
  SET leads_count = leads_count + 1
  WHERE id = campaign_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
