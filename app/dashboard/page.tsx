'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabase } from '@/lib/supabase'
import ChatInterface from '@/components/ChatInterface'
import PinConfirmModal from '@/components/PinConfirmModal'

type Tab = 'overview' | 'create' | 'campaigns' | 'leads'
export type Screen = Tab | 'inbox' | 'properties' | 'appointments' | 'analytics' | 'knowledge_gaps' | 'balance' | 'settings' | 'roi'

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
  greenBg: 'rgba(34,197,94,0.08)',
  yellow: '#eab308',
  yellowBg: 'rgba(234,179,8,0.08)',
  red: '#ef4444',
  redBg: 'rgba(239,68,68,0.08)',
  grad: 'linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #06b6d4 100%)',
  gradWarm: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  glow: '0 0 40px rgba(99,102,241,0.15), 0 0 80px rgba(99,102,241,0.05)',
  glowGreen: '0 0 30px rgba(34,197,94,0.1)',
}

const tabIcons: Record<Tab, string> = { overview: '◈', create: '+', campaigns: '≡', leads: '⚇' }

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [metaConnected, setMetaConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [stats, setStats] = useState({ total: 0, active: 0, leads: 0, spend: 0 })
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [pendingDraft, setPendingDraft] = useState<any>(null)
  const [showPinModal, setShowPinModal] = useState(false)
  const [publishError, setPublishError] = useState('')
  const [publishSuccess, setPublishSuccess] = useState('')
  const [newLeadsCount, setNewLeadsCount] = useState(0)
  const [authUserId, setAuthUserId] = useState<string | null>(null)
  const [showWelcomer, setShowWelcomer] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.has('meta')) {
      setMetaConnected(true)
      setLoading(false)
      const path = window.location.pathname
      window.history.replaceState(null, '', path)
    }
    const tab = params.get('tab')
    if (tab && ['overview', 'create', 'campaigns', 'leads'].includes(tab)) {
      setActiveTab(tab as Tab)
    }
  }, [])

  const loadDashboard = useCallback(async () => {
    try {
      const supabase = getSupabase()
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) { router.push('/login'); return }
      setAuthUserId(authUser.id)
      const { data: userData, error } = await supabase.from('ads_users').select('*').eq('id', authUser.id).maybeSingle()
      if (error) console.error('Dashboard DB error:', error)
      setUser(userData)
      if (userData?.meta_business_id) setMetaConnected(true)
      if (userData?.meta_business_id) {
        const { data: campaignData } = await supabase.from('campaigns').select('*').eq('user_id', authUser.id).order('created_at', { ascending: false })
        setCampaigns(campaignData || [])
        const { data: leadData } = await supabase.from('ads_leads').select('*').eq('user_id', authUser.id).order('created_at', { ascending: false }).limit(10)
        setLeads(leadData || [])
        const totalCampaigns = campaignData?.length || 0
        const activeCampaigns = campaignData?.filter(c => c.status === 'active').length || 0
        const totalLeads = campaignData?.reduce((sum, c) => sum + (c.leads_count || 0), 0) || 0
        const totalSpend = campaignData?.reduce((sum, c) => sum + Number(c.spend || 0), 0) || 0
        setStats({ total: totalCampaigns, active: activeCampaigns, leads: totalLeads, spend: totalSpend })
        if (leadData && leadData.length > 0) {
          const recent = leadData.filter(l => { const c = new Date(l.created_at); const n = new Date(); return (n.getTime() - c.getTime()) < 86400000 })
          setNewLeadsCount(recent.length)
        }
      }
    } catch (err) { console.error('Dashboard load error:', err) }
    finally { setLoading(false) }
  }, [router])

  useEffect(() => { loadDashboard() }, [loadDashboard])

  async function connectMeta() {
    const response = await fetch('/api/meta/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' } })
    const { authUrl } = await response.json()
    window.location.href = authUrl
  }

  function handleCampaignReady(draft: any) { setPendingDraft(draft); setShowPinModal(false) }
  function handleRequestPublish() { if (pendingDraft) { setShowPinModal(true); setPublishError(''); setPublishSuccess('') } }
  async function handleConfirmPublish(pin: string) {
    setPublishError('')
    const res = await fetch('/api/campaigns', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...pendingDraft, pin }) })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to publish')
    setShowPinModal(false); setPendingDraft(null)
    setPublishSuccess(`Campaign "${data.campaign.name}" submitted for publishing!`)
    loadDashboard()
    setTimeout(() => setPublishSuccess(''), 5000)
  }
  function dismissWelcomer() { setShowWelcomer(false) }

  const showDemoData = !metaConnected
  const demoStats = { total: 12, active: 4, leads: 347, spend: 24850 }
  const demoSampleCampaigns = [
    { id: 'demo-1', name: 'Summer Sale - Pune Properties', status: 'active', daily_budget: 500, leads_count: 48, spend: 12400, created_at: new Date().toISOString() },
    { id: 'demo-2', name: 'New Launch - The Azure Villas', status: 'active', daily_budget: 800, leads_count: 72, spend: 18900, created_at: new Date().toISOString() },
    { id: 'demo-3', name: 'Festival Offer - Mumbai', status: 'paused', daily_budget: 400, leads_count: 23, spend: 5400, created_at: new Date().toISOString() },
    { id: 'demo-4', name: 'Weekend Open House', status: 'completed', daily_budget: 300, leads_count: 156, spend: 7800, created_at: new Date().toISOString() },
  ]
  const demoSampleLeads = [
    { id: 'demo-l1', name: 'Rahul Sharma', phone: '+91 98765 43210', email: 'rahul@email.com', source: 'Instagram', created_at: new Date().toISOString() },
    { id: 'demo-l2', name: 'Priya Patel', phone: '+91 87654 32109', email: 'priya@email.com', source: 'Facebook', created_at: new Date().toISOString() },
    { id: 'demo-l3', name: 'Amit Singh', phone: '+91 76543 21098', email: 'amit@email.com', source: 'Instagram', created_at: new Date().toISOString() },
  ]

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'create', label: 'Create Campaign' },
    { key: 'campaigns', label: 'Campaigns' },
    { key: 'leads', label: 'Leads' },
  ]

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: G.bg }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: G.grad, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: '#fff', fontWeight: 700, animation: 'float 3s ease-in-out infinite' }}>T</div>
          <div style={{ width: 160, height: 2, borderRadius: 2, background: G.border, overflow: 'hidden', position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, width: '40%', background: G.grad, borderRadius: 2, animation: 'shimmer 1.5s infinite' }} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: G.bg }}>
      {/* SIDEBAR */}
      {sidebarOpen && (
        <aside style={{ width: 220, borderRight: `1px solid ${G.border}`, padding: '20px 12px', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 12px', marginBottom: 32 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: G.grad, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: '#fff', fontWeight: 700 }}>T</div>
            <span style={{ fontSize: 15, fontWeight: 600, color: G.text, letterSpacing: '-0.01em' }}>TING Ads</span>
          </div>
          <button onClick={() => router.push('/')} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8,
            border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500,
            color: G.muted, background: G.surface, marginBottom: 16, transition: 'all 0.2s',
            width: '100%'
          }}
            onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover; e.currentTarget.style.color = G.text }}
            onMouseLeave={e => { e.currentTarget.style.background = G.surface; e.currentTarget.style.color = G.muted }}
          >
            <span style={{ fontSize: 16, opacity: 0.7 }}>💬</span>
            <span>AI Chat</span>
          </button>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
            {tabs.map(tab => (
              <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8,
                border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: activeTab === tab.key ? 600 : 400,
                color: activeTab === tab.key ? '#fff' : G.muted,
                background: activeTab === tab.key ? G.primaryLight : 'transparent',
                transition: 'all 0.2s',
              }}>
                <span style={{ fontSize: 16, opacity: 0.7 }}>{tabIcons[tab.key]}</span>
                <span>{tab.label}</span>
                {tab.key === 'leads' && newLeadsCount > 0 && (
                  <span style={{ marginLeft: 'auto', padding: '2px 7px', borderRadius: 10, background: G.red, color: '#fff', fontSize: 10, fontWeight: 600 }}>{newLeadsCount}</span>
                )}
              </button>
            ))}
          </nav>
          <div style={{ padding: '12px', borderRadius: 8, background: G.surface, border: `1px solid ${G.border}` }}>
            <div style={{ fontSize: 11, color: G.mutedMore, marginBottom: 4 }}>Signed in as</div>
            <div style={{ fontSize: 12, color: G.text, fontWeight: 500 }}>{user?.business_name || 'User'}</div>
          </div>
        </aside>
      )}

      {/* MAIN */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* TOP BAR */}
        <header style={{
          borderBottom: `1px solid ${G.border}`, background: 'rgba(10,10,15,0.8)', backdropFilter: 'blur(14px) saturate(140%)',
          WebkitBackdropFilter: 'blur(14px) saturate(140%)', position: 'sticky', top: 0, zIndex: 40
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button onClick={() => setSidebarOpen(!sidebarOpen)} style={{ padding: '6px 8px', borderRadius: 6, border: `1px solid ${G.border}`, background: 'transparent', color: G.muted, cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>☰</button>
              <span style={{ fontSize: 12, fontWeight: 500, color: G.mutedMore }}>/ {activeTab}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {newLeadsCount > 0 && (
                <span style={{ padding: '4px 10px', borderRadius: 20, background: G.redBg, border: `1px solid rgba(239,68,68,0.2)`, color: G.red, fontSize: 11, fontWeight: 600 }}>{newLeadsCount} new</span>
              )}
              <button onClick={() => { getSupabase().auth.signOut(); router.push('/login') }} style={{ padding: '8px 16px', borderRadius: 8, border: `1px solid ${G.border}`, background: 'transparent', color: G.muted, fontSize: 12, fontWeight: 500, cursor: 'pointer', transition: 'all 0.2s' }}>
                Logout
              </button>
            </div>
          </div>
        </header>

        <main style={{ flex: 1, padding: '24px', maxWidth: 1100, width: '100%', margin: '0 auto' }}>
          {publishSuccess && (
            <div style={{ padding: '14px 18px', borderRadius: 10, background: 'rgba(34,197,94,0.06)', border: `1px solid rgba(34,197,94,0.15)`, color: G.green, fontSize: 13, fontWeight: 500, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>✓</span>
              <span>{publishSuccess}</span>
            </div>
          )}

          {!metaConnected ? (
            <div className="animate-scaleIn" style={{ background: G.surface, border: `1px solid ${G.border}`, borderRadius: 16, padding: '60px 40px', textAlign: 'center', maxWidth: 480, margin: '80px auto' }}>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: G.primaryLight, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', fontSize: 24 }}>🔗</div>
              <h2 style={{ fontSize: 20, fontWeight: 600, color: G.text, margin: '0 0 8px 0' }}>Connect Your Meta Account</h2>
              <p style={{ fontSize: 13, color: G.muted, lineHeight: 1.6, maxWidth: 360, margin: '0 auto 28px' }}>
                Link your Facebook Business account to start creating and publishing ads directly from TING.
              </p>
              <button onClick={connectMeta} style={{
                padding: '12px 28px', borderRadius: 10, border: 'none', cursor: 'pointer',
                background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600,
                transition: 'all 0.2s', position: 'relative', overflow: 'hidden'
              }}
                onMouseEnter={e => (e.currentTarget.style.boxShadow = G.glow)}
                onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
              >
                Connect Meta Account
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* WELCOME BANNER */}
              {showWelcomer && campaigns.length === 0 && (
                <div className="animate-slideUp" style={{
                  padding: '16px 20px', borderRadius: 12, background: 'rgba(99,102,241,0.06)',
                  border: `1px solid rgba(99,102,241,0.12)`, display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 24 }}>👋</span>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: G.text, marginBottom: 2 }}>Welcome to TING Ads!</div>
                      <div style={{ fontSize: 12, color: G.muted }}>Your Meta account is connected. Go to &quot;Create Campaign&quot; to set up your first ad.</div>
                    </div>
                  </div>
                  <button onClick={dismissWelcomer} style={{ background: 'none', border: 'none', color: G.mutedMore, cursor: 'pointer', fontSize: 18, padding: '4px 8px', borderRadius: 4 }}>✕</button>
                </div>
              )}

              {showDemoData && (
                <div style={{ padding: '12px 16px', borderRadius: 8, background: 'rgba(234,179,8,0.06)', border: `1px solid rgba(234,179,8,0.12)`, color: G.yellow, fontSize: 12, fontWeight: 500, marginBottom: 4 }}>
                  Preview mode — example data shown below. Connect your Meta account to see real data.
                </div>
              )}

              {/* OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                    {[
                      { label: 'Total Campaigns', value: showDemoData ? demoStats.total : stats.total, color: G.primary },
                      { label: 'Active Campaigns', value: showDemoData ? demoStats.active : stats.active, color: G.green },
                      { label: 'Total Leads', value: showDemoData ? demoStats.leads : stats.leads, color: G.secondary },
                      { label: 'Total Spend', value: `₹${(showDemoData ? demoStats.spend : stats.spend).toLocaleString('en-IN')}`, color: G.accent },
                    ].map((stat, i) => (
                      <div key={i} className={`animate-slideUp stagger-${i + 1}`} style={{
                        background: G.surface, border: `1px solid ${G.border}`, borderRadius: 12,
                        padding: '20px', display: 'flex', flexDirection: 'column', gap: 8
                      }}>
                        <div style={{ fontSize: 11, fontWeight: 500, color: G.muted, letterSpacing: '0.03em', textTransform: 'uppercase' }}>{stat.label}</div>
                        <div style={{ fontSize: 28, fontWeight: 700, color: stat.color, letterSpacing: '-0.02em' }}>{stat.value}</div>
                      </div>
                    ))}
                  </div>

                  {showDemoData && (
                    <div className="animate-slideUp stagger-3" style={{ background: G.surface, border: `1px solid ${G.border}`, borderRadius: 12, padding: 24 }}>
                      <h3 style={{ fontSize: 12, fontWeight: 600, color: G.muted, letterSpacing: '0.03em', textTransform: 'uppercase', margin: '0 0 16px 0' }}>Weekly Ad Performance</h3>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height: 100, padding: '0 4px' }}>
                        {[
                          { day: 'Mon', value: 65 }, { day: 'Tue', value: 45 }, { day: 'Wed', value: 80 },
                          { day: 'Thu', value: 55 }, { day: 'Fri', value: 90 }, { day: 'Sat', value: 70 }, { day: 'Sun', value: 50 }
                        ].map((d, i) => (
                          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                            <div className="animate-fadeIn" style={{
                              width: '100%', height: d.value, borderRadius: '4px 4px 0 0',
                              background: G.grad, transition: 'height 0.6s ease', minHeight: 4,
                              animationDelay: `${i * 0.1}s`
                            }} />
                            <span style={{ fontSize: 10, color: G.mutedMore }}>{d.day}</span>
                          </div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 11, color: G.muted }}>
                        <span>↑ 24% vs last week</span>
                        <span>455 total clicks this week</span>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 12 }}>
                    <button onClick={() => setActiveTab('create')} style={{
                      padding: '12px 24px', borderRadius: 10, border: 'none', cursor: 'pointer',
                      background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600,
                      transition: 'all 0.2s',
                    }}
                      onMouseEnter={e => (e.currentTarget.style.boxShadow = G.glow)}
                      onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
                    >
                      Create New Campaign
                    </button>
                    <button onClick={() => setActiveTab('campaigns')} style={{
                      padding: '12px 24px', borderRadius: 10, border: `1px solid ${G.border}`,
                      background: 'transparent', color: G.text, fontSize: 13, fontWeight: 500,
                      cursor: 'pointer', transition: 'all 0.2s',
                    }}
                      onMouseEnter={e => { e.currentTarget.style.background = G.surfaceHover; e.currentTarget.style.borderColor = G.borderHover }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = G.border }}
                    >
                      View All Campaigns
                    </button>
                  </div>
                </div>
              )}

              {/* CREATE CAMPAIGN */}
              {activeTab === 'create' && (
                <div className="animate-fadeIn" style={{ background: G.surface, border: `1px solid ${G.border}`, borderRadius: 12, overflow: 'hidden' }}>
                  <div style={{ padding: '16px 20px', borderBottom: `1px solid ${G.border}` }}>
                    <h2 style={{ fontSize: 14, fontWeight: 600, color: G.text, margin: 0 }}>Create Campaign</h2>
                    <p style={{ fontSize: 12, color: G.muted, margin: '4px 0 0 0' }}>Describe what you want in plain language — the AI builds it.</p>
                  </div>
                  <div style={{ padding: 20, height: 500 }}>
                    {authUserId ? (
                      <ChatInterface userId={authUserId} onCampaignReady={(draft) => { setPendingDraft(draft) }} />
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: G.muted, fontSize: 13 }}>Loading...</div>
                    )}
                  </div>
                  {pendingDraft && (
                    <div style={{ padding: '12px 20px', borderTop: `1px solid ${G.border}`, textAlign: 'center' }}>
                      <button onClick={handleRequestPublish} style={{
                        padding: '12px 28px', borderRadius: 10, border: 'none', cursor: 'pointer',
                        background: G.grad, color: '#fff', fontSize: 13, fontWeight: 600,
                        transition: 'all 0.2s',
                      }}
                        onMouseEnter={e => (e.currentTarget.style.boxShadow = G.glow)}
                        onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
                      >
                        Review &amp; Publish Campaign
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* CAMPAIGNS */}
              {activeTab === 'campaigns' && (
                <div className="animate-fadeIn" style={{ background: G.surface, border: `1px solid ${G.border}`, borderRadius: 12, overflow: 'hidden' }}>
                  <div style={{ padding: '16px 20px', borderBottom: `1px solid ${G.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ fontSize: 14, fontWeight: 600, color: G.text, margin: 0 }}>Campaigns</h2>
                    <button onClick={() => setActiveTab('create')} style={{
                      padding: '8px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                      background: G.primaryLight, color: G.primary, fontSize: 12, fontWeight: 600, transition: 'all 0.2s',
                    }}>
                      + Create Campaign
                    </button>
                  </div>
                  {campaigns.length === 0 && !showDemoData ? (
                    <div style={{ padding: '40px 20px', textAlign: 'center', color: G.muted, fontSize: 13 }}>
                      No campaigns yet. Go to &quot;Create Campaign&quot; to start.
                    </div>
                  ) : (
                    <div>
                      {(campaigns.length > 0 ? campaigns : showDemoData ? demoSampleCampaigns : []).map((campaign, i) => (
                        <div key={campaign.id} className="animate-fadeIn" style={{
                          padding: '14px 20px', borderBottom: i < (campaigns.length > 0 ? campaigns : showDemoData ? demoSampleCampaigns : []).length - 1 ? `1px solid ${G.border}` : 'none',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          transition: 'background 0.2s', animationDelay: `${i * 0.05}s`
                        }}
                          onMouseEnter={e => (e.currentTarget.style.background = G.surfaceHover)}
                          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, color: G.text, marginBottom: 2 }}>{campaign.name}</div>
                            <div style={{ fontSize: 11, color: G.muted }}>Budget: ₹{campaign.daily_budget}/day &middot; Leads: {campaign.leads_count} &middot; Spend: ₹{Number(campaign.spend || 0).toFixed(0)}</div>
                          </div>
                          <span style={{
                            padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                            background: campaign.status === 'active' ? G.greenBg :
                              campaign.status === 'pending_review' ? G.primaryLight :
                              campaign.status === 'paused' ? G.yellowBg :
                              campaign.status === 'completed' ? 'rgba(255,255,255,0.03)' :
                              campaign.status === 'rejected' ? G.redBg : 'rgba(255,255,255,0.03)',
                            color: campaign.status === 'active' ? G.green :
                              campaign.status === 'pending_review' ? G.primary :
                              campaign.status === 'paused' ? G.yellow :
                              campaign.status === 'completed' ? G.mutedMore :
                              campaign.status === 'rejected' ? G.red : G.mutedMore,
                          }}>
                            {campaign.status === 'pending_review' ? 'Processing' : campaign.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* LEADS */}
              {activeTab === 'leads' && (
                <div className="animate-fadeIn" style={{ background: G.surface, border: `1px solid ${G.border}`, borderRadius: 12, overflow: 'hidden' }}>
                  <div style={{ padding: '16px 20px', borderBottom: `1px solid ${G.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ fontSize: 14, fontWeight: 600, color: G.text, margin: 0 }}>Leads</h2>
                    {newLeadsCount > 0 && (
                      <span style={{ padding: '3px 8px', borderRadius: 10, background: G.redBg, border: `1px solid rgba(239,68,68,0.2)`, color: G.red, fontSize: 10, fontWeight: 600 }}>{newLeadsCount} new today</span>
                    )}
                  </div>
                  {leads.length === 0 && !showDemoData ? (
                    <div style={{ padding: '40px 20px', textAlign: 'center', color: G.muted, fontSize: 13 }}>
                      No leads yet. Once your campaigns run, leads will appear here.
                    </div>
                  ) : (
                    <div>
                      {(leads.length > 0 ? leads : showDemoData ? demoSampleLeads : []).map((lead, i) => (
                        <div key={lead.id} className="animate-fadeIn" style={{
                          padding: '14px 20px', borderBottom: i < (leads.length > 0 ? leads : showDemoData ? demoSampleLeads : []).length - 1 ? `1px solid ${G.border}` : 'none',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          transition: 'background 0.2s', animationDelay: `${i * 0.05}s`
                        }}
                          onMouseEnter={e => (e.currentTarget.style.background = G.surfaceHover)}
                          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                        >
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600, color: G.text }}>{lead.name || 'Unknown'}</div>
                            <div style={{ fontSize: 11, color: G.muted }}>{lead.phone || lead.email || 'No contact'}</div>
                            {lead.source && <div style={{ fontSize: 10, color: G.mutedMore, marginTop: 2 }}>Source: {lead.source}</div>}
                          </div>
                          <div style={{ fontSize: 11, color: G.mutedMore }}>{new Date(lead.created_at).toLocaleDateString('en-IN')}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {showPinModal && pendingDraft && (
        <PinConfirmModal draft={pendingDraft} onConfirm={handleConfirmPublish} onCancel={() => setShowPinModal(false)} onEdit={() => setShowPinModal(false)} />
      )}
    </div>
  )
}
