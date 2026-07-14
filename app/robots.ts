import type { MetadataRoute } from 'next'

// Allow public marketing/legal pages; keep app + API out of search indexes.
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://ads.convorian.in'
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/dashboard', '/admin', '/auth/', '/onboarding', '/reset-password', '/forgot-password'],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
