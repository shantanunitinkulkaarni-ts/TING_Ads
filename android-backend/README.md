# TING Core Service

Backend for the TING Android app and future WhatsApp channel.

## Current Backend Bundle

- Supabase/Postgres core schema with business-level isolation.
- Authenticated business onboarding endpoint.
- Four-digit PIN hashing; raw PINs are never stored.
- Campaign guardrails with a default Rs 500 daily cap.
- AI chat with OpenAI-compatible providers and fallback source reporting.
- Meta OAuth/manual connection, campaign publishing, pause/resume, budget changes.
- Meta webhook lead ingestion.
- Job queue processing and insight sync.
- Health and launch readiness endpoints.
- Automated backend tests.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Add Supabase, AI, Meta, cron, and app URL values.
3. Apply every SQL file in `supabase/migrations/` in order.
4. Run tests and build:

```powershell
.\node_modules\.bin\tsx.cmd --test tests/**/*.test.ts
.\node_modules\.bin\tsc.cmd --noEmit
.\node_modules\.bin\next.cmd build
```

5. Check readiness:

```text
GET /api/health
GET /api/launch/readiness
```

The Android app calls this service. It never calls Meta directly.
