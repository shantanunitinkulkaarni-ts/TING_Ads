-- TING Ads Tool - Safe Schema (no conflicts with WhatsApp bot)
-- Run this in Supabase SQL Editor

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users Table
CREATE TABLE IF NOT EXISTS ads_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  phone text,
  pin_hash text,
  business_name text,
  business_type text CHECK (business_type IN ('salon', 'coaching', 'real_estate', 'restaurant', 'retail', 'clinic', 'other')),
  meta_business_id text,
  meta_access_token text,
  meta_refresh_token text,
  meta_token_expires_at timestamp,
  meta_page_id text,
  meta_waba_id text,
  subscription_status text DEFAULT 'trial' CHECK (subscription_status IN ('trial', 'active', 'expired', 'cancelled')),
  subscription_start_date date,
  subscription_end_date date,
  trial_starts_at timestamp DEFAULT now(),
  consent_given boolean DEFAULT false,
  consent_date timestamp,
  tos_accepted boolean DEFAULT false,
  tos_accepted_date timestamp,
  is_superadmin boolean DEFAULT false,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);

-- Jobs Table (async processing)
CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES ads_users(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('publish_campaign', 'pause_campaign', 'resume_campaign', 'sync_insights')),
  campaign_id uuid,
  payload jsonb,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'done', 'failed')),
  idempotency_key text UNIQUE NOT NULL,
  attempts int DEFAULT 0,
  max_attempts int DEFAULT 3,
  last_error text,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);

-- Campaigns Table
CREATE TABLE IF NOT EXISTS campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES ads_users(id) ON DELETE CASCADE,
  job_id uuid REFERENCES jobs(id),
  meta_campaign_id text,
  meta_ad_set_id text,
  meta_ad_id text,
  name text NOT NULL,
  objective text DEFAULT 'lead_generation' CHECK (objective IN ('lead_generation', 'traffic', 'whatsapp')),
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'active', 'paused', 'completed', 'rejected')),
  daily_budget decimal DEFAULT 200 CHECK (daily_budget > 0 AND daily_budget <= 500),
  total_budget decimal,
  start_date date,
  end_date date,
  targeting jsonb,
  creative jsonb,
  leads_count int DEFAULT 0,
  impressions int DEFAULT 0,
  clicks int DEFAULT 0,
  spend decimal DEFAULT 0,
  rejected_reason text,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);

-- Financial Records Table (GST compliance)
CREATE TABLE IF NOT EXISTS financial_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES ads_users(id) ON DELETE SET NULL,
  invoice_id text UNIQUE,
  amount decimal NOT NULL,
  currency text DEFAULT 'INR',
  payment_status text DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
  payment_date timestamp,
  gstin text,
  invoice_url text,
  razorpay_order_id text,
  razorpay_payment_id text,
  created_at timestamp DEFAULT now()
);

-- Error Logs Table
CREATE TABLE IF NOT EXISTS error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES ads_users(id) ON DELETE SET NULL,
  job_id uuid REFERENCES jobs(id) ON DELETE SET NULL,
  error_type text NOT NULL CHECK (error_type IN ('meta_api', 'payment', 'token_refresh', 'job_processing', 'webhook')),
  error_message text,
  error_details jsonb,
  resolved boolean DEFAULT false,
  created_at timestamp DEFAULT now()
);

-- Ads Leads Table (separate from WhatsApp bot leads table)
CREATE TABLE IF NOT EXISTS ads_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id uuid REFERENCES ads_users(id) ON DELETE CASCADE,
  name text,
  phone text,
  email text,
  source text NOT NULL CHECK (source IN ('lead_form', 'whatsapp_click')),
  meta_lead_id text,
  created_at timestamp DEFAULT now(),
  downloaded_at timestamp
);

-- Chat history table for GLM conversations
CREATE TABLE IF NOT EXISTS chat_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES ads_users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  created_at timestamp DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status) WHERE status IN ('pending', 'processing');
CREATE INDEX IF NOT EXISTS idx_jobs_user ON jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_user ON campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_ads_leads_campaign ON ads_leads(campaign_id);
CREATE INDEX IF NOT EXISTS idx_ads_leads_user ON ads_leads(user_id);
CREATE INDEX IF NOT EXISTS idx_ads_leads_created ON ads_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_errors_resolved ON error_logs(resolved) WHERE resolved = false;
CREATE INDEX IF NOT EXISTS idx_errors_created ON error_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_history_user ON chat_history(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_history_created ON chat_history(created_at DESC);

-- Updated at trigger function
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers
DROP TRIGGER IF EXISTS update_ads_users_updated_at ON ads_users;
CREATE TRIGGER update_ads_users_updated_at BEFORE UPDATE ON ads_users FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS update_jobs_updated_at ON jobs;
CREATE TRIGGER update_jobs_updated_at BEFORE UPDATE ON jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS update_campaigns_updated_at ON campaigns;
CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Row Level Security
ALTER TABLE ads_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE error_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ads_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- ads_users
DROP POLICY IF EXISTS "Users can view own profile" ON ads_users;
CREATE POLICY "Users can view own profile" ON ads_users FOR SELECT USING (auth.uid()::text = id::text OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));

