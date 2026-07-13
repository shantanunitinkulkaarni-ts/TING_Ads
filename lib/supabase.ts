import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createBrowserClient } from '@supabase/ssr'

export type AdsUser = {
  id: string
  email: string
  phone: string | null
  pin_hash: string | null
  business_name: string | null
  business_type: 'salon' | 'coaching' | 'real_estate' | 'restaurant' | 'retail' | 'clinic' | 'other' | null
  meta_business_id: string | null
  meta_access_token: string | null
  meta_refresh_token: string | null
  meta_token_expires_at: string | null
  meta_page_id: string | null
  meta_waba_id: string | null
  subscription_status: 'trial' | 'active' | 'expired' | 'cancelled'
  subscription_start_date: string | null
  subscription_end_date: string | null
  trial_starts_at: string
  consent_given: boolean
  consent_date: string | null
  tos_accepted: boolean
  tos_accepted_date: string | null
  is_superadmin: boolean
  created_at: string
  updated_at: string
}

export type Job = {
  id: string
  user_id: string
  action: 'publish_campaign' | 'pause_campaign' | 'resume_campaign' | 'sync_insights'
  campaign_id: string | null
  payload: Record<string, any> | null
  status: 'pending' | 'processing' | 'done' | 'failed'
  idempotency_key: string
  attempts: number
  max_attempts: number
  last_error: string | null
  created_at: string
  updated_at: string
}

export type Campaign = {
  id: string
  user_id: string
  job_id: string | null
  meta_campaign_id: string | null
  meta_ad_set_id: string | null
  meta_ad_id: string | null
  name: string
  objective: 'lead_generation' | 'traffic' | 'whatsapp'
  status: 'draft' | 'pending_review' | 'active' | 'paused' | 'completed' | 'rejected'
  daily_budget: number
  total_budget: number | null
  start_date: string | null
  end_date: string | null
  targeting: Record<string, any> | null
  creative: Record<string, any> | null
  leads_count: number
  impressions: number
  clicks: number
  spend: number
  rejected_reason: string | null
  created_at: string
  updated_at: string
}

export type Lead = {
  id: string
  campaign_id: string
  user_id: string
  name: string | null
  phone: string | null
  email: string | null
  source: 'lead_form' | 'whatsapp_click'
  meta_lead_id: string | null
  created_at: string
  downloaded_at: string | null
}

export type FinancialRecord = {
  id: string
  user_id: string | null
  invoice_id: string | null
  amount: number
  currency: string
  payment_status: 'pending' | 'completed' | 'failed' | 'refunded'
  payment_date: string | null
  gstin: string | null
  invoice_url: string | null
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  created_at: string
}

export type ErrorLog = {
  id: string
  user_id: string | null
  job_id: string | null
  error_type: 'meta_api' | 'payment' | 'token_refresh' | 'job_processing' | 'webhook'
  error_message: string | null
  error_details: Record<string, any> | null
  resolved: boolean
  created_at: string
}

type Database = {
  public: {
    Tables: {
      // Ads tool tables
      ads_users: { Row: AdsUser; Insert: Partial<AdsUser>; Update: Partial<AdsUser> }
      jobs: { Row: Job; Insert: Partial<Job>; Update: Partial<Job> }
      campaigns: { Row: Campaign; Insert: Partial<Campaign>; Update: Partial<Campaign> }
      ads_leads: { Row: Lead; Insert: Partial<Lead>; Update: Partial<Lead> }
      financial_records: { Row: FinancialRecord; Insert: Partial<FinancialRecord>; Update: Partial<FinancialRecord> }
      error_logs: { Row: ErrorLog; Insert: Partial<ErrorLog>; Update: Partial<ErrorLog> }
      // WhatsApp bot tables (T3-gated, paused — kept for type safety)
      agents: { Row: any; Insert: any; Update: any }
      leads: { Row: any; Insert: any; Update: any }
      properties: { Row: any; Insert: any; Update: any }
      appointments: { Row: any; Insert: any; Update: any }
      messages: { Row: any; Insert: any; Update: any }
      activity_log: { Row: any; Insert: any; Update: any }
      knowledge_gaps: { Row: any; Insert: any; Update: any }
      team_members: { Row: any; Insert: any; Update: any }
      superadmins: { Row: any; Insert: any; Update: any }
      support_tickets: { Row: any; Insert: any; Update: any }
      support_chat_logs: { Row: any; Insert: any; Update: any }
      wa_transactions: { Row: any; Insert: any; Update: any }
      subscription_events: { Row: any; Insert: any; Update: any }
      demo_rate_limits: { Row: any; Insert: any; Update: any }
    }
    Views: Record<string, any>
    Functions: {
      cleanup_expired_data: { Args: {}; Returns: void }
      get_user_stats: { Args: { p_user_id: string }; Returns: Record<string, any> }
      check_trial_expired: { Args: { p_user_id: string }; Returns: boolean }
    }
  }
}

type AdsSupabaseClient = SupabaseClient<Database>

let _supabaseAdmin: AdsSupabaseClient | null = null
let _supabase: AdsSupabaseClient | null = null

export function getSupabaseAdmin(): AdsSupabaseClient {
  if (!_supabaseAdmin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) throw new Error('Supabase env vars missing')
    _supabaseAdmin = createClient<Database>(url, key, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
  }
  return _supabaseAdmin!
}

export function getSupabase(): AdsSupabaseClient {
  if (!_supabase) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !key) throw new Error('Supabase env vars missing')
    _supabase = createBrowserClient<Database>(url, key)
  }
  return _supabase!
}

export const supabaseAdmin = new Proxy({} as AdsSupabaseClient, {
  get(_target, prop) {
    return (getSupabaseAdmin() as any)[prop]
  }
})

export const supabase = new Proxy({} as AdsSupabaseClient, {
  get(_target, prop) {
    return (getSupabase() as any)[prop]
  }
})
