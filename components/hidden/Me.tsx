import { PROFILE } from './places'
import s from './hidden.module.css'

const PHOTOS = [
  [5, 'in a black dress on a roof terrace at night'],
  [3, 'in a wine-red dress in the evening sun'],
  [6, 'in a green dress with embroidered flowers'],
  [9, 'in a pink dress beside a mountain lake'],
  [1, 'in a dark green dress'],
  [8, 'in an embroidered terracotta dress'],
  [4, 'in a black dress and boots'],
  [7, 'in a yellow dress among plants'],
] as const
const photo = (n: number) => `/images/hidden/me-${n}.webp`

/** After the drive: who takes you there, and the way to follow */
export default function Me() {
  return (
    <>
      <section className={s.me}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.portrait} src={photo(2)} alt="Mrudula looking out over a lake" loading="lazy" />
        <div className={s.hello}>
          <h2>I’m Mrudula</h2>
          <p>I live in Rajahmundry and go looking for the places nobody talks about.</p>
        </div>
      </section>

      <section className={s.strip} tabIndex={0} aria-label="Photos of Mrudula">
        {PHOTOS.map(([n, what]) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={n} src={photo(n)} width={900} height={1539} alt={`Mrudula ${what}`} loading="lazy" draggable={false} />
        ))}
      </section>

      <section className={s.end}>
        <h2>A new hidden spot every week</h2>
        <a className={s.follow} href={PROFILE}>Follow on Instagram</a>
        {/* a full load on purpose: the trail's splash starts before the first paint */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className={s.other} href="/">I built this page too. See my work</a>
      </section>
    </>
  )
}
