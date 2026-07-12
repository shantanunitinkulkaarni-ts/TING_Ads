'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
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
      
      const pin_hash = await hashPin(pin)
      
      const { error: insertError } = await supabase
        .from('ads_users')
        .insert({
          id: user.id,
          email: user.email,
          phone: phone || null,
          business_name: businessName,
          business_type: businessType,
          pin_hash,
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
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Create Account</CardTitle>
          <CardDescription>
            {step === 'email' && 'Enter your email to get started'}
            {step === 'business' && 'Tell us about your business'}
            {step === 'consent' && 'Privacy consent'}
            {step === 'pin' && 'Set your secure PIN'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 'email' && (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a password"
                  required
                  minLength={8}
                />
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'Creating...' : 'Continue'}
              </Button>
              <p className="text-center text-sm text-gray-500">
                Already have an account?{' '}
                <Link href="/login" className="text-blue-600 hover:underline">
                  Login
                </Link>
              </p>
            </form>
          )}

          {step === 'business' && (
            <form onSubmit={handleBusinessSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="businessName">Business Name</Label>
                <Input
                  id="businessName"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., Sharma Properties"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="businessType">Business Type</Label>
                <select
                  id="businessType"
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-gray-300"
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
              <div className="space-y-2">
                <Label htmlFor="phone">Phone (optional)</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g., 9876543210"
                />
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button type="submit" className="w-full">
                Continue
              </Button>
            </form>
          )}

          {step === 'consent' && (
            <form onSubmit={handleConsentSubmit} className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg text-sm space-y-3">
                <p className="font-medium">Data Processing Consent (DPDP Act)</p>
                <p className="text-gray-600">
                  We collect and process your data to provide our ads management service. This includes:
                </p>
                <ul className="list-disc pl-5 text-gray-600 space-y-1">
                  <li>Your business information</li>
                  <li>Meta account connection details</li>
                  <li>Campaign and lead data</li>
                  <li>Payment records</li>
                </ul>
                <p className="text-gray-600">
                  Data is retained for 12 months after subscription ends, except financial records (7 years for GST compliance).
                </p>
              </div>
              <div className="flex items-start space-x-2">
                <Checkbox
                  id="consent"
                  checked={consentGiven}
                  onCheckedChange={(checked) => setConsentGiven(checked as boolean)}
                />
                <label htmlFor="consent" className="text-sm leading-tight">
                  I consent to the collection and processing of my data as described above and agree to the{' '}
                  <Link href="/privacy-policy" className="text-blue-600 hover:underline">
                    Privacy Policy
                  </Link>{' '}
                  and{' '}
                  <Link href="/terms-of-service" className="text-blue-600 hover:underline">
                    Terms of Service
                  </Link>
                  .
                </label>
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button type="submit" className="w-full">
                Continue
              </Button>
            </form>
          )}

          {step === 'pin' && (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="pin">Create 4-digit PIN</Label>
                <Input
                  id="pin"
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Enter 4-digit PIN"
                  maxLength={4}
                  inputMode="numeric"
                  pattern="\d{4}"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPin">Confirm PIN</Label>
                <Input
                  id="confirmPin"
                  type="password"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Confirm your PIN"
                  maxLength={4}
                  inputMode="numeric"
                  pattern="\d{4}"
                  required
                />
              </div>
              <p className="text-sm text-gray-500">
                This PIN will be required to publish ads and make changes to campaigns.
              </p>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'Creating...' : 'Complete Signup'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
