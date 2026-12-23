'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

type Side = -1 | 0 | 1

/**
 * A stop on the trail. `d` is how far along the camera stands while this is
 * centred; `side` is where the content sits (-1 left, 1 right), leaving the
 * other half of the window open to the scenery.
 */
export default function Stop({ id, d, side, wide, children }: { id?: string; d: number; side: Side; wide?: boolean; children: ReactNode }) {
  return (
    <section id={id} className="flex items-center py-[24svh] first:pt-0">
      <div className="mx-auto w-full max-w-[88rem] px-4 sm:px-8">
        <div
          data-d={d}
          data-side={wide ? side * 1.25 : side}
          className={`${wide ? 'lg:w-[54%]' : 'lg:w-[46%]'} ${side === 1 ? 'lg:ml-auto' : ''}`}
        >
          {children}
        </div>
      </div>
    </section>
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
