'use client'

import { useState } from 'react'
import Image from 'next/image'
import Stop, { More } from './Stop'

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

  const funFact = facts.length > 0 && (
    <p className="mt-3 text-lg leading-snug">
      <span aria-live="polite">{facts[fact]}</span>{' '}
      <button type="button" onClick={() => setFact(f => (f + 1) % facts.length)} className="font-bold text-berry underline decoration-2 underline-offset-4 hover:text-pine">
        {factButton}
      </button>
    </p>
  )

  return (
    <Stop id="about" d={d}>
      <div className="grid gap-x-14 gap-y-3 lg:grid-cols-[5fr_6fr]">
        <div className="flex items-start gap-5 lg:gap-7">
          <Image src="/images/site/about-me.webp" alt={`Portrait of ${name}`} width={558} height={1100} className="portrait h-32 w-auto shrink-0 lg:h-72" />
          <div>
            <h2 className="title">{title || 'About me'}</h2>
            {subtitle && <p className="mt-2 text-lg font-bold leading-snug lg:mt-3 lg:text-2xl">{subtitle}</p>}
          </div>
        </div>
        <div>
          <dl className="flex gap-x-8 lg:gap-x-12">
            {stats.map(s => (
              <div key={s.label} className="flex flex-col-reverse justify-end">
                <dt className="font-semibold leading-tight">{s.label}</dt>
                <dd className="font-display text-4xl font-extrabold leading-none tracking-tight text-berry lg:text-5xl [font-stretch:78%]">{s.value}</dd>
              </div>
            ))}
          </dl>
          <More label="Read my story">
            <p className="mt-3 max-w-[62ch] text-lg font-medium leading-normal lg:mt-4">{bio}</p>
            {funFact}
          </More>
        </div>
      </div>
    </Stop>
  )
}
