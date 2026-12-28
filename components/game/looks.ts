// The light and colours of each stage. Kept apart from Scene.tsx so the page can use them without loading 3D.

import type { StageId } from './stages'

export type Look = { top: string; low: string; sun: string; sunI: number; fill: string; fillI: number; under: string; night: number; fog: [number, number]; leaves: string[]; grass: string[]; earth: string; path: string; hills: string; haze?: string }
export const LOOKS: Record<StageId, Look> = {
  forest: { top: '#5fb9e8', low: '#e4f5e8', sun: '#fff0cf', sunI: 3.3, fill: '#d6eeff', fillI: 1.5, under: '#8c8f66', night: 0, fog: [26, 95], leaves: ['#5f9a3c', '#4c8a3a', '#d58aa5', '#76a845'], grass: ['#76b04a', '#5f9a40', '#8bbb55'], earth: '#7a5a3c', path: '#b0895a', hills: '#6f9a50' },
  maredumilli: { top: '#8fbccd', low: '#dfeae4', sun: '#fff4dc', sunI: 2.8, fill: '#d6e8ea', fillI: 1.6, under: '#7f8f60', night: 0, fog: [18, 70], leaves: ['#4c8a3a', '#5f9a3c', '#3f7a38', '#76a845'], grass: ['#6fa544', '#86b34c', '#5b9340'], earth: '#6e4a34', path: '#77787c', hills: '#4f8443' },
  city: { top: '#2d3070', low: '#f3a184', sun: '#ffc9a0', sunI: 2.1, fill: '#a99be6', fillI: 1.5, under: '#8a5f62', night: 0.6, fog: [34, 120], leaves: ['#4c8a3a'], grass: ['#5f9a40'], earth: '#8a5a48', path: '#b98a5e', hills: '#4a4274', haze: '#83648f' },
  sky: { top: '#4a93d6', low: '#ffe0d2', sun: '#fff0d4', sunI: 3.2, fill: '#d8eaff', fillI: 1.6, under: '#b79a94', night: 0, fog: [45, 165], leaves: ['#f0a3c2', '#f7c3d6', '#6fa548', '#e98fb4'], grass: ['#76b04a', '#5f9a40', '#8bbb55'], earth: '#8a705a', path: '#c9b08a', hills: '#7fa86a' },
  carpet: { top: '#10133f', low: '#c0607f', sun: '#c3cbff', sunI: 1.7, fill: '#8f86e0', fillI: 1.45, under: '#a8604e', night: 0.95, fog: [17, 74], leaves: ['#4f8f4a'], grass: ['#5f9a40'], earth: '#c99a6c', path: '#e0b98a', hills: '#8a5a6a', haze: '#6b3f78' },
}
export const skyOf = (id: StageId) => `linear-gradient(${LOOKS[id].top}, ${LOOKS[id].low} ${id === 'city' || id === 'carpet' ? 78 : 66}%)`
