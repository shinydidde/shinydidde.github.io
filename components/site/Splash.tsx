'use client'

// Loading splash: the sketch portrait gets "painted" in colour by a rising
// wave as the page loads.
// Shown once per browser session (see SPLASH_INIT_SCRIPT in app/layout.tsx).

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

const MESSAGES = [
  'Waking up the cats…',
  'Bribing the dog with treats…',
  'Watering the trees…',
  'Polishing the stars…',
  'Centering a div…',
  'Feeding the fireflies…',
  'Untangling the yarn…',
]

const PRINTS = ['#d91f3c', '#14302b']

function Paw({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden>
      <ellipse cx="20" cy="27" rx="9" ry="8" fill={color} />
      <ellipse cx="9" cy="16" rx="4" ry="5" fill={color} />
      <ellipse cx="16" cy="9" rx="4" ry="5" fill={color} />
      <ellipse cx="24" cy="9" rx="4" ry="5" fill={color} />
      <ellipse cx="31" cy="16" rx="4" ry="5" fill={color} />
    </svg>
  )
}

export default function Splash({ name }: { name: string }) {
  const reduced = useReducedMotion()
  const [visible, setVisible] = useState(true)
  const [shown, setShown] = useState(0) // displayed progress 0..100
  const [msg, setMsg] = useState(0)
  const [celebrate, setCelebrate] = useState(false)
  const paint = useRef<HTMLDivElement>(null)
  const exiting = useRef(false)

  const finish = () => {
    if (exiting.current) return
    exiting.current = true
    try { sessionStorage.setItem('splash-seen', '1') } catch {}
    setVisible(false)
    document.documentElement.dataset.splashDone = '1' // lets the name rise
  }

  // Already seen this session: the init script hid us before paint, just unmount.
  const [skipped, setSkipped] = useState(false)
  useEffect(() => {
    if (document.documentElement.dataset.splashSeen) {
      setSkipped(true)
      finish()
    }
  }, [])

  // Progress: real load signals + a minimum runtime so the animation can breathe
  useEffect(() => {
    if (exiting.current) return
    const start = performance.now()
    const minTime = reduced ? 900 : 3200
    const maxTime = 8000
    let signals = 0
    const TOTAL = 4
    const html = document.documentElement.dataset
    const bump = () => { signals++ }

    document.fonts?.ready.then(bump, bump)
    Promise.all(
      ['/images/site/face-color.webp', '/images/site/face-sketch.webp'].map(
        src => new Promise<void>(res => { const im = new window.Image(); im.onload = im.onerror = () => res(); im.src = src })
      )
    ).then(bump)
    if (document.readyState === 'complete') bump()
    else window.addEventListener('load', bump, { once: true })

    let shownLocal = 0
    let raf = 0
    let doneAt = 0
    const tick = (now: number) => {
      const elapsed = now - start
      const timeShare = Math.min(elapsed / minTime, 1)
      // never run ahead of real loading, never stall forever
      const target = elapsed > maxTime ? 100 : Math.min(timeShare * 100, 18 + ((signals + (html.sceneReady || html.flat ? 1 : 0)) / TOTAL) * 82)
      shownLocal += (target - shownLocal) * (reduced ? 0.3 : 0.07)
      if (target === 100 && shownLocal > 99.5) shownLocal = 100
      setShown(shownLocal)

      // liquid colour rising over the sketch, with a wobbling surface
      if (paint.current) {
        const level = 104 - shownLocal * 1.12 // % from top; overshoots so the wave clears the top
        const t = now / 1000
        const pts: string[] = []
        for (let i = 0; i <= 20; i++) {
          const x = i * 5
          const y = level + (reduced ? 0 : Math.sin(i * 0.7 + t * 3.2) * 2.4 + Math.sin(i * 0.31 - t * 2) * 1.6)
          pts.push(`${x}% ${y.toFixed(2)}%`)
        }
        paint.current.style.clipPath = `polygon(${pts.join(',')}, 100% 100%, 0% 100%)`
      }

      if (shownLocal >= 100) {
        if (!doneAt) {
          doneAt = now
          setCelebrate(true)
        }
        if (now - doneAt > (reduced ? 200 : 900)) return finish()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    const m = setInterval(() => setMsg(i => (i + 1) % MESSAGES.length), 1100)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(m)
    }
  }, [reduced])

  const pct = Math.round(shown)
  if (skipped) return null
  const R = 46
  const C = 2 * Math.PI * R

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash"
          role="status"
          aria-live="polite"
          aria-label={`Loading ${name}'s portfolio, ${pct}%`}
          onClick={finish}
          className="splash fixed inset-0 z-[100] flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#ff9f8a] to-[#ffe6bd] px-6 text-pine"
          initial={false}
          // cartoon iris closing onto the portrait reveals the site around it
          exit={reduced ? { opacity: 0 } : { clipPath: 'circle(0% at 50% 44%)' }}
          style={{ clipPath: 'circle(150% at 50% 44%)' }}
          transition={{ duration: 0.9, ease: [0.7, 0, 0.3, 1] }}
        >
          {/* portrait + ring */}
          <motion.div
            className="relative mt-6 aspect-square w-[min(14rem,36svh)] sm:w-[min(18rem,38svh)]"
            animate={celebrate && !reduced ? { y: [0, -18, 0, -8, 0] } : {}}
            transition={{ duration: 0.8 }}
          >
            <svg viewBox="0 0 100 100" className="absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)] -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="2.5" />
              <circle
                cx="50" cy="50" r={R} fill="none" stroke="#d91f3c" strokeWidth="2.5" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * (1 - shown / 100)}
              />
            </svg>

            <div className="absolute inset-0 overflow-hidden rounded-full bg-sheet">
              <Image src="/images/site/face-sketch.webp" alt="" width={586} height={640} priority className="absolute inset-0 h-full w-full object-cover object-top opacity-90" />
              <div ref={paint} className="absolute inset-0" style={{ clipPath: 'polygon(0% 104%, 100% 104%, 100% 100%, 0% 100%)' }}>
                <div className="absolute inset-0 bg-fire" />
                <Image src="/images/site/face-color.webp" alt={`Portrait of ${name}`} width={586} height={640} priority className="absolute inset-0 h-full w-full object-cover object-top" />
              </div>
            </div>

          </motion.div>

          {/* name + status */}
          <div className="relative mt-[min(3.5rem,6svh)] text-center">
            <p className="font-display text-4xl font-extrabold tracking-tight [font-stretch:78%] sm:text-5xl">{name}</p>
            <div className="mt-3 h-7 overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.p
                  key={celebrate ? 'done' : msg}
                  initial={{ y: 16, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -16, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="text-lg"
                >
                  {celebrate ? 'Ready. Let’s walk.' : MESSAGES[msg]}
                </motion.p>
              </AnimatePresence>
            </div>
            <p className="mt-2 text-lg font-bold tabular-nums">{pct}%</p>
          </div>

          {/* paw prints wandering across the bottom */}
          <div aria-hidden className="absolute bottom-8 left-0 right-0 h-10">
            {Array.from({ length: 9 }, (_, i) => (
              <motion.span
                key={i}
                className="absolute h-5 w-5"
                style={{ left: `${8 + i * 10.5}%`, top: i % 2 ? 0 : 14, rotate: 90 }}
                initial={{ opacity: 0, scale: 0.4 }}
                animate={reduced ? { opacity: 0.6, scale: 1 } : { opacity: [0, 1, 1, 0], scale: [0.4, 1, 1, 0.8] }}
                transition={{ duration: 2.4, delay: i * 0.22, repeat: reduced ? 0 : Infinity, repeatDelay: 0.6 }}
              >
                <Paw color={PRINTS[i % 2]} />
              </motion.span>
            ))}
          </div>

          <span className="mb-14 mt-4 text-pine/75">
            Tap to skip
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
