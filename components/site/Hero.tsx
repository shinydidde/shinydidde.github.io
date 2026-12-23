'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { getGreeting } from '@/components/three/festivals'
import { goTo } from './Nav'

const never = () => () => {}

type Props = { roles: string[]; catchPhrase: string; current?: { role: string; company: string } }

/** The first screen: my name is in the sky (see app/page.tsx), so this is just the introduction. */
export default function Hero({ roles, catchPhrase, current }: Props) {
  const reduced = useReducedMotion()
  const [i, setI] = useState(0)
  const greeting = useSyncExternalStore(never, getGreeting, () => null) // depends on the visitor's date

  useEffect(() => {
    if (reduced || roles.length < 2) return
    const t = setInterval(() => setI(n => (n + 1) % roles.length), 2600)
    return () => clearInterval(t)
  }, [roles.length, reduced])

  return (
    <section id="top" className="intro flex h-[100svh] items-end pb-6 text-white sm:pb-9">
      <div className="mx-auto w-full max-w-[88rem] px-4 sm:px-8">
        <div data-d={0} data-side={0} className="intro-words max-w-[26rem]">
          {greeting && <p className="mb-1 text-lg font-bold">{greeting}</p>}
          <p className="relative h-9 overflow-hidden font-display text-[1.7rem] font-extrabold leading-9 text-fire [font-stretch:80%]">
            <AnimatePresence initial={false}>
              <motion.span
                key={i}
                className="absolute inset-x-0 whitespace-nowrap"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '-100%' }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                {roles[i]}
              </motion.span>
            </AnimatePresence>
          </p>
          <p className="mt-1 text-lg font-medium leading-snug">{catchPhrase.split(/(\p{Extended_Pictographic}\uFE0F?)/u).map((t, k) => (k % 2 ? <span key={k} className="emoji">{t}</span> : t))}</p>
          {current?.company && <p className="mt-1 font-medium">Currently {current.role} at {current.company}.</p>}
          <button type="button" onClick={() => goTo('about')} className="btn mt-4">Start walking</button>
        </div>
      </div>
    </section>
  )
}
