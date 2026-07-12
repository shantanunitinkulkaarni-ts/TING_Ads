import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const { pin, userId } = await req.json()
    
    if (!pin || !userId) {
      return NextResponse.json({ error: 'PIN and userId required' }, { status: 400 })
    }
    
    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      return NextResponse.json({ error: 'PIN must be 4 digits' }, { status: 400 })
    }
    
    const pinHash = await hashPin(pin)
    
    const { data: user, error } = await supabase
      .from('ads_users')
      .select('id, pin_hash')
      .eq('id', userId)
      .single()
    
    if (error || !user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }
    
    if (user.pin_hash !== pinHash) {
      return NextResponse.json({ valid: false }, { status: 200 })
    }
    
    return NextResponse.json({ valid: true }, { status: 200 })
  } catch (err) {
    console.error('Verify PIN error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(pin)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}
