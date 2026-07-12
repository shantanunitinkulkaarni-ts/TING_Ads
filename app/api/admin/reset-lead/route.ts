export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getAuthContext } from '@/lib/apiAuth'

export async function POST(request: Request) {
  const auth = await getAuthContext()
  if ('error' in auth) return auth.error
  if (!auth.isSuperadmin) return NextResponse.json({ error: 'Superadmin only' }, { status: 403 })

  try {
    const body = await request.json()
    const { phone, leadId } = body

    if (!phone && !leadId) {
      return NextResponse.json({ error: 'phone or leadId required' }, { status: 400 })
    }

    let lead: any = null

    if (leadId) {
      const { data, error } = await supabaseAdmin
        .from('leads')
        .select('*')
        .eq('id', leadId)
        .maybeSingle()
      if (error) throw error
      lead = data
    } else {
      const { data, error } = await supabaseAdmin
        .from('leads')
        .select('*')
        .eq('phone', phone)
        .maybeSingle()
      if (error) throw error
      lead = data
    }

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    const leadIdVal = lead.id

    await supabaseAdmin.from('appointments').delete().eq('lead_id', leadIdVal)
    await supabaseAdmin.from('messages').delete().eq('lead_id', leadIdVal)
    await supabaseAdmin.from('leads').delete().eq('id', leadIdVal)

    return NextResponse.json({
      success: true,
      leadId: leadIdVal,
      phone: lead.phone,
      name: lead.name,
      message: 'Lead deleted successfully',
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Reset failed' }, { status: 500 })
  }
}
