import { NextRequest, NextResponse } from 'next/server'
import { verifyPayment } from '@/lib/billing/razorpay'

export async function POST(req: NextRequest) {
  try {
    const { orderId, paymentId, signature, userId } = await req.json()
    
    if (!orderId || !paymentId || !signature || !userId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 })
    }
    
    const isValid = await verifyPayment(orderId, paymentId, signature, userId)
    
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }
    
    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('Verify payment error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
