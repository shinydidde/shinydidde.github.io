'use client'

// Loading splash: a pop-up picture of the trail, in layers with real depth,
// while the 3D scene is built behind it. My sketch gets painted in colour as
// the page loads, then we fly through the layers onto the trail.
// The layers are pictures of the scene's own models moved with CSS only: that
// runs smoothly even while the browser is busy building the scene.
// Shown once per browser session (see SPLASH_INIT_SCRIPT in app/layout.tsx).

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

const MESSAGES = [
  'Centering a div…',
  'Compiling the shaders…',
  'Trimming the bundle…',
  'Growing the trees…',
  'Polishing the stars…',
]

const DEPTH = 1100 // px from the eye to the picture; matches `perspective` in globals.css

/** One sheet of the pop-up picture, `z` px in front of (or behind) the portrait, drawn as large as it would be at 0. */
function Sheet({ z, children }: { z: number; children: ReactNode }) {
  return <div className="absolute inset-0" style={{ transform: `translateZ(${z}px) scale(${1 - z / DEPTH})`, transformStyle: 'preserve-3d' }}>{children}</div>
}

/** A line of hills: the height of the land, in % from the top, at even steps from the left edge to the right. */
type Land = number[]
const heightAt = (land: Land, x: number) => {
  const t = Math.min(Math.max(x / 100, 0), 1) * (land.length - 1)
  const i = Math.min(Math.floor(t), land.length - 2)
  const f = t - i
  return land[i] + (land[i + 1] - land[i]) * f * f * (3 - 2 * f)
}
const FAR: Land = [66, 59, 64, 60, 66, 57, 63]
const MIDDLE: Land = [60, 64, 68, 70, 67, 62, 60]
const NEAR: Land = [61, 66, 71, 72, 71, 65, 60]
const FRONT: Land = [70, 70]

/** Grassland up to the line of the `land`; `haze` is the light lying on it, thicker the farther away it is. */
function Hill({ land, haze, blade }: { land: Land; haze: string; blade: number }) {
  const line = Array.from({ length: 61 }, (_, i) => `${((i / 60) * 100).toFixed(2)}% ${(heightAt(land, -20 + (i / 60) * 140) / 1.2).toFixed(2)}%`).join(',')
  return <div className="absolute -left-[20%] top-0 h-[120%] w-[140%]" style={{ clipPath: `polygon(${line},100% 100%,0% 100%)`, background: `${haze}, url(/images/site/splash/meadow.webp) 0 0 / ${blade}svh auto` }} />
}

/** A cut-out with its feet on the `land`: `x` is its middle in %, `size` its height in svh. */
function Cut({ src, w, h: tall, land, x, size, sink = 1, flip, className = '' }: { src: string; w: number; h: number; land: Land; x: number; size: number; sink?: number; flip?: boolean; className?: string }) {
  const style: CSSProperties = { left: `${x}%`, bottom: `${100 - heightAt(land, x) - sink}%`, height: `${size}svh`, transform: `translateX(-50%)${flip ? ' scaleX(-1)' : ''}` }
  return <Image src={`/images/site/splash/${src}.webp`} alt="" width={w} height={tall} priority className={`absolute w-auto max-w-none ${className}`} style={style} />
}

