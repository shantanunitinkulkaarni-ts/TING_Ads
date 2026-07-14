import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { getAuthContext } from '@/lib/apiAuth'
import { checkRateLimit } from '@/lib/rateLimit'

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || req.headers.get('x-real-ip')
      || 'unknown'
    const limit = checkRateLimit(`ads-pin:${auth.user.id}:${ip}`, 10, 60_000)
    if (!limit.allowed) {
      return NextResponse.json({ error: 'Too many PIN attempts. Please try again in a minute.' }, { status: 429 })
    }

    const { pin } = await req.json()
    
    if (!pin) {
      return NextResponse.json({ error: 'PIN required' }, { status: 400 })
    }
    
    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      return NextResponse.json({ error: 'PIN must be 4 digits' }, { status: 400 })
    }
    
    const pinHash = await hashPin(pin)
    
    const { data: user, error } = await supabase
      .from('ads_users')
      .select('id, pin_hash')
      .eq('id', auth.user.id)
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
