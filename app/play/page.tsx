import type { Metadata, Viewport } from 'next'
import Game from '@/components/game/Game'

const title = 'Run with Cherry'
const description = 'A little game by Mrudula Didde: pick a dress and hair colour, then run and jump through four worlds with Cherry the dog.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/play' },
  openGraph: { type: 'website', url: '/play', title, description, images: [{ url: '/images/og.jpg?v=4', width: 1200, height: 630 }] },
}

export const viewport: Viewport = { themeColor: '#cfe9f2', width: 'device-width', initialScale: 1 }

export default function Page() {
  return <Game />
}
