// Festivals take over from the month's look for a few days, then hand it back.
// Preview with ?festival=sankranti, or any day with ?date=2027-04-07.

import { YEARS, getClimate } from './climate'
import { THEMES, getMonth, type Theme } from './months'

export type Piece = 'newyear' | 'sankranti' | 'flag' | 'temple' | 'ugadi' | 'eid' | 'rakhi' | 'krishna' | 'ganesh' | 'bathukamma'
export type Treat = 'lamp' | 'egg' | 'pumpkin' | 'heart' | 'pennant' | 'lantern' | 'colour' | 'marigold' | 'muggu' | null

type Festival = {
  greeting: string
  day: string | string[] // 'MM-DD' every year, or a list of full dates for the ones that follow the moon
  before: number // days it starts early
  after: number
  land?: number // month whose decoration to use, and whose landscape where snow lies; otherwise the current one
  theme?: Partial<Theme>
  piece?: Piece // otherwise the decoration of `land`
  treat?: Treat
  garland?: boolean // marigolds and mango leaves strung over the path
  kites?: [string, string][]
  bats?: boolean
  fireworks?: boolean
}

const MARIGOLD = ['#ff9a1f', '#ffc21a', '#ff7a1a', '#ffe07a']
const FLAG = ['#ff9933', '#ffffff', '#138808']

