'use client'

// A little platform game with the site's own models: a map of ten stages, each one opening the next.
// A fall or a bump costs a heart; out of hearts, you go on from the last flag. How many hearts depends on the level.

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { FaBomb, FaHeart } from 'react-icons/fa'
import { FiArrowLeft, FiArrowRight, FiArrowUp, FiLock, FiShuffle, FiVolume2, FiVolumeX } from 'react-icons/fi'
import { allReady } from '../three/sculpt'
import { COLOURS, CUTS, HAIR, NECKS, PATTERNS, getStyle, type Cut, type Outfit, type Pattern } from '../three/wardrobe'
import type { Pan } from './map'
import { BOMBS, EXTRA, HEARTS, LASTS, LEVELS, createRun, type Happened, type Keys, type Run } from './run'
import { STAGES, type Power, type StageId } from './stages'
import { MAP_SKY, skyOf } from './looks'
import * as sound from './sound'

const Scene = dynamic(() => import('./Scene'), { ssr: false })

type Style = { outfit: Outfit; hair: [string, string] }
const KEPT = 'game'
/** What was found in each finished stage. A stage opens when the one before it is in here. */
type Won = Partial<Record<StageId, { cherries: number; bones: boolean[]; level?: number }>>
const OLD: StageId[] = ['forest', 'maredumilli', 'city', 'sky', 'carpet'] // the five stages of the first version, saved by number
const openIn = (won: Won) => { const i = STAGES.findIndex(s => !won[s.id]); return i < 0 ? STAGES.length : i + 1 }
const both = (a: boolean[] = [], b: boolean[] = []) => [0, 1, 2].map(i => !!(a[i] || b[i]))
const count = (a: boolean[] = []) => a.filter(Boolean).length
const CUT_NAMES: Record<Cut, string> = { minidress: 'Dress', bodycon: 'Bodycon', pencil: 'Pencil skirt', mini: 'Mini skirt' }
const NECK_NAMES = { crew: 'Round', square: 'Square', v: 'V-neck' }
const PATTERN_NAMES: Record<Pattern, string> = {
  plain: 'Plain', flowers: 'Flowers', ombre: 'Ombre', waves: 'Waves', sparkle: 'Sparkle', stripes: 'Stripes', hearts: 'Hearts', block: 'Blocks', leaves: 'Leaves', dots: 'Dots', pinstripe: 'Pinstripe', embroidery: 'Embroidery', diagonal: 'Diagonal',
}
const TABS = ['Dress', 'Hair'] as const
const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="pb-1.5 font-bold">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  )
}
const Choice = ({ on, pick, children }: { on: boolean; pick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={pick} className={`rounded-full px-3.5 py-2 font-semibold leading-none transition-colors ${on ? 'bg-pine text-white' : 'bg-dawn/60 hover:bg-dawn'}`}>{children}</button>
)
const Swatch = ({ on, pick, colours: [a, b], name }: { on: boolean; pick: () => void; colours: [string, string]; name: string }) => (
  <button type="button" aria-pressed={on} aria-label={name} onClick={pick} className={`h-9 w-9 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(20_48_43/0.25)] transition-transform hover:scale-110 ${on ? 'scale-110 !shadow-[0_0_0_3px_#d91f3c]' : ''}`} style={{ background: `linear-gradient(135deg, ${a} 58%, ${b} 58%)` }} />
)

const POWERS: Record<Power, { name: string; how: string }> = {
  wings: { name: 'Wings', how: 'Jump again in the air, hold to glide' },
  star: { name: 'Star', how: 'Nothing can hurt you' },
  nose: { name: 'Super nose', how: 'Cherry fetches every cherry nearby' },
  bombs: { name: `${BOMBS} bombs`, how: 'Press X to throw one' },
  guard: { name: 'Bubble', how: 'It takes the next knock for you' },
}
/** The power I have now, and how much of it is left. */
function PowerBar({ run }: { run: Run }) {
  const [kind, setKind] = useState<Power | null>(null)
  const bar = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let id = 0
    const show = () => {
      const p = run.run.power
      setKind(p?.kind ?? null)
      if (p && bar.current) bar.current.style.width = `${(p.left / (LASTS[p.kind] ?? 1)) * 100}%`
      id = requestAnimationFrame(show)
    }
    show()
    return () => cancelAnimationFrame(id)
  }, [run])
  if (!kind) return null
  return (
    <div className="game-words pointer-events-none absolute inset-x-0 top-[7.6rem] mx-auto w-56 text-center lg:top-[4.4rem] low:top-[4.4rem]">
      <p className="font-bold leading-tight">{POWERS[kind].name}</p>
      <span className="mt-1 block h-2 rounded-full bg-white/45"><span ref={bar} className="block h-full rounded-full bg-fire" /></span>
    </div>
  )
}

