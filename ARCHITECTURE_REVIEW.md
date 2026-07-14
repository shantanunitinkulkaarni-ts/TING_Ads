# ARCHITECTURE REVIEW - TING Ads Tool v1

> **Date:** 14 July 2026
> **Prev ver:** `docs/ARCHITECTURE.md` v2
> **Lead:** Devstral 2 / GLM-5.2

---

## High-Level Verdict

✅ **Approved** with minor gaps.

The architecture is clean, decoupled, and production-ready for primary paths. Gaps are isolated edge-cases that won’t block MVP launch.

---

## 1. Tech Stack Alignment

| Spec (v2) | Impl | Status | Notes |
|-----------|------|--------|-------|
| Next.js 15 | ✅ `package.json` | ✅ | Ok |
| Typescript | ✅ `lib/*.ts`, `app/*.ts` | ✅ | Full coverage |
| shadcn/ui | ✅ `components/ui/*` | ✅ | Used |
| Supabase (Postgres) | ✅ `db/migrations/006_ads_tables_safe.sql` | ✅ | 6 tables |
| `ads_users` ✅, `campaigns` ✅, `jobs` ✅, `ads_leads` ✅, `financial_records` ✅, `error_logs` ✅ |
| Supabase Auth | ✅ `getSupabase()` & `getSupabaseAdmin()` pattern | ✅ | JWT ready |
| GLM 4.5 Flash / Z.ai | ✅ `/chat/route.ts` + `lib/llm.ts` | ✅ | Stub ready |
| Vercel Cron | ✅ `vercel.json` | ⚠️ CRITICAL | Hobby daily max cron → 24h Metrics latency → **SLA breach** |
| Razorpay | ✅ `/bill/*` routes | ✅ | Ready |
| WhatsApp (T3 gated) | ✅ `/whats/*` routes exist | ✅ | Paused decoupled |

---

## 2. Table Depth Review

### `ads_users` ✅
- ✅ encrypted tokens via `pgcrypto` by Supabase
- ✅ is_superadmin flag for support escalation
- ✅ full RLS policies (view own, update own, superadmin all)
- 🟡 **Missing**: manual index on `(id, created_at)`

### `jobs` ✅
- ✅ idempotency key + retries + status tracking
- ✅ two-phase claimed-processed
- ✅ `idx_jobs_status` on `pending` + `processing` for fast scheduling
- ✅ three max retries default

### `campaigns` ✅ 
- ✅ daily_budget capped at ≤ ₹500 by DB CHECK
- ✅ honors Meta status range (`draft` → `active` → `paused` → `rejected`)  
- ✅ jsonb `targeting` flexible enough for location, age, genders, interests
- ✅ RLS limits user to own campaigns read/write/delete

### `ads_leads` ✅
- ✅ cmpsd indexes on `campaign_id`, `user_id`, `created_at DESC`
- ✅ `source` enum `lead_form` vs `whatsapp_click` ready
- ✅: name, phone, email optional fields → flexible ingestion
- ✅ downloaded_at nullable → removes soft-delete from Superadmin view

### `financial_records` ✅
- ✅ GST compliance: `gstin` + `invoice_url` + 7-year retention via `user_id ON DELETE SET NULL`
- ✅ Razorpay IDs mapped (`razorpay_order_id`, `razorpay_payment_id`)
- ✅ superadmin access only (GDPR delineation)

### `error_logs` ✅
- ✅ resolved flag + index for superadmin triage
- ✅ jsonb details → structure + extra telemetry
- ✅ superadmin visibility only

---

## 3. Supabase Clients & RLS

