import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { chatWithGLM, generateInitialMessage } from '@/lib/chat/glm-chat'
import { getAuthContext, forbidden } from '@/lib/apiAuth'

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error

    const { userId: requestedUserId, message, isStart } = await req.json()
    if (requestedUserId && requestedUserId !== auth.user.id && !auth.isSuperadmin) {
      return forbidden()
    }
    const userId = auth.isSuperadmin && requestedUserId ? requestedUserId : auth.user.id
    
    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 })
    }
    
    if (isStart) {
      const initialMessage = generateInitialMessage()
      
      await supabase.from('chat_history').insert({
        user_id: userId,
        role: 'assistant',
        content: initialMessage
      })
      
      return NextResponse.json({
        message: initialMessage,
        draft: {},
        step: 'greeting',
        ready: false
      })
    }
    
    if (!message) {
      return NextResponse.json({ error: 'message required' }, { status: 400 })
    }
    
    const { data: history } = await supabase
      .from('chat_history')
      .select('role, content')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
    
    const messages = (history || []).map(h => ({
      role: h.role as 'user' | 'assistant',
      content: h.content
    }))
    
    messages.push({ role: 'user', content: message })
    
    const { data: user } = await supabase
      .from('ads_users')
      .select('business_name, business_type')
      .eq('id', userId)
      .single()
    
    const draft = {
      name: user?.business_name || undefined,
      objective: 'lead_generation' as const
    }
    
    const response = await chatWithGLM(messages, draft)
    
    messages.push({ role: 'assistant', content: response.message })
    
    await supabase.from('chat_history').insert([
      { user_id: userId, role: 'user', content: message },
      { user_id: userId, role: 'assistant', content: response.message }
    ])
    
    return NextResponse.json(response)
  } catch (err: any) {
    console.error('Chat error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error

    const requestedUserId = req.nextUrl.searchParams.get('userId')
    if (requestedUserId && requestedUserId !== auth.user.id && !auth.isSuperadmin) {
      return forbidden()
    }
    const userId = auth.isSuperadmin && requestedUserId ? requestedUserId : auth.user.id
    
    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 })
    }
    
    const { data: history } = await supabase
      .from('chat_history')
      .select('role, content, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
    
    return NextResponse.json({ history: history || [] })
  } catch (err: any) {
    console.error('Chat history error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
