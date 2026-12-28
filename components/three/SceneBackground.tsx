'use client'

import dynamic from 'next/dynamic'
import { useWorld } from './worlds'
import type { Result } from './TrailScene'
import { useEffect, useState, type ReactNode } from 'react'

// WebGL only runs in the browser; keep three.js out of the server bundle.
const TrailScene = dynamic(() => import('./TrailScene'), { ssr: false })

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Sky at the back, then `children` (my name), then the transparent 3D landscape in front of both. */
export default function SceneBackground({ years, places, results, children }: { years: string[]; places: string[]; results: Result[]; children: ReactNode }) {
  const [supported, setSupported] = useState(true)
  const world = useWorld()

  useEffect(() => {
    const ok = hasWebGL()
    setSupported(ok)
    if (!ok) {
      document.documentElement.dataset.flat = '1'
      try { sessionStorage.setItem('flat', '1') } catch {} // nothing to wait for on the next load
    }
  }, [])

  return (
    <>
      <div aria-hidden className="sky fixed inset-0 -z-30" />
      {children}
      {supported && (
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
          <div className="trail-still absolute inset-0" />
          {world && <TrailScene key={world} world={world} years={years} places={places} results={results} />}
        </div>
      )}
    </>
  )
}
