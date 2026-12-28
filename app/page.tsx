// app/page.tsx
import React from 'react'

import SceneBackground from '@/components/three/SceneBackground'
import { ABOUT_AT, SKILLS_AT, campAt, educationAt } from '@/components/three/trail'
import Splash     from '@/components/site/Splash'
import Nav        from '@/components/site/Nav'
import Hero       from '@/components/site/Hero'
import About      from '@/components/site/About'
import Skills     from '@/components/site/Skills'
import Experience from '@/components/site/Experience'
import Education  from '@/components/site/Education'
import Contact    from '@/components/site/Contact'
import ScrollToTop from '@/components/site/ScrollToTop'
import { earliestYear, highlight, signName, splitRole, startYear } from '@/components/site/format'

import {
  fetchHero,
  fetchAbout,
  fetchSkillsList,
  fetchExperienceList,
  fetchEducationList,
  fetchFooterInfo
} from '@/lib/firestoreService'

export default async function Home() {
  // Run all Firestore calls in parallel for faster loading
  const [hero, about, skills, experience, education, footer] = await Promise.all([
    fetchHero(),
    fetchAbout(),
    fetchSkillsList(),
    fetchExperienceList(),
    fetchEducationList(),
    fetchFooterInfo()
  ])

  const name = hero.name || footer.name || 'Mrudula Didde'

  // Derived numbers for the About stats
  const firstYear  = earliestYear(experience.entries.map(e => e.year))
  const years      = firstYear ? new Date().getFullYear() - firstYear : 11
  const companies  = new Set(experience.entries.map(e => splitRole(e.role).company.toLowerCase()).filter(Boolean))
  const skillCount = skills.categories.reduce((n, c) => n + c.items.length, 0)

  const stats = [
    { value: `${years}+`,                label: 'years building' },
    { value: String(companies.size),     label: 'companies' },
    { value: String(skillCount),         label: 'tools I use' },
  ]

  const jobs = experience.entries.length
  // the best result of each job: on its signpost, and on the first screen
  const results = experience.entries.map(e => {
    const all = e.details.map(highlight).filter(r => r !== null)
    return all.find(r => r.value.endsWith('%')) ?? all[0] ?? null
  })
  const proof = experience.entries.flatMap((e, i) => {
    const r = results[i]
    return r && /^~?\d/.test(r.value) ? [`${r.value} ${r.label} at ${signName(splitRole(e.role).company)}`] : []
  })

  return (
    <>
      <Splash name={name} />
      <SceneBackground years={experience.entries.map(e => startYear(e.year))} places={experience.entries.map(e => signName(splitRole(e.role).company))} results={results}>
        {/* sits in the sky, behind the 3D hills */}
        <h1 className="sky-name fixed inset-x-0 -z-20 text-center">
          {name.split(' ').map((w, i) => (
            <React.Fragment key={w}>{i > 0 && ' '}<span>{w}</span></React.Fragment>
          ))}
        </h1>
      </SceneBackground>
      <Nav name={name} />

      <main>
        <Hero
          proof={proof}
          pitch={`${years}+ years building fast, scalable frontends with React, Next.js and Vue.`}
          current={experience.entries[0] ? splitRole(experience.entries[0].role) : undefined}
        />
        <About
          title={about.title}
          subtitle={about.subtitle}
          bio={about.bio.replace(/\d+\+ years/, `${years}+ years`)} // same number as the stats below it
          name={name}
          facts={(about.normalFacts ?? []).map(f => f.text)}
          factButton={about.buttonText?.normal || 'Random dev fact'}
          stats={stats}
          d={ABOUT_AT}
        />
        <Skills title={skills.title || 'Skills'} categories={skills.categories} d={SKILLS_AT} />
        <Experience title={experience.title} entries={experience.entries} />
        <Education title={education.title} entries={education.entries} d={educationAt(jobs)} />
      </main>

      <Contact data={footer} d={campAt(jobs)} />
      <ScrollToTop />
    </>
  )
}
