'use client'

import { useState, useRef, useEffect } from 'react'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface CampaignDraft {
  name?: string
  objective?: string
  budget?: number
  duration?: number
  location?: string
  age_min?: number
  age_max?: number
  gender?: string
  interests?: string[]
  creative?: {
    image_description?: string
    primary_text?: string
    headline?: string
    call_to_action?: string
  }
}

interface ChatResponse {
  message: string
  draft: CampaignDraft
  step: string
  ready: boolean
}

export default function ChatInterface({ userId, onCampaignReady }: { userId: string; onCampaignReady?: (draft: CampaignDraft) => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [started, setStarted] = useState(false)
  const [draft, setDraft] = useState<CampaignDraft>({})
  const [step, setStep] = useState('greeting')
  const [ready, setReady] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function startChat() {
    setLoading(true)
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, isStart: true })
      })
      const data: ChatResponse = await res.json()
      setMessages([{ role: 'assistant', content: data.message }])
      setDraft(data.draft)
      setStep(data.step)
      setReady(data.ready)
      setStarted(true)
    } catch (err) {
      setMessages([{ role: 'assistant', content: 'Sorry, something went wrong. Please try again.' }])
    } finally {
      setLoading(false)
    }
  }

  async function sendMessage(message: string) {
    if (!message.trim() || loading) return

    const userMsg: ChatMessage = { role: 'user', content: message }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, message })
      })
      const data: ChatResponse = await res.json()
      setMessages(prev => [...prev, { role: 'assistant', content: data.message }])
      setDraft(data.draft)
      setStep(data.step)
      setReady(data.ready)

      if (data.ready && onCampaignReady) {
        onCampaignReady(data.draft)
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I couldn\'t process that. Please try again.' }])
    } finally {
      setLoading(false)
    }
  }

  if (!started) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>💬</div>
        <h3 style={{ fontSize: 20, fontWeight: 600, color: '#15161B', marginBottom: 8 }}>Create Your First Campaign</h3>
        <p style={{ fontSize: 14, color: '#6B6860', marginBottom: 24, maxWidth: 400, margin: '0 auto 24px' }}>
          Tell TING about your business and what you want to promote. The AI will guide you step by step to create a complete Meta ad campaign.
        </p>
        <button
          onClick={startChat}
          disabled={loading}
          style={{
            padding: '14px 32px',
            borderRadius: 12,
            background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
            color: '#fff',
            fontSize: 14,
            fontWeight: 600,
            border: 'none',
            cursor: 'pointer',
            boxShadow: '0 6px 16px rgba(79,70,229,0.30)'
          }}
        >
          {loading ? 'Starting...' : 'Start Creating Campaign'}
        </button>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {ready && (
        <div style={{ padding: '12px 16px', background: '#EEF0FE', borderRadius: 8, margin: '0 0 12px', fontSize: 13, color: '#4F46E5', fontWeight: 500, textAlign: 'center' }}>
          ✅ Campaign draft ready! Review the summary below to publish.
        </div>
      )}

      <div style={{ flex: 1, overflowY: 'auto', padding: '0 4px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.map((msg, i) => (
          <div key={i} style={{
            display: 'flex',
            justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start'
          }}>
            <div style={{
              maxWidth: '80%',
              padding: '10px 14px',
              borderRadius: msg.role === 'user' ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
              background: msg.role === 'user' ? '#4F46E5' : '#F3F2F0',
              color: msg.role === 'user' ? '#fff' : '#15161B',
              fontSize: 14,
              lineHeight: 1.5,
              whiteSpace: 'pre-wrap'
            }}>
              {msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <div style={{ padding: '10px 14px', borderRadius: '12px 12px 12px 4px', background: '#F3F2F0', fontSize: 14, color: '#6B6860' }}>
              Thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
          placeholder={ready ? 'Type "publish" to launch or ask for changes...' : 'Describe what you want to promote...'}
          disabled={loading}
          style={{
            flex: 1,
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid #E8E5DF',
            fontSize: 14,
            fontFamily: 'inherit',
            outline: 'none'
          }}
        />
        <button
          onClick={() => sendMessage(input)}
          disabled={loading || !input.trim()}
          style={{
            padding: '12px 20px',
            borderRadius: 10,
            background: loading || !input.trim() ? '#D1D0CC' : '#4F46E5',
            color: '#fff',
            fontSize: 14,
            fontWeight: 600,
            border: 'none',
            cursor: loading || !input.trim() ? 'not-allowed' : 'pointer'
          }}
        >
          Send
        </button>
      </div>
    </div>
  )
}
