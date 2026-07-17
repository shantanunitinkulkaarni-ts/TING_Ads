'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabase } from '@/lib/supabase'

const G = {
  bg: '#0a0a0f',
  surface: 'rgba(255,255,255,0.03)',
  surfaceHover: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.06)',
  borderHover: 'rgba(255,255,255,0.1)',
  text: '#e8e6e3',
  muted: 'rgba(232,230,227,0.5)',
  mutedMore: 'rgba(232,230,227,0.3)',
  primary: '#6366f1',
  primaryLight: 'rgba(99,102,241,0.1)',
  secondary: '#a855f7',
  green: '#22c55e',
  grad: 'linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #06b6d4 100%)',
  glow: '0 0 40px rgba(99,102,241,0.15)',
}

export default function LoginPage() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [authMethod, setAuthMethod] = useState<'google' | 'email'>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mfaPrompt, setMfaPrompt] = useState(false)
  const [mfaCode, setMfaCode] = useState('')

  const finishLogin = async (supabase: any, userId: string) => {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aal?.nextLevel === 'aal2' && aal.nextLevel !== aal.currentLevel) {
      setMfaPrompt(true); setIsLoading(false); return
    }
    await routeIn(supabase, userId)
  }

  const routeIn = async (supabase: any, userId: string) => {
    const { data: sa } = await supabase.from('superadmins').select('auth_user_id').eq('auth_user_id', userId).maybeSingle()
    router.push(sa ? '/admin' : '/')
  }

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setIsLoading(true)
    try {
      const supabase = getSupabase()
      const { data: factors } = await supabase.auth.mfa.listFactors()
      const factor = (factors?.totp || [])[0]
      if (!factor) throw new Error('No authenticator found.')
      const ch = await supabase.auth.mfa.challenge({ factorId: factor.id })
      if (ch.error) throw ch.error
      const v = await supabase.auth.mfa.verify({ factorId: factor.id, challengeId: ch.data.id, code: mfaCode.trim() })
      if (v.error) throw new Error('That code didn\'t match.')
      const { data: u } = await supabase.auth.getUser()
      await routeIn(supabase, u.user!.id)
    } catch (err: any) { setError(err.message); setIsLoading(false) }
  }

  const handleGoogleLogin = async () => {
    setError(''); setIsLoading(true)
    try {
      const supabase = getSupabase()
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } })
      if (error) throw error
    } catch (err: any) { setError(err.message || 'Failed to sign in'); setIsLoading(false) }
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setIsLoading(true)
    try {
      const supabase = getSupabase()
      const { error, data } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      if (data.session) await finishLogin(supabase, data.session.user.id)
      else { setError('Please verify your email before logging in.'); setIsLoading(false) }
    } catch (err: any) { setError(err.message); setIsLoading(false) }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: G.bg, padding: 24 }}>
      <div className="animate-scaleIn" style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: G.grad, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: '#fff', fontWeight: 700, marginBottom: 16 }}>T</div>
          <h1 style={{ fontSize: 22, fontWeight: 600, color: G.text, margin: '0 0 6px 0' }}>Welcome back</h1>
          <p style={{ fontSize: 13, color: G.muted, margin: 0 }}>Sign in to manage your campaigns</p>
        </div>

        <div style={{ background: G.surface, border: `1px solid ${G.border}`, borderRadius: 12, padding: 28 }}>
          {error && <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.12)', color: '#ef4444', fontSize: 12, marginBottom: 16 }}>{error}</div>}
          {msg && <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.12)', color: G.primary, fontSize: 12, marginBottom: 16 }}>{msg}</div>}

          {mfaPrompt && (
            <form onSubmit={handleMfaVerify} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 600, color: G.text, marginBottom: 4 }}>🔒 Two-step verification</div>
                <p style={{ fontSize: 12, color: G.muted, margin: 0 }}>Enter the code from your authenticator app.</p>
              </div>
              <input required inputMode="numeric" value={mfaCode} onChange={e => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus
                style={{ width: '100%', padding: '12px', borderRadius: 8, border: `1px solid ${G.border}`, background: G.bg, color: G.text, fontSize: 20, letterSpacing: 6, textAlign: 'center', outline: 'none' }} placeholder="123456" />
              <button type="submit" style={{ width: '100%', padding: '10px', borderRadius: 8, border: 'none', background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }} disabled={isLoading || mfaCode.length !== 6}>
                {isLoading ? 'Verifying...' : 'Verify & continue'}
              </button>
            </form>
          )}

          {!mfaPrompt && (<>
            <div style={{ display: 'flex', gap: 8, marginBottom: 20, borderBottom: `1px solid ${G.border}` }}>
              {['email', 'google'].map(m => (
                <button key={m} onClick={() => { setAuthMethod(m as any); setError(''); setMsg('') }}
                  style={{ flex: 1, padding: '8px', background: 'transparent', border: 'none', borderBottom: authMethod === m ? `2px solid ${G.primary}` : '2px solid transparent', color: authMethod === m ? G.text : G.muted, fontSize: 12, fontWeight: authMethod === m ? 600 : 400, cursor: 'pointer', transition: 'all 0.2s' }}
                >{m === 'email' ? 'Email' : 'Google'}</button>
              ))}
            </div>

            {authMethod === 'google' && (
              <button onClick={handleGoogleLogin} disabled={isLoading} style={{
                width: '100%', padding: '10px', borderRadius: 8, border: `1px solid ${G.border}`,
                background: G.surface, color: G.text, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, transition: 'all 0.2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover }}
                onMouseLeave={e => { e.currentTarget.style.background = G.surface }}
              >
                <svg width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.7 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
                {isLoading ? 'Connecting...' : 'Sign in with Google'}
              </button>
            )}

            {authMethod === 'email' && (
              <form onSubmit={handleEmailLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>Email</label>
                  <input required type="email" value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${G.border}`, background: G.bg, color: G.text, fontSize: 13, outline: 'none', fontFamily: 'inherit' }} placeholder="you@email.com" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>Password</label>
                  <input required type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${G.border}`, background: G.bg, color: G.text, fontSize: 13, outline: 'none', fontFamily: 'inherit' }} placeholder="••••••••" />
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span onClick={() => router.push('/forgot-password')} style={{ fontSize: 11, color: G.primary, cursor: 'pointer', fontWeight: 500 }}>Forgot password?</span>
                </div>
                <button type="submit" disabled={isLoading} style={{ width: '100%', padding: '10px', borderRadius: 8, border: 'none', background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                  onMouseEnter={e => { e.currentTarget.style.boxShadow = G.glow }}
                  onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
                >{isLoading ? 'Signing in...' : 'Sign in'}</button>
              </form>
            )}
          </>)}
        </div>

        <div style={{ textAlign: 'center', marginTop: 16, fontSize: 12, color: G.mutedMore }}>
          Don't have an account?{' '}
          <span style={{ color: G.primary, cursor: 'pointer', fontWeight: 500 }} onClick={() => router.push('/signup')}>Create one</span>
        </div>
      </div>
    </div>
  )
}
