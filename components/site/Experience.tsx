import type { ExperienceEntry } from '@/lib/firestoreService'
import { jobAt } from '@/components/three/trail'
import Stop, { More } from './Stop'
import { splitRole } from './format'

function Points({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 pb-2 text-lg font-medium leading-snug">
      {items.map(t => <li key={t}>{t}</li>)}
    </ul>
  )
}

export default function Experience({ title, entries }: { title: string; entries: ExperienceEntry[] }) {
  return (
    <div id="journey">
      {entries.map((e, i) => {
        const { role, company } = splitRole(e.role)
        return (
          <Stop key={`${e.role}-${i}`} d={jobAt(i)}>
            {i === 0 && <h2 className="sr-only">{title || 'My journey'}</h2>}
            <div className="grid gap-x-14 gap-y-3 lg:grid-cols-[5fr_6fr]">
              <div>
                <h3 className="title">{company || role}</h3>
                <p className="mt-2 text-xl font-bold lg:mt-3">{company ? role : ''}</p>
                <p className="text-lg font-bold text-berry">{e.year}</p>
              </div>
              <div className="lg:pt-1">
                <Points items={e.details.slice(0, 1)} />
                {e.details.length > 1 && (
                  <More label={`Show ${e.details.length - 1} more`}><Points items={e.details.slice(1)} /></More>
                )}
              </div>
            </div>
          </Stop>
        )
      })}
    </div>
  )
}
