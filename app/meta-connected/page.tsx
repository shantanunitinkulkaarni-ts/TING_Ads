'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function MetaConnectedPage() {
  const router = useRouter()

  useEffect(() => {
    setTimeout(() => {
      router.push('/')
    }, 1500)
  }, [router])

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      background: '#FAFAFB',
      padding: 32
    }}>
      <div style={{
        background: '#fff',
        borderRadius: 16,
        padding: '48px 40px',
        textAlign: 'center',
        boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
        maxWidth: 400,
        width: '100%'
      }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: '#15161B', marginBottom: 8 }}>
          Meta Connected!
        </h1>
        <p style={{ fontSize: 14, color: '#6B6860', marginBottom: 24 }}>
          Your Meta Business account has been linked successfully.
        </p>
        <div style={{ fontSize: 13, color: '#4F46E5' }}>
          Redirecting to dashboard...
        </div>
      </div>
    </div>
  )
}
