'use client'

import { useState, useRef, useEffect } from 'react'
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
  accent: '#06b6d4',
  green: '#22c55e',
  grad: 'linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #06b6d4 100%)',
  glow: '0 0 40px rgba(99,102,241,0.15), 0 0 80px rgba(99,102,241,0.05)',
}

interface ChatMsg { role: 'user' | 'assistant'; content: string }

export default function HomePage() {
  const router = useRouter()
  const [session, setSession] = useState<any>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [started, setStarted] = useState(false)
  const [ready, setReady] = useState(false)
  const [draft, setDraft] = useState<any>({})
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showMobileSidebar, setShowMobileSidebar] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  useEffect(() => {
    const check = async () => {
      const supabase = getSupabase()
      const { data: { session: s } } = await supabase.auth.getSession()
      setSession(s)
      if (s?.user) setUserId(s.user.id)
      setChecking(false)
    }
    check()
  }, [])

  async function startChat() {
    if (!userId) { router.push('/signup'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/chat', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, isStart: true }) })
      const data = await res.json()
      setMessages([{ role: 'assistant', content: data.message }])
      setDraft(data.draft)
      setReady(data.ready)
      setStarted(true)
    } catch { setMessages([{ role: 'assistant', content: 'Something went wrong. Please try again.' }]) }
    finally { setLoading(false) }
  }

  async function sendMessage(message: string) {
    if (!message.trim() || loading || !userId) return
    setMessages(prev => [...prev, { role: 'user', content: message }])
    setInput(''); setLoading(true)
    try {
      const res = await fetch('/api/chat', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, message }) })
      const data = await res.json()
      setMessages(prev => [...prev, { role: 'assistant', content: data.message }])
      setDraft(data.draft)
      setReady(data.ready)
    } catch { setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I couldn\'t process that.' }]) }
    finally { setLoading(false) }
  }

  async function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (started) sendMessage(input); else startChat() }
  }

  if (checking) return null

  if (!userId) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: G.bg }}>
        <nav style={{ borderBottom: `1px solid ${G.border}`, padding: '14px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(10,10,15,0.72)', backdropFilter: 'blur(14px) saturate(140%)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 26, height: 26, borderRadius: 7, background: G.grad, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: '#fff', fontWeight: 700 }}>T</div>
            <span style={{ fontSize: 14, fontWeight: 600, color: G.text }}>TING</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => router.push('/login')} style={{ padding: '7px 16px', borderRadius: 7, border: `1px solid ${G.border}`, background: 'transparent', color: G.text, fontSize: 12, fontWeight: 500, cursor: 'pointer', transition: 'all 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
            >Log in</button>
            <button onClick={() => router.push('/signup')} style={{ padding: '7px 16px', borderRadius: 7, border: 'none', background: G.grad, color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.boxShadow = G.glow }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
            >Sign up</button>
          </div>
        </nav>

        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ textAlign: 'center', maxWidth: 520 }}>
            <div style={{ fontSize: 64, marginBottom: 20 }}>💬</div>
            <h1 style={{ fontSize: 36, fontWeight: 700, color: G.text, letterSpacing: '-0.02em', margin: '0 0 10px 0', lineHeight: 1.2 }}>
              Your AI for <span style={{ background: G.grad, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>Meta Ads</span>
            </h1>
            <p style={{ fontSize: 15, color: G.muted, lineHeight: 1.6, margin: '0 0 32px 0' }}>
              Describe your business and what you want to promote. TING builds a complete Facebook &amp; Instagram campaign in minutes.
            </p>
            <button onClick={() => router.push('/signup')} style={{ padding: '14px 32px', borderRadius: 10, border: 'none', background: G.grad, color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.boxShadow = G.glow }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
            >Get Started — Free Trial</button>
            <div style={{ marginTop: 40, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {['🤖 AI-guided creation', '📊 Campaign dashboard', '🔒 You approve before publish'].map((t, i) => (
                <span key={i} style={{ padding: '6px 12px', borderRadius: 6, background: G.surface, border: `1px solid ${G.border}`, fontSize: 11, color: G.muted }}>{t}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ height: '100vh', display: 'flex', background: G.bg, overflow: 'hidden' }}>
      {/* Sidebar */}
      {sidebarOpen && (
        <aside style={{ width: 260, borderRight: `1px solid ${G.border}`, display: 'flex', flexDirection: 'column', flexShrink: 0, background: '#06060a' }}>
          <div style={{ padding: '16px', borderBottom: `1px solid ${G.border}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <div style={{ width: 24, height: 24, borderRadius: 6, background: G.grad, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#fff', fontWeight: 700 }}>T</div>
              <span style={{ fontSize: 13, fontWeight: 600, color: G.text }}>TING</span>
            </div>
            <button onClick={startChat} disabled={loading} style={{
              width: '100%', padding: '9px 0', borderRadius: 8, border: `1px solid ${G.border}`,
              background: 'transparent', color: G.text, fontSize: 12, fontWeight: 500, cursor: 'pointer',
              transition: 'all 0.2s'
            }}
              onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
            >+ New conversation</button>
          </div>
          <div style={{ flex: 1, padding: '12px 8px', overflowY: 'auto' }}>
            {/* Navigation tabs - AI Chat is default/active */}
            <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <button onClick={() => router.push('/')} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8,
                border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                color: '#fff', background: G.primaryLight, transition: 'all 0.2s',
              }} title="AI Chat (default)">
                <span style={{ fontSize: 16 }}>💬</span>
                <span>AI Chat</span>
              </button>
              <button onClick={() => router.push('/dashboard')} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8,
                border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 400,
                color: G.muted, background: 'transparent', transition: 'all 0.2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover; e.currentTarget.style.color = G.text }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = G.muted }}
              >
                <span style={{ fontSize: 16 }}>◈</span>
                <span>Overview</span>
              </button>
              <button onClick={() => router.push('/dashboard?tab=create')} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8,
                border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 400,
                color: G.muted, background: 'transparent', transition: 'all 0.2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover; e.currentTarget.style.color = G.text }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = G.muted }}
              >
                <span style={{ fontSize: 16 }}>+</span>
                <span>Create Campaign</span>
              </button>
              <button onClick={() => router.push('/dashboard?tab=campaigns')} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8,
                border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 400,
                color: G.muted, background: 'transparent', transition: 'all 0.2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover; e.currentTarget.style.color = G.text }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = G.muted }}
              >
                <span style={{ fontSize: 16 }}>≡</span>
                <span>Campaigns</span>
              </button>
              <button onClick={() => router.push('/dashboard?tab=leads')} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8,
                border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 400,
                color: G.muted, background: 'transparent', transition: 'all 0.2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover; e.currentTarget.style.color = G.text }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = G.muted }}
              >
                <span style={{ fontSize: 16 }}>⚇</span>
                <span>Leads</span>
              </button>
            </nav>
            {started && messages.length > 0 && (
              <div style={{ marginTop: 20, padding: '10px 12px', borderRadius: 8, background: G.surface, border: `1px solid ${G.border}`, fontSize: 12, color: G.muted }}>
                Current conversation
              </div>
            )}
            {!started && (
              <div style={{ marginTop: 20, padding: '10px 12px', fontSize: 12, color: G.mutedMore, textAlign: 'center' }}>
                Start a conversation to see it here
              </div>
            )}
          </div>
          <div style={{ padding: '12px', borderTop: `1px solid ${G.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: G.muted, flex: 1 }}>{session?.user?.email || 'User'}</span>
            <button onClick={() => { getSupabase().auth.signOut(); setUserId(null) }} style={{ padding: '4px 8px', borderRadius: 4, border: 'none', background: 'transparent', color: G.mutedMore, fontSize: 12, cursor: 'pointer' }} title="Logout">⏻</button>
          </div>
        </aside>
      )}

      {/* Main chat area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top bar */}
        <header style={{ borderBottom: `1px solid ${G.border}`, padding: '12px 20px', display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(10,10,15,0.8)', backdropFilter: 'blur(14px) saturate(140%)' }}>
          <button onClick={() => setSidebarOpen(!sidebarOpen)} style={{ padding: '4px 6px', borderRadius: 4, border: 'none', background: 'transparent', color: G.muted, fontSize: 18, cursor: 'pointer', lineHeight: 1 }}>☰</button>
          <span style={{ fontSize: 12, color: G.mutedMore, fontWeight: 500 }}>{started ? (draft?.name || 'New Campaign') : 'TING AI'}</span>
          <div style={{ flex: 1 }} />
          {ready && (
            <button onClick={() => router.push('/dashboard')} style={{ padding: '6px 14px', borderRadius: 6, border: 'none', background: G.grad, color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
              Review in Dashboard
            </button>
          )}
        </header>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '0' }}>
          {!started ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: 24, textAlign: 'center' }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: G.primaryLight, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, marginBottom: 16 }}>💬</div>
              <h2 style={{ fontSize: 20, fontWeight: 600, color: G.text, margin: '0 0 8px 0', letterSpacing: '-0.01em' }}>What do you want to promote?</h2>
              <p style={{ fontSize: 13, color: G.muted, maxWidth: 400, lineHeight: 1.6, margin: '0 0 24px 0' }}>
                Tell TING about your business, budget, and audience. I'll guide you step by step to create a complete Meta ad campaign.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 400 }}>
                {[
                  'I run a salon in Pune. Want more clients for bridal makeup.',
                  'I have a coaching class for CA students in Mumbai.',
                  'I own a restaurant in Bangalore. Want to promote weekend brunch.',
                ].map((suggestion, i) => (
                  <button key={i} onClick={() => { startChat(); setTimeout(() => sendMessage(suggestion), 500) }} style={{
                    padding: '12px 16px', borderRadius: 10, border: `1px solid ${G.border}`,
                    background: G.surface, color: G.muted, fontSize: 12, cursor: 'pointer', textAlign: 'left',
                    lineHeight: 1.5, transition: 'all 0.2s'
                  }}
                    onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover; e.currentTarget.style.borderColor = G.borderHover }}
                    onMouseLeave={e => { e.currentTarget.style.background = G.surface; e.currentTarget.style.borderColor = G.border }}
                  >{suggestion}</button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ maxWidth: 720, margin: '0 auto', padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {ready && (
                <div style={{ padding: '12px 16px', borderRadius: 8, background: 'rgba(34,197,94,0.06)', border: `1px solid rgba(34,197,94,0.12)`, color: G.green, fontSize: 12, fontWeight: 500, textAlign: 'center' }}>
                  ✅ Campaign draft ready! Go to Dashboard to review and publish.
                </div>
              )}
              {messages.map((msg, i) => (
                <div key={i} style={{
                  display: 'flex', gap: 12,
                  alignItems: 'flex-start',
                  flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
                }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: 7, flexShrink: 0,
                    background: msg.role === 'user' ? G.grad : G.surface,
                    border: msg.role === 'assistant' ? `1px solid ${G.border}` : 'none',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 12, color: msg.role === 'user' ? '#fff' : G.text
                  }}>
                    {msg.role === 'user' ? 'U' : 'T'}
                  </div>
                  <div style={{
                    padding: '12px 16px', borderRadius: 12,
                    background: msg.role === 'user' ? 'rgba(99,102,241,0.1)' : G.surface,
                    border: msg.role === 'assistant' ? `1px solid ${G.border}` : 'none',
                    color: G.text, fontSize: 13, lineHeight: 1.6, whiteSpace: 'pre-wrap',
                    maxWidth: '85%',
                  }}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {loading && (
                <div style={{ display: 'flex', gap: 12 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: G.surface, border: `1px solid ${G.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: G.text }}>T</div>
                  <div style={{ padding: '12px 16px', borderRadius: 12, background: G.surface, border: `1px solid ${G.border}`, color: G.muted, fontSize: 13, display: 'flex', gap: 4 }}>
                    <span style={{ animation: 'pulse 1.4s infinite' }}>●</span>
                    <span style={{ animation: 'pulse 1.4s infinite 0.2s' }}>●</span>
                    <span style={{ animation: 'pulse 1.4s infinite 0.4s' }}>●</span>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div style={{ borderTop: `1px solid ${G.border}`, padding: '16px 20px', background: 'rgba(10,10,15,0.8)' }}>
          <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', gap: 8 }}>
            <input type="text" value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown}
              placeholder={started ? 'Describe what you want to promote...' : 'Describe your campaign goal...'}
              disabled={loading}
              style={{
                flex: 1, padding: '12px 16px', borderRadius: 10, border: `1px solid ${G.border}`,
                background: G.surface, color: G.text, fontSize: 13, fontFamily: 'inherit',
                outline: 'none', transition: 'all 0.2s'
              }}
              onFocus={e => { e.currentTarget.style.borderColor = G.primary }}
              onBlur={e => { e.currentTarget.style.borderColor = G.border }}
            />
            <button onClick={() => started ? sendMessage(input) : startChat()}
              disabled={loading || (!started ? false : !input.trim())}
              style={{
                padding: '12px 20px', borderRadius: 10, border: 'none', cursor: loading ? 'not-allowed' : 'pointer',
                background: (loading || (started && !input.trim())) ? G.border : G.grad,
                color: '#fff', fontSize: 13, fontWeight: 600, transition: 'all 0.2s', whiteSpace: 'nowrap',
              }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.boxShadow = G.glow }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
            >{loading ? '...' : started ? 'Send' : 'Start'}</button>
          </div>
          <div style={{ maxWidth: 720, margin: '8px auto 0', textAlign: 'center', fontSize: 10, color: G.mutedMore }}>
            TING creates campaign drafts. You review and approve before anything goes live.
          </div>
        </div>
      </div>
    </div>
  )
}
