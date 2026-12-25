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
          {current?.company && (
            <p className="font-display text-[2rem] font-extrabold leading-[1.05] sm:text-[2.4rem] [font-stretch:78%]">{current.role} <span className="whitespace-nowrap">at {current.company}</span></p>
          )}
          <p className="mt-2 text-lg font-medium leading-snug">{catchPhrase.split(/(\p{Extended_Pictographic}\uFE0F?)/u).map((t, k) => (k % 2 ? <span key={k} className="emoji">{t}</span> : t))}</p>
          <p className="relative mt-1 h-7 overflow-hidden text-lg font-bold leading-7 text-fire">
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
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <button type="button" onClick={() => goTo('about')} className="btn">Start walking</button>
            <button type="button" onClick={() => goTo('contact')} className="min-h-11 font-bold underline decoration-2 underline-offset-4 hover:text-fire">Get in touch</button>
          </div>
        </div>
      </div>
    </section>
  )
}
