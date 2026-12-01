import type { Metadata, Viewport } from 'next';
import { SITE_URL } from '@/lib/site';
import { CONTACT_EMAIL } from '@/lib/contact';
import './globals.css';

const DESCRIPTION = 'Hands-on business transformation, custom software, and practical AI. Bring people, processes, and technology together with Handysolver.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Handysolver | Ideas into impact',
  description: DESCRIPTION,
  // Square, fully opaque brand tile. Google puts transparent favicons on a white
  // card, which is the white circle people see in search results. New filenames
  // also bust Google's long favicon cache.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-48-v2.png', type: 'image/png', sizes: '48x48' },
      { url: '/icon-96-v2.png', type: 'image/png', sizes: '96x96' },
      { url: '/icon-192-v2.png', type: 'image/png', sizes: '192x192' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon-v2.png', type: 'image/png', sizes: '180x180' }],
  },
  openGraph: {
    type: 'website',
    siteName: 'Handysolver',
    locale: 'en_IN',
    title: 'Handysolver | Ideas into impact',
    description: DESCRIPTION,
    images: [{ url: '/og-cover.png', width: 1200, height: 630, alt: 'Handysolver — Ideas into impact' }],
  },
  twitter: { card: 'summary_large_image', images: ['/og-cover.png'] },
};

// Colours the browser bar on phones to match the site header
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f6f2e9' };

const ORG_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Handysolver',
  url: SITE_URL,
  logo: `${SITE_URL}/hs-logo.png`,
  description: DESCRIPTION,
  email: CONTACT_EMAIL,
  address: { '@type': 'PostalAddress', addressLocality: 'Gurugram', addressCountry: 'IN' },
};

export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_JSON_LD) }} /></body></html>}
