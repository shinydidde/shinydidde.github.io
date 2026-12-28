'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Mist } from './mist'
import { DRIVE, KM, PLACES, PROFILE } from './places'
import Me from './Me'
import s from './hidden.module.css'

const colours = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
const file = (name: string, ext: string) => `/images/hidden/${name}.${ext}`
const CLIPS = [...PLACES, ...DRIVE]

// Two players take turns: one shows the clip, the other has the next one ready.
// Phones only let a video play after a touch on it or for it, and remember that
// per player, so there must not be a new one for every clip.
const PLAYERS = [0, 1]

// One stop of the drive, in screens of scrolling: mist closes, words, mist opens, look around
const STOP = 2.5, FROM = 0.05, SHUT = 0.5, OPENS = 1.15, OPEN = 1.65
const between = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)))

export default function Hidden() {
  const [index, setIndex] = useState(0)      // the place of the opening
  const [phase, setPhase] = useState<'mist' | 'open' | 'closing'>('mist')
  const [touched, setTouched] = useState(false)
  const [stop, setStop] = useState(-1)       // the stop of the drive; -1 is the opening
  const [shown, setShown] = useState(-1)     // the stop whose clip shows (it changes inside the mist)
  const [veiled, setVeiled] = useState(true) // mist in front?
  const [flat, setFlat] = useState(false)    // no WebGL: the places without the mist
  const [sound, setSound] = useState(false)
  const trip = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const km = useRef<HTMLSpanElement>(null)
  const mist = useRef<Mist | null>(null)
  const videos = useRef<(HTMLVideoElement | null)[]>([])
  const song = useRef<HTMLAudioElement>(null)
  const loaded = useRef([-1, -1]) // which clip each player holds
  const now = useRef(0)      // the place shown, for callbacks
  const coming = useRef(0)   // the place the mist is closing for
  const driving = useRef(false)
  const calm = useRef(false)
  const byKey = useRef(false)

  const last = index === PLACES.length - 1
  const upcoming = (index + 1) % PLACES.length
  const clip = shown < 0 ? index : PLACES.length + shown
  // fetched ahead: the place behind this one, but only once this one is seen
  const ahead = shown < 0
    ? (stop === 0 ? PLACES.length : phase === 'closing' ? upcoming : last ? PLACES.length : touched || phase === 'open' ? upcoming : -1)
    : Math.min(clip + 1, CLIPS.length - 1)
  for (const i of [ahead, clip]) if (i >= 0) loaded.current[i % 2] = i

  const show = useCallback((i: number) => {
    now.current = i
    setIndex(i)
    setPhase('mist')
    setVeiled(true)
    setTouched(false)
    mist.current?.setPlace(colours(PLACES[i].hint), PLACES[i].lines, getComputedStyle(heading.current!).fontFamily)
  }, [])

  const drive = useCallback(() => {
    const h = stage.current!.clientHeight, at = (scrollY - trip.current!.offsetTop) / h
    if (at < FROM) {
      if (!driving.current) return
      driving.current = false
      mist.current?.leaveTide()
      setStop(-1); setShown(-1); setPhase('open'); setVeiled(false)
      return
    }
    driving.current = true
    const i = Math.min(DRIVE.length - 1, Math.floor((at - FROM) / STOP)), here = at - i * STOP
    const cover = Math.min(between(here, FROM, SHUT), 1 - between(here, OPENS, OPEN))
    mist.current?.tide(cover, colours(DRIVE[i].hint), DRIVE[i].lines, at * 0.9)
    setStop(i)
    setShown(here < SHUT ? i - 1 : i)
    setVeiled(!!mist.current && cover > 0.45)
    if (km.current) km.current.textContent = String(Math.round(KM * between(at, SHUT, STOP + FROM)))
  }, [])

  useEffect(() => {
    let gone = false
    const el = canvas.current!
    calm.current = matchMedia('(prefers-reduced-motion: reduce)').matches
    const lost = () => { mist.current?.destroy(); mist.current = null; setFlat(true); setPhase('open'); setVeiled(false); drive() }
    const resize = () => { mist.current?.resize(); drive() }
    const start = () => {
      if (gone) return
      try {
        mist.current = new Mist(el, calm.current, {
          onTouch: () => {
            setTouched(true)
            const v = videos.current[now.current % 2]
            if (v) { v.currentTime = 0; v.play().catch(() => {}) }
          },
          onClear: () => { setPhase('open'); setVeiled(false) },
          onCovered: () => show(coming.current),
        })
        show(0)
        drive() // a reload further down
      } catch { lost() }
    }
    // the words are drawn into the mist, so their font has to be there
    const font = `800 80px ${getComputedStyle(heading.current!).fontFamily}`
    Promise.race([document.fonts.load(font), new Promise((r) => setTimeout(r, 1500))]).then(start, start)
    addEventListener('resize', resize)
    addEventListener('scroll', drive, { passive: true })
    el.addEventListener('webglcontextlost', lost)
    return () => {
      gone = true
      removeEventListener('resize', resize)
      removeEventListener('scroll', drive)
      el.removeEventListener('webglcontextlost', lost)
      mist.current?.destroy(); mist.current = null
    }
  }, [show, drive])

  // only the clip on screen plays, and none once the trip has scrolled away
  useEffect(() => {
    const v = videos.current[clip % 2], other = videos.current[1 - (clip % 2)]
    other?.pause()
    if (!v) return
    let seen = true
    const play = () => { if (seen && v.paused) v.play().catch(() => {}) }
    if (v.currentTime) v.currentTime = 0
    play()
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) play(); else v.pause() })
    watch.observe(v)
    // Lifting the finger is what counts as a touch on phones (not the wipe itself).
    // It allows this player and the waiting one to play from now on.
    const allow = () => {
      play()
      if (other?.getAttribute('src') && !other.dataset.allowed) {
        other.play().then(() => { other.dataset.allowed = '1'; other.pause() }, () => {})
      }
    }
    const touches = ['touchend', 'pointerup', 'click', 'keydown'] as const
    for (const t of touches) addEventListener(t, allow, { passive: true })
    return () => {
      watch.disconnect()
      for (const t of touches) removeEventListener(t, allow)
    }
  }, [clip])

  // no music from a page nobody looks at
  useEffect(() => {
    const hide = () => { if (document.hidden) song.current?.pause() }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])

  // a finger, or a mouse simply passing over
  useEffect(() => {
    const el = canvas.current!
    let at: { x: number; y: number; t: number } | null = null
    const point = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      return { x: e.clientX - box.left, y: e.clientY - box.top, t: e.timeStamp }
    }
    // while driving, a finger scrolls; only a mouse still stirs the mist
    const idle = (e: PointerEvent) => driving.current && e.pointerType !== 'mouse'
    const down = (e: PointerEvent) => {
      at = point(e)
      if (!idle(e)) mist.current?.stroke(at.x, at.y, at.x, at.y, 1 / 60)
    }
    const move = (e: PointerEvent) => {
      const to = point(e)
      if (at && !idle(e)) mist.current?.stroke(at.x, at.y, to.x, to.y, (to.t - at.t) / 1000)
      at = to
    }
    const up = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.type !== 'pointerup') at = null }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.addEventListener(t, up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.removeEventListener(t, up)
    }
  }, [])

  useEffect(() => {
    if (phase === 'open' && byKey.current) { byKey.current = false; next.current?.focus() }
  }, [phase])

  const go = () => {
    if (!mist.current) { setIndex(upcoming); return }
    coming.current = upcoming
    setPhase('closing')
    mist.current.cover(colours(PLACES[upcoming].hint))
  }

  const setOff = () => scrollTo({ top: trip.current!.offsetTop + stage.current!.clientHeight * 0.8 })

  const toggleSound = () => {
    const a = song.current!
    if (a.paused) a.play().catch(() => {})
    else a.pause()
  }

  const opening = stop < 0
  const open = !veiled && phase !== 'closing'
  const here = opening ? PLACES[index] : DRIVE[stop]

  return (
    <main className={s.page}>
      <section ref={trip} style={{ height: `calc(${DRIVE.length * STOP} * 100lvh + 100lvh)` }}>
        <div ref={stage} className={s.stage}>
          {PLAYERS.map((k) => {
            const i = loaded.current[k], p = CLIPS[i], on = i === clip
            return (
              <div key={k} className={s.place} data-on={on || undefined} aria-hidden={!on || !open}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={s.beyond} src={p && file(p.file, 'webp')} alt="" />
                <video
                  ref={(v) => { videos.current[k] = v }}
                  className={s.video}
                  style={{ objectPosition: p?.focus }}
                  src={p && file(p.file, 'mp4')}
                  poster={p && file(p.file, 'webp')}
                  preload="auto"
                  muted loop playsInline disablePictureInPicture
                  aria-label={p?.alt}
                />
              </div>
            )
          })}
          <audio ref={song} src="/images/hidden/song.m4a" preload="none" loop onPlay={() => setSound(true)} onPause={() => setSound(false)} />

          <canvas ref={canvas} className={s.mist} data-wipe={(opening && phase === 'mist') || undefined} hidden={flat} aria-hidden />
          <div className={s.shade} data-on={open || undefined} />

          <div className={s.front}>
            <h1 ref={heading} className={s.heading}>{here.lines.join(' ')}</h1>
            <a className={s.handle} data-open={open || undefined} href={PROFILE}>@mruduladidde</a>
            <button className={s.sound} data-open={open || undefined} onClick={toggleSound}>{sound ? 'Pause song' : 'Play song'}</button>

            {opening && phase === 'mist' && !flat && (
              <>
                <p className={s.hint} data-gone={touched || undefined}>Wipe the mist away</p>
                <button className={s.skip} onClick={() => { byKey.current = true; mist.current?.clear() }}>Clear the mist</button>
              </>
            )}

            <div className={s.foot} data-on={(opening && open) || undefined} inert={!(opening && open)}>
              <p className={s.count}>Kerala, {index + 1} of {PLACES.length}</p>
              {last && <p className={s.promise}>The wild ones are closer to home.</p>}
              <div className={s.actions}>
                {last
                  ? <button ref={next} className={s.next} onClick={setOff}>Take me there</button>
                  : <button ref={next} className={s.next} onClick={go}>Next place</button>}
                {last && <button className={s.again} onClick={go}>Start again</button>}
              </div>
            </div>

            <p className={s.km} data-on={(stop === 0 && (veiled || shown === 0)) || undefined} data-open={open || undefined}>
              <span ref={km} className={s.number}>0</span> km from Rajahmundry
            </p>
            {stop === 0 && (veiled || shown === 0) && <p className={s.scroll} data-open={open || undefined}>Keep scrolling</p>}

            {DRIVE.map((p, i) => (p.note || (flat && i > 0)) && (
              <div key={p.file} className={s.foot} data-on={(i === shown && open) || undefined} data-quick inert={!(i === shown && open)}>
                {flat && <p className={s.promise}>{p.lines.join(' ')}</p>}
                {p.note && <p className={s.note}>{p.note}</p>}
                {p.reel && <div className={s.actions}><a className={s.next} href={p.reel.href}>{p.reel.label}</a></div>}
              </div>
            ))}
          </div>
        </div>
      </section>
      <Me />
    </main>
  )
}
