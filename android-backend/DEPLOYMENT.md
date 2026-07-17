# TING Android Backend Deployment

This backend must be deployed separately from the OpenCode webapp.

Recommended public URL:

```text
https://api.ting.convorian.in
```

Meta callback URL:

```text
https://api.ting.convorian.in/api/meta/callback
```

## Recommended Host

Use Vercel first. It is the least work for this Next.js backend and gives HTTPS automatically.

Render is also fine as a Node web service.

AWS is possible, but it adds more setup than we need right now.

## Production Environment Variables

Set these on the deployment host:

```env
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

CRON_SECRET=

GLM_API_KEY=
AI_BASE_URL=https://api.z.ai/api/paas/v4
AI_MODEL=glm-4.5-flash

META_APP_ID=
META_APP_SECRET=
META_WEBHOOK_VERIFY_TOKEN=

NEXT_PUBLIC_APP_URL=https://api.ting.convorian.in
META_REDIRECT_URI=https://api.ting.convorian.in/api/meta/callback

DEV_OTP_ENABLED=true
DEV_OTP_CODE=123456
DEV_META_ENABLED=false
```

`DEV_OTP_ENABLED=true` is acceptable only while we do not have a paid SMS/WhatsApp OTP provider. `DEV_META_ENABLED` must be `false` for real Meta testing.

## Vercel Settings

Project root:

```text
backend
```

Build command:

```text
pnpm build
```

Install command:

```text
pnpm install --frozen-lockfile
```

Output directory:

```text
.next
```

## After Deploy

Check:

```text
https://api.ting.convorian.in/api/health
```

Expected:

```json
{
  "service": "ting-core",
  "status": "ready"
}
```

Then update Meta app settings:

```text
Valid OAuth Redirect URI:
https://api.ting.convorian.in/api/meta/callback
```

Webhook callback:

```text
https://api.ting.convorian.in/api/webhooks/meta/leadgen
```

Verify token:

```text
META_WEBHOOK_VERIFY_TOKEN value from the deployed environment
```
