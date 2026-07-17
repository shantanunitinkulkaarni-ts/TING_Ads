import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { exchangeMetaCode, getLongLivedToken, getMetaUserPages, getMetaBusinessAccounts, verifyMetaOAuthState } from '@/lib/meta/oauth'

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const errorParam = searchParams.get('error')

  let status = 'success'
  let message = ''

  if (errorParam) {
    status = 'error'
    message = 'Meta authentication was cancelled or failed.'
  } else if (!code || !state) {
    status = 'error'
    message = 'Invalid callback parameters.'
  } else {
    try {
      const supabase = getSupabaseAdmin()

      let userId: string | null = null
      try {
        userId = verifyMetaOAuthState(state)
      } catch {
        status = 'error'
        message = 'Invalid or expired state token. Please try connecting again.'
      }

      if (status === 'success' && userId) {
        const { data: existingUser } = await supabase
          .from('ads_users')
          .select('id')
          .eq('id', userId)
          .maybeSingle()

        if (!existingUser) {
          await supabase
            .from('ads_users')
            .insert({ id: userId, email: '', consent_given: false, trial_starts_at: new Date().toISOString() })
        }

        const tokenData = await exchangeMetaCode(code)
        const longLivedToken = await getLongLivedToken(tokenData.access_token)
        const pages = await getMetaUserPages(longLivedToken.access_token)
        const businesses = await getMetaBusinessAccounts(longLivedToken.access_token)

        const primaryPage = pages.data?.[0]
        const primaryBusiness = businesses.data?.[0]
        const expiresIn = longLivedToken.expires_in || 5184000
        const expiresAt = new Date(Date.now() + expiresIn * 1000)

        await supabase
          .from('ads_users')
          .update({
            meta_business_id: primaryBusiness?.id || null,
            meta_access_token: longLivedToken.access_token,
            meta_token_expires_at: expiresAt.toISOString(),
            meta_page_id: primaryPage?.id || null,
          })
          .eq('id', userId)

        message = 'Meta account connected successfully!'
      }
    } catch (err: any) {
      status = 'error'
      message = err.message || 'Something went wrong during connection.'
    }
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>${status === 'success' ? 'Connected' : 'Error'} — TING Ads</title>
  <style>
    body { margin:0; padding:0; font-family:system-ui,-apple-system,sans-serif; background:#FAFAFB; display:flex; align-items:center; justify-content:center; min-height:100vh; }
    .card { background:#fff; border-radius:16px; padding:48px 40px; text-align:center; box-shadow:0 4px 24px rgba(0,0,0,0.06); max-width:400px; width:90%; }
    .icon { font-size:48px; margin-bottom:16px; }
    h1 { font-size:24px; font-weight:700; color:#15161B; margin:0 0 8px 0; }
    p { font-size:14px; color:#6B6860; margin:0 0 24px 0; line-height:1.5; }
    a { display:inline-block; padding:12px 24px; border-radius:10px; background:linear-gradient(135deg,#4F46E5,#7C3AED); color:#fff; font-size:14px; font-weight:600; text-decoration:none; border:none; cursor:pointer; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${status === 'success' ? '✅' : '❌'}</div>
    <h1>${status === 'success' ? 'Meta Connected!' : 'Connection Failed'}</h1>
    <p>${message}</p>
    <a href="/dashboard?meta=connected">Go to Dashboard</a>
  </div>
  <script>
    setTimeout(function() { window.location.href = '/dashboard?meta=connected'; }, ${status === 'success' ? 2000 : 4000});
  </script>
</body>
</html>`

  return new NextResponse(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  })
}
