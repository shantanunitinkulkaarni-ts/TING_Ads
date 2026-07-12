const META_APP_ID = process.env.META_APP_ID!
const META_APP_SECRET = process.env.META_APP_SECRET!
const META_REDIRECT_URI = process.env.META_REDIRECT_URI || `${process.env.NEXT_PUBLIC_SITE_URL}/api/meta/callback`

const META_SCOPES = [
  'ads_management',
  'pages_manage_posts',
  'pages_read_engagement',
  'business_management',
  'instagram_basic',
  'whatsapp_business_management'
].join(',')

export interface MetaTokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  refresh_token?: string
}

export interface MetaUserPages {
  data: Array<{
    id: string
    name: string
    access_token: string
    category: string
  }>
  paging?: { next: string }
}

export interface MetaBusinessAccounts {
  data: Array<{
    id: string
    name: string
    owner_id: string
  }>
}

export function getMetaOAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: META_APP_ID,
    redirect_uri: META_REDIRECT_URI,
    scope: META_SCOPES,
    response_type: 'code',
    state
  })
  
  return `https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`
}

export async function exchangeMetaCode(code: string): Promise<MetaTokenResponse> {
  const params = new URLSearchParams({
    client_id: META_APP_ID,
    client_secret: META_APP_SECRET,
    redirect_uri: META_REDIRECT_URI,
    code
  })
  
  const response = await fetch(
    `https://graph.facebook.com/v19.0/oauth/access_token?${params.toString()}`
  )
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(`Meta OAuth error: ${JSON.stringify(error)}`)
  }
  
  return response.json()
}

export async function getMetaUserPages(accessToken: string): Promise<MetaUserPages> {
  const response = await fetch(
    `https://graph.facebook.com/v19.0/me/accounts?access_token=${accessToken}`
  )
  
  if (!response.ok) {
    throw new Error('Failed to fetch pages')
  }
  
  return response.json()
}

export async function getMetaBusinessAccounts(accessToken: string): Promise<MetaBusinessAccounts> {
  const response = await fetch(
    `https://graph.facebook.com/v19.0/me/businesses?access_token=${accessToken}`
  )
  
  if (!response.ok) {
    throw new Error('Failed to fetch business accounts')
  }
  
  return response.json()
}

export async function refreshMetaToken(refreshToken: string): Promise<MetaTokenResponse> {
  const params = new URLSearchParams({
    client_id: META_APP_ID,
    client_secret: META_APP_SECRET,
    grant_type: 'fb_exchange_token',
    fb_exchange_token: refreshToken
  })
  
  const response = await fetch(
    `https://graph.facebook.com/v19.0/oauth/access_token?${params.toString()}`
  )
  
  if (!response.ok) {
    throw new Error('Failed to refresh Meta token')
  }
  
  return response.json()
}

export async function getLongLivedToken(shortLivedToken: string): Promise<MetaTokenResponse> {
  const params = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: META_APP_ID,
    client_secret: META_APP_SECRET,
    fb_exchange_token: shortLivedToken
  })
  
  const response = await fetch(
    `https://graph.facebook.com/v19.0/oauth/access_token?${params.toString()}`
  )
  
  if (!response.ok) {
    throw new Error('Failed to get long-lived token')
  }
  
  return response.json()
}
