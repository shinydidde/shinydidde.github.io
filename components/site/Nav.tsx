'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { FiGlobe, FiMenu, FiX } from 'react-icons/fi'
import { parking } from '@/components/three/trail'
import { WORLDS, chooseWorld, useWorld } from '@/components/three/worlds'

const LINKS = [
  { id: 'about',     label: 'About' },
  { id: 'skills',    label: 'Skills' },
  { id: 'journey',   label: 'Work' },
  { id: 'education', label: 'Education' },
  { id: 'contact',   label: 'Contact' },
]

/** Scrolls a stop's content to the middle of the window, where the scene stops for it. */
export function goTo(id: string) {
  const el = document.querySelector<HTMLElement>(`#${id} [data-d]`) ?? document.getElementById(id)
  if (!el) return
  const park = parking(el)
  if (park) return window.scrollTo({ top: park.mid })
  const tall = el.offsetHeight > window.innerHeight * 0.85
  const y = el.getBoundingClientRect().top + window.scrollY
  window.scrollTo({ top: tall ? y - 90 : y + el.offsetHeight / 2 - window.innerHeight / 2 })
}

/** The worlds to walk through, each with a picture of it. */
function Worlds({ onPick }: { onPick: () => void }) {
  const world = useWorld()
  return (
    <ul className="grid grid-cols-2 gap-2">
      {WORLDS.map(w => (
        <li key={w.id}>
          <button type="button" aria-pressed={world === w.id} onClick={() => { chooseWorld(w.id); onPick() }} className={`block w-full rounded-2xl p-1.5 text-left transition-colors ${world === w.id ? 'bg-fire' : 'hover:bg-dawn'}`}>
            <Image src={`/images/site/worlds/${w.id}.webp`} alt="" width={320} height={200} className="aspect-[8/5] w-full rounded-xl object-cover" />
            <span className="block px-1.5 pt-1.5 font-bold leading-tight">{w.name}</span>
            <span className="block px-1.5 pb-1 text-sm leading-snug">{w.about}</span>
          </button>
        </li>
      ))}
      <li className={WORLDS.length % 2 ? '' : 'col-span-2'}>
        <a href="/play" className={`rounded-2xl p-1.5 transition-colors hover:bg-dawn ${WORLDS.length % 2 ? 'block' : 'flex items-center gap-3'}`}>
          <Image src="/images/site/worlds/play.webp" alt="" width={320} height={200} className={`aspect-[8/5] rounded-xl object-cover ${WORLDS.length % 2 ? 'w-full' : 'w-[calc(50%-0.6rem)]'}`} />
          <span className={WORLDS.length % 2 ? 'block px-1.5 pb-1 pt-1.5' : ''}>
            <span className="block font-bold leading-tight">Play: Run with Cherry</span>
            <span className="block text-sm leading-snug">Dress me up, then run and jump</span>
          </span>
        </a>
      </li>
    </ul>
  )
}

export default function Nav({ name }: { name: string }) {
  const [active, setActive] = useState('')
  const [open, setOpen] = useState(false)
  const [choosing, setChoosing] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      const mid = window.innerHeight / 2
      let now = ''
      LINKS.forEach(l => {
        const el = document.getElementById(l.id)
        if (el && el.getBoundingClientRect().top <= mid) now = l.id
      })
      setActive(now)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open && !choosing) return
    const close = () => { setOpen(false); setChoosing(false) }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const onDown = (e: PointerEvent) => { if (!(e.target as Element).closest('header')) close() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [open, choosing])

  const link = (l: (typeof LINKS)[number], className: string) => (
    <a
      href={`#${l.id}`}
      aria-current={active === l.id ? 'true' : undefined}
      onClick={e => {
        e.preventDefault()
        setOpen(false)
        history.replaceState(null, '', `#${l.id}`)
        goTo(l.id)
      }}
      className={className}
    >
      {l.label}
    </a>
  )

  return (
    <header className="fixed inset-x-0 top-3 z-40 px-4 sm:px-8">
      <nav aria-label="Primary" className={`relative mx-auto max-w-[84rem] rounded-[1.6rem] text-pine transition-colors ${open ? 'flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden bg-sheet md:block md:overflow-visible' : 'bg-sheet/70 backdrop-blur-md'}`}>
        <div className="flex shrink-0 items-center justify-between py-2 pl-5 pr-2">
          <a href="#top" className="font-display text-lg font-extrabold tracking-tight [font-stretch:80%]">{name}</a>
          <ul className="hidden items-center gap-1 md:flex">
            {LINKS.map(l => (
              <li key={l.id}>
                {link(l, `block rounded-full px-4 py-2 font-semibold transition-colors ${active === l.id ? 'bg-fire' : 'hover:bg-dawn'}`)}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-1">
            <button type="button" aria-expanded={choosing} onClick={() => setChoosing(c => !c)} className={`hidden items-center gap-2 rounded-full px-4 py-2 font-semibold transition-colors md:flex ${choosing ? 'bg-dawn' : 'hover:bg-dawn'}`}>
              <FiGlobe aria-hidden size={18} /> Worlds
            </button>
            <a href="/resume.pdf" target="_blank" rel="noopener noreferrer" className="btn px-5 py-2">Resume</a>
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-full hover:bg-dawn md:hidden"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              onClick={() => setOpen(o => !o)}
            >
              {open ? <FiX size={22} /> : <FiMenu size={22} />}
            </button>
          </div>
        </div>
        {choosing && (
          <div className="absolute right-0 top-full mt-2 hidden max-h-[calc(100dvh-6rem)] w-[25rem] overflow-y-auto overscroll-contain rounded-[1.6rem] bg-sheet p-2 shadow-xl md:block">
            <Worlds onPick={() => setChoosing(false)} />
          </div>
        )}
        {open && (
          <ul className="grid min-h-0 gap-1 overflow-y-auto overscroll-contain px-3 pb-4 md:hidden">
            {LINKS.map(l => (
              <li key={l.id}>
                {link(l, `block rounded-2xl px-3 py-2 font-display text-3xl font-extrabold [font-stretch:78%] ${active === l.id ? 'bg-fire' : ''}`)}
              </li>
            ))}
            <li className="mt-2">
              <p className="px-3 pb-1 font-bold">Walk through another world</p>
              <Worlds onPick={() => setOpen(false)} />
            </li>
          </ul>
        )}
      </nav>
    </header>
  )
}
