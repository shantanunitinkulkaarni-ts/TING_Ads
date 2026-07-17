import Razorpay from 'razorpay'
import { getSupabaseAdmin } from '@/lib/supabase'

function getRazorpay(): Razorpay {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!
  })
}

const SUBSCRIPTION_AMOUNT = 149900
const SUBSCRIPTION_CURRENCY = 'INR'

export async function createOrder(userId: string): Promise<{ orderId: string; amount: number }> {
  const order = await getRazorpay().orders.create({
    amount: SUBSCRIPTION_AMOUNT,
    currency: SUBSCRIPTION_CURRENCY,
    receipt: `sub_${userId}_${Date.now()}`,
    notes: {
      user_id: userId
    }
  })
  
  const supabase = getSupabaseAdmin()
  
  await supabase
    .from('financial_records')
    .insert({
      user_id: userId,
      amount: SUBSCRIPTION_AMOUNT / 100,
      currency: SUBSCRIPTION_CURRENCY,
      payment_status: 'pending',
      razorpay_order_id: order.id
    })
  
  return {
    orderId: order.id,
    amount: SUBSCRIPTION_AMOUNT
  }
}

export async function verifyPayment(
  orderId: string,
  paymentId: string,
  signature: string,
  userId: string
): Promise<boolean> {
  const crypto = await import('crypto')
  const body = orderId + '|' + paymentId
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(body)
    .digest('hex')
  
  if (expectedSignature !== signature) {
    return false
  }
  
  const supabase = getSupabaseAdmin()

  const { data: orderRecord } = await supabase
    .from('financial_records')
    .select('id')
    .eq('razorpay_order_id', orderId)
    .eq('user_id', userId)
    .eq('payment_status', 'pending')
    .maybeSingle()

  if (!orderRecord) {
    return false
  }
  
  const payment = await getRazorpay().payments.fetch(paymentId)
  
  if (payment.status !== 'captured') {
    return false
  }
  
  const subscriptionStart = new Date()
  const subscriptionEnd = new Date(subscriptionStart)
  subscriptionEnd.setMonth(subscriptionEnd.getMonth() + 1)
  
  await supabase
    .from('financial_records')
    .update({
      payment_status: 'completed',
      payment_date: new Date().toISOString(),
      razorpay_payment_id: paymentId,
      invoice_id: `INV-${Date.now()}`
    })
    .eq('razorpay_order_id', orderId)
    .eq('user_id', userId)
  
  await supabase
    .from('ads_users')
    .update({
      subscription_status: 'active',
      subscription_start_date: subscriptionStart.toISOString().split('T')[0],
      subscription_end_date: subscriptionEnd.toISOString().split('T')[0]
    })
    .eq('id', userId)
  
  return true
}

export async function getPaymentHistory(userId: string) {
  const supabase = getSupabaseAdmin()
  
  const { data: records } = await supabase
    .from('financial_records')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  
  return records || []
}
