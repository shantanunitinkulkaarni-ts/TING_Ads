# TING Ads Tool - MVP Architecture v2

## Overview
Self-serve Meta ads management for Indian SMBs. Chat-guided, lead-focused, agency-alternative.

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Next.js 14 + TypeScript |
| UI | shadcn/ui + Tailwind |
| Backend | Next.js API Routes |
| Database | Supabase PostgreSQL |
| Auth | Supabase Auth |
| Payments | Razorpay |
| Hosting | Vercel |
| LLM (chat) | GLM-4.5-Flash via Z.ai API |
| Job Processing | Vercel Cron (→ AWS Lambda if needed) |
| Email | Resend |
| WhatsApp | WABA API |

---

## Data Models

### Users Table
```sql
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  phone text,
  pin_hash text NOT NULL,
  business_name text NOT NULL,
  business_type text NOT NULL,
  meta_business_id text,
  meta_access_token text,
  meta_refresh_token text,
  meta_page_id text,
  meta_waba_id text,
  subscription_status text DEFAULT 'trial',
  subscription_end_date date,
  consent_given boolean DEFAULT false,
  consent_date timestamp,
  tos_accepted boolean DEFAULT false,
  tos_accepted_date timestamp,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);
```

### Jobs Table (Critical for reliability)
```sql
CREATE TABLE jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  action text NOT NULL,
  campaign_id uuid,
  payload jsonb,
  status text DEFAULT 'pending',
  idempotency_key text UNIQUE NOT NULL,
  attempts int DEFAULT 0,
  max_attempts int DEFAULT 3,
  last_error text,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);
```

### Campaigns Table
```sql
CREATE TABLE campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  job_id uuid REFERENCES jobs(id),
  meta_campaign_id text,
  meta_ad_set_id text,
  meta_ad_id text,
  name text NOT NULL,
  objective text DEFAULT 'lead_generation',
  status text DEFAULT 'draft',
  daily_budget decimal DEFAULT 200,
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
```

### Leads Table
```sql
CREATE TABLE leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES campaigns(id),
  user_id uuid REFERENCES users(id),
  name text,
  phone text,
  email text,
  source text NOT NULL,
  meta_lead_id text,
  created_at timestamp DEFAULT now(),
  downloaded_at timestamp
);
```

### Financial Records Table (GST compliance)
```sql
CREATE TABLE financial_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  invoice_id text,
  amount decimal,
  currency text DEFAULT 'INR',
  payment_status text,
  payment_date timestamp,
  gstin text,
  invoice_url text,
  created_at timestamp DEFAULT now()
);
```

### Error Logs Table
```sql
CREATE TABLE error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  job_id uuid REFERENCES jobs(id),
  error_type text NOT NULL,
  error_message text,
  error_details jsonb,
  resolved boolean DEFAULT false,
  created_at timestamp DEFAULT now()
);
```

---

## API Structure

### Auth & Onboarding
```
POST /api/auth/register
POST /api/auth/login
POST /api/auth/verify-email
POST /api/auth/request-pin-change
POST /api/auth/change-pin
POST /api/auth/verify-pin

GET /api/onboarding/status
POST /api/onboarding/accept-consent
POST /api/onboarding/accept-tos
POST /api/onboarding/connect-meta
POST /api/onboarding/disconnect-meta
```

### Jobs (Async processing)
```
POST /api/jobs/create
GET /api/jobs/:id
GET /api/jobs/status/:idempotency_key
```

### Campaigns
```
GET /api/campaigns
POST /api/campaigns/create
GET /api/campaigns/:id
PUT /api/campaigns/:id
POST /api/campaigns/:id/publish
POST /api/campaigns/:id/pause
POST /api/campaigns/:id/resume
GET /api/campaigns/:id/preview
```

### Webhooks (Real-time)
```
POST /api/webhooks/meta-leadgen
POST /api/webhooks/meta-campaign-status
POST /api/webhooks/razorpay
```

### Chat
```
POST /api/chat/message
GET /api/chat/history
```

### Leads
```
GET /api/leads
GET /api/leads/export
```

### Analytics
```
GET /api/analytics/overview
GET /api/analytics/campaign/:id
```

### Billing
```
GET /api/billing/status
POST /api/billing/subscribe
POST /api/billing/cancel
```

### Admin
```
GET /api/admin/users
GET /api/admin/jobs
GET /api/admin/errors
POST /api/admin/resend-webhook/:id
POST /api/admin/delete-user/:id
```

### Cron (Vercel)
```
GET /api/cron/process-jobs
GET /api/cron/sync-insights
GET /api/cron/cleanup-expired-data
```

---

## Screen Flow

