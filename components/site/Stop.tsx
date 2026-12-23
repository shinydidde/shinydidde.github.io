'use client'

import { useId, useState, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { parking } from '@/components/three/trail'

/**
 * A stop on the trail. `d` is how far along the camera stands while this is
 * read. The words appear in the sky, stay there while we walk along below
 * them, then fade: trackTrail() sets --show on `.stop-card`.
 */
export default function Stop({ id, d, children }: { id?: string; d: number; children: ReactNode }) {
  return (
    <section id={id} className="stop">
      <div className="mx-auto w-full max-w-[88rem] px-5 sm:px-12">
        <div data-d={d}>
          <div className="stop-card">{children}</div>
          <div aria-hidden className="stop-walk" />
        </div>
      </div>
    </section>
  )
}

/** Details that fold away on small screens, so the words leave room for the walk. Always open on large ones. */
export function More({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const toggle = (e: MouseEvent) => {
    const stop = e.currentTarget.closest<HTMLElement>('[data-d]')
    flushSync(() => setOpen(o => !o))
    // keep the top of the text in view while it changes height
    const park = stop && parking(stop)
    if (park) window.scrollTo({ top: park.start, behavior: 'instant' })
  }
  return (
    <>
      <div id={id} className={open ? '' : 'max-lg:hidden'}>{children}</div>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={toggle} className="min-h-11 text-lg font-bold underline decoration-2 underline-offset-4 lg:hidden">
        {open ? 'Show less' : label}
      </button>
    </>
  )
}
