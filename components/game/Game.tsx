'use client'

// A little platform game with the site's own models: dress me, pick a world, run and jump.
// Three hearts. A fall or a bump costs one; out of hearts, you go on from the halfway flag.

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { FaHeart } from 'react-icons/fa'
import { FiArrowLeft, FiArrowRight, FiArrowUp, FiCheck, FiShuffle, FiVolume2, FiVolumeX } from 'react-icons/fi'
import { allReady } from '../three/sculpt'
import { COLOURS, CUTS, HAIR, NECKS, PATTERNS, getStyle, type Cut, type Outfit, type Pattern } from '../three/wardrobe'
import { EXTRA, HEARTS, LASTS, createRun, type Happened, type Keys, type Run } from './run'
import { STAGES, type Power } from './stages'
import { skyOf } from './looks'
import * as sound from './sound'

const Scene = dynamic(() => import('./Scene'), { ssr: false })

type Style = { outfit: Outfit; hair: [string, string] }
const KEPT = 'game'
const CUT_NAMES: Record<Cut, string> = { minidress: 'Dress', bodycon: 'Bodycon', pencil: 'Pencil skirt', mini: 'Mini skirt' }
const NECK_NAMES = { crew: 'Round', square: 'Square', v: 'V-neck' }
const PATTERN_NAMES: Record<Pattern, string> = {
  plain: 'Plain', flowers: 'Flowers', ombre: 'Ombre', waves: 'Waves', sparkle: 'Sparkle', stripes: 'Stripes', hearts: 'Hearts', block: 'Blocks', leaves: 'Leaves', dots: 'Dots', pinstripe: 'Pinstripe', embroidery: 'Embroidery', diagonal: 'Diagonal',
}
const TABS = ['Dress', 'Hair', 'World'] as const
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
      if (p && bar.current) bar.current.style.width = `${(p.left / LASTS[p.kind]) * 100}%`
      id = requestAnimationFrame(show)
    }
    show()
    return () => cancelAnimationFrame(id)
  }, [run])
  if (!kind) return null
  return (
    <div className="game-words pointer-events-none absolute inset-x-0 top-[7.6rem] mx-auto w-56 text-center sm:top-[4.4rem]">
      <p className="font-bold leading-tight">{POWERS[kind].name}</p>
      <span className="mt-1 block h-2 rounded-full bg-white/45"><span ref={bar} className="block h-full rounded-full bg-fire" /></span>
    </div>
  )
}

/** Where we are: one piece per stage, filling up as I run, with the flag halfway. */
function Progress({ n, run, best }: { n: number; run: Run; best: number[] }) {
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
    <div className="game-words pointer-events-none absolute inset-x-0 top-[4.6rem] mx-auto w-[min(26rem,calc(100vw-2rem))] sm:top-5 lg:w-[30rem]">
      <p className="mb-1.5 text-center font-bold leading-none">Stage {n + 1} of {STAGES.length}: {STAGES[n].name}</p>
      <ol className="flex items-center gap-1.5" aria-hidden>
        {STAGES.map((s, i) => (
          <li key={s.id} className={`relative h-2.5 rounded-full bg-white/45 ${i === n ? 'flex-[3]' : 'flex-1'}`}>
            {i === n ? <>
              <span ref={bar} className="absolute inset-y-0 left-0 rounded-full bg-fire" />
              <span className="absolute -inset-y-0.5 w-1 rounded-full bg-collar" style={{ left: `${(stage.flag.x / stage.end) * 100}%` }} />
              <span ref={dot} className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-collar" />
            </> : best[i] !== undefined && <span className="absolute inset-0 grid place-items-center rounded-full bg-fire" />}
          </li>
        ))}
      </ol>
    </div>
  )
}