/** Where we are in this stage, with its flags. */
function Progress({ n, run }: { n: number; run: Run }) {
  const bar = useRef<HTMLSpanElement>(null)
  const dot = useRef<HTMLSpanElement>(null)
  const { stage } = run
  useEffect(() => {
    let id = 0
    const show = () => {
      const part = `${Math.min(1, Math.max(0, run.me.x / stage.end)) * 100}%`
      if (bar.current) bar.current.style.width = part
      if (dot.current) dot.current.style.left = part
      id = requestAnimationFrame(show)
    }
    show()
    return () => cancelAnimationFrame(id)
  }, [run, stage])
  return (
    <div className="game-words pointer-events-none absolute inset-x-0 top-[4.6rem] mx-auto w-[min(20rem,calc(100vw-4rem))] lg:top-5 lg:w-[17rem] xl:w-[24rem] low:left-20 low:right-auto low:top-[1.1rem] low:mx-0 low:w-[min(17rem,calc(100vw-29rem))]">
      <p className="mb-1.5 text-center font-bold leading-none">Stage {n + 1} of {STAGES.length}: {STAGES[n].name}</p>
      <div className="relative h-2.5 rounded-full bg-white/45" aria-hidden>
        <span ref={bar} className="absolute inset-y-0 left-0 rounded-full bg-fire" />
        {stage.flags.map(f => <span key={f.x} className="absolute -inset-y-0.5 w-1 rounded-full bg-collar" style={{ left: `${(f.x / stage.end) * 100}%` }} />)}
        <span ref={dot} className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-collar" />
      </div>
    </div>
  )
}
/** Cherry's golden bones: found ones are gold. */
const Bones = ({ found, size = 18 }: { found: boolean[]; size?: number }) => (
  <span role="img" aria-label={`${count(found)} of 3 golden bones`} className="inline-flex gap-0.5">
    {[0, 1, 2].map(i => (
      <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden className={found[i] ? 'text-[#f2a900]' : 'opacity-35'}>
        <path fill="currentColor" stroke={found[i] ? '#8a5200' : 'none'} strokeWidth="1.2" d="M15.2 5.1a3.1 3.1 0 1 1 5.2 2.9 3.1 3.1 0 1 1-2.9 5.2l-1.3-.2-3.4 3.4.2 1.3a3.1 3.1 0 1 1-5.2 2.9 3.1 3.1 0 1 1-2.9-5.2 3.1 3.1 0 0 1 3.7-.6l4.9-4.9a3.1 3.1 0 0 1 1.7-4.8Z" />
      </svg>
    ))}
  </span>
)

