import { NextRequest, NextResponse } from 'next/server'
import { verifyPayment } from '@/lib/billing/razorpay'
import { getAuthContext } from '@/lib/apiAuth'

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error

    const { orderId, paymentId, signature } = await req.json()
    
    if (!orderId || !paymentId || !signature) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 })
    }
    
    const isValid = await verifyPayment(orderId, paymentId, signature, auth.user.id)
    
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }
    
    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('Verify payment error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
