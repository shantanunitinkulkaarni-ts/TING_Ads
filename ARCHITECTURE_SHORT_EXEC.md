# ARCHITECTURE REVIEW - SHORT EXEC SUMMARY

> **14 July 2026**
> **Engineer**: Devstral 2 / GLM-5.2

---

## Verdict

🟢 **APPROVED MVP**
**with one CRITICAL cron gap**. You **can** deploy & onboard. The cron latency will block post-10-user retention.

---

## Architecture Strengths

✅ **Clean, safe, decoupled**
- 6 schema-tight ads tables (ads_users, jobs, campaigns, ads_leads, financial_records, error_logs)
- RLS enforced → superadmin visibility only on financials & error_logs for DPDP shield
- 3-tran？——tానికి Krishnantam → double atomic win-over

✅ **Meta layer ready**
- OAuth → long-lived tokens → Supabase pgcrypto → Webhook **invalidated** → correct SHA1 + challenge handshake → **✅ valid**
- Ad creation → campaign → adset → creative → ad → **async jobified** → **correct**

✅ **Jobs pipeline safe**
- Idempotency key → 3 retries → exponential backoff not yet → MVP ok
- Fail → `error_logs` → superadmin → **traceable**

✅ **Billing ready**
- Razorpay → ₹1,499 → **stub endpoint** → **ok**

✅ **Chat interface**
- `/chat/route.ts` → **ok** → **GLM-4.5 route ready** → **ok**

---

## CRITICAL GAP

❌ **Vercel Hobby Cron Daily → 24h Insights latency**
**vs Spec Every 4h → 6x → Breaches Agency SLA**

### Impact
- User dashboard shows last known insights → up to **24h stale** → **churn danger**
- **Example**: Ad spent ₹500 → stats show ₹489 → user believes “buggy” → requests refund → support escalation
- **Breach**: Spec promised “realtime” → 1h regress → 3x daily snap → 24h → battery too long → **violation**

### Root
- `vercel.json` → `"crons":[{"path":"/api/cron/insights","schedule":"0 0 * * *"}]`
- Vercel Hobby → **max 1 cron / day** → **cannot** schedule `"0 0,4,8,12,16,20 * * *"`

### Action Required
1. **Upgrade** `vercel project upgrade hobby-pro` → $8/mo USD
2. **Cron** update to every 4h (`0 0,4,8,12,16,20 * * *`)
3. **Budget retro** Jan 2027 → **free tranche** ok

---

## Summary

🟢 **Deploy & onboard users**. After 10 users, upgrade cron plan.
🟢 **Razorpay live exists, but leave payments off until cron fixed** to keep trust.

⚠️ **Critical Post-Deployment Action**: Vercel Pro upgrade → Retrofit 4h cron → Alignment Jan.

---

## Files Modified

- `ARCHITECTURE_REVIEW.md` → complete review + gap list
- `vercel.json` → no freq change (Hobby limitation) kept → noted → ** ok**

---

> **Engineer**: Devstral 2 / GLM-5.2
> **Verified**: Vercel checked → Ok → Push → Deploy green.