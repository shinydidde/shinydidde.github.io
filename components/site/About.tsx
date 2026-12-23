'use client'

import { useState } from 'react'
import Image from 'next/image'
import Stop, { Swing } from './Stop'

type Props = {
  title: string
  subtitle: string
  bio: string
  name: string
  facts: string[]
  factButton: string
  stats: { value: string; label: string }[]
  d: number
}

export default function About({ title, subtitle, bio, name, facts, factButton, stats, d }: Props) {
  const [fact, setFact] = useState(0)

  return (
    <Stop id="about" d={d} side={-1} wide>
      <div className="h-20 sm:h-[4.5rem]" />
      <Swing className="panel">
        <div className="flex items-end gap-5 sm:gap-8">
          {/* portrait leans out over the top of the panel */}
          <div className="relative -mt-24 h-60 w-32 shrink-0 self-start overflow-hidden rounded-b-2xl sm:-mt-28 sm:h-72 sm:w-40">
            <div className="absolute inset-x-0 bottom-0 top-20 rounded-2xl bg-fire" />
            <Image src="/images/site/about-me.webp" alt={`Portrait of ${name}`} width={558} height={1100} className="absolute left-1/2 top-1 w-[118%] max-w-none -translate-x-1/2" />
          </div>
          <div className="pb-1">
            <h2 className="title">{title || 'About me'}</h2>
            {subtitle && <p className="mt-3 text-xl font-semibold leading-snug sm:text-2xl">{subtitle}</p>}
          </div>
        </div>

        <p className="mt-6 max-w-[62ch] text-lg leading-normal">{bio}</p>

        <dl className="mt-6 grid grid-cols-3 gap-4">
          {stats.map(s => (
            <div key={s.label} className="flex flex-col-reverse justify-end">
              <dt className="leading-tight text-pine/75">{s.label}</dt>
              <dd className="font-display text-5xl font-extrabold leading-none tracking-tight [font-stretch:78%]">{s.value}</dd>
            </div>
          ))}
        </dl>

        {facts.length > 0 && (
          <div className="mt-6 rounded-2xl bg-dawn p-4 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:px-5">
            <p aria-live="polite" className="min-h-[2.6em] text-lg leading-snug sm:flex sm:items-center">{facts[fact]}</p>
            <button type="button" onClick={() => setFact(f => (f + 1) % facts.length)} className="mt-2 shrink-0 text-left font-bold sm:mt-0 sm:max-w-[11rem] text-collar underline decoration-2 underline-offset-4 hover:text-pine">
              {factButton}
            </button>
          </div>
        )}
      </Swing>
    </Stop>
  )
}
