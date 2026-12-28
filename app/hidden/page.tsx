import type { Metadata, Viewport } from 'next'
import Hidden from '@/components/hidden/Hidden'

const title = 'Hidden places nobody talks about'
const description = 'Wipe the mist away. Hidden spots by Mrudula Didde, a new one every week.'
const image = { url: '/images/hidden/og.jpg', width: 1200, height: 630, alt: 'A shore in the mist with the words: Nobody talks about this place' }

export const metadata: Metadata = {
  title,
  description,
  keywords: ['hidden places', 'Andhra Pradesh', 'Rajahmundry', 'travel', 'Mrudula Didde'],
  alternates: { canonical: '/hidden' },
  openGraph: { type: 'website', url: '/hidden', title, description, images: [image] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

export const viewport: Viewport = { themeColor: '#d9c3a8' }

export default function Page() {
  return <Hidden />
}
