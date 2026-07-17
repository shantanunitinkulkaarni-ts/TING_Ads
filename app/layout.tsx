import type { Metadata } from 'next'
import './globals.css'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://ads.convorian.in'
const TITLE = 'TING Ads — Self-Serve Meta Ads for Indian SMBs'
const DESCRIPTION = 'TING Ads helps Indian SMBs create, launch, and track Meta lead-generation campaigns with a guided AI workflow.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: '%s | TING' },
  description: DESCRIPTION,
  keywords: ['Meta ads India', 'Facebook ads for SMBs', 'lead generation ads India', 'AI ads assistant', 'TING Ads', 'small business ads India'],
  authors: [{ name: 'TING', url: SITE_URL }],
  creator: 'Convorian',
  publisher: 'Convorian',
  category: 'Technology',
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: 'TING',
    type: 'website',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    site: '@convorian',
    creator: '@convorian',
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
  icons: {
    icon: [{ url: '/favicon.ico' }, { url: '/icon.webp', type: 'image/webp' }],
    apple: '/icon.png',
    shortcut: '/favicon.ico',
  },
  alternates: { canonical: SITE_URL },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'TING',
  url: SITE_URL,
  description: DESCRIPTION,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web, WhatsApp',
  offers: {
    '@type': 'Offer',
    price: '1299',
    priceCurrency: 'INR',
    priceValidUntil: '2027-12-31',
    availability: 'https://schema.org/InStock',
  },
  provider: {
    '@type': 'Organization',
    name: 'Convorian',
    url: SITE_URL,
    contactPoint: { '@type': 'ContactPoint', email: 'support@convorian.in', contactType: 'customer support' },
  },
  audience: { '@type': 'Audience', audienceType: 'Indian SMB owners and operators' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body style={{ margin: 0, padding: 0, fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale' }}>
        {children}
      </body>
    </html>
  )
}
