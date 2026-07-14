'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabase } from '@/lib/supabase'
import Link from 'next/link'

export default function SignupPage() {
  const router = useRouter()
  const [step, setStep] = useState<'email' | 'business' | 'consent' | 'pin'>('email')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [businessType, setBusinessType] = useState<string>('')
  const [phone, setPhone] = useState('')
  const [consentGiven, setConsentGiven] = useState(false)
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)
    
    try {
      const supabase = getSupabase()
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`
        }
      })
      
      if (signUpError) throw signUpError
      
      setStep('business')
    } catch (err: any) {
      setError(err.message || 'Signup failed')
    } finally {
      setIsLoading(false)
    }
  }

  const handleBusinessSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    
    if (!businessName || !businessType) {
      setError('Please fill all fields')
      return
    }
    
    setStep('consent')
  }

  const handleConsentSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    
    if (!consentGiven) {
      setError('You must accept the privacy policy to continue')
      return
    }
    
    setStep('pin')
  }

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)
    
    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      setError('PIN must be 4 digits')
      setIsLoading(false)
      return
    }
    
    if (pin !== confirmPin) {
      setError('PINs do not match')
      setIsLoading(false)
      return
    }
    
    try {
      const supabase = getSupabase()
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) throw new Error('Not authenticated')
      
      const pinHash = await hashPin(pin)
      
      const { error: insertError } = await supabase
        .from('ads_users')
        .insert({
          id: user.id,
          email: user.email,
          phone: phone || null,
          business_name: businessName,
          business_type: businessType as 'salon' | 'coaching' | 'real_estate' | 'restaurant' | 'retail' | 'clinic' | 'other',
          pin_hash: pinHash,
          consent_given: true,
          consent_date: new Date().toISOString(),
          trial_starts_at: new Date().toISOString()
        })
      
      if (insertError) throw insertError
      
      router.push('/dashboard')
    } catch (err: any) {
      setError(err.message || 'Failed to complete signup')
    } finally {
      setIsLoading(false)
    }
  }

  const hashPin = async (pin: string): Promise<string> => {
    const encoder = new TextEncoder()
    const data = encoder.encode(pin)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8">
        <h2 className="text-2xl font-bold text-center mb-2">Create Account</h2>
        <p className="text-gray-600 text-center mb-6">
          {step === 'email' && 'Enter your email to get started'}
          {step === 'business' && 'Tell us about your business'}
          {step === 'consent' && 'Privacy consent'}
          {step === 'pin' && 'Set your secure PIN'}
        </p>

        {step === 'email' && (
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                required
                minLength={8}
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {isLoading ? 'Creating...' : 'Continue'}
            </button>
            <p className="text-center text-sm text-gray-500">
              Already have an account?{' '}
              <Link href="/login" className="text-blue-600 hover:underline">Login</Link>
            </p>
          </form>
        )}

        {step === 'business' && (
          <form onSubmit={handleBusinessSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Business Name</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g., Sharma Properties"
                required
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Business Type</label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">Select type</option>
                <option value="real_estate">Real Estate</option>
                <option value="salon">Salon</option>
                <option value="coaching">Coaching Center</option>
                <option value="restaurant">Restaurant</option>
                <option value="retail">Retail Shop</option>
                <option value="clinic">Clinic</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Phone (optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g., 9876543210"
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700">
              Continue
            </button>
          </form>
        )}

        {step === 'consent' && (
          <form onSubmit={handleConsentSubmit} className="space-y-4">
            <div className="p-4 bg-gray-50 rounded-lg text-sm space-y-3">
              <p className="font-medium">Data Processing Consent (DPDP Act)</p>
              <p className="text-gray-600">
                We collect and process your data to provide our ads management service.
              </p>
              <ul className="list-disc pl-5 text-gray-600 space-y-1">
                <li>Business information</li>
                <li>Meta account connection</li>
                <li>Campaign and lead data</li>
                <li>Payment records</li>
              </ul>
              <p className="text-gray-600">
                Data retained for 12 months after subscription ends, except financial records (7 years for GST).
              </p>
            </div>
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                id="consent"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-1"
              />
              <label htmlFor="consent" className="text-sm">
                I consent to data processing and agree to the{' '}
                <Link href="/privacy-policy" className="text-blue-600 hover:underline">Privacy Policy</Link>
                {' '}and{' '}
                <Link href="/terms-of-service" className="text-blue-600 hover:underline">Terms of Service</Link>
              </label>
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700">
              Continue
            </button>
          </form>
        )}

        {step === 'pin' && (
          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Create 4-digit PIN</label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Enter 4-digit PIN"
                maxLength={4}
                inputMode="numeric"
                pattern="\d{4}"
                required
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Confirm PIN</label>
              <input
                type="password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Confirm your PIN"
                maxLength={4}
                inputMode="numeric"
                pattern="\d{4}"
                required
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <p className="text-sm text-gray-500">
              This PIN will be required to publish ads and make changes to campaigns.
            </p>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {isLoading ? 'Creating...' : 'Complete Signup'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