```
[Landing Page]
    ↓
[Sign Up] → [Email Verify]
    ↓
[DPDP Consent Screen]
    ↓
[Business Type Selection]
    ↓
[PIN Setup] (4-digit + confirm)
    ↓
[Dashboard - Chat First]
    ↓
[Modal: "Connect Meta Account"]
    ↓
[Chat: "Hi, I want to run ads for new leads"]
    ↓
AI guides through:
  1. Campaign objective
  2. Budget (₹200-300/day suggested)
  3. Targeting (location, age, gender)
  4. Creative (upload image, AI generates copy)
    ↓
[Preview + PIN Confirmation]
    ↓
[Job Created → Processing]
    ↓
[Dashboard: "Pending Review" → "Active"]
    ↓
[Day 1 - TOS Agreement Modal]
    ↓
[Day 7 - Trial End → Payment]
```

---

## Job Processing Flow

```
User clicks "Publish"
    ↓
[POST /api/jobs/create]
  - Validates input
  - Creates job with idempotency_key
  - Returns job_id
    ↓
[Background: Vercel Cron /api/cron/process-jobs]
  - Picks up pending jobs
  - Sets status = 'processing'
  - Creates campaign on Meta
  - Creates ad set → ad creative → ad
  - Submits for review
    ↓
[Success] → status = 'done'
[Failure] → status = 'failed', retry if attempts < max
    ↓
[Frontend polls GET /api/jobs/:id]
```

---

## Webhook: Lead Delivery (Real-time)

```
Meta detects new lead
    ↓
[POST /api/webhooks/meta-leadgen]
  - Validates X-Hub-Signature
  - Writes to leads table
  - Increments leads_count
    ↓
[WhatsApp alert to user]
```

---

## Notifications

### Email
- Daily summary (leads, spend, status)
- New lead (instant)
- Campaign approved/rejected
- Budget 80% exhausted
- Trial ending (Day 5, 6, 7)

### WhatsApp
- New lead alert
- Campaign live
- Trial ending

### Superadmin Alerts
- Token refresh failure
- Job failure after max retries
- Payment webhook failure
- Meta API quota exceeded

---

## Security

### PIN System
- 4-digit numeric, bcrypt hashed
- Required for: publish, pause, resume, budget change
- Reset via email OTP

### Token Encryption
- Meta tokens encrypted with pgcrypto (AES-256)
- Auto-refresh 7 days before expiry
- Failed refresh → alert user + superadmin

### 2FA (Optional)
- TOTP via Google Authenticator
- Nudge to enable every 30 days

---

## Data Retention

| Data | Retention |
|------|-----------|
| User account | 12 months after subscription ends |
| Campaigns | 12 months |
| Leads | 12 months |
| Jobs | 12 months |
| Financial records | 7 years (GST compliance) |
| Error logs | 90 days |

### Erasure Policy
- User requests deletion → Delete: users, campaigns, leads, jobs, chat history
- Retain: financial_records (GST compliance, 7 years)
- Anonymize user_id → NULL
- Turnaround: 7 days (DPDP compliance)

---

## MVP Scope

### In Scope
- ✅ Subscription ₹1,499/month
- ✅ 7-day free trial
- ✅ Connect Meta Business account
- ✅ Chat-guided ad creation
- ✅ Ad preview + PIN approval
- ✅ Job queue (async processing)
- ✅ Real-time lead webhook
- ✅ Campaign dashboard + analytics
- ✅ Lead form ads + click-to-WhatsApp ads
- ✅ Leads table + CSV download
- ✅ Email + WhatsApp notifications
- ✅ DPDP consent flow
- ✅ Daily budget limit ₹500/day
- ✅ Superadmin error alerts
- ✅ Insights sync (every 4 hours)

### Out of Scope (T2/T3/Future)
- ❌ Auto-optimization
- ❌ Instagram organic posting
- ❌ WhatsApp bot auto-reply
- ❌ Video generation
- ❌ A/B testing
- ❌ Budget > ₹500/day (requires liability agreement)

---

## Meta Permissions Required

| Permission | Purpose |
|------------|---------|
| ads_management | Create and manage ads |
| pages_manage_posts | Post to Page |
| pages_read_engagement | Read Page insights |
| business_management | Manage Business account |
| instagram_basic | Instagram connection (T2) |
| whatsapp_business_management | WhatsApp click-to-chat |

---

## Business Types (Enum)

```
- salon
- coaching
- real_estate
- restaurant
- retail
- clinic
- other
```

---

## Pricing

| Tier | Price | Features |
|------|-------|----------|
| T1 | ₹1,499/month | Ads only |
| T2 | ₹2,499/month | Ads + Instagram organic (future) |
| T3 | ₹4,999/month | Ads + Instagram + WhatsApp bot (future) |

---

## Next Steps

1. Create database migrations
2. Implement auth flow with DPDP consent
3. Build Meta OAuth connection
4. Create chat interface with GLM-4.5
5. Build job processor (cron endpoint)
6. Implement Meta webhooks
7. Build dashboard UI
8. Connect Razorpay
9. Test with one real user
10. Launch
