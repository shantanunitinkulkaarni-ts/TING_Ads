import { NextRequest, NextResponse } from 'next/server'
import { createOrder } from '@/lib/billing/razorpay'
import { getAuthContext } from '@/lib/apiAuth'

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error
    
    const order = await createOrder(auth.user.id)
    
    return NextResponse.json({
      success: true,
      orderId: order.orderId,
      amount: order.amount,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID
    })
  } catch (err: any) {
    console.error('Create order error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
