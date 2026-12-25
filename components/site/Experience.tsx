import type { ExperienceEntry } from '@/lib/firestoreService'
import { jobAt } from '@/components/three/trail'
import Stop, { More } from './Stop'
import { highlight, splitRole, withoutLtd } from './format'

function Points({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5 pb-2 text-lg font-medium leading-snug">
      {items.map(t => <li key={t}>{t}</li>)}
    </ul>
  )
}

export default function Experience({ title, entries }: { title: string; entries: ExperienceEntry[] }) {
  return (
    <div id="journey">
      {entries.map((e, i) => {
        const { role, company } = splitRole(e.role)
        const best = e.details.map(highlight).filter(b => b !== null)
        return (
          <Stop key={`${e.role}-${i}`} d={jobAt(i)}>
            {i === 0 && <h2 className="sr-only">{title || 'My journey'}</h2>}
            <div className="grid gap-x-14 gap-y-3 lg:grid-cols-[5fr_6fr]">
              <div>
                <h3 className="title">{withoutLtd(company) || role}</h3>
                <p className="mt-2 text-xl font-bold lg:mt-3">{company ? role : ''}</p>
                <p className="text-lg font-bold text-berry">{e.year}</p>
              </div>
              <div>
                {best.length > 0 && (
                  <dl className="flex gap-x-5 lg:mb-4 lg:gap-x-12">
                    {best.map(b => (
                      <div key={b.label} className="flex flex-col-reverse justify-end">
                        <dt className="max-w-[7rem] font-semibold leading-tight lg:max-w-none">{b.label}</dt>
                        <dd className="font-display text-4xl font-extrabold leading-none tracking-tight text-berry lg:text-6xl [font-stretch:78%]">{b.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {!best.length && <div className="lg:hidden"><Points items={e.details.slice(0, 1)} /></div>}
                <More label="What I did there"><div className="max-lg:mt-3"><Points items={e.details} /></div></More>
              </div>
            </div>
          </Stop>
        )
      })}
    </div>
  )
}
