'use client'

import { useEffect, useState } from 'react'
import { FiMenu, FiX } from 'react-icons/fi'
import { parking } from '@/components/three/trail'

const LINKS = [
  { id: 'about',     label: 'About' },
  { id: 'skills',    label: 'Skills' },
  { id: 'journey',   label: 'Journey' },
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

export default function Nav({ name }: { name: string }) {
  const [active, setActive] = useState('')
  const [open, setOpen] = useState(false)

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
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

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
      <nav aria-label="Primary" className={`mx-auto max-w-[84rem] rounded-[1.6rem] text-pine transition-colors ${open ? 'bg-sheet' : 'bg-sheet/70 backdrop-blur-md'}`}>
        <div className="flex items-center justify-between py-2 pl-5 pr-2">
          <a href="#top" className="font-display text-lg font-extrabold tracking-tight [font-stretch:80%]">{name}</a>
          <ul className="hidden items-center gap-1 md:flex">
            {LINKS.map(l => (
              <li key={l.id}>
                {link(l, `block rounded-full px-4 py-2 font-semibold transition-colors ${active === l.id ? 'bg-fire' : 'hover:bg-dawn'}`)}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-1">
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
        {open && (
          <ul className="grid gap-1 px-3 pb-4 md:hidden">
            {LINKS.map(l => (
              <li key={l.id}>
                {link(l, `block rounded-2xl px-3 py-2 font-display text-3xl font-extrabold [font-stretch:78%] ${active === l.id ? 'bg-fire' : ''}`)}
              </li>
            ))}
          </ul>
        )}
      </nav>
    </header>
  )
}