export default function Game() {
  const [style, setStyle] = useState<Style | null>(null) // set in the browser: it depends on the day
  const [n, setN] = useState(0)
  const [round, setRound] = useState(0)
  const [phase, setPhase] = useState<'dress' | 'play' | 'done' | 'over'>('dress')
  const [run, setRun] = useState(() => createRun(STAGES[0]))
  const [best, setBest] = useState<number[]>([]) // cherries found in each finished stage
  const [tab, setTab] = useState<(typeof TABS)[number]>('Dress')
  const [cherries, setCherries] = useState(0)
  const [hearts, setHearts] = useState(HEARTS)
  const [news, setNews] = useState('') // a word about what just happened
  const [loud, setLoud] = useState(true)
  const [ready, setReady] = useState(false)
  const keys = useRef<Keys>({ left: false, right: false, jump: false })
  const stage = STAGES[n]
  const paused = run.run.time > 0.2 && !run.run.done && !run.run.over
  if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') Object.assign(window, { game: run }) // for the robot that tries the stages out

  useEffect(() => {
    let kept: Partial<Style & { stage: number; best: number[] }> = {}
    try { kept = JSON.parse(localStorage.getItem(KEPT) ?? '{}') } catch {}
    const today = getStyle()
    setStyle({ outfit: { ...today.outfit, ...kept.outfit }, hair: kept.hair ?? today.hair })
    const asked = STAGES.findIndex(s => s.id === new URLSearchParams(window.location.search).get('stage'))
    const at = asked >= 0 ? asked : STAGES[kept.stage ?? 0] ? kept.stage ?? 0 : 0
    setN(at)
    setRun(createRun(STAGES[at]))
    setBest((kept.best ?? []).map(b => b ?? undefined))
    const t = setInterval(() => { if (allReady()) { setReady(true); clearInterval(t) } }, 200)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { if (style) try { localStorage.setItem(KEPT, JSON.stringify({ ...style, stage: n, best })) } catch {} }, [style, n, best])

  const show = (r: Run) => { setRun(r); setHearts(r.run.hearts); setCherries(r.run.bank); setNews('') }
  const choose = (i: number) => { if (i !== n || !paused) { setN(i); show(createRun(STAGES[i])) } }
  /** `from`: what comes along from the last run. */
  const start = useCallback((i: number, from: Parameters<typeof createRun>[1] = {}) => {
    sound.wake()
    keys.current = { left: false, right: false, jump: false }
    setN(i)
    show(createRun(STAGES[i], from))
    setRound(r => r + 1)
    setPhase('play')
  }, [])

  useEffect(() => {
    const names: Record<string, keyof Keys> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' }
    const press = (e: KeyboardEvent) => {
      if (phase !== 'play') return
      if (e.code === 'Escape') return setPhase('dress')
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
  }, [phase])

  const onEvent = useCallback((h: Happened) => {
    if (h.jumped) sound.jump()
    if (h.bounced) sound.bounce()
    if (h.hopped) sound.hop()
    if (h.box) sound.box()
    else if (h.picked) sound.pick()
    if (h.life) { sound.life(); setNews('Extra heart!') }
    if (h.flag) { sound.flag(); setNews('Halfway!') }
    if (h.power) { sound.power(); setNews(`${POWERS[h.power].name}! ${POWERS[h.power].how}`) }
    if (h.flap) sound.flap()
    if (h.grabbed) sound.slide()
    if (h.bumped && !h.over) sound.bump()
    if (h.fell && !h.over) sound.fell()
    if (h.picked) setCherries(run.run.bank)
    if (h.life || h.bumped || h.fell) setHearts(run.run.hearts)
    if (h.over) { sound.over(); setTimeout(() => setPhase(p => (p === 'play' ? 'over' : p)), 700) }
    if (h.done) {
      setBest(b => Object.assign([...b], { [n]: Math.max(b[n] ?? 0, run.run.count) }))
      sound.done(); setTimeout(() => setPhase(p => (p === 'play' ? 'done' : p)), 900)
    }
  }, [run, n])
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
  if (!style) return <main className="h-[100svh]" style={{ background: skyOf('forest') }} />
  const { outfit, hair } = style

  return (
    <main className="fixed inset-0 select-none overflow-hidden overscroll-none" style={{ background: skyOf(stage.id) }}>
      <div className="absolute inset-0" aria-hidden>
        <Scene run={run} stage={stage} outfit={outfit} ends={hair} keys={keys} live={phase !== 'dress'} dressing={phase === 'dress'} onEvent={onEvent} />
      </div>
      <p role="status" className={`absolute inset-x-0 top-[38svh] text-center font-display text-3xl font-extrabold transition-opacity [font-stretch:78%] ${ready ? 'pointer-events-none opacity-0' : ''}`}>{ready ? '' : 'Waking Cherry…'}</p>

      <header className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-5">
        <Link href="/" className="flex h-11 items-center gap-2 rounded-full bg-sheet/80 px-4 font-bold text-pine hover:bg-fire"><FiArrowLeft aria-hidden /> <span className={`whitespace-nowrap ${phase === 'dress' ? '' : 'max-sm:sr-only'}`}>Mrudula Didde</span></Link>
        <div className="flex items-center gap-2">
          {phase !== 'dress' && (
            <div className="flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-sheet/80 px-3 font-bold sm:gap-3 sm:px-3.5 tabular-nums text-pine">
              <span role="img" aria-label={`${hearts} hearts`} className="flex gap-0.5">{Array.from({ length: Math.max(HEARTS, hearts) }, (_, i) => <FaHeart key={i} className={`h-4 w-4 sm:h-[18px] sm:w-[18px] ${i < hearts ? 'text-collar' : 'text-pine/20'}`} />)}</span>
              <span aria-label={`${cherries} cherries, ${EXTRA} make a new heart`}>🍒 {cherries}</span>
            </div>
          )}
          <button type="button" className={small} aria-label={loud ? 'Turn sound off' : 'Turn sound on'} onClick={() => { sound.sound.on = !loud; setLoud(!loud) }}>{loud ? <FiVolume2 size={19} /> : <FiVolumeX size={19} />}</button>
          {phase === 'play' && <button type="button" className="h-11 whitespace-nowrap rounded-full bg-sheet/80 px-4 font-bold text-pine hover:bg-fire" onClick={() => setPhase('dress')}><span className="max-sm:sr-only">Change </span><span className="max-sm:capitalize">look</span></button>}
        </div>
      </header>

      {phase !== 'dress' && <Progress n={n} run={run} best={best} />}
      {phase === 'play' && <PowerBar run={run} />}
      <p role="status" className={`game-words pointer-events-none absolute inset-x-0 top-[30svh] px-6 text-center font-display text-4xl font-extrabold transition-opacity duration-300 [font-stretch:78%] sm:text-5xl ${news && phase === 'play' ? '' : 'opacity-0'}`}>{news}</p>

      {phase === 'dress' && (
        <section aria-label="Get dressed" className="absolute inset-x-2 bottom-2 flex max-h-[56svh] flex-col rounded-[1.6rem] bg-sheet text-pine shadow-xl md:inset-x-auto md:bottom-auto md:right-6 md:top-1/2 md:max-h-[84svh] md:w-[25rem] md:-translate-y-1/2 lg:right-[7vw]">
          <div className="flex items-end justify-between gap-3 px-5 pt-4">
            <h1 className="font-display text-3xl font-extrabold leading-none [font-stretch:78%] md:text-4xl">Run with Cherry</h1>
            <button type="button" className="flex items-center gap-2 whitespace-nowrap rounded-full bg-dawn/60 px-3.5 py-2 font-semibold leading-none hover:bg-dawn" onClick={surprise}><FiShuffle aria-hidden /> Surprise me</button>
          </div>
          <div role="tablist" className="flex gap-1 px-4 pt-3">
            {TABS.map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`flex-1 rounded-full py-2 font-bold ${tab === t ? 'bg-fire' : 'hover:bg-dawn'}`}>{t}</button>)}
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 md:min-h-[21rem]">
            {tab === 'Dress' && <>
              <Row label="Colour">{COLOURS.map((c, i) => <Swatch key={c[0]} name={`Colour ${i + 1}`} colours={c} on={outfit.base === c[0]} pick={() => wear({ base: c[0], accent: c[1] })} />)}</Row>
              <Row label="Style">{CUTS.map(c => <Choice key={c} on={outfit.cut === c} pick={() => wear({ cut: c })}>{CUT_NAMES[c]}</Choice>)}</Row>
              <Row label="Pattern">{PATTERNS.map(p => <Choice key={p} on={outfit.pattern === p} pick={() => wear({ pattern: p })}>{PATTERN_NAMES[p]}</Choice>)}</Row>
              <Row label="Neckline">{NECKS.map(k => <Choice key={k} on={outfit.neck === k} pick={() => wear({ neck: k })}>{NECK_NAMES[k]}</Choice>)}</Row>
            </>}
            {tab === 'Hair' && <Row label="Colour of the ends">{HAIR.map((c, i) => <Swatch key={c[0]} name={`Hair colour ${i + 1}`} colours={c} on={hair[0] === c[0]} pick={() => setStyle({ outfit, hair: c })} />)}</Row>}
            {tab === 'World' && (
              <ul className="grid grid-cols-2 gap-2">
                {STAGES.map((s, i) => (
                  <li key={s.id} className={i === STAGES.length - 1 && i % 2 === 0 ? 'col-span-2' : ''}>
                    <button type="button" aria-pressed={i === n} onClick={() => choose(i)} className={`w-full rounded-2xl p-1.5 text-left ${i === n ? 'bg-fire' : 'hover:bg-dawn'}`}>
                      <Image src={`/images/site/stages/${s.id}.webp`} alt="" width={480} height={240} className="h-16 w-full rounded-xl object-cover md:h-24" />
                      <span className="flex items-center gap-1 px-1.5 pt-1.5 font-bold leading-tight">{i + 1}. {s.name} {best[i] !== undefined && <FiCheck aria-label="finished" className="shrink-0" />}</span>
                      <span className="block px-1.5 pb-1 text-sm leading-snug">{best[i] !== undefined ? `Best: ${best[i]} of ${s.cherries.length} cherries` : s.about}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="p-3 pt-1"><button type="button" className="btn w-full text-lg" onClick={() => (paused ? (sound.wake(), setPhase('play')) : start(n))}>{paused ? 'Carry on' : `Play stage ${n + 1}: ${stage.name}`}</button></div>
        </section>
      )}

      {phase === 'play' && <>
        <p key={round} className="game-hint game-words pointer-events-none absolute inset-x-0 top-[21svh] text-center">
          <span className="block font-display text-5xl font-extrabold [font-stretch:78%] sm:text-7xl">{stage.name}</span>
          <span className="mt-2 block text-lg font-semibold [@media(pointer:coarse)]:hidden">{stage.fly ? 'Space to rise, arrow keys to go faster or slower.' : 'Arrow keys to run, space to jump. Hold it to jump higher.'}</span>
          <span className="mt-1 block px-6 text-lg font-semibold">{stage.fly ? 'Hold to rise, let go to sink. Fly over the towers and round the storm clouds.' : `Hit the golden boxes from below. ${EXTRA} cherries make a new heart.`}</span>
        </p>
        <div className="absolute inset-x-4 bottom-6 hidden items-end justify-between [@media(pointer:coarse)]:flex">
          <div className="flex gap-3">
            <button type="button" aria-label={stage.fly ? 'Slower' : 'Run left'} className={pad} {...hold('left')}><FiArrowLeft size={30} /></button>
            <button type="button" aria-label={stage.fly ? 'Faster' : 'Run right'} className={pad} {...hold('right')}><FiArrowRight size={30} /></button>
          </div>
          <button type="button" aria-label={stage.fly ? 'Fly up' : 'Jump'} className={`${pad} !h-[5.5rem] !w-[5.5rem]`} {...hold('jump')}><FiArrowUp size={36} /></button>
        </div>
      </>}

      {phase === 'done' && (
        <section className="game-words absolute inset-x-0 top-0 px-4 pb-24 pt-[max(8.5rem,16svh)] text-center">
          <h2 className="font-display text-5xl font-extrabold leading-none [font-stretch:78%] sm:text-8xl">{n === STAGES.length - 1 ? 'You did it all!' : `${stage.name} done!`}</h2>
          <p className="mt-3 text-xl font-semibold">{run.run.count === stage.cherries.length ? 'Every single cherry' : `${run.run.count} of ${stage.cherries.length} cherries`} in {Math.round(run.run.time)} seconds</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" autoFocus className="btn text-lg" onClick={() => start((n + 1) % STAGES.length, { hearts: Math.max(HEARTS, run.run.hearts), bank: run.run.bank })}>{n === STAGES.length - 1 ? 'Start again' : `Stage ${n + 2}: ${STAGES[n + 1].name}`}</button>
            <button type="button" className="rounded-full bg-sheet/85 px-6 py-3.5 font-bold text-pine hover:bg-fire" onClick={() => start(n)}>Play again</button>
            <button type="button" className="rounded-full bg-sheet/85 px-6 py-3.5 font-bold text-pine hover:bg-fire" onClick={() => { choose((n + 1) % STAGES.length); setPhase('dress') }}>Change look</button>
          </div>
        </section>
      )}

      {phase === 'over' && (
        <section className="game-words absolute inset-x-0 top-0 px-4 pb-24 pt-[21svh] text-center">
          <h2 className="font-display text-5xl font-extrabold leading-none [font-stretch:78%] sm:text-8xl">Out of hearts</h2>
          <p className="mt-3 text-xl font-semibold">Cherry is ready for another go.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" autoFocus className="btn text-lg" onClick={() => start(n, run.run.flag ? { again: run.run } : {})}>{run.run.flag ? 'Go on from the flag' : 'Try again'}</button>
            {run.run.flag && <button type="button" className="rounded-full bg-sheet/85 px-6 py-3.5 font-bold text-pine hover:bg-fire" onClick={() => start(n)}>Start of the stage</button>}
            <button type="button" className="rounded-full bg-sheet/85 px-6 py-3.5 font-bold text-pine hover:bg-fire" onClick={() => { choose(n); setPhase('dress') }}>Change look</button>
          </div>
        </section>
      )}
    </main>
  )
}
