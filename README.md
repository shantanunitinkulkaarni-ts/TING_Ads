# TING Ads Tool

Self-serve Meta ads management for Indian SMBs.

This repo is the ads pivot. The codebase still contains the earlier TING / LeadNest WhatsApp real-estate assistant modules, but new product work should treat the ads flow as the primary app surface unless a task explicitly says otherwise.

## Current Stack

- Next.js 14 + React + TypeScript
- Supabase Postgres and Supabase Auth
- Meta Graph API / OAuth for ads account connection
- GLM chat flow for guided campaign creation
- Razorpay for billing
- Vercel for hosting and cron
- Playwright for tests

## Important Paths

- `app/page.tsx` - public landing page
- `app/dashboard/page.tsx` - ads dashboard
- `app/api/chat/route.ts` - guided campaign chat
- `app/api/meta/*` - Meta OAuth connection
- `app/api/billing/*` - Razorpay billing
- `lib/jobs/processor.ts` - async campaign job processing
- `docs/ARCHITECTURE.md` - ads MVP architecture
- `docs/TING_SOURCE_OF_TRUTH.md` - legacy WhatsApp assistant source of truth

## Local Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:critical
```
