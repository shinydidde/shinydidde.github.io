import type { EducationEntry } from '@/lib/firestoreService'
import Stop, { More } from './Stop'

export default function Education({ title, entries, d }: { title: string; entries: EducationEntry[]; d: number }) {
  if (!entries.length) return null
  return (
    <Stop id="education" d={d}>
      <h2 className="title">{title || 'Education'}</h2>
      <div className="mt-3 lg:mt-6">
        <Schools entries={entries.slice(0, 2)} />
        {entries.length > 2 && <More label={`Show ${entries.length - 2} more`}><Schools entries={entries.slice(2)} className="mt-3 lg:mt-5" /></More>}
      </div>
    </Stop>
  )
}

function Schools({ entries, className = '' }: { entries: EducationEntry[]; className?: string }) {
  return (
    <ul className={`${className} grid gap-x-14 gap-y-3 lg:grid-cols-2 lg:gap-y-5`}>
      {entries.map(e => (
        <li key={e.title}>
          <h3 className="text-lg font-bold leading-snug lg:text-xl">{e.title}</h3>
          <p className="font-medium lg:text-lg">{e.institution}</p>
          <p className="font-bold text-berry">{[e.year, e.grade].filter(Boolean).join(' · ')}</p>
        </li>
      ))}
    </ul>
  )
}
