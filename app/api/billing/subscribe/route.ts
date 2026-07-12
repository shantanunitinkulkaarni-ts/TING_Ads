import { NextRequest, NextResponse } from 'next/server'
import { createOrder } from '@/lib/billing/razorpay'

export async function POST(req: NextRequest) {
  try {
    const { userId } = await req.json()
    
    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 })
    }
    
    const order = await createOrder(userId)
    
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
