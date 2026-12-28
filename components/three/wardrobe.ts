// What I wear: a new outfit every day and new hair ends every month.
// Preview any day with ?date=2027-04-07, or the nth outfit with ?outfit=40.

import { getMonth } from './months'
import { today } from './festivals'

export type Outfit = {
  pattern: Pattern
  base: string
  accent: string
  neck: 'crew' | 'square' | 'v'
  cut: Cut
  patterned: 'skirt' | 'top' // with a skirt and top, which of the two has the pattern; the other is plain in the accent colour
}

// The lists below are stepped through together, one step a day. Their lengths
// (13, 29, 3 and 4) share no factor, so the same outfit only comes back after
// 13 x 29 x 3 x 4 = 4524 days, over 12 years. Always sleeveless, so my tattoo shows. Keep that true if you add to them.
export const PATTERNS = ['plain', 'flowers', 'ombre', 'waves', 'sparkle', 'stripes', 'hearts', 'block', 'leaves', 'dots', 'pinstripe', 'embroidery', 'diagonal'] as const
export type Pattern = (typeof PATTERNS)[number]

// fabric and second colour; every fabric colour is different. No yellow, orange or red: I don't like them on me
export const COLOURS: [string, string][] = [
  ['#76b8ec', '#ffffff'], ['#ffffff', '#ff5d8f'], ['#0e6f86', '#ffd9ec'], ['#a8d8d6', '#1d4e6b'], ['#1f8f6b', '#bdeee2'], ['#ff8fb8', '#7a4fd0'],
  ['#22438a', '#ffb3d9'], ['#f3f1ee', '#3f7f6a'], ['#7a4fd0', '#ffd0e4'], ['#19b5b0', '#ffffff'], ['#26262e', '#ff6fa8'], ['#4b5fd6', '#dfe6ff'],
  ['#b4e6d0', '#2f8a45'], ['#8a2f7c', '#ffc7ec'], ['#b79af0', '#4b2a99'], ['#17594a', '#c9f2e0'], ['#ffd3e6', '#8a3f9e'], ['#2f6fe0', '#c8f2ff'],
  ['#8d7bb8', '#ffffff'], ['#5b1f5e', '#ff9ad0'], ['#bfe9f7', '#1f5fb8'], ['#ff4fa0', '#ffffff'], ['#5f8f3a', '#e4f4f2'], ['#e9dcff', '#8a3fd0'],
  ['#4a2d6b', '#d9c2ff'], ['#8fe0c4', '#0f6f66'], ['#1c2a5e', '#9fd0ff'], ['#c7e8d8', '#3a5fa0'], ['#c93fc0', '#ffe0fa'],
]
export const NECKS = ['crew', 'square', 'v'] as const
// two dresses, and two skirts with a top tucked in. All fitted and above the knee: no long or flared ones, I don't like them
export const CUTS = ['minidress', 'pencil', 'bodycon', 'mini'] as const
export type Cut = (typeof CUTS)[number]

export function outfitFor(n: number): Outfit {
  const at = (length: number) => ((n % length) + length) % length
  const [base, accent] = COLOURS[at(COLOURS.length)]
  return { pattern: PATTERNS[at(PATTERNS.length)], base, accent, neck: NECKS[at(3)], cut: CUTS[at(4)], patterned: at(5) < 3 ? 'skirt' : 'top' }
}

// Hair, one entry a month from December 2026 (my own burgundy running into lavender):
// the colour, then the tips. Thirty of them, so each rests two and a half years, and
// the order keeps lookalikes months apart.
export const HAIR: [string, string][] = [
  ['#b8213f', '#d8694a'], ['#c0702a', '#ecc88c'], ['#7a8fe0', '#e6dcff'], ['#d8568a', '#f7c3a0'], ['#5aa81f', '#e6f29a'], ['#8a3fd0', '#d9b0f2'],
  ['#0d6f8f', '#86dcc4'], ['#d42a2a', '#ff9a5a'], ['#d99a1f', '#fbe7a6'], ['#1f6fd6', '#8fd0f5'], ['#ff6f91', '#ffd0d8'], ['#5b1f8a', '#c77ae8'],
  ['#8a5a3a', '#dcae78'], ['#3f8fa8', '#cdeef2'], ['#2e8b3d', '#c4e58a'], ['#b56be0', '#ffd6f0'], ['#e8820f', '#ffe08a'], ['#e8385a', '#ffb28f'],
  ['#c9b08a', '#fff4dc'], ['#12a5d8', '#c2f0ff'], ['#3b3fb8', '#a9b0f5'], ['#1b7a5a', '#7fe0c0'], ['#a8562f', '#f2b48a'], ['#c42a94', '#f7b0dd'],
  ['#7d8f1f', '#efe28a'], ['#24569c', '#7fc6d8'], ['#7a1f3a', '#e08a6a'], ['#e0531c', '#ffc27a'], ['#6b4ad8', '#f0a8d8'], ['#0f9488', '#9be8d0'],
]

export function hairFor(year: number, month: number): [string, string] {
  const n = (year - 2026) * 12 + month - 12
  return HAIR[((n % HAIR.length) + HAIR.length) % HAIR.length]
}

const FIRST_DAY = Date.UTC(2026, 11, 22)

export function getStyle() {
  const params = new URLSearchParams(window.location.search)
  const day = today()
  const date = new Date(day)
  const n = params.has('outfit') ? Math.floor(Number(params.get('outfit'))) || 0 : Math.round((day - FIRST_DAY) / 864e5)
  return { outfit: outfitFor(n), hair: hairFor(date.getUTCFullYear(), params.has('date') ? date.getUTCMonth() + 1 : getMonth()) }
}
