// The worlds a visitor can walk through. The way, the signs and the words stay
// the same; the land, the plants and the weather change. Preview with ?world=maredumilli

import { useSyncExternalStore } from 'react'
import type { Theme } from './months'

export type WorldId = 'forest' | 'maredumilli' | 'city' | 'fantasy'
export const WORLDS: { id: WorldId; name: string; about: string }[] = [
  { id: 'forest', name: 'Forest', about: 'Changes with your season' },
  { id: 'maredumilli', name: 'Maredumilli', about: 'Misty hills and a stream' },
  { id: 'city', name: 'City', about: 'Shops, trees and evening lights' },
  { id: 'fantasy', name: 'Fantasy', about: 'Floating islands and a castle' },
]

const KEY = 'world'
const known = (id: string | null): id is WorldId => WORLDS.some(w => w.id === id)

export function getWorld(): WorldId {
  const asked = new URLSearchParams(window.location.search).get(KEY)
  if (known(asked)) return asked
  try { const kept = localStorage.getItem(KEY); if (known(kept)) return kept } catch {}
  return 'forest'
}
export function chooseWorld(id: WorldId) {
  try { localStorage.setItem(KEY, id) } catch {}
  // a world asked for in the address gives way to the one chosen
  const url = new URL(window.location.href)
  if (url.searchParams.has(KEY)) { url.searchParams.set(KEY, id); history.replaceState(null, '', url) }
  window.dispatchEvent(new Event('worldchange'))
}
const listen = (tell: () => void) => { window.addEventListener('worldchange', tell); return () => window.removeEventListener('worldchange', tell) }
export const useWorld = () => useSyncExternalStore<WorldId | null>(listen, getWorld, () => null)

const LEAVES = ['#5f9a3c', '#4c8a3a', '#76a845', '#3f7a38', '#8aad4a']
/** The Eastern Ghats after the rains, from the owner's own clips: tar road, thick forest, green all the way. */
export const MAREDUMILLI: Theme = {
  ground: ['#7cab4e', '#639443', '#78a64c', '#88a850', '#98a852', '#5f8a4e'], path: '#6d6e72',
  pines: LEAVES, trees: LEAVES, lateTrees: [...LEAVES, '#a3a94c'],
  grass: ['#6fa544', '#86b34c', '#5b9340'], lateGrass: ['#8dab4c', '#9cae52'], grassAmount: 1.2,
  flowers: ['#ffffff', '#f4d35e', '#c9a5e8'], flowerAmount: 0.45, sky: ['#cfe0e2', 0.42], weather: null,
}

const PETALS = ['#f3b6d2', '#d9b8f0', '#fbdce8', '#c7a3e6']
/** An enchanted valley: always in blossom, whatever the month. */
export const FANTASY: Theme = {
  ground: ['#7fb56a', '#6a9e62', '#7db072', '#86ac74', '#93a873', '#5f8f6b'], path: '#a79f98',
  pines: ['#4f8f7c', '#5b9a86', '#447f70'], trees: ['#f3b6d2', '#d9b8f0', '#8fbf72', '#fbdce8'], lateTrees: PETALS,
  grass: ['#6fae5c', '#86bd6c', '#5c9c5a'], lateGrass: ['#83ad72', '#8aa878'], grassAmount: 1.05,
  flowers: ['#ffffff', '#c9a5f2', '#8fb8f7', '#f79ac4', '#fbe08a'], flowerAmount: 1.7, sky: ['#c3b0f2', 0.36], weather: 'petals', drift: ['#fbdce8', '#e6c9f5', '#ffffff'],
}
