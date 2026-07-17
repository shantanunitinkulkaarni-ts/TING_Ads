'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabase } from '@/lib/supabase'
import Link from 'next/link'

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

const businessTypes = [
  { value: 'salon', label: 'Salon / Spa' },
  { value: 'coaching', label: 'Coaching / Classes' },
  { value: 'real_estate', label: 'Real Estate' },
  { value: 'restaurant', label: 'Restaurant / Cafe' },
  { value: 'retail', label: 'Retail Store' },
  { value: 'clinic', label: 'Clinic / Doctor' },
  { value: 'other', label: 'Other' },
]

export default function SignupPage() {
  const router = useRouter()
  const [step, setStep] = useState<'email' | 'business' | 'consent' | 'pin'>('email')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [businessType, setBusinessType] = useState<string>('')
  const [phone, setPhone] = useState('')
  const [consentGiven, setConsentGiven] = useState(false)
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setIsLoading(true)
    try {
      const supabase = getSupabase()
      const { error: signUpError } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } })
      if (signUpError) throw signUpError
      setStep('business')
    } catch (err: any) { setError(err.message || 'Signup failed') }
    finally { setIsLoading(false) }
  }

  const handleBusinessSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('')
    if (!businessName || !businessType) { setError('Please fill all fields'); return }
    setStep('consent')
  }

  const handleConsentSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('')
    if (!consentGiven) { setError('You must consent to continue'); return }
    setStep('pin')
  }

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setIsLoading(true)
    try {
      if (pin !== confirmPin) { setError('PINs do not match'); setIsLoading(false); return }
      if (pin.length < 4) { setError('PIN must be at least 4 digits'); setIsLoading(false); return }
      const supabase = getSupabase()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')
      const pinHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin)))).map(b => b.toString(16).padStart(2, '0')).join('')
      const { error: insertError } = await supabase.from('ads_users').insert({
        id: user.id, email: user.email, phone: phone || null, business_name: businessName,
        business_type: businessType as any, pin_hash: pinHash, consent_given: true,
        consent_date: new Date().toISOString(), trial_starts_at: new Date().toISOString()
      })
      if (insertError) throw insertError
      router.push('/')
    } catch (err: any) { setError(err.message || 'Failed to complete signup') }
    finally { setIsLoading(false) }
  }

  const inputStyle = { width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${G.border}`, background: G.bg, color: G.text, fontSize: 13, outline: 'none', fontFamily: 'inherit' } as const

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: G.bg, padding: 24 }}>
      <div className="animate-scaleIn" style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: G.grad, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: '#fff', fontWeight: 700, marginBottom: 16 }}>T</div>
          <h1 style={{ fontSize: 22, fontWeight: 600, color: G.text, margin: '0 0 6px 0' }}>Create Account</h1>
          <p style={{ fontSize: 13, color: G.muted, margin: 0 }}>
            {step === 'email' && 'Enter your email to get started'}
            {step === 'business' && 'Tell us about your business'}
            {step === 'consent' && 'Privacy consent'}
            {step === 'pin' && 'Set your secure PIN'}
          </p>
        </div>

        <div style={{ background: G.surface, border: `1px solid ${G.border}`, borderRadius: 12, padding: 28 }}>
          {/* Progress */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 24, justifyContent: 'center' }}>
            {['email', 'business', 'consent', 'pin'].map((s, i) => (
              <div key={s} style={{ flex: 1, height: 3, borderRadius: 2, background: step === s || ['pin', 'consent', 'business'].indexOf(step) > i ? G.primary : G.border }} />
            ))}
          </div>

          {error && <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.12)', color: '#ef4444', fontSize: 12, marginBottom: 16 }}>{error}</div>}

          {step === 'email' && (
            <form onSubmit={handleEmailSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>Email</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>Password</label>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Create a password (min 8 chars)" required minLength={8} style={inputStyle} />
              </div>
              <button type="submit" disabled={isLoading} style={{ width: '100%', padding: '10px', borderRadius: 8, border: 'none', background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', marginTop: 6, transition: 'all 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = G.glow }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
              >{isLoading ? 'Creating...' : 'Continue'}</button>
              <p style={{ textAlign: 'center', fontSize: 12, color: G.mutedMore, margin: '8px 0 0 0' }}>
                Already have an account?{' '}<Link href="/login" style={{ color: G.primary, textDecoration: 'none', fontWeight: 500 }}>Login</Link>
              </p>
            </form>
          )}

          {step === 'business' && (
            <form onSubmit={handleBusinessSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>Business Name</label>
                <input type="text" value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="e.g., Sharma Properties" required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>Business Type</label>
                <select value={businessType} onChange={e => setBusinessType(e.target.value)} required style={inputStyle}>
                  <option value="" style={{ background: G.bg }}>Select type...</option>
                  {businessTypes.map(bt => <option key={bt.value} value={bt.value} style={{ background: G.bg }}>{bt.label}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>Phone (optional)</label>
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" style={inputStyle} />
              </div>
              <button type="submit" style={{ width: '100%', padding: '10px', borderRadius: 8, border: 'none', background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', marginTop: 6, transition: 'all 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = G.glow }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
              >Continue</button>
            </form>
          )}

          {step === 'consent' && (
            <form onSubmit={handleConsentSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ fontSize: 13, color: G.text, lineHeight: 1.6, padding: 16, borderRadius: 8, background: G.bg, border: `1px solid ${G.border}` }}>
                <p style={{ margin: '0 0 8px 0', fontWeight: 600 }}>Privacy Consent</p>
                <p style={{ margin: 0, fontSize: 12, color: G.muted, lineHeight: 1.6 }}>
                  By proceeding, you agree that TING may access your Meta Ads account solely to create and manage campaigns on your behalf. Your ad budget stays in your Meta account. We do not share your data with third parties.
                </p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: G.text, cursor: 'pointer' }}>
                <input type="checkbox" checked={consentGiven} onChange={e => setConsentGiven(e.target.checked)}
                  style={{ accentColor: G.primary, width: 16, height: 16, cursor: 'pointer' }} />
                I agree to the terms
              </label>
              <button type="submit" style={{ width: '100%', padding: '10px', borderRadius: 8, border: 'none', background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = G.glow }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
              >Continue</button>
            </form>
          )}

          {step === 'pin' && (
            <form onSubmit={handlePinSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontSize: 12, color: G.muted, marginBottom: 4 }}>Set a 4-digit PIN. You'll use this to authorize campaign publishing.</div>
              <div>
                <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>PIN</label>
                <input type="password" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="1234" required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, marginBottom: 4, color: G.muted, fontWeight: 500 }}>Confirm PIN</label>
                <input type="password" value={confirmPin} onChange={e => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="1234" required style={inputStyle} />
              </div>
              <button type="submit" disabled={isLoading} style={{ width: '100%', padding: '10px', borderRadius: 8, border: 'none', background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', marginTop: 6, transition: 'all 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = G.glow }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
              >{isLoading ? 'Creating account...' : 'Create Account'}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
