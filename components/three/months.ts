// Twelve looks for the trail. climate.ts decides which one a month gets where the
// visitor is, and changes it to suit. The month comes from their own calendar; preview any of them with ?month=1..12 or ?month=october.

export type Weather = 'snow' | 'flurry' | 'petals' | 'rain' | 'leaves' | null

export type Theme = {
  ground: [string, string, string, string, string, string] // meadow, woods, hills, late trail, golden hour, camp
  path: string
  pines: string[]
  trees: string[] // round trees at the start of the trail...
  lateTrees: string[] // ...and by the end of it
  grass: string[]
  lateGrass: string[]
  grassAmount: number
  flowers: string[]
  flowerAmount: number
  snowCaps?: boolean
  sky?: [tint: string, amount: number]
  weather: Weather
  drift?: string[] // petal or leaf colours
}

const SUMMER_GRASS = ['#6fbf4b', '#8ad05a', '#59ad4e']
const PINES = ['#2f8f6b', '#257a63', '#3aa074', '#1f6e5c']
const BLOSSOM = ['#ff9ebf', '#ffc1d4', '#ffd9e4', '#f985ad']

const january: Theme = {
  ground: ['#eef4f8', '#e1ebf1', '#edf3f6', '#f2efe9', '#efe0d6', '#c9d8e8'], path: '#d9cfc1',
  pines: ['#3f8577', '#4a9082', '#357568'], trees: ['#d7e6ee', '#c5dae7', '#eaf2f5'], lateTrees: ['#e8e4e4', '#d9e2ea', '#f3ebe4'],
  grass: ['#bfd3ca', '#a9c4b8'], lateGrass: ['#d5cdb8'], grassAmount: 0.35,
  flowers: ['#ffffff', '#bcd7ff', '#ff6f7d'], flowerAmount: 0.35, snowCaps: true, sky: ['#c4dcf2', 0.35], weather: 'flurry',
}
const december: Theme = {
  ground: ['#9bd66b', '#5cb55c', '#86c95a', '#d3c653', '#e2a84c', '#5f9a66'], path: '#f0d3a0',
  pines: PINES, trees: ['#79c753', '#ff9ebf', '#a4d64f', '#ffc1d4', '#58b368'], lateTrees: ['#f2743d', '#f6a531', '#e2533f', '#f8c545'],
  grass: SUMMER_GRASS, lateGrass: ['#d9b04a', '#c99a3c'], grassAmount: 1,
  flowers: ['#ff5d8f', '#ffd23f', '#ffffff', '#ff8a3d', '#8f7bff'], flowerAmount: 1, weather: 'snow',
}

