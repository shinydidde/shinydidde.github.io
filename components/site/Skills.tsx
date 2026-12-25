import type { SkillCategory } from '@/lib/firestoreService'
import Stop from './Stop'

export default function Skills({ title, categories, d }: { title: string; categories: SkillCategory[]; d: number }) {
  return (
    <Stop id="skills" d={d}>
      <h2 className="title">{title}</h2>
      <div className="mt-3 grid gap-y-3 lg:mt-5 lg:gap-y-4">
        {categories.map(c => (
          <div key={c.type} className="lg:grid lg:grid-cols-[9rem_1fr] lg:items-baseline">
            <h3 className="font-display text-xl font-extrabold text-berry lg:text-2xl [font-stretch:80%]">{c.type}</h3>
            <ul className="mt-1 flex flex-wrap gap-x-4 font-semibold leading-snug lg:mt-0 lg:gap-x-6 lg:font-display lg:text-[1.9rem] lg:font-extrabold lg:leading-[1.2] lg:[font-stretch:78%]">
              {c.items.map(it => <li key={it.name}>{it.name}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </Stop>
  )
}
