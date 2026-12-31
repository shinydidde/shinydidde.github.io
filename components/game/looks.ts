// The light and colours of each stage. Kept apart from Scene.tsx so the page can use them without loading 3D.

import type { StageId } from './stages'

export type Look = { top: string; low: string; sun: string; sunI: number; fill: string; fillI: number; under: string; night: number; fog: [number, number]; leaves: string[]; grass: string[]; earth: string; path: string; hills: string; haze?: string; tall?: 'fir' | 'bamboo' | 'palm'; snow?: boolean; rise?: number; mix?: number }
export const LOOKS: Record<StageId, Look> = {
  forest: { top: '#5fb9e8', low: '#e4f5e8', sun: '#fff0cf', sunI: 3.3, fill: '#d6eeff', fillI: 1.5, under: '#8c8f66', night: 0, fog: [26, 95], leaves: ['#5f9a3c', '#4c8a3a', '#d58aa5', '#76a845'], grass: ['#76b04a', '#5f9a40', '#8bbb55'], earth: '#7a5a3c', path: '#b0895a', hills: '#6f9a50' },
  river: { top: '#4fa6dc', low: '#fbeccb', sun: '#fff0cf', sunI: 3.3, fill: '#dcefff', fillI: 1.5, under: '#93906a', night: 0, fog: [30, 120], leaves: ['#6aa03e', '#4f8f3c', '#83b04a'], grass: ['#7db24a', '#699f40', '#93bd55'], earth: '#8a6440', path: '#c49a66', hills: '#6f9f55', tall: 'palm', rise: 0.35, mix: 0.45 },
  autumn: { top: '#6fa3cf', low: '#fde3bd', sun: '#ffdca6', sunI: 3.2, fill: '#e6e6f2', fillI: 1.4, under: '#96795a', night: 0, fog: [24, 95], leaves: ['#e0892f', '#c9552b', '#e8b23c', '#a8442e', '#d8a13a'], grass: ['#b5a24a', '#a08a3e', '#c7b05c'], earth: '#6f4a32', path: '#a87a4c', hills: '#b58a4a', mix: 0.72 },
  snow: { top: '#5f96cf', low: '#eaf3fb', sun: '#fff2e0', sunI: 2.7, fill: '#dbe8fb', fillI: 1.9, under: '#b9c6d8', night: 0, fog: [26, 90], leaves: ['#dfe9f2'], grass: ['#e6eef4', '#d5e2ec', '#f3f8fb'], earth: '#6d6a72', path: '#f4f8fc', hills: '#e9f1f8', snow: true, mix: 0.06 },
  fireflies: { top: '#132552', low: '#4f86a0', sun: '#c4dbff', sunI: 2.5, fill: '#8fb2e6', fillI: 2.1, under: '#4a705c', night: 0.9, fog: [18, 74], leaves: ['#4f8a5a', '#3f7a58', '#6a9a5a', '#7a6ab0'], grass: ['#5f9a58', '#4b8450', '#74a860'], earth: '#4a3d38', path: '#8a7a68', hills: '#3f6a58', haze: '#2d5268' },
  castle: { top: '#2c2a6a', low: '#f0a3b8', sun: '#ffd0c0', sunI: 2, fill: '#b3a3ea', fillI: 1.5, under: '#8c6a80', night: 0.62, fog: [34, 130], leaves: ['#f3b6d2', '#d9b8f0', '#fbdce8', '#c7a3e6'], grass: ['#6fa060', '#5c8f58'], earth: '#8d8088', path: '#b9aeb0', hills: '#6a5a90', haze: '#a77fae' },
  maredumilli: { tall: 'bamboo', mix: 0.62, top: '#8fbccd', low: '#dfeae4', sun: '#fff4dc', sunI: 2.8, fill: '#d6e8ea', fillI: 1.6, under: '#7f8f60', night: 0, fog: [18, 70], leaves: ['#4c8a3a', '#5f9a3c', '#3f7a38', '#76a845'], grass: ['#6fa544', '#86b34c', '#5b9340'], earth: '#6e4a34', path: '#77787c', hills: '#4f8443' },
  city: { top: '#2d3070', low: '#f3a184', sun: '#ffc9a0', sunI: 2.1, fill: '#a99be6', fillI: 1.5, under: '#8a5f62', night: 0.6, fog: [34, 120], leaves: ['#4c8a3a'], grass: ['#5f9a40'], earth: '#8a5a48', path: '#b98a5e', hills: '#4a4274', haze: '#83648f' },
  sky: { top: '#4a93d6', low: '#ffe0d2', sun: '#fff0d4', sunI: 3.2, fill: '#d8eaff', fillI: 1.6, under: '#b79a94', night: 0, fog: [45, 165], leaves: ['#f0a3c2', '#f7c3d6', '#6fa548', '#e98fb4'], grass: ['#76b04a', '#5f9a40', '#8bbb55'], earth: '#8a705a', path: '#c9b08a', hills: '#7fa86a' },
  carpet: { top: '#10133f', low: '#c0607f', sun: '#c3cbff', sunI: 1.7, fill: '#8f86e0', fillI: 1.45, under: '#a8604e', night: 0.95, fog: [17, 74], leaves: ['#4f8f4a'], grass: ['#5f9a40'], earth: '#c99a6c', path: '#e0b98a', hills: '#8a5a6a', haze: '#6b3f78' },
}
export const skyOf = (id: StageId) => `linear-gradient(${LOOKS[id].top}, ${LOOKS[id].low} ${LOOKS[id].night > 0.5 ? 78 : 66}%)`

export const MAP_SKY = 'linear-gradient(#4a93d6, #a9d3f2 48%, #ffe3d6 92%)'
