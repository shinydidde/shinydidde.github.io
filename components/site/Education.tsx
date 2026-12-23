import type { EducationEntry } from '@/lib/firestoreService'
import Stop, { Swing } from './Stop'

export default function Education({ title, entries, d }: { title: string; entries: EducationEntry[]; d: number }) {
  if (!entries.length) return null
  return (
    <Stop id="education" d={d} side={-1} wide>
      <Swing className="panel">
        <h2 className="title">{title || 'Education'}</h2>
        <ul className="mt-6">
          {entries.map(e => (
            <li key={e.title} className="border-t border-pine/20 py-4 sm:grid sm:grid-cols-[1fr_auto] sm:gap-x-6">
              <h3 className="text-xl font-bold leading-snug">{e.title}</h3>
              <p className="text-pine/75 sm:text-right">{e.year}</p>
              <p className="text-lg">{e.institution}</p>
              <p className="font-semibold sm:text-right">{e.grade}</p>
            </li>
          ))}
        </ul>
      </Swing>
    </Stop>
  )
}
