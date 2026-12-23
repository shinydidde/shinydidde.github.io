import type { SkillCategory } from '@/lib/firestoreService'
import Stop, { Swing } from './Stop'

const LEAVES = ['bg-[#c4e8a0]', 'bg-[#ffd98a]', 'bg-[#bfe6f5]']

export default function Skills({ title, categories, d }: { title: string; categories: SkillCategory[]; d: number }) {
  return (
    <Stop id="skills" d={d} side={1} wide>
      <Swing className="panel">
        <h2 className="title">{title}</h2>
        {categories.map((c, i) => (
          <div key={c.type} className="mt-4 lg:mt-8">
            <h3 className="font-display text-xl font-extrabold lg:text-2xl [font-stretch:80%]">{c.type}</h3>
            <ul className="-mx-6 mt-2 flex gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none] sm:-mx-9 sm:px-9 lg:mx-0 lg:mt-3 lg:flex-wrap lg:overflow-visible lg:p-0">
              {c.items.map(it => (
                <li
                  key={it.name}
                  className={`${LEAVES[i % LEAVES.length]} rounded-br-2xl rounded-tl-2xl rounded-bl-md rounded-tr-md shrink-0 whitespace-nowrap px-4 py-2 text-lg font-semibold transition-transform duration-300 hover:-rotate-3 hover:scale-105`}
                >
                  {it.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Swing>
    </Stop>
  )
}
