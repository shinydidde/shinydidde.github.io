import type { EducationEntry } from '@/lib/firestoreService'
import Stop, { More, Swing } from './Stop'

export default function Education({ title, entries, d }: { title: string; entries: EducationEntry[]; d: number }) {
  if (!entries.length) return null
  return (
    <Stop id="education" d={d} side={-1} wide>
      <Swing className="panel">
        <h2 className="title">{title || 'Education'}</h2>
        <Schools entries={entries.slice(0, 2)} className="mt-3 lg:mt-6" />
        {entries.length > 2 && <More label={`Show ${entries.length - 2} more`}><Schools entries={entries.slice(2)} /></More>}
      </Swing>
    </Stop>
  )
}

function Schools({ entries, className }: { entries: EducationEntry[]; className?: string }) {
  return (
    <ul className={className}>
      {entries.map(e => (
        <li key={e.title} className="border-t border-pine/20 py-3 sm:grid lg:py-4 sm:grid-cols-[1fr_auto] sm:gap-x-6">
          <h3 className="text-xl font-bold leading-snug">{e.title}</h3>
          <p className="text-pine/75 sm:text-right">{e.year}</p>
          <p className="text-lg">{e.institution}</p>
          <p className="font-semibold sm:text-right">{e.grade}</p>
        </li>
      ))}
    </ul>
  )
}
