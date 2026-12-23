// The trail: where things are along it, and how page scroll maps onto it.
// Distances are metres walked from the trailhead. Sections declare their place
// with data-d / data-side attributes (see components/site/Stop.tsx).

export const ABOUT_AT = 17
export const SKILLS_AT = 32
export const jobAt = (i: number) => 47 + i * 11
export const educationAt = (jobs: number) => jobAt(jobs) + 2
export const campAt = (jobs: number) => educationAt(jobs) + 17

/** Live, mutation-only state read by the scene every frame. */
export const trail = {
  target: 0, // where scroll says the camera should be
  side: 0, // where the open view should sit: -1 left, 1 right, 0 centre
  mx: 0,
  my: 0,
}

type Key = { s: number; d: number; side: number }

/**
 * A stop's words are sticky: they park under the menu while the page scrolls
 * on. Gives the scroll positions of that stretch, or null for places without.
 */
export function parking(el: HTMLElement) {
  const card = el.firstElementChild as HTMLElement | null
  if (!card) return null
  const css = getComputedStyle(card)
  if (css.position !== 'sticky') return null
  const from = el.getBoundingClientRect().top + window.scrollY - parseFloat(css.top)
  // `start`: the card's top edge just below the menu
  return { start: el.getBoundingClientRect().top + window.scrollY - 84, mid: from + (el.offsetHeight - card.offsetHeight) / 2 }
}

/** Reads the stops from the DOM and keeps `trail` in step with scrolling. */
export function trackTrail() {
  let keys: Key[] = []
  let cards: { card: HTMLElement; top: number; bottom: number; height: number; park: number }[] = []

  const measure = () => {
    const vh = window.innerHeight
    keys = []
    cards = []
    document.querySelectorAll<HTMLElement>('[data-d]').forEach(el => {
      const card = el.querySelector<HTMLElement>(':scope > .stop-card')
      card?.style.setProperty('--card', `${card.offsetHeight}px`)
      const r = el.getBoundingClientRect()
      const top = r.top + window.scrollY
      const d = Number(el.dataset.d)
      // the panel sits on the opposite side to the view
      const side = -Number(el.dataset.side ?? 0)
      const park = parking(el)
      if (park && card) {
        cards.push({ card, top, bottom: top + r.height, height: card.offsetHeight, park: parseFloat(getComputedStyle(card).top) })
        // keep walking under the parked card, passing the stop halfway through
        keys.push({ s: park.mid - vh * 0.03, d, side }, { s: park.mid + vh * 0.03, d, side })
        return
      }
      // hold still while the content is centred (or, if it's tall, while it is read)
      const mid = top + r.height / 2 - vh / 2
      const hold = Math.max(vh * 0.1, (r.height - vh) / 2)
      keys.push({ s: mid - hold, d, side }, { s: mid + hold, d, side })
    })
    if (keys.length) {
      const max = document.documentElement.scrollHeight - vh
      const last = keys[keys.length - 1]
      last.s = Math.max(last.s, max)
      keys[keys.length - 2].s = Math.min(keys[keys.length - 2].s, max - 1)
    }
    onScroll()
  }

  const onScroll = () => {
    if (!keys.length) return
    const y = window.scrollY
    const vh = window.innerHeight
    document.documentElement.style.setProperty('--intro', Math.max(0, 1 - y / (0.3 * vh)).toFixed(3))
    document.querySelector('.intro-words')?.toggleAttribute('data-away', y > 0.3 * vh)
    // words fade in as they come up to their place in the sky, and out once they are let go
    for (const c of cards) {
      const come = (0.46 * vh - (c.top - y)) / (0.28 * vh)
      const go = (c.bottom - y - c.park - c.height + 0.16 * vh) / (0.2 * vh)
      const show = Math.min(Math.max(Math.min(come, go), 0), 1)
      c.card.style.setProperty('--show', show.toFixed(3))
      c.card.toggleAttribute('data-away', show === 0)
    }
    let i = 0
    while (i < keys.length - 1 && keys[i + 1].s <= y) i++
    const a = keys[i]
    const b = keys[Math.min(i + 1, keys.length - 1)]
    const t = b.s > a.s ? Math.min(Math.max((y - a.s) / (b.s - a.s), 0), 1) : 0
    const e = t * t * (3 - 2 * t)
    trail.target = a.d + (b.d - a.d) * e
    trail.side = a.side + (b.side - a.side) * e
  }

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    trail.mx = (e.clientX / window.innerWidth) * 2 - 1
    trail.my = (e.clientY / window.innerHeight) * 2 - 1
  }

  measure()
  const ro = new ResizeObserver(measure)
  ro.observe(document.body)
  window.addEventListener('resize', measure)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pointermove', onMove, { passive: true })
  return () => {
    ro.disconnect()
    window.removeEventListener('resize', measure)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pointermove', onMove)
  }
}
