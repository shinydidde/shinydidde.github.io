'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { useId, useState, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { parking } from '@/components/three/trail'

type Side = -1 | 0 | 1

/**
 * A stop on the trail. `d` is how far along the camera stands while this is
 * centred; `side` is where the content sits (-1 left, 1 right), leaving the
 * other half of the window open to the scenery.
 */
export default function Stop({ id, d, side, wide, children }: { id?: string; d: number; side: Side; wide?: boolean; children: ReactNode }) {
  return (
    <section id={id} className="stop flex items-center py-[24svh] first:pt-0">
      <div className="mx-auto w-full max-w-[88rem] px-4 sm:px-8">
        <div
          data-d={d}
          data-side={wide ? side * 1.25 : side}
          className={`${wide ? 'lg:w-[54%]' : 'lg:w-[46%]'} ${side === 1 ? 'lg:ml-auto' : ''}`}
        >
          {/* upright phones and tablets: the card parks under the menu while we walk along below it */}
          <div className="stop-card">{children}</div>
          <div aria-hidden className="stop-walk" />
        </div>
      </div>
    </section>
  )
}

/** Details that fold away on small screens, so the card leaves room for the walk. Always open on large ones. */
export function More({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const toggle = (e: MouseEvent) => {
    const stop = e.currentTarget.closest<HTMLElement>('[data-d]')
    flushSync(() => setOpen(o => !o))
    // keep the top of the card in view while it changes height
    const park = stop && parking(stop)
    if (park) window.scrollTo({ top: park.start, behavior: 'instant' })
  }
  return (
    <>
      <div id={id} className={open ? '' : 'max-lg:hidden'}>{children}</div>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={toggle} className="mt-2 min-h-11 text-lg font-bold underline decoration-2 underline-offset-4 lg:hidden">
        {open ? 'Show less' : label}
      </button>
    </>
  )
}

/** A panel that swings down from its top edge, like a trail sign. */
export function Swing({ children, className = '', style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className={className}
      style={{ ...style, transformPerspective: 1100, transformOrigin: '50% 0%' }}
      initial={reduced ? false : { rotateX: -38 }}
      whileInView={{ rotateX: 0 }}
      viewport={{ once: true, margin: '0px 0px -18% 0px' }}
      transition={{ type: 'spring', stiffness: 60, damping: 8, mass: 0.9 }}
    >
      {children}
    </motion.div>
  )
}