// Moon dates, worked out for India up to 2036 (add more years at the end).
// Eid depends on the moon being sighted, so it can move by a day.
const SHIVARATRI = ['2027-03-06', '2028-02-23', '2029-02-11', '2030-03-02', '2031-02-19', '2032-03-10', '2033-02-27', '2034-02-17', '2035-03-08', '2036-02-25']
const HOLI = ['2027-03-22', '2028-03-11', '2029-03-01', '2030-03-20', '2031-03-09', '2032-03-27', '2033-03-16', '2034-03-05', '2035-03-24', '2036-03-12']
const UGADI = ['2027-04-07', '2028-03-27', '2029-04-14', '2030-04-03', '2031-03-24', '2032-04-11', '2033-03-31', '2034-03-21', '2035-04-09', '2036-03-28']
const RAMA_NAVAMI = ['2027-04-15', '2028-04-03', '2029-04-22', '2030-04-12', '2031-04-01', '2032-04-18', '2033-04-07', '2034-03-28', '2035-04-16', '2036-04-05']
const EASTER = ['2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '2031-04-13', '2032-03-28', '2033-04-17', '2034-04-09', '2035-03-25', '2036-04-13']
const EID_FITR = ['2027-03-10', '2028-02-27', '2029-02-15', '2030-02-05', '2031-01-25', '2032-01-15', '2033-01-04', '2033-12-24', '2034-12-13', '2035-12-02', '2036-11-20']
const EID_ADHA = ['2027-05-17', '2028-05-06', '2029-04-25', '2030-04-14', '2031-04-03', '2032-03-23', '2033-03-13', '2034-03-02', '2035-02-20', '2036-02-09']
const RAKHI = ['2027-08-17', '2028-08-05', '2029-08-23', '2030-08-13', '2031-08-02', '2032-08-20', '2033-08-10', '2034-08-29', '2035-08-18', '2036-08-06']
const JANMASHTAMI = ['2027-08-25', '2028-08-13', '2029-09-01', '2030-08-21', '2031-08-10', '2032-08-28', '2033-08-17', '2034-09-06', '2035-08-26', '2036-08-14']
const GANESH = ['2027-09-04', '2028-08-23', '2029-09-11', '2030-09-01', '2031-09-20', '2032-09-08', '2033-08-28', '2034-09-16', '2035-09-05', '2036-08-24']
const DASARA = ['2027-10-09', '2028-09-27', '2029-10-16', '2030-10-06', '2031-10-25', '2032-10-14', '2033-10-03', '2034-10-22', '2035-10-11', '2036-09-29']
const DIWALI = ['2027-10-29', '2028-10-17', '2029-11-05', '2030-10-26', '2031-11-14', '2032-11-02', '2033-10-22', '2034-11-10', '2035-10-30', '2036-10-18']

const eid: Omit<Festival, 'day'> = { greeting: 'Eid Mubarak!', before: 0, after: 1, piece: 'eid', treat: 'lantern', theme: { weather: null } }

// When two fall together the nearer one wins, then the one listed first.
export const FESTIVALS: Record<string, Festival> = {
  newyear: { greeting: 'Happy New Year', day: '01-01', before: 1, after: 0, piece: 'newyear', fireworks: true, theme: { weather: 'petals', drift: ['#ff3d6e', '#ffd23f', '#22b8e6', '#58c93b', '#8a4dff', '#ffffff'] } },
  sankranti: { greeting: 'Happy Sankranti!', day: '01-14', before: 1, after: 2, land: 8, piece: 'sankranti', treat: 'muggu', garland: true, theme: { flowers: MARIGOLD }, kites: [['#ff3d6e', '#ffd23f'], ['#22b8e6', '#ffffff'], ['#8a4dff', '#ff9a1f'], ['#58c93b', '#ffd23f'], ['#ff7a1a', '#ffffff'], ['#e5233f', '#22b8e6']] },
  republic: { greeting: 'Happy Republic Day!', day: '01-26', before: 0, after: 0, land: 5, piece: 'flag', treat: 'pennant', theme: { flowers: FLAG } },
  valentine: { greeting: 'Happy Valentine’s Day!', day: '02-14', before: 0, after: 0, land: 2, treat: 'heart', theme: { weather: 'petals', drift: ['#e8324f', '#ff7d9d', '#ffb3c6'] } },
  shivaratri: { greeting: 'Happy Maha Shivaratri!', day: SHIVARATRI, before: 0, after: 1, land: 3, piece: 'temple', treat: 'lamp', garland: true },
  eid: { ...eid, day: [...EID_FITR, ...EID_ADHA] },
  holi: { greeting: 'Happy Holi!', day: HOLI, before: 0, after: 1, land: 3, treat: 'colour', theme: { drift: ['#ff2f87', '#ffc21a', '#22b8e6', '#58c93b', '#8a4dff'] } },
  ugadi: { greeting: 'Happy Ugadi!', day: UGADI, before: 1, after: 1, land: 4, piece: 'ugadi', treat: 'marigold', garland: true, theme: { flowers: MARIGOLD, drift: ['#ffffff', '#ffe07a', '#cfe88a'] } },
  ramanavami: { greeting: 'Happy Sri Rama Navami!', day: RAMA_NAVAMI, before: 0, after: 0, land: 4, piece: 'temple', treat: 'marigold', garland: true, theme: { drift: MARIGOLD } },
  easter: { greeting: 'Happy Easter!', day: EASTER, before: 1, after: 1, land: 4, treat: 'egg' },
  independence: { greeting: 'Happy Independence Day!', day: '08-15', before: 0, after: 0, land: 8, piece: 'flag', treat: 'pennant', fireworks: true, theme: { flowers: FLAG }, kites: [['#ff9933', '#ffffff'], ['#138808', '#ffffff'], ['#ff9933', '#138808']] },
  rakhi: { greeting: 'Happy Raksha Bandhan!', day: RAKHI, before: 1, after: 0, land: 8, piece: 'rakhi', treat: 'marigold', garland: true },
  janmashtami: { greeting: 'Happy Krishnashtami!', day: JANMASHTAMI, before: 1, after: 0, land: 8, piece: 'krishna', treat: 'marigold', garland: true },
  ganesh: { greeting: 'Happy Vinayaka Chavithi!', day: GANESH, before: 1, after: 3, land: 8, piece: 'ganesh', treat: 'marigold', garland: true, theme: { weather: 'petals', drift: MARIGOLD, flowers: MARIGOLD } },
  dasara: { greeting: 'Happy Dasara!', day: DASARA, before: 9, after: 1, land: 9, piece: 'bathukamma', treat: 'marigold', garland: true, theme: { weather: 'petals', drift: MARIGOLD, flowers: ['#ff9a1f', '#ffc21a', '#ff2f87', '#ffffff'] } },
  diwali: { greeting: 'Happy Diwali!', day: DIWALI, before: 1, after: 1, land: 11, treat: 'lamp', garland: true, fireworks: true, theme: { weather: null } },
  halloween: { greeting: 'Happy Halloween!', day: '10-31', before: 0, after: 0, land: 10, treat: 'pumpkin', bats: true },
  christmas: { greeting: 'Merry Christmas!', day: '12-25', before: 1, after: 1, land: 12 },
}

const DAY = 864e5
const params = () => new URLSearchParams(window.location.search)

/** The day being shown, as UTC midnight so that adding days is safe. */
export function today() {
  const asked = Date.parse(`${params().get('date') ?? ''}T00:00:00Z`)
  const now = new Date()
  return asked || Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
}

function findFestival(): string | null {
  const q = params()
  const asked = q.get('festival')?.toLowerCase()
  if (asked && Object.hasOwn(FESTIVALS, asked)) return asked
  if (q.has('month') || q.has('season')) return null
  const t = today()
  const year = new Date(t).getUTCFullYear()
  let best: [string, number] | null = null
  for (const [id, f] of Object.entries(FESTIVALS)) {
    const days = typeof f.day === 'string' ? [year, year + 1].map(y => `${y}-${f.day}`) : f.day
    for (const d of days) {
      const away = (t - Date.parse(`${d}T00:00:00Z`)) / DAY
      if (away >= -f.before && away <= f.after && (!best || Math.abs(away) < best[1])) best = [id, Math.abs(away)]
    }
  }
  return best?.[0] ?? null
}

/** The year being welcomed: from 1 October it is the next one. */
export function newYear() {
  const d = new Date(today())
  return d.getUTCFullYear() + (d.getUTCMonth() > 8 ? 1 : 0)
}

export function getGreeting() {
  const id = findFestival()
  if (!id) return null
  return id === 'newyear' ? `${FESTIVALS[id].greeting} ${newYear()}!` : FESTIVALS[id].greeting
}

/** What the decorations say when pointed at: today's festival, or the season's own greeting. */
export function getWish() {
  const greeting = getGreeting()
  if (greeting) return greeting
  return local().wish
}

/** This month where the visitor is. */
const now = () => params().has('date') ? new Date(today()).getUTCMonth() + 1 : getMonth()
const local = () => YEARS[getClimate()][now() - 1]


/** Everything the scene needs to know about today. */
export function getLook() {
  const id = findFestival()
  const f = id ? FESTIVALS[id] : null
  const here = local()
  const decor = f?.land ?? here.decor
  // a festival is kept on the land outside the visitor's window, but its colours would be lost on snow
  const theme = { ...(f?.land && here.theme.snowCaps ? THEMES[f.land - 1] : here.theme), ...f?.theme } as Theme
  if (f && theme.weather === 'rain') theme.weather = null // and it stays dry
  return {
    decor, // which decoration stands at the trailhead, unless there is a `piece`
    theme,
    piece: f?.piece ?? null,
    treat: f?.treat ?? null,
    garland: !!f?.garland,
    kites: f?.kites ?? [],
    bats: !!f?.bats,
    balloons: !f && decor === 8,
    rainbow: theme.weather === 'rain',
    butterflies: !!here.butterflies && !theme.snowCaps,
    fireworks: !!f?.fireworks,
    midnight: id === 'newyear', // 31 December and 1 January: fireworks from the very first screen
  }
}
