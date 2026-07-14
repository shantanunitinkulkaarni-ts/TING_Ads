'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabase } from '@/lib/supabase'

export type Screen =
  | 'overview'
  | 'inbox'
  | 'leads'
  | 'properties'
  | 'appointments'
  | 'analytics'
  | 'knowledge_gaps'
  | 'balance'
  | 'settings'

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [metaConnected, setMetaConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [stats, setStats] = useState({ total: 0, active: 0, leads: 0, spend: 0 })

  const loadDashboard = useCallback(async () => {
    try {
      const supabase = getSupabase()
      const { data: { user: authUser } } = await supabase.auth.getUser()
      
      if (!authUser) {
        router.push('/login')
        return
      }
      
      const { data: userData } = await supabase
        .from('ads_users')
        .select('*')
        .eq('id', authUser.id)
        .single()
      
      setUser(userData)
      setMetaConnected(!!userData?.meta_business_id)
      
      if (userData?.meta_business_id) {
        const { data: campaignData } = await supabase
          .from('campaigns')
          .select('*')
          .eq('user_id', authUser.id)
          .order('created_at', { ascending: false })
        
        setCampaigns(campaignData || [])
        
        const { data: leadData } = await supabase
          .from('ads_leads')
          .select('*')
          .eq('user_id', authUser.id)
          .order('created_at', { ascending: false })
          .limit(10)
        
        setLeads(leadData || [])
        
        const totalCampaigns = campaignData?.length || 0
        const activeCampaigns = campaignData?.filter(c => c.status === 'active').length || 0
        const totalLeads = campaignData?.reduce((sum, c) => sum + c.leads_count, 0) || 0
        const totalSpend = campaignData?.reduce((sum, c) => sum + Number(c.spend), 0) || 0
        
        setStats({
          total: totalCampaigns,
          active: activeCampaigns,
          leads: totalLeads,
          spend: totalSpend
        })
      }
    } catch (err) {
      console.error('Dashboard load error:', err)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  async function connectMeta() {
    const response = await fetch('/api/meta/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })
    
    const { authUrl } = await response.json()
    window.location.href = authUrl
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold">TING Ads</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{user?.business_name}</span>
            <button
              onClick={() => {
                const supabase = getSupabase()
                supabase.auth.signOut()
                router.push('/login')
              }}
              className="text-sm text-blue-600 hover:underline"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {!metaConnected ? (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <h2 className="text-2xl font-semibold mb-4">Connect Your Meta Account</h2>
            <p className="text-gray-600 mb-6">
              To start running ads, you need to connect your Meta Business account.
            </p>
            <button
              onClick={connectMeta}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
            >
              Connect Meta Account
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-sm text-gray-600">Total Campaigns</div>
                <div className="text-3xl font-bold">{stats.total}</div>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-sm text-gray-600">Active Campaigns</div>
                <div className="text-3xl font-bold text-green-600">{stats.active}</div>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-sm text-gray-600">Total Leads</div>
                <div className="text-3xl font-bold text-blue-600">{stats.leads}</div>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-sm text-gray-600">Total Spend</div>
                <div className="text-3xl font-bold">₹{stats.spend.toFixed(0)}</div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b flex justify-between items-center">
                <h2 className="text-lg font-semibold">Recent Leads</h2>
                <a href="/leads" className="text-sm text-blue-600 hover:underline">View All</a>
              </div>
              {leads.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  No leads yet. Create a campaign to start generating leads.
                </div>
              ) : (
                <div className="divide-y">
                  {leads.map(lead => (
                    <div key={lead.id} className="p-4 flex justify-between">
                      <div>
                        <div className="font-medium">{lead.name}</div>
                        <div className="text-sm text-gray-500">{lead.phone}</div>
                      </div>
                      <div className="text-sm text-gray-400">
                        {new Date(lead.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b flex justify-between items-center">
                <h2 className="text-lg font-semibold">Campaigns</h2>
                <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
                  Create Campaign
                </button>
              </div>
              {campaigns.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  No campaigns yet. Start by creating your first ad campaign.
                </div>
              ) : (
                <div className="divide-y">
                  {campaigns.map(campaign => (
                    <div key={campaign.id} className="p-4 flex justify-between items-center">
                      <div>
                        <div className="font-medium">{campaign.name}</div>
                        <div className="text-sm text-gray-500">
                          Budget: ₹{campaign.daily_budget}/day • Leads: {campaign.leads_count}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className={`px-2 py-1 rounded text-sm ${
                          campaign.status === 'active' ? 'bg-green-100 text-green-700' :
                          campaign.status === 'paused' ? 'bg-yellow-100 text-yellow-700' :
                          campaign.status === 'draft' ? 'bg-gray-100 text-gray-700' :
                          'bg-gray-100 text-gray-600'
                        }`}>
                          {campaign.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
