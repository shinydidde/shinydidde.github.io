'use client'

// The city stage: roof terraces above the same houses as in the city world, at dusk.

import { useCallback, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FLOOR, GROUND, LEAF, POT, Skyline, Town, cafe, flowers, house, tube, type Yard } from '../three/city'
import { seeded, softDot } from '../three/creatures'
import { barkTexture, foliage, leafTexture, leafTree, natural } from '../three/flora'
import type { Sky } from '../three/nature'
import { BACK, FRONT, Many, pick, useSmall, type Spot } from './parts'
import type { Stage } from './stages'

const WOOD = ['#b98a5e', '#a97b52', '#c2966a', '#9f7450', '#b48660']
const LINEN = ['#ffffff', '#f7a8c8', '#8fc7e8', '#f4e2b8', '#b9a2e8', '#9ed6b4']

function planter(y: Yard, rand: () => number, x: number, h: number, z: number) {
  y.put('trim', POT, pick(['#a8684a', '#3d4a52', '#d9cbb4'], rand()), [x, h + 0.24, z], [0.27, 0.48, 0.27])
  for (let i = 0; i < 9; i++) y.put('trim', LEAF, pick(['#3f7038', '#558a42', '#6fa04e'], rand()), [x + (rand() - 0.5) * 0.42, h + 0.62 + rand() * 0.62, z + (rand() - 0.5) * 0.36], [0.2, 0.17, 0.2])
}
function laundry(y: Yard, rand: () => number, x: number, h: number) {
  for (const s of [-1.5, 1.5]) y.box('trim', '#5c5347', x + s, h + 0.95, -1.9, 0.07, 1.9, 0.07)
  tube(y, '#e8e4da', [x - 1.5, h + 1.8, -1.9], [x + 1.5, h + 1.8, -1.9], 0.01)
  for (let i = 0, at = x - 1.3; at < x + 1; i++) {
    const w = 0.36 + rand() * 0.4
    y.box('trim', LINEN[Math.floor(rand() * LINEN.length)], at + w / 2, h + 1.8 - 0.42, -1.9, w, 0.84 - rand() * 0.3, 0.02, [0.05, 0, 0])
    at += w + 0.08
  }
}