export default function Splash({ name }: { name: string }) {
  const reduced = useReducedMotion()
  const [visible, setVisible] = useState(true)
  const [shown, setShown] = useState(0) // displayed progress 0..100
  const [msg, setMsg] = useState(0)
  const [celebrate, setCelebrate] = useState(false)
  const paint = useRef<HTMLDivElement>(null)
  const wash = useRef<HTMLDivElement>(null)
  const tilt = useRef<HTMLDivElement>(null)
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
    const minTime = reduced ? 600 : 1700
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
    let last = start
    let raf = 0
    let doneAt = 0
    const tick = (now: number) => {
      const elapsed = now - start
      const timeShare = Math.min(elapsed / minTime, 1)
      // never run ahead of real loading, never stall forever
      const target = elapsed > maxTime ? 100 : Math.min(timeShare * 100, 18 + ((signals + (html.sceneReady || html.flat ? 1 : 0)) / TOTAL) * 82)
      // eases by the clock, not by the frame: frames are few while the scene is being built
      shownLocal += (target - shownLocal) * (1 - Math.exp(-(now - last) / (reduced ? 50 : 170)))
      last = now
      if (target === 100 && shownLocal > 98.5) shownLocal = 100
      setShown(shownLocal)

      // liquid colour rising over the sketch, with a wobbling surface
      if (paint.current) {
        const level = 104 - shownLocal * 1.12 // % from top; overshoots so the wave clears the top
        const t = now / 1000
        const pts: string[] = []
        const behind: string[] = [] // the same wave on the disc, which is a little shorter than the picture
        for (let i = 0; i <= 20; i++) {
          const x = i * 5
          const y = level + (reduced ? 0 : Math.sin(i * 0.7 + t * 3.2) * 2.4 + Math.sin(i * 0.31 - t * 2) * 1.6)
          pts.push(`${x}% ${y.toFixed(2)}%`)
          behind.push(`${x}% ${(y * 1.09 - 9).toFixed(2)}%`)
        }
        paint.current.style.clipPath = `polygon(${pts.join(',')}, 100% 100%, 0% 100%)`
        if (wash.current) wash.current.style.clipPath = `polygon(${behind.join(',')}, 100% 100%, 0% 100%)`
      }

      if (shownLocal >= 100) {
        if (!doneAt) {
          doneAt = now
          setCelebrate(true)
        }
        if (now - doneAt > (reduced ? 100 : 350)) return finish()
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

  // the picture leans toward the pointer
  const lean = (e: PointerEvent) => {
    if (reduced || e.pointerType !== 'mouse' || !tilt.current) return
    const x = e.clientX / window.innerWidth - 0.5
    const y = e.clientY / window.innerHeight - 0.5
    tilt.current.style.transform = `rotateY(${(x * 9).toFixed(2)}deg) rotateX(${(-y * 5).toFixed(2)}deg)`
  }

  const pct = Math.round(shown)
  if (skipped) return null
  const R = 48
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
          onPointerMove={lean}
          className="splash fixed inset-0 z-[100] cursor-pointer select-none overflow-hidden bg-gradient-to-b from-[#ff9f8a] to-[#ffe6bd] to-[62%] text-pine"
          initial={false}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.3 : 0.45, delay: reduced ? 0 : 0.4, ease: 'easeIn' }}
        >
          {/* flying in at the end: the near sheets pass the eye first */}
          <motion.div className="splash-3d absolute inset-0" initial={false} animate={{ z: 0 }} exit={reduced ? {} : { z: DEPTH * 0.92 }} transition={{ duration: 0.9, ease: [0.6, 0, 0.75, 0.4] }}>
            <div ref={tilt} className="splash-3d absolute inset-0 transition-transform duration-500 ease-out">
              <div className="splash-3d splash-sway absolute inset-0">
                <Sheet z={-700}>
                  <div className="absolute -inset-[20%] bg-[radial-gradient(circle_at_50%_42%,#fff6d8_0,rgb(255_232_168/0.75)_16vmax,transparent_38vmax)]" />
                  <Hill land={FAR} blade={40} haze="linear-gradient(rgb(240 200 160 / 0.86) 50%, rgb(214 196 146 / 0.8))" />
                </Sheet>
                <Sheet z={-420}>
                  <Hill land={MIDDLE} blade={60} haze="linear-gradient(rgb(226 205 140 / 0.6) 50%, rgb(150 170 90 / 0.3))" />
                  <Cut src="oak" w={542} h={560} land={MIDDLE} x={23} size={21} />
                  <Cut src="fir" w={323} h={620} land={MIDDLE} x={32} size={15} />
                  <Cut src="birch" w={327} h={560} land={MIDDLE} x={68} size={14} />
                  <Cut src="fir" w={323} h={620} land={MIDDLE} x={74} size={21} />
                  <Cut src="oak" w={542} h={560} land={MIDDLE} x={82} size={19} flip />
                  <Cut src="bush" w={345} h={240} land={MIDDLE} x={38} size={4} />
                  <Cut src="bush" w={345} h={240} land={MIDDLE} x={63} size={3.4} flip />
                  <Cut src="deer" w={152} h={260} land={MIDDLE} x={57} size={9} className="max-sm:hidden" />
                </Sheet>
                <Sheet z={-200}>
                  <Hill land={NEAR} blade={90} haze="linear-gradient(rgb(200 190 100 / 0.32) 50%, rgb(70 110 50 / 0.1))" />
                  <Cut src="oak" w={542} h={560} land={NEAR} x={1} size={42} sink={2} className="max-sm:hidden" />
                  <Cut src="fir" w={323} h={620} land={NEAR} x={14} size={42} sink={2} />
                  <Cut src="fir" w={323} h={620} land={NEAR} x={90} size={47} sink={2} />
                  <Cut src="birch" w={327} h={560} land={NEAR} x={99} size={38} sink={2} className="max-sm:hidden" />
                  <Cut src="bush" w={345} h={240} land={NEAR} x={21} size={9} sink={2} />
                  <Cut src="bush" w={345} h={240} land={NEAR} x={81} size={8} sink={2} flip />
                </Sheet>

                {/* the portrait stands in the valley; its ring and the head leaning out of it are separate sheets */}
                <div className="splash-3d absolute left-1/2 top-[11svh] aspect-square w-[min(38svh,62vw)] -translate-x-1/2">
                  <motion.div className="splash-3d absolute inset-0" animate={celebrate && !reduced ? { y: [0, -22, 0, -8, 0], rotateY: [0, 14, -8, 0] } : {}} transition={{ duration: 0.6 }}>
                    <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[#fffdf8] to-[#ffe3cf] shadow-[0_30px_60px_-12px_rgb(90_40_20/0.5)]" />
                    <div className="absolute inset-0 overflow-hidden rounded-full"><div ref={wash} className="absolute inset-0 bg-[#f9b9a6]" style={{ clipPath: 'polygon(0% 104%, 100% 104%, 100% 100%, 0% 100%)' }} /></div>
                    <svg viewBox="0 0 100 100" className="absolute -inset-[4%] h-[108%] w-[108%] -rotate-90" aria-hidden>
                      <circle cx="50" cy="50" r={R} fill="none" stroke="#fffaf0" strokeWidth="3.4" />
                      <circle cx="50" cy="50" r={R} fill="none" stroke="#d91f3c" strokeWidth="3.4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - shown / 100)} />
                    </svg>
                    <div className="absolute inset-x-0 bottom-0 h-[109%] overflow-hidden rounded-b-[50%_45.9%]" style={{ transform: 'translateZ(24px) scale(0.965)', transformOrigin: '50% 54%' }}>
                      <Image src="/images/site/face-sketch.webp" alt="" width={586} height={640} priority className="absolute inset-0 h-full w-full" />
                      <div ref={paint} className="absolute inset-0" style={{ clipPath: 'polygon(0% 104%, 100% 104%, 100% 100%, 0% 100%)' }}>
                        <Image src="/images/site/face-color.webp" alt={`Portrait of ${name}`} width={586} height={640} priority className="absolute inset-0 h-full w-full" />
                      </div>
                    </div>
                  </motion.div>
                </div>

                <Sheet z={90}>
                  <Cut src="cherry" w={311} h={520} land={FRONT} x={31} size={24} sink={2.5} className="splash-breathe max-sm:!left-[18%]" />
                  <Cut src="bunny" w={148} h={200} land={FRONT} x={76} size={11} sink={1.6} flip className="max-sm:hidden" />
                  <div aria-hidden className="splash-grass absolute -inset-x-[20%] top-[66%] h-[7svh]" />
                  <Hill land={[72, 72]} blade={110} haze="linear-gradient(rgb(150 175 85 / 0.45) 60%, rgb(18 50 28 / 0.5) 62.5%, rgb(12 42 32 / 0.8) 71%)" />
                </Sheet>

                <Sheet z={170}>
                  <div className="absolute inset-x-0 top-[73.5svh] text-center text-white">
                    <p className="font-display text-5xl font-extrabold tracking-tight [font-stretch:78%] sm:text-6xl">{name}</p>
                    <div className="mt-2 h-7 overflow-hidden">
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
                    <p className="mt-1 text-lg font-bold tabular-nums">{pct}%<span className="ml-4 font-normal text-white/80">Tap to skip</span></p>
                  </div>
                </Sheet>

                <Sheet z={300}>
                  <div aria-hidden className="splash-grass absolute -inset-x-[20%] -bottom-[1.2svh] h-[6.5svh]" />
                </Sheet>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