DROP POLICY IF EXISTS "Users can update own profile" ON ads_users;
CREATE POLICY "Users can update own profile" ON ads_users FOR UPDATE USING (auth.uid()::text = id::text);

DROP POLICY IF EXISTS "Superadmin can do everything" ON ads_users;
CREATE POLICY "Superadmin can do everything" ON ads_users FOR ALL USING (EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));

DROP POLICY IF EXISTS "Users can create own profile" ON ads_users;
CREATE POLICY "Users can create own profile" ON ads_users FOR INSERT WITH CHECK (auth.uid()::text = id::text);

-- jobs
DROP POLICY IF EXISTS "Users can view own jobs" ON jobs;
CREATE POLICY "Users can view own jobs" ON jobs FOR SELECT USING (user_id = auth.uid()::uuid OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));

DROP POLICY IF EXISTS "Users can create own jobs" ON jobs;
CREATE POLICY "Users can create own jobs" ON jobs FOR INSERT WITH CHECK (user_id = auth.uid()::uuid);

DROP POLICY IF EXISTS "Service role can update jobs" ON jobs;
CREATE POLICY "Service role can update jobs" ON jobs FOR UPDATE USING (true);

-- campaigns
DROP POLICY IF EXISTS "Users can view own campaigns" ON campaigns;
CREATE POLICY "Users can view own campaigns" ON campaigns FOR SELECT USING (user_id = auth.uid()::uuid OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));

DROP POLICY IF EXISTS "Users can create own campaigns" ON campaigns;
CREATE POLICY "Users can create own campaigns" ON campaigns FOR INSERT WITH CHECK (user_id = auth.uid()::uuid);

DROP POLICY IF EXISTS "Users can update own campaigns" ON campaigns;
CREATE POLICY "Users can update own campaigns" ON campaigns FOR UPDATE USING (user_id = auth.uid()::uuid);

DROP POLICY IF EXISTS "Users can delete own campaigns" ON campaigns;
CREATE POLICY "Users can delete own campaigns" ON campaigns FOR DELETE USING (user_id = auth.uid()::uuid);

-- ads_leads
DROP POLICY IF EXISTS "Users can view own leads" ON ads_leads;
CREATE POLICY "Users can view own leads" ON ads_leads FOR SELECT USING (user_id = auth.uid()::uuid OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));

DROP POLICY IF EXISTS "Service role can insert leads" ON ads_leads;
CREATE POLICY "Service role can insert leads" ON ads_leads FOR INSERT WITH CHECK (true);

-- financial_records
DROP POLICY IF EXISTS "Users can view own financial records" ON financial_records;
CREATE POLICY "Users can view own financial records" ON financial_records FOR SELECT USING (user_id = auth.uid()::uuid OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));

DROP POLICY IF EXISTS "Service role can manage financial records" ON financial_records;
CREATE POLICY "Service role can manage financial records" ON financial_records FOR ALL USING (true);

-- error_logs
DROP POLICY IF EXISTS "Superadmin can view error logs" ON error_logs;
CREATE POLICY "Superadmin can view error logs" ON error_logs FOR SELECT USING (EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));

DROP POLICY IF EXISTS "Service role can manage error logs" ON error_logs;
CREATE POLICY "Service role can manage error logs" ON error_logs FOR ALL USING (true);

-- chat_history
DROP POLICY IF EXISTS "Users can view own chat history" ON chat_history;
CREATE POLICY "Users can view own chat history" ON chat_history FOR SELECT USING (user_id = auth.uid()::uuid);

DROP POLICY IF EXISTS "Service role can manage chat history" ON chat_history;
CREATE POLICY "Service role can manage chat history" ON chat_history FOR ALL USING (true);

-- Function to increment campaign leads count
CREATE OR REPLACE FUNCTION increment_campaign_leads(campaign_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE campaigns SET leads_count = leads_count + 1 WHERE id = campaign_id;
END;
$$;
