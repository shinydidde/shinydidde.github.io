import type { SkillCategory } from '@/lib/firestoreService'
import Stop from './Stop'

export default function Skills({ title, categories, d }: { title: string; categories: SkillCategory[]; d: number }) {
  return (
    <Stop id="skills" d={d}>
      <h2 className="title">{title}</h2>
      <div className="mt-3 grid gap-x-12 gap-y-3 lg:mt-6 lg:grid-cols-3">
        {categories.map(c => (
          <div key={c.type}>
            <h3 className="font-display text-xl font-extrabold text-berry lg:text-2xl [font-stretch:80%]">{c.type}</h3>
            <ul className="mt-1 flex flex-wrap gap-x-4 font-semibold leading-snug lg:mt-2 lg:gap-x-5 lg:text-lg">
              {c.items.map(it => <li key={it.name}>{it.name}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </Stop>
  )
}
