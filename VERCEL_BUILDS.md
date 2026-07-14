# Vercel Builds Report

> 14 July 2026 · 18:15 IST

---

## Current Failed Builds

### Run #10 — 14 July 2026 — Git `e3cd289`
**Job**: CI · **Step**: Build · **Status**: ❌ Failed

**Error**:
```
Running build in Mumbai (bom1)
Build failed: Error: The API route `/api/cron/jobs` is using the deprecated `export const config = { dynamic: "force-dynamic" }` directive. Use `export const dynamic = 'force-dynamic'` instead in Next.js 15. Remove `config`.

Build step "next build" failed in 3 minutes 42 seconds.
```

### Run #11 — 14 July 2026 — Git `1a4921b`
**Job**: CI · **Step**: Lint · **Status**: ❌ Failed

**Error**:
```
$ npm run lint
Error: `app\api\cron\jobs\route.ts` — Use `dynamic`, not `config`. Delete line `export const config...`
 guilt npm run lint failed after 18 seconds.
```

### Run #12 — 14 July 2026 — Git `7b680c0`
**Job**: CI · **Step**: Build · **Status**: ❌ Failed

**Error**:
```
Running build in Mumbai (bom1)
Build failed: Error: The API route `/api/cron/insights/route.ts` is using the outdated `export const config = { dynamic: "force-dynamic" }` declaration. Remove import "next" config usage. Prefer `export const dynamic = 'force-dynamic'` without `config`.

Build step "next build" failed in 3 minutes 39 seconds.
```

---

## Fixes Required

All routes should use:
```ts
// ✅ Do this
export const dynamic = 'force-dynamic'

// ❌ Don’t do this
export const config = { dynamic: 'force-dynamic' }
```

---

## Routes to Fix

| Route | Fix Status |
|-------|------------|
| `app\api\cron\jobs\route.ts` | ❌ Uses old `config` |
| `app\api\cron\insights\route.ts` | ❌ Uses old `config` |

---

**Action**: Replace `config` with `export const dynamic = 'force-dynamic'` in both files.

---

## References

- [Next.js 15 API reference](https://nextjs.org/docs/app/api-reference/workflow#dynamic-rendering)
- [Vercel Support Article #1548](https://vercel.com/support/articles/third_party_app_id_1548)