export default function Game() {
  const [style, setStyle] = useState<Style | null>(null) // set in the browser: it depends on the day
  const [n, setN] = useState(0)
  const [round, setRound] = useState(0)
  const [phase, setPhase] = useState<'map' | 'dress' | 'play' | 'done' | 'over'>('map')
  const [run, setRun] = useState(() => createRun(STAGES[0]))
  const [won, setWon] = useState<Won>({})
  const [preview, setPreview] = useState(0) // while developing, ?stage= opens any stage
  const [was, setWas] = useState({ at: 0, open: 1 }) // the map as it was last seen: we walk on from there
  const purse = useRef<{ hearts?: number; bank?: number }>({}) // hearts and cherries come along to the next stage
  const [level, setLevel] = useState(1)
  const [bombs, setBombs] = useState(0)
  const seen = useRef(1) // stages open when this one was started
  const tags = useRef<(HTMLElement | null)[]>([])
  const pan = useRef<Pan>({ by: 0, held: false, to: null })
  const drag = useRef({ y: 0, far: 0 })
  const [found, setFound] = useState<boolean[]>([])
  const [tab, setTab] = useState<(typeof TABS)[number]>('Dress')
  const [cherries, setCherries] = useState(0)
  const [hearts, setHearts] = useState(HEARTS)
  const [news, setNews] = useState('') // a word about what just happened
  const [loud, setLoud] = useState(true)
  const [ready, setReady] = useState(false)
  const keys = useRef<Keys>({ left: false, right: false, jump: false })
  const stage = STAGES[n]
  const open = Math.max(openIn(won), preview)
  const paused = run.run.time > 0.2 && !run.run.done && !run.run.over
  if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') Object.assign(window, { game: run }) // for the robot that tries the stages out

  useEffect(() => {
    let kept: Partial<Style & { level: number; at: StageId; won: Won; best: (number | null)[] }> = {}
    try { kept = JSON.parse(localStorage.getItem(KEPT) ?? '{}') ?? {} } catch {}
    const today = getStyle()
    setStyle({ outfit: { ...today.outfit, ...kept.outfit }, hair: kept.hair ?? today.hair })
    const had: Won = kept.won ?? {}
    if (!kept.won) kept.best?.forEach((b, i) => { if (typeof b === 'number' && OLD[i]) had[OLD[i]] = { cherries: b, bones: [] } })
    const asked = STAGES.findIndex(s => s.id === new URLSearchParams(window.location.search).get('stage'))
    const free = process.env.NODE_ENV !== 'production' && asked >= 0 ? asked + 1 : 0
    const last = Math.max(openIn(had), free)
    const before = STAGES.findIndex(s => s.id === kept.at)
    const at = asked >= 0 && asked < last ? asked : before >= 0 && before < last ? before : openIn(had) - 1
    const hard = kept.level !== undefined && LEVELS[kept.level] ? kept.level : 1
    setLevel(hard)
    setPreview(free)
    setWon(had)
    setWas({ at, open: last })
    setN(at)
    setRun(createRun(STAGES[at], { level: hard }))
    const t = setInterval(() => { if (allReady()) { setReady(true); clearInterval(t) } }, 200)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { if (style) try { localStorage.setItem(KEPT, JSON.stringify({ ...style, level, at: STAGES[n].id, won })) } catch {} }, [style, n, won, level])

  const show = (r: Run) => { setRun(r); setHearts(r.run.hearts); setCherries(r.run.bank); setFound(r.run.bones); setBombs(0); setNews('') }
  const toMap = useCallback((at: number, seen: number) => { setWas({ at, open: seen }); setPhase('map') }, [])
  /** `from`: what comes along from the last run. */
  const start = useCallback((i: number, from: Parameters<typeof createRun>[1] = {}) => {
    sound.wake()
    keys.current = { left: false, right: false, jump: false }
    setN(i)
    show(createRun(STAGES[i], { level, ...from }))
    setRound(r => r + 1)
    setPhase('play')
  }, [level])
  const play = () => { if (!paused) seen.current = open; if (paused) { sound.wake(); keys.current = { left: false, right: false, jump: false }; setPhase('play') } else start(n, purse.current) }
  /** A stage picked on the map: we walk there. Picked again, it starts. */
  const choose = (i: number) => {
    sound.wake()
    if (i >= open) { sound.no(); return setNews(`Finish ${STAGES[open - 1].name} first`) }
    if (i === n) return play()
    sound.step()
    setN(i)
    show(createRun(STAGES[i], { level }))
  }
  const setHard = (l: number) => { if (l === level) return; sound.wake(); sound.step(); setLevel(l); purse.current = {}; show(createRun(stage, { level: l })) }
  const pick = useRef({ choose, play, n })
  useEffect(() => { pick.current = { choose, play, n } })
  useEffect(() => {
    if (phase !== 'map') return
    const press = (e: KeyboardEvent) => {
      const { choose, play, n } = pick.current
      if (e.code === 'Enter' && !(e.target as HTMLElement).closest?.('button, a')) return play()
      const across = window.innerHeight > window.innerWidth * 1.05 ? 2 : 5
      const row = Math.floor(n / across)
      const right = row % 2 ? -1 : 1 // the way goes to and fro
      const to = { ArrowRight: Math.floor((n + right) / across) === row ? n + right : n, ArrowLeft: Math.floor((n - right) / across) === row ? n - right : n, ArrowUp: (row + 1) * across * 2 - 1 - n, ArrowDown: row * across * 2 - 1 - n }[e.code]
      if (to === undefined) return
      e.preventDefault()
      if (to !== n && to >= 0 && to < STAGES.length) choose(to)
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [phase])

  useEffect(() => {
    const names: Record<string, keyof Keys> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyX: 'bomb', KeyB: 'bomb', ShiftLeft: 'bomb', ShiftRight: 'bomb' }
    const press = (e: KeyboardEvent) => {
      if (phase !== 'play') return
      if (e.code === 'Escape') return toMap(n, open)
      const k = names[e.code]
      if (!k) return
      e.preventDefault()
      keys.current[k] = e.type === 'keydown'
    }
    const letGo = () => { keys.current = { left: false, right: false, jump: false } }
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', press)
    window.addEventListener('blur', letGo)
    return () => { letGo(); window.removeEventListener('keydown', press); window.removeEventListener('keyup', press); window.removeEventListener('blur', letGo) }
  }, [phase, n, open, toMap])

  const onEvent = useCallback((h: Happened) => {
    if (h.jumped) sound.jump()
    if (h.bounced) sound.bounce()
    if (h.hopped) sound.hop()
    if (h.box) sound.box()
    else if (h.picked) sound.pick()
    if (h.life) { sound.life(); setNews('Extra heart!') }
    if (h.flag) { sound.flag(); setNews('Checkpoint!') }
    if (h.power) { sound.power(); const touch = h.power === 'bombs' && matchMedia('(pointer: coarse)').matches; setNews(`${POWERS[h.power].name}! ${touch ? 'Tap the bomb to throw one' : POWERS[h.power].how}`) }
    if (h.power === 'bombs' || h.threw) setBombs(run.run.bombs)
    if (h.threw) sound.toss()
    if (h.smashed && !h.blast) sound.smash()
    if (h.blast) sound.boom()
    if (h.bolt) sound.thunder()
    if (h.guarded) sound.guard()
    if (h.bone) { sound.bone(); setFound([...run.run.bones]); setNews(`Golden bone! ${count(run.run.bones)} of 3`) }
    if (h.crack) sound.crack()
    if (h.flap) sound.flap()
    if (h.grabbed) sound.slide()
    if (h.bumped && !h.over) sound.bump()
    if (h.fell && !h.over) sound.fell()
    if (h.picked) setCherries(run.run.bank)
    if (h.life || h.bumped || h.fell) setHearts(run.run.hearts)
    if (h.over) { purse.current = {}; sound.over(); setTimeout(() => setPhase(p => (p === 'play' ? 'over' : p)), 700) }
    if (h.done) {
      const id = STAGES[n].id
      purse.current = { hearts: Math.max(LEVELS[level].hearts, run.run.hearts), bank: run.run.bank }
      setWon(w => ({ ...w, [id]: { cherries: Math.max(w[id]?.cherries ?? 0, run.run.count), bones: both(w[id]?.bones, run.run.bones), level: Math.max(w[id]?.level ?? 0, level) } }))
      sound.done(); setTimeout(() => setPhase(p => (p === 'play' ? 'done' : p)), 900)
    }
  }, [run, n, level])
  useEffect(() => { if (!news) return; const t = setTimeout(() => setNews(''), news.length > 16 ? 2600 : 1600); return () => clearTimeout(t) }, [news])

  const hold = (k: keyof Keys) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId) } catch {} keys.current[k] = true },
    onPointerUp: () => { keys.current[k] = false },
    onPointerCancel: () => { keys.current[k] = false },
    onLostPointerCapture: () => { keys.current[k] = false },
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  })
  const wear = (o: Partial<Outfit>) => setStyle(s => s && { ...s, outfit: { ...s.outfit, ...o } })
  const surprise = () => { const [base, accent] = any(COLOURS); setStyle({ outfit: { pattern: any(PATTERNS), base, accent, neck: any(NECKS), cut: any(CUTS), patterned: any(['skirt', 'top'] as const) }, hair: any(HAIR) }) }

  const pad = 'grid h-[4.5rem] w-[4.5rem] touch-none select-none place-items-center rounded-full bg-sheet/75 text-pine shadow-lg active:bg-fire [-webkit-touch-callout:none]'
  const small = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sheet/80 text-pine hover:bg-fire'
  if (!style) return <main className="h-[100svh]" style={{ background: MAP_SKY }} />
  const { outfit, hair } = style
  const playing = phase === 'play' || phase === 'done' || phase === 'over'
  const mine = won[stage.id]
  const all = STAGES.reduce((sum, s) => sum + count(won[s.id]?.bones), 0)
  const plain = 'rounded-full bg-sheet/85 px-6 py-3.5 font-bold text-pine hover:bg-fire'
  const chip = 'h-11 whitespace-nowrap rounded-full bg-sheet/80 px-3.5 font-bold text-pine hover:bg-fire sm:px-4'

  return (
    <main className="fixed inset-0 select-none overflow-hidden overscroll-none" style={{ background: phase === 'map' ? MAP_SKY : skyOf(stage.id) }}>
      <div className="absolute inset-0" aria-hidden>
        <Scene run={run} stage={stage} outfit={outfit} ends={hair} keys={keys} live={playing} map={phase === 'map' ? { chosen: n, open, was, tags, pan } : null} dressing={phase === 'dress'} onEvent={onEvent} />
      </div>
      <p role="status" className={`absolute inset-x-0 top-[38svh] text-center font-display text-3xl font-extrabold transition-opacity [font-stretch:78%] ${ready ? 'pointer-events-none opacity-0' : ''}`}>{ready ? '' : 'Waking Cherry…'}</p>

      <header className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-1.5 p-3 sm:gap-3 sm:p-5 low:!py-3">
        <Link href="/" className="flex h-11 items-center gap-2 rounded-full bg-sheet/80 px-4 font-bold text-pine hover:bg-fire"><FiArrowLeft aria-hidden /> <span className={`whitespace-nowrap ${playing ? 'max-sm:sr-only low:sr-only' : ''}`}>Mrudula Didde</span></Link>
        <div className="flex items-center gap-1.5 sm:gap-2">
          {playing && (
            <div className="flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-sheet/80 px-2.5 font-bold sm:gap-3 sm:px-3.5 tabular-nums text-pine">
              <span role="img" aria-label={`${hearts} hearts`} className="flex gap-0.5">{Array.from({ length: Math.max(LEVELS[level].hearts, hearts) }, (_, i) => <FaHeart key={i} className={`h-4 w-4 sm:h-[18px] sm:w-[18px] ${i < hearts ? 'text-collar' : 'text-pine/20'}`} />)}</span>
              <span aria-label={`${cherries} cherries, ${EXTRA} make a new heart`}>🍒 {cherries}</span>
              <Bones found={found} size={16} />
              {bombs > 0 && <span className="flex items-center gap-1 [@media(pointer:coarse)]:hidden"><FaBomb aria-label="bombs" /> {bombs}</span>}
            </div>
          )}
          <button type="button" className={small} aria-label={loud ? 'Turn sound off' : 'Turn sound on'} onClick={() => { sound.sound.on = !loud; setLoud(!loud) }}>{loud ? <FiVolume2 size={19} /> : <FiVolumeX size={19} />}</button>
          {phase === 'play' && <button type="button" className={chip} onClick={() => toMap(n, open)}>Map</button>}
          {phase === 'map' && <button type="button" className={chip} onClick={() => setPhase('dress')}>Change look</button>}
        </div>
      </header>

      {playing && <Progress n={n} run={run} />}
      {phase === 'play' && <PowerBar run={run} />}
      <p role="status" className={`game-words pointer-events-none absolute inset-x-0 top-[30svh] px-6 text-center font-display text-4xl font-extrabold transition-opacity duration-300 [font-stretch:78%] sm:text-5xl ${news && (phase === 'play' || phase === 'map') ? '' : 'opacity-0'}`}>{news}</p>

      {phase === 'map' && (
        <section
          aria-label="Stages"
          className="absolute inset-0 touch-none text-pine"
          onPointerDown={e => { drag.current = { y: e.clientY, far: 0 }; pan.current.held = true }}
          onPointerMove={e => { if (!pan.current.held) return; const by = e.clientY - drag.current.y; drag.current.y = e.clientY; drag.current.far += Math.abs(by); if (drag.current.far > 8) pan.current.by += by }}
          onPointerUp={() => { pan.current.held = false }}
          onPointerCancel={() => { pan.current.held = false }}
          onPointerLeave={() => { pan.current.held = false }}
          onWheel={e => { pan.current.by -= e.deltaY }}
          onClickCapture={e => { if (drag.current.far > 8 && e.detail) { e.preventDefault(); e.stopPropagation() } }}
        >
          <h1 className="absolute inset-x-0 game-words top-6 text-center font-display text-4xl font-extrabold leading-none [font-stretch:78%] max-md:sr-only">Run with Cherry</h1>
          <ol>
            {STAGES.map((s, i) => {
              const shut = i >= open
              return (
                <li key={s.id}>
                  <button type="button" ref={el => { tags.current[i] = el }} aria-current={i === n ? 'step' : undefined} aria-disabled={shut} onClick={() => choose(i)} onFocus={e => { if (e.target.matches(':focus-visible')) pan.current.to = i }} className="group absolute left-0 top-0 flex flex-col items-center">
                    <span className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.8rem] font-bold leading-tight lg:text-[0.95rem] ${i === n ? 'bg-pine text-white' : shut ? 'bg-sheet/60' : 'bg-sheet/90 group-hover:bg-fire'}`}>
                      {shut ? <FiLock aria-label="locked" className="shrink-0" /> : won[s.id] ? <span className="sr-only">Finished: </span> : null}{i + 1}. {s.name}
                      {won[s.id] && !shut && <Bones found={won[s.id]!.bones} size={13} />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="map-words pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 px-4 pb-4 text-center sm:flex-row sm:justify-center sm:gap-6 sm:pb-6 sm:text-left">
            <div className="sm:min-w-52">
              <h2 className="font-display text-3xl font-extrabold leading-none [font-stretch:78%]">{stage.name}</h2>
              <p className="mt-1 font-semibold leading-snug">{mine ? `${mine.cherries} of ${stage.cherries.length} cherries, ${count(mine.bones)} of 3 golden bones${mine.level === undefined ? '' : `, on ${LEVELS[mine.level].name}`}` : stage.about}</p>
              <p className="text-sm font-semibold leading-snug low:hidden short:hidden">{LEVELS[level].name}: {LEVELS[level].about}</p>
            </div>
            <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
              <div role="group" aria-label="How hard" className="pointer-events-auto flex rounded-full bg-sheet/90 p-1">
                {LEVELS.map((l, i) => <button key={l.name} type="button" aria-pressed={i === level} title={l.about} onClick={() => setHard(i)} className={`rounded-full px-4 py-2 font-bold leading-tight ${i === level ? 'bg-pine text-white' : 'hover:bg-dawn'}`}>{l.name}</button>)}
              </div>
              <button type="button" className="btn pointer-events-auto min-w-56 text-lg sm:min-w-44" onClick={play}>{paused ? 'Carry on' : `Play stage ${n + 1}`}</button>
            </div>
          </div>
        </section>
      )}

      {phase === 'dress' && (
        <section aria-label="Get dressed" className="absolute inset-x-2 bottom-2 flex max-h-[56svh] flex-col low:inset-x-auto low:!bottom-2 low:!right-3 low:!top-[4.5rem] low:!max-h-none low:w-[24rem] low:!translate-y-0 rounded-[1.6rem] bg-sheet text-pine shadow-xl md:inset-x-auto md:bottom-auto md:right-6 md:top-1/2 md:max-h-[84svh] md:w-[25rem] md:-translate-y-1/2 lg:right-[7vw]">
          <div className="flex items-end justify-between gap-3 px-5 pt-4 low:pt-2.5">
            <h1 className="font-display text-3xl font-extrabold leading-none [font-stretch:78%] md:text-4xl">Get dressed</h1>
            <button type="button" className="flex items-center gap-2 whitespace-nowrap rounded-full bg-dawn/60 px-3.5 py-2 font-semibold leading-none hover:bg-dawn" onClick={surprise}><FiShuffle aria-hidden /> Surprise me</button>
          </div>
          <div role="tablist" className="flex gap-1 px-4 pt-3 low:pt-1.5">
            {TABS.map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`flex-1 rounded-full py-2 font-bold ${tab === t ? 'bg-fire' : 'hover:bg-dawn'}`}>{t}</button>)}
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 md:min-h-[21rem] low:!min-h-0 low:py-2">
            {tab === 'Dress' && <>
              <Row label="Colour">{COLOURS.map((c, i) => <Swatch key={c[0]} name={`Colour ${i + 1}`} colours={c} on={outfit.base === c[0]} pick={() => wear({ base: c[0], accent: c[1] })} />)}</Row>
              <Row label="Style">{CUTS.map(c => <Choice key={c} on={outfit.cut === c} pick={() => wear({ cut: c })}>{CUT_NAMES[c]}</Choice>)}</Row>
              <Row label="Pattern">{PATTERNS.map(p => <Choice key={p} on={outfit.pattern === p} pick={() => wear({ pattern: p })}>{PATTERN_NAMES[p]}</Choice>)}</Row>
              <Row label="Neckline">{NECKS.map(k => <Choice key={k} on={outfit.neck === k} pick={() => wear({ neck: k })}>{NECK_NAMES[k]}</Choice>)}</Row>
            </>}
            {tab === 'Hair' && <Row label="Colour of the ends">{HAIR.map((c, i) => <Swatch key={c[0]} name={`Hair colour ${i + 1}`} colours={c} on={hair[0] === c[0]} pick={() => setStyle({ outfit, hair: c })} />)}</Row>}
          </div>
          <div className="p-3 pt-1"><button type="button" className="btn w-full text-lg" onClick={() => toMap(n, open)}>Ready</button></div>
        </section>
      )}

      {phase === 'play' && <>
        <p key={round} className="game-hint game-words pointer-events-none absolute inset-x-0 top-[max(8rem,21svh)] text-center low:top-[4.6rem]">
          <span className="block font-display text-5xl font-extrabold [font-stretch:78%] sm:text-7xl low:!text-4xl">{stage.name}</span>
          <span className="mt-2 block text-lg font-semibold [@media(pointer:coarse)]:hidden">{stage.fly ? 'Space to rise, arrow keys to go faster or slower.' : 'Arrow keys to run, space to jump, X to throw a bomb.'}</span>
          <span className="mt-1 block px-6 text-lg font-semibold">{stage.fly ? 'Hold to rise, let go to sink. Fly over the towers and round the storm clouds.' : `${stage.about}. Three golden bones are hidden here.`}</span>
        </p>
        <div className="absolute inset-x-4 bottom-[max(1.5rem,env(safe-area-inset-bottom))] hidden low:bottom-3 items-end justify-between [@media(pointer:coarse)]:flex">
          <div className="flex gap-3">
            <button type="button" aria-label={stage.fly ? 'Slower' : 'Run left'} className={pad} {...hold('left')}><FiArrowLeft size={30} /></button>
            <button type="button" aria-label={stage.fly ? 'Faster' : 'Run right'} className={pad} {...hold('right')}><FiArrowRight size={30} /></button>
          </div>
          <div className="flex items-end gap-3">
          {bombs > 0 && <button type="button" aria-label={`Throw a bomb, ${bombs} left`} className={`${pad} relative`} {...hold('bomb')}><FaBomb size={28} /><span className="absolute -right-0.5 -top-0.5 grid h-7 w-7 place-items-center rounded-full bg-pine font-bold tabular-nums text-white">{bombs}</span></button>}
          <button type="button" aria-label={stage.fly ? 'Fly up' : 'Jump'} className={`${pad} !h-[5.5rem] !w-[5.5rem]`} {...hold('jump')}><FiArrowUp size={36} /></button>
          </div>
        </div>
      </>}

      {phase === 'done' && (
        <section className="game-words absolute inset-x-0 top-0 px-4 pb-24 pt-[max(8.5rem,16svh)] text-center low:!pb-10 low:!pt-[4.6rem]">
          <h2 className="font-display text-5xl font-extrabold leading-none [font-stretch:78%] sm:text-8xl low:!text-5xl">{n === STAGES.length - 1 ? 'You did it all!' : `${stage.name} done!`}</h2>
          <p className="mt-3 text-xl font-semibold">{run.run.count === stage.cherries.length ? 'Every single cherry' : `${run.run.count} of ${stage.cherries.length} cherries`} in {Math.round(run.run.time)} seconds</p>
          <p className="mt-2 text-xl font-semibold">{n === STAGES.length - 1 ? `${all} of ${STAGES.length * 3} golden bones found` : count(found) === 3 ? 'All three golden bones!' : `${count(found)} of 3 golden bones`}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2 low:mt-3">
            <button type="button" autoFocus className="btn text-lg" onClick={() => { const next = Math.min(n + 1, STAGES.length - 1); setN(next); show(createRun(STAGES[next], { level })); toMap(n, Math.min(open, Math.max(n + 1, seen.current))) }}>{n === STAGES.length - 1 ? 'See the map' : 'Go on'}</button>
            <button type="button" className={plain} onClick={() => start(n, purse.current)}>Play again</button>
          </div>
        </section>
      )}

      {phase === 'over' && (
        <section className="game-words absolute inset-x-0 top-0 px-4 pb-24 pt-[max(8.5rem,21svh)] text-center low:!pb-10 low:!pt-[5.5rem]">
          <h2 className="font-display text-5xl font-extrabold leading-none [font-stretch:78%] sm:text-8xl low:!text-5xl">Out of hearts</h2>
          <p className="mt-3 text-xl font-semibold">Cherry is ready for another go.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2 low:mt-3">
            <button type="button" autoFocus className="btn text-lg" onClick={() => start(n, run.run.flag ? { again: run.run } : {})}>{run.run.flag ? 'Go on from the flag' : 'Try again'}</button>
            {run.run.flag > 0 && <button type="button" className={plain} onClick={() => start(n)}>Start of the stage</button>}
            <button type="button" className={plain} onClick={() => { show(createRun(stage, { level })); toMap(n, open) }}>Map</button>
          </div>
        </section>
      )}
    </main>
  )
}