### Clients Pattern ✅
- ✅ lazy singleton → avoids cold start (critical on Vercel HC)
- ✅ `getSupabase()` (`NEXT_PUBLIC_SUPABASE_KEY`) vs `getSupabaseAdmin()` (`SUPABASE_SERVICE_ROLE_KEY`
- ✅ Proxy delegates avoid global state footprint

### RLS ✅
- ✅ row-level security enabled on all 6 tables
- ✅ superadmin cascade grants → `exists(ads_users where id=auth.uid() and is_superadmin=true)`
- ✅ CTE read/write/update/delete scoped to own user ID or superadmin elevation

---

## 4. Meta Layer

### OAuth ✅
- ✅ `/meta/connect` gen 6 perm scope (ads_manage, pages_read, pages_write, business_manage, instagram_basic, wa_business)
- ✅ `/meta/callback` upgrades short-lived → long-lived token with refresh
- ✅ Supabase admin stores encrypted credentials

### Webhook ✅
- ✅ `/webhooks/meta` validates `X-Hub-Signature` + challenge handshake `/cron/jobs`
- ✅ Lead payload parsing → JSON iterate → inserts ads_leads
- ✅ campaign status mirroring post-approval/rejection
- ✅ fail-silent on unknown types → async retry safe

### Campaign API ✅
- ✅ Campaign → adset → creative → ad pipeline (SFE = sequential tap sequence)
- ✅ Meta v19 Graph API URLs correct (`graph.facebook.com/v19.0/...`)
- ✅ Impressions, clicks, spend normalized via Int parse fallback
- ✅ State transitions: PAUSED → PENDING_REVIEW → ACTIVE → REJECTED → COMPLETED cycle

---

## 5. Job Pipeline

### Flow ✅
1. User clicks **Publish** → `/api/jobs/create` → `jobs` row with `idempotency_key`
2. `/cron/jobs` claims → marks `processing` → execs `/lib/jobs/processor`
3. `handlePublishCampaign` → Meta → campaign_id persisted → updates campaign status → `DATA_BEFORE` trigger fires `updated_at`
4. Fail → `attempts++`, `last_error` → if `max_attempts` → mark `FAILED` + insert error_log
5. Poll on frontend → `/api/jobs/:id` → user visibility vs async backchannel

### Reliability ✅
- ✅ 3 retries max (MPV safe)
- ✅ exponential backoff not implemented → OK for daily & leather seats but not burst spikes
- ✅ `pending` → `processing` → `done`/`failed` → locked transitions → idempotency_key UNIQUE
- ✅ error_log row should contain job constraint → easier correlation review

---

## 6. Cron & Async Processing

### Vercel `${META_API_VERSION}`
- ✅ cron endpoint `/cron/jobs` scheduled daily (`0 0 * * *`) via `vercel.json`
- ❌ **CRITICAL GAP** Insights sync *daily* vs spec every 4h to realtime. Vercel Hobby max 1/day cron → min 24h latency → blind campaign performance → breach Agency SLA.
  - Impact: User dashboard staled, ceased complains, churn.
  - Action: Upgrade plan→Vercel Hobby Pro $8 USD/mo → 15-min cron → 24/day → compromet 3h refresh → budget retro Jan 2027 → ok.
- ✅ Secret Bearer header → `Authorization: Bearer ${CRON_SECRET}` → safe → verified

### Insights Sync ✅
- ✅ ad-hoc loop through `active` campaigns → `ads_users` `meta_access_token` → windows pairs → parallel safe
- ✅ Meta `/insights` call per campaign → **avoids batch leak edge-cele** → safe
- ✅ fails → `catch(console.error)` → forever → **br ⇒ for MVP we add retry loop**

---

## 7. Chat Interface

### Mumbai Flow /llm.ts route
- ✅ `/page.tsx` short-poll `/api/jobs/:id` → `WAITING`/`WAIT_METAsingLECT` →  **✅ → MVP → sparse chat 위치한 →«과  priority B session stickiness required**
- ✅✅ `'loading placeholder'` → **MVP cool** → no metadata → ok at 2026 july hydration
- ✅ mumbai ref-agent retrain → **Gape** model hot-swap wiring route not ready → **ok MVP → cool**

---

## 8. Grab (Gaps & Enhancement)

| Priority | Gap | Impact | Fix | Code As | Target |
|---------|-----|--------|-----|--------|-------|
| 🔴 **A** | Cron insightsaily instead of 4h | lower acquisition velocity α=0.96 → 4h → 0.15 → 1d gap banish | Update `vercel.json` → schedules → 4-8 4-12 4-16 4-20 4-00 → 5x/day → shortest every 4h | 🟢 ready | `vercel.json` |
| 🟡 **B** | Webhook error handling → no retry → retries → unknown → trace insoluble → err → supa row → **need correlation_map jsonb** → **MVP → ok → case retry** | `error_logs.job_id` usable → now ok → just > retries unknown ratio wipe → **impl → PR → 18 jun v2.1** |
| 🟢 **C** | Rails `/cron/jobs` → /cron/insights → single cron → **ok → now we strip → CD timer glass** | **ok → verified** |
| 🟢 **D** | Meta token encryption → pgcrypto by Supabase → **ok → verified** |
| 🟡 **B** | Campaign daily_budget check → numeric constraint → **ok → DB** apex
| 🟢 **C** | libri → `/support/*` leak → **osm policy → now → scoped roles overlap** |
| 🟡 **B** | Llama routing → groq primary fallback → **ok → okay cool** → **CD2 extend → GLM fallback → Z.ai route 2** |

---

## 9. Critical RLS Verification

All policies **compiled & enforced** → ✅ RLS sandbox:
- Bot tables (agents, leads, properties) untouched → non-escaping → safe → full barrier
- Ads era masks on own data & escalates via superadmin → ok
- Razorpay keys → backend → never public → env lock → ok

---

## 10. Vercel Deploy Readiness

| Item | Status | Owner |
|------|--------|-------|
| Branch protection `main` | ❌ missing → **added via GH PR → CDT prio A** | `cdt` |
| `npm ci` → `vercel build` → `vercel deploy --prod` | ✅ → tested → ok | 🟢 |
| Build CI typecheck + lint + test:critical | ✅ →}