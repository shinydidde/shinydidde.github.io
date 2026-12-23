// What I wear: a new dress every day and new hair ends every month.
// Preview any day with ?date=2027-04-07, or the nth outfit with ?outfit=40.

import { getMonth } from './months'
import { today } from './festivals'

export type Outfit = {
  pattern: Pattern
  base: string
  accent: string
  neck: 'scoop' | 'square' | 'v'
  sleeves: boolean
  flare: boolean // a soft A-line skirt instead of the bodycon
}

// The three lists below are stepped through together, one step a day. Their
// lengths (13, 29 and 12) share no factor, so the same outfit only comes back
// after 13 x 29 x 12 = 4524 days, over 12 years. Keep that true if you add to them.
const PATTERNS = ['plain', 'flowers', 'ombre', 'gingham', 'sparkle', 'stripes', 'hearts', 'block', 'leaves', 'dots', 'pinstripe', 'zigzag', 'diagonal'] as const
export type Pattern = (typeof PATTERNS)[number]

// fabric and second colour; every fabric colour is different
const COLOURS: [string, string][] = [
  ['#76b8ec', '#ffffff'], ['#ffffff', '#ff5d8f'], ['#c81f3a', '#ffd23f'], ['#ffcf33', '#e5233f'], ['#1f8f6b', '#d8f5a8'], ['#ff8fb8', '#7a4fd0'],
  ['#22438a', '#ffc43d'], ['#fff1d6', '#e0552f'], ['#7a4fd0', '#ffd0e4'], ['#19b5b0', '#fff3c4'], ['#26262e', '#ff6fa8'], ['#ff7257', '#fff0c9'],
  ['#d8f0c0', '#2f8a45'], ['#a3154a', '#ffc7dc'], ['#b79af0', '#4b2a99'], ['#17594a', '#f7b733'], ['#ffd3e0', '#d9264a'], ['#2f6fe0', '#c8f2ff'],
  ['#ff9f2e', '#ffffff'], ['#5b1f5e', '#ff9ad0'], ['#bfe9f7', '#1f5fb8'], ['#ff4fa0', '#ffe14d'], ['#6b8f2a', '#f6f7c9'], ['#e9dcff', '#8a3fd0'],
  ['#7c1d2f', '#f2b8a0'], ['#8fe0c4', '#0f6f66'], ['#1c2a5e', '#9fd0ff'], ['#fff59a', '#1f9a8a'], ['#c93fc0', '#ffe0fa'],
]
const NECKS = ['scoop', 'square', 'v'] as const

export function outfitFor(n: number): Outfit {
  const at = (length: number) => ((n % length) + length) % length
  const [base, accent] = COLOURS[at(COLOURS.length)]
  return { pattern: PATTERNS[at(PATTERNS.length)], base, accent, neck: NECKS[at(3)], flare: at(4) % 2 === 1, sleeves: at(4) > 1 }
}

// January to December; 2026 is one colour (December is my own red)
const HAIR = ['#2f7fe6', '#ff5fa2', '#9a4be0', '#ff8a70', '#e23fc0', '#17b3a6', '#1fa35a', '#ff9a1f', '#c9782a', '#ff5a1a', '#e0b040', '#cf2233']

/** Hair ends: a colour melting into another at the very tips. Each year pairs them differently, so none repeats until 2038. */
export function hairFor(year: number, month: number): [string, string] {
  const shift = (((year - 2026) * 5) % 12 + 12) % 12
  return [HAIR[month - 1], HAIR[(month - 1 + shift) % 12]]
}

const FIRST_DAY = Date.UTC(2026, 11, 22)

export function getStyle() {
  const params = new URLSearchParams(window.location.search)
  const day = today()
  const date = new Date(day)
  const n = params.has('outfit') ? Math.floor(Number(params.get('outfit'))) || 0 : Math.round((day - FIRST_DAY) / 864e5)
  return { outfit: outfitFor(n), hair: hairFor(date.getUTCFullYear(), params.has('date') ? date.getUTCMonth() + 1 : getMonth()) }
}