/** Index 0 is January. */
export const THEMES: Theme[] = [
  january,
  { // February: the thaw, and hearts
    ...january, ground: ['#dfecd9', '#cfe2cb', '#dde9d6', '#ece7d8', '#f0d9cc', '#b9cec6'], trees: ['#f4dbe3', '#e6e9ee', '#f7c8d6'], lateTrees: ['#f7c8d6', '#f1e2e2', '#ee9fb6'],
    grass: ['#9cc48b', '#b3d1a0'], lateGrass: ['#c9c795'], grassAmount: 0.6, flowers: ['#a78bfa', '#ffffff', '#ff5d7e'], flowerAmount: 0.7, sky: ['#ffd3de', 0.28],
  },
  { // March: first blossom, Holi
    ...december, ground: ['#b9e07d', '#86c96b', '#a5d56b', '#cbd968', '#e6cf72', '#6fa673'], trees: [...BLOSSOM, '#b7df74'], lateTrees: [...BLOSSOM, '#c9e57c'],
    lateGrass: ['#a8cf5c', '#bfd866'], flowers: ['#ffd23f', '#ffe98a', '#8f7bff', '#ffffff'], weather: 'petals', drift: BLOSSOM,
  },
  { // April: spring in full, painted eggs
    ...december, ground: ['#a6de72', '#6cc163', '#93d163', '#b3d862', '#d9d070', '#62a26c'], trees: ['#ffc1d4', '#ffffff', '#a4d64f', '#ff9ebf', '#8fd06a'], lateTrees: ['#a4d64f', '#ffd9e4', '#c9a8f5', '#8fd06a'],
    lateGrass: ['#94cc58', '#aed765'], flowers: ['#ff5d8f', '#ffd23f', '#c084fc', '#ffffff', '#ff8a3d'], weather: 'petals', drift: ['#ffffff', '#ffd9e4', '#ffc1d4'],
  },
  { // May: everything in flower
    ...december, ground: ['#8fdb66', '#52b45a', '#7ccb5a', '#a3d45c', '#cfcf62', '#589a63'], trees: ['#6cc653', '#92d95a', '#57b768', '#b79cf5', '#ffb3cd'], lateTrees: ['#7fce57', '#b79cf5', '#5dbb63'],
    lateGrass: ['#83c653', '#9dd05c'], flowers: ['#ff5d8f', '#ffd23f', '#ffffff', '#ff8a3d', '#8f7bff', '#ff3d6e'], flowerAmount: 1.6, weather: null,
  },
  { // June: high summer, sunflowers
    ...december, ground: ['#a9dc5c', '#5fb553', '#8fce52', '#c9d957', '#ecc957', '#669c5c'], trees: ['#6cbf4c', '#8fd04f', '#4fae5a'], lateTrees: ['#8fd04f', '#b9d84c', '#5fb556'],
    lateGrass: ['#b5c94c', '#cdd057'], flowers: ['#ffc21a', '#ffd84a', '#ffffff', '#ff8a3d'], flowerAmount: 1.2, sky: ['#3fb4f0', 0.18], weather: null,
  },
  { // July: monsoon green, rain and a rainbow
    ...december, ground: ['#6fc463', '#3f9f56', '#62b659', '#86bd5b', '#a9b768', '#4c8a62'], path: '#c9a67c', pines: ['#23775c', '#1d6652', '#2c8a66'], trees: ['#4aa84f', '#3b9650', '#66ba55'], lateTrees: ['#4aa84f', '#7fbd57', '#3b9650'],
    grass: ['#4fa945', '#68bb50', '#3f9a4a'], lateGrass: ['#7cb44f', '#63a84c'], flowers: ['#ffffff', '#ff7fb0', '#c084fc'], sky: ['#8fa9bb', 0.6], weather: 'rain',
  },
  { // August: dry grass and holidays
    ...december, ground: ['#c4d967', '#7cb955', '#b3cf58', '#e3ce5c', '#f0bd55', '#7a9a5e'], trees: ['#79bb4d', '#a2c94e', '#5fab55'], lateTrees: ['#b9c94c', '#dcc04a', '#86b84e'],
    grass: ['#a9c653', '#c3cf5c', '#8bb84e'], lateGrass: ['#dcbf55', '#cfae4a'], flowers: ['#ff5d5d', '#ffd23f', '#ffffff', '#4fb8ec'], sky: ['#49bdf2', 0.2], weather: null,
  },
  { // September: harvest
    ...december, ground: ['#b9cf62', '#7fae54', '#c0bd57', '#dbb451', '#e0a04a', '#7d9360'], trees: ['#8dbb4d', '#d9c04b', '#f0b341', '#6fae53'], lateTrees: ['#f2953d', '#f6b531', '#d9703f'],
    grass: ['#8fb84e', '#b0b953', '#a0a94c'], flowers: ['#c084fc', '#ff8a3d', '#ffffff'], flowerAmount: 0.8, weather: 'leaves', drift: ['#f6b531', '#d9c04b', '#f2953d'],
  },
  { // October: full autumn, Halloween
    ...december, ground: ['#d6a24b', '#b98443', '#cf9444', '#d98a3c', '#d2783a', '#87694f'], pines: ['#356f58', '#2c5f4d', '#417a5c'], trees: ['#f2743d', '#f6a531', '#e2533f', '#c9432f', '#f8c545'],
    grass: ['#c08a3e', '#a97a3a', '#d09a46'], lateGrass: ['#b87a37', '#9e6833'], flowers: ['#ff8a3d', '#e2533f', '#8f5bd0'], flowerAmount: 0.6, sky: ['#ffb070', 0.22], weather: 'leaves', drift: ['#f2743d', '#f6a531', '#e2533f', '#c9432f'],
  },
  { // November: bare gold woods, Diwali
    ...december, ground: ['#b99a63', '#94804f', '#ad8a54', '#b97f4b', '#b56c42', '#6d6353'], pines: ['#33665a', '#2a574d', '#3d7362'], trees: ['#b5683a', '#d49a45', '#9c5236'], lateTrees: ['#a24b30', '#c67a3a', '#8a4a35'],
    grass: ['#a08a52', '#8c7a4a', '#b39a5a'], lateGrass: ['#9a7443', '#86633c'], grassAmount: 0.75, flowers: ['#ff9a1f', '#ffb52e', '#e8432e'], flowerAmount: 1.1, sky: ['#b9a7c4', 0.3], weather: 'leaves', drift: ['#b5683a', '#d49a45'],
  },
  december,
]

const NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** 1 for January .. 12 for December. */
export function getMonth() {
  const params = new URLSearchParams(window.location.search)
  const asked = (params.get('month') ?? params.get('season') ?? '').toLowerCase()
  const n = Number(asked)
  if (n >= 1 && n <= 12) return Math.floor(n)
  const named = asked ? NAMES.indexOf(asked.slice(0, 3)) : -1
  return (named >= 0 ? named : new Date().getMonth()) + 1
}
