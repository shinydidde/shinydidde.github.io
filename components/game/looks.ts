// The light and colours of each stage. Kept apart from Scene.tsx so the page can use them without loading 3D.

import type { StageId } from './stages'

export type Look = { top: string; low: string; sun: string; sunI: number; fill: string; fillI: number; under: string; night: number; fog: [number, number]; leaves: string[]; grass: string[]; earth: string; path: string; hills: string }
export const LOOKS: Record<StageId, Look> = {
  forest: { top: '#5fb9e8', low: '#e4f5e8', sun: '#fff0cf', sunI: 3.3, fill: '#d6eeff', fillI: 1.5, under: '#8c8f66', night: 0, fog: [26, 95], leaves: ['#5f9a3c', '#4c8a3a', '#d58aa5', '#76a845'], grass: ['#76b04a', '#5f9a40', '#8bbb55'], earth: '#7a5a3c', path: '#b0895a', hills: '#6f9a50' },
  maredumilli: { top: '#8fbccd', low: '#dfeae4', sun: '#fff4dc', sunI: 2.8, fill: '#d6e8ea', fillI: 1.6, under: '#7f8f60', night: 0, fog: [18, 70], leaves: ['#4c8a3a', '#5f9a3c', '#3f7a38', '#76a845'], grass: ['#6fa544', '#86b34c', '#5b9340'], earth: '#6e4a34', path: '#77787c', hills: '#4f8443' },
  city: { top: '#0d1438', low: '#5a3f7c', sun: '#b9c4ff', sunI: 1.5, fill: '#8f8ad8', fillI: 1.5, under: '#6a4a5c', night: 0.8, fog: [30, 120], leaves: ['#4c8a3a'], grass: ['#5f9a40'], earth: '#4a4660', path: '#8a88a0', hills: '#23264a' },
  sky: { top: '#3a2f86', low: '#f3a6c8', sun: '#ffd9ec', sunI: 2.6, fill: '#c3b6ff', fillI: 1.7, under: '#7a6aa8', night: 0.15, fog: [40, 150], leaves: ['#e58ac0', '#8f7be8', '#4fc3c0', '#f2a7c9'], grass: ['#4fb59a', '#58c2a0', '#6fcfa8'], earth: '#6d5a86', path: '#c9b6e6', hills: '#7a68b8' },
}
export const skyOf = (id: StageId) => `linear-gradient(${LOOKS[id].top}, ${LOOKS[id].low} ${id === 'city' ? 82 : 66}%)`
