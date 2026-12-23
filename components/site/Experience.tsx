import type { ExperienceEntry } from '@/lib/firestoreService'
import { jobAt } from '@/components/three/trail'
import Stop, { More, Swing } from './Stop'
import { splitRole } from './format'

// one flat colour per stop, all light enough for dark text
const COLOURS = ['#ff9a86', '#ffc843', '#a9dc6b', '#7fd3f2', '#d3b1f7', '#ffb0cf']

function Points({ items, className }: { items: string[]; className: string }) {
  return (
    <ul className={`${className} space-y-3 text-lg leading-snug`}>
      {items.map(t => <li key={t} className="border-t border-pine/25 pt-3">{t}</li>)}
    </ul>
  )
}

export default function Experience({ title, entries }: { title: string; entries: ExperienceEntry[] }) {
  return (
    <div id="journey">
      {entries.map((e, i) => {
        const { role, company } = splitRole(e.role)
        return (
          <Stop key={`${e.role}-${i}`} d={jobAt(i)} side={i % 2 === 0 ? -1 : 1}>
            {i === 0 && <h2 className="sr-only">{title || 'My journey'}</h2>}
            <Swing className="panel" style={{ background: COLOURS[i % COLOURS.length] }}>
              <h3 className="title">{company || role}</h3>
              <p className="mt-3 text-xl font-bold">{company ? role : ''}</p>
              <p className="text-lg">{e.year}</p>
              <Points items={e.details.slice(0, 1)} className="mt-3 lg:mt-6" />
              {e.details.length > 1 && (
                <More label={`Show ${e.details.length - 1} more`}>
                  <Points items={e.details.slice(1)} className="mt-3" />
                </More>
              )}
            </Swing>
          </Stop>
        )
      })}
    </div>
  )
}
