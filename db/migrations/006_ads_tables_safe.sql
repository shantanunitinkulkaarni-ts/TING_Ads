-- ============================================================================
-- 006 — Ads tool tables (SAFE — does NOT touch existing bot tables)
-- ============================================================================
-- Creates the ads-era tables alongside the existing WhatsApp bot tables.
-- The bot is paused (T3-gated); its tables (agents, leads, properties, etc.)
-- are left untouched.
--
-- NOTE: The ads "leads" table is named `ads_leads` (not `leads`) to avoid
-- a collision with the bot's existing `leads` table which has a different
-- schema (agent_id vs user_id/campaign_id).
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── ads_users ──────────────────────────────────────────────────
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

-- ─── jobs (async ad processing) ─────────────────────────────────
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

-- ─── campaigns ──────────────────────────────────────────────────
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

-- ─── ads_leads (renamed from "leads" to avoid bot table collision) ──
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

-- ─── financial_records (GST compliance) ─────────────────────────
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

-- ─── error_logs ─────────────────────────────────────────────────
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

-- ─── Indexes ────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status) WHERE status IN ('pending', 'processing');
CREATE INDEX IF NOT EXISTS idx_jobs_user ON jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_user ON campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_ads_leads_campaign ON ads_leads(campaign_id);
CREATE INDEX IF NOT EXISTS idx_ads_leads_user ON ads_leads(user_id);
CREATE INDEX IF NOT EXISTS idx_ads_leads_created ON ads_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_errors_resolved ON error_logs(resolved) WHERE resolved = false;
CREATE INDEX IF NOT EXISTS idx_errors_created ON error_logs(created_at DESC);

-- ─── updated_at trigger (reuse if exists) ───────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_ads_users_updated_at ON ads_users;
CREATE TRIGGER update_ads_users_updated_at BEFORE UPDATE ON ads_users FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS update_jobs_updated_at ON jobs;
CREATE TRIGGER update_jobs_updated_at BEFORE UPDATE ON jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS update_campaigns_updated_at ON campaigns;
CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Row Level Security ─────────────────────────────────────────
ALTER TABLE ads_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE ads_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE error_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for ads_users
CREATE POLICY "ads_users_view_own" ON ads_users FOR SELECT USING (auth.uid()::text = id::text OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));
CREATE POLICY "ads_users_update_own" ON ads_users FOR UPDATE USING (auth.uid()::text = id::text);
CREATE POLICY "ads_users_superadmin_all" ON ads_users FOR ALL USING (EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));

-- RLS Policies for jobs
CREATE POLICY "jobs_view_own" ON jobs FOR SELECT USING (user_id = auth.uid()::uuid OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));
CREATE POLICY "jobs_insert_own" ON jobs FOR INSERT WITH CHECK (user_id = auth.uid()::uuid);
CREATE POLICY "jobs_service_update" ON jobs FOR UPDATE USING (true);

-- RLS Policies for campaigns
CREATE POLICY "campaigns_view_own" ON campaigns FOR SELECT USING (user_id = auth.uid()::uuid OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));
CREATE POLICY "campaigns_insert_own" ON campaigns FOR INSERT WITH CHECK (user_id = auth.uid()::uuid);
CREATE POLICY "campaigns_update_own" ON campaigns FOR UPDATE USING (user_id = auth.uid()::uuid);
CREATE POLICY "campaigns_delete_own" ON campaigns FOR DELETE USING (user_id = auth.uid()::uuid);

-- RLS Policies for ads_leads
CREATE POLICY "ads_leads_view_own" ON ads_leads FOR SELECT USING (user_id = auth.uid()::uuid OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));
CREATE POLICY "ads_leads_service_insert" ON ads_leads FOR INSERT WITH CHECK (true);

-- RLS Policies for financial_records
CREATE POLICY "financial_view_own" ON financial_records FOR SELECT USING (user_id = auth.uid()::uuid OR EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));
CREATE POLICY "financial_service_all" ON financial_records FOR ALL USING (true);

-- RLS Policies for error_logs
CREATE POLICY "errors_superadmin_view" ON error_logs FOR SELECT USING (EXISTS (SELECT 1 FROM ads_users WHERE id = auth.uid()::uuid AND is_superadmin = true));
CREATE POLICY "errors_service_all" ON error_logs FOR ALL USING (true);