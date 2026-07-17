'use client'

import { useState } from 'react'

export default function PinConfirmModal({
  draft,
  onConfirm,
  onCancel,
  onEdit
}: {
  draft: any
  onConfirm: (pin: string) => Promise<void>
  onCancel: () => void
  onEdit: () => void
}) {
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      setError('PIN must be 4 digits')
      return
    }
    setLoading(true)
    try {
      await onConfirm(pin)
    } catch (err: any) {
      setError(err.message || 'Incorrect PIN')
    } finally {
      setLoading(false)
    }
  }

  const formatBudget = (budget?: number) => {
    if (!budget) return 'Not set'
    return `₹${budget.toLocaleString('en-IN')}/day`
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 100, padding: 20
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, padding: 32,
        maxWidth: 500, width: '100%', maxHeight: '90vh', overflow: 'auto'
      }}>
        <h3 style={{ fontSize: 20, fontWeight: 700, color: '#15161B', marginBottom: 20 }}>
          Review & Publish Campaign
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
          <div style={{ padding: 12, borderRadius: 8, background: '#FAFAFB' }}>
            <div style={{ fontSize: 11, color: '#6B6860', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Campaign Name</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#15161B' }}>{draft.name || 'Not set'}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: '#FAFAFB' }}>
            <div style={{ fontSize: 11, color: '#6B6860', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Objective</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#15161B' }}>{draft.objective || 'Not set'}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: '#FAFAFB' }}>
            <div style={{ fontSize: 11, color: '#6B6860', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Daily Budget</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#15161B' }}>{formatBudget(draft.budget)}</div>
          </div>
          {draft.location && (
            <div style={{ padding: 12, borderRadius: 8, background: '#FAFAFB' }}>
              <div style={{ fontSize: 11, color: '#6B6860', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Location</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#15161B' }}>{draft.location}</div>
            </div>
          )}
          {draft.creative?.headline && (
            <div style={{ padding: 12, borderRadius: 8, background: '#FAFAFB' }}>
              <div style={{ fontSize: 11, color: '#6B6860', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Ad Headline</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#15161B' }}>{draft.creative.headline}</div>
            </div>
          )}
          {draft.creative?.primary_text && (
            <div style={{ padding: 12, borderRadius: 8, background: '#FAFAFB' }}>
              <div style={{ fontSize: 11, color: '#6B6860', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Ad Text</div>
              <div style={{ fontSize: 14, color: '#15161B' }}>{draft.creative.primary_text}</div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#15161B', marginBottom: 8 }}>
            Enter your 4-digit PIN to publish
          </label>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="Enter PIN"
            maxLength={4}
            inputMode="numeric"
            pattern="\d{4}"
            required
            autoFocus
            style={{
              width: '100%',
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid #E8E5DF',
              fontSize: 24,
              textAlign: 'center',
              letterSpacing: 8,
              fontFamily: 'inherit',
              outline: 'none',
              marginBottom: 8
            }}
          />
          {error && <div style={{ color: '#DC2626', fontSize: 13, marginBottom: 8 }}>{error}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={onEdit}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: 10,
                background: '#fff',
                border: '1px solid #E8E5DF',
                color: '#15161B',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Back to Chat
            </button>
            <button
              type="submit"
              disabled={loading || pin.length !== 4}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: 10,
                background: loading || pin.length !== 4 ? '#D1D0CC' : '#4F46E5',
                color: '#fff',
                fontSize: 14,
                fontWeight: 600,
                border: 'none',
                cursor: loading || pin.length !== 4 ? 'not-allowed' : 'pointer'
              }}
            >
              {loading ? 'Publishing...' : 'Publish Campaign'}
            </button>
          </div>
        </form>

        <button
          onClick={onCancel}
          style={{
            width: '100%',
            padding: '10px',
            borderRadius: 10,
            background: 'transparent',
            border: 'none',
            color: '#6B6860',
            fontSize: 13,
            cursor: 'pointer',
            textDecoration: 'underline'
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