export function Rooftops({ stage, sky }: { stage: Stage; sky: Sky }) {
  const small = useSmall()
  const night = useRef(0.75)
  const bulbs = useMemo(() => [] as number[], [])
  const build = useCallback((yard: (x: number) => Yard) => {
    const rand = seeded(12)
    bulbs.length = 0
    const land = stage.solids.filter(s => s.kind === 'land')
    const under = (x: number) => land.reduce((a, s) => (Math.abs(s.x + s.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? s : a)).y
    for (const s of land) {
      const n = Math.max(1, Math.round(s.w / 5.6))
      const h = GROUND + 3 * FLOOR + 0.28
      for (let i = 0; i < n; i++) {
        const w = s.w / n
        house(yard(s.x + (i + 0.5) * w).stand(s.x + (i + 0.5) * w, s.y - h - 0.02, FRONT, 0), rand, { w, floors: 3, flat: true, deck: true, bare: [...(i ? [] : [-1]), ...(i < n - 1 ? [] : [1])], word: -1, snow: false })
      }
      // decking, a low wall with flowers, lights along it
      const planks = Math.round(s.w / 0.3)
      for (let i = 0; i < planks; i++) { const x = s.x + ((i + 0.5) * s.w) / planks; yard(x).stand(0, 0, 0, 0).box('trim', pick(WOOD, rand()), x, s.y - 0.035, (FRONT + BACK) / 2, s.w / planks - 0.025, 0.07, FRONT - BACK) }
      for (let x = s.x; x < s.x + s.w - 0.2; x += 3) {
        const w = Math.min(3, s.x + s.w - x)
        const y = yard(x).stand(0, 0, 0, 0)
        y.box('brick', '#b0654a', x + w / 2, s.y + 0.3, BACK, w, 0.62, 0.24)
        y.box('trim', '#e7dcc8', x + w / 2, s.y + 0.64, BACK, w, 0.08, 0.36)
        if (w > 1.4 && rand() < 0.75) flowers(y, rand, x + w / 2, s.y + 0.77, BACK + 0.02, w * 0.62)
        y.box('trim', '#2b2f36', x + 0.05, s.y + 1.4, BACK, 0.05, 1.6, 0.05)
        if (w === 3) for (let k = 0; k < 9; k++) {
          const at = (t: number) => [x + 0.05 + t * 3, s.y + 2.18 - Math.sin(t * Math.PI) * 0.34, BACK]
          tube(y, '#2a2a2e', at(k / 9), at((k + 1) / 9), 0.007)
          const p = at((k + 0.5) / 9)
          y.put('glass', LEAF, '#ffffff', [p[0], p[1] - 0.06, p[2]], [0.05, 0.065, 0.05], [0, 0, 0], 1.8)
          bulbs.push(p[0], p[1] - 0.06, p[2])
        }
      }
      // life on the terrace, behind the way
      for (let x = s.x + 1.3; x < s.x + s.w - 1; x += 2.4 + rand() * 1.4) {
        const y = yard(x).stand(0, 0, 0, 0)
        const r = rand()
        if (r < 0.42) planter(y, rand, x, s.y, -1.95)
        else if (r < 0.62 && x + 2 < s.x + s.w) { laundry(y, rand, x + 0.6, s.y); x += 1.8 }
        else if (r < 0.8) cafe(yard(x).stand(x, s.y, -1.75, 0), pick(['#d91f3c', '#2a8f86', '#8a5fd0', '#d8588f'], rand()))
        else { // a chimney
          y.box('brick', '#9a5644', x, s.y + 0.8, -2, 0.7, 1.6, 0.6)
          for (const k of [-0.18, 0.18]) y.put('trim', POT, '#a8684a', [x + k, s.y + 1.75, -2], [0.12, 0.34, 0.12], [Math.PI, 0, 0])
        }
      }
    }
    // across the street, and the street behind it
    for (const [z, plain, low, high] of [[-13, small, 4, 6], [-27, true, 6, 9]] as [number, boolean, number, number][]) for (let x = -34; x < stage.end + 46;) {
      const w = 5 + rand() * 2.6 + (z < -20 ? 3 : 0)
      const floors = low + Math.floor(rand() * (high - low + 1))
      house(yard(x + w / 2).stand(x + w / 2, under(x) - 15.4, z, 0), rand, { w, floors, plain, word: -1, snow: false })
      x += w + (rand() < 0.16 ? 3.4 : 0.02)
    }
  }, [stage, small, bulbs])

  const trees = useMemo(() => {
    const rand = seeded(3)
    const land = stage.solids.filter(s => s.kind === 'land')
    const spots: Spot[] = []
    for (let x = -20; x < stage.end + 34; x += 4 + rand() * 4) {
      const y = land.reduce((a, s) => (Math.abs(s.x + s.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? s : a)).y
      spots.push({ x, y: y - 6.4 - rand() * 1.2, z: -7.2 - rand() * 1.6, s: 1.35 + rand() * 0.3, turn: rand() * 6, c: natural(pick(['#5f9a3c', '#d58aa5', '#76a845', '#b07ab8'], rand()), 0.3) })
    }
    const oak = leafTree(small ? 150 : 320, 31, 1.12, true)
    return { spots, oak, leaves: foliage(leafTexture()), bark: new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#6d5140', roughness: 1 }) }
  }, [stage, small])
  useEffect(() => () => { trees.oak.leaves.dispose(); trees.oak.wood.dispose(); trees.leaves.map?.dispose(); trees.leaves.dispose(); trees.bark.map?.dispose(); trees.bark.dispose() }, [trees])
  const halo = useRef<THREE.BufferGeometry>(null)
  useEffect(() => { halo.current?.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3)) }, [bulbs, build])
  return (
    <>
      <Skyline night={night} />
      <Town build={build} sky={sky} dusk={0.9} />
      <Many geo={trees.oak.leaves} mat={trees.leaves} spots={trees.spots} /><Many geo={trees.oak.wood} mat={trees.bark} spots={trees.spots} />
      <points frustumCulled={false} renderOrder={3}><bufferGeometry ref={halo} /><pointsMaterial map={softDot()} color="#ffb35c" size={0.5} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></points>
    </>
  )
}
