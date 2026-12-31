'use client'

// The last stage: along the walls of a castle above the clouds, at dusk.

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LEAF, PANE, ROD, Town, type Yard } from '../three/city'
import { seeded, softDot } from '../three/creatures'
import { barkTexture, foliage, leafTexture, leafTree } from '../three/flora'
import { Aurora, BRIGHT, CASTLE_FRAGMENT, CASTLE_VERTEX, castle, lantern } from '../three/fantasy'
import { ivy } from '../three/isle'
import type { Sky } from '../three/nature'
import { CloudSea } from './islands'
import type { Look } from './looks'
import { BACK, FRONT, Many, lerp, pick, smoothstep, useSmall, type Spot } from './parts'
import type { Stage } from './stages'

const STONE = ['#b4a9ae', '#a59aa2', '#c2b7ba', '#9c919b', '#b8aab4']
const BLUE = '#5a6fae'
const SHAFT = new THREE.CylinderGeometry(1, 1.04, 1, 22, 1)
const ROOF = new THREE.LatheGeometry([[1.24, 0], [0.92, 0.09], [0.62, 0.32], [0.3, 0.66], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 26)

function tower(y: Yard, r: number, foot: number, top: number) {
  y.put('brick', SHAFT, '#aea3aa', [0, (foot + top) / 2, 0], [r, top - foot, r], [0, 0, 0], 0, a => lerp(0.55, 1, smoothstep(a, foot, foot + 7)))
  y.put('trim', SHAFT, '#cfc4ca', [0, top, 0], [r * 1.2, 0.4, r * 1.2])
  for (let i = 0; i < 12; i++) y.box('trim', '#c2b7ba', Math.cos(i * 0.5236) * r * 1.1, top + 0.42, Math.sin(i * 0.5236) * r * 1.1, r * 0.28, 0.5, r * 0.28)
  y.put('trim', ROOF, BLUE, [0, top + 0.5, 0], [r, r * 2.6, r])
  y.put('trim', ROD, '#ffd15c', [0, top + 0.5 + r * 2.7, 0], [0.03, 0.9, 0.03])
  y.put('trim', LEAF, '#ffd15c', [0, top + 0.6 + r * 2.6, 0], [0.09, 0.09, 0.09])
  for (let h = top - 1.6, i = 0; h > foot + 3; h -= 2.3, i++) y.put('glass', PANE, '#ffffff', [(i % 2 ? 0.3 : -0.25) * r, h, r * 1.01], [0.34, 0.8, 1], [0, 0, 0], 1.4)
}

export function Walls({ stage, look, sky }: { stage: Stage; look: Look; sky: Sky }) {
  const small = useSmall()
  const night = useRef(0.8)
  const plan = useMemo(() => {
    const rand = seeded(37)
    const land = stage.solids.filter(s => s.kind === 'land')
    const lamps: { x: number; y: number }[] = [], vines: Spot[] = [], trees: Spot[] = []
    land.forEach((s, i) => {
      if (s.w > 5) for (let x = s.x + 2; x < s.x + s.w - 1; x += 6.4) if (Math.abs(x - stage.end - 3.4) > 2.4) lamps.push({ x, y: s.y })
      for (let k = 0; k < s.w * (small ? 3 : 6); k++) { // ivy over the edge
        const x = s.x + 0.1 + rand() * (s.w - 0.2)
        const n = 2 + Math.floor(rand() ** 2 * 11 * (0.4 + 0.6 * Math.abs(Math.sin(x * 0.6 + i))))
        for (let j = 0; j < n; j++) vines.push({ x: x + (rand() - 0.5) * 0.12, y: s.y - 0.12 - j * 0.16, z: FRONT + 0.08, s: 0.1 * (1 - j / (n + 4)) + 0.02, turn: rand() * 6, c: rand() < 0.1 ? pick(look.leaves, rand()) : pick(['#5f8f3c', '#79a84a', '#4b7a34'], rand()) })
      }
      for (let x = s.x - 2; x < s.x + s.w; x += 3 + rand() * 4) if (Math.abs(x - stage.end - 3.4) > 4) trees.push({ x, y: s.y - 2.6 - rand() * 1.4, z: BACK - 2.4 - rand() * 2, s: 1.15 + rand() * 0.5, turn: rand() * 6, c: pick(look.leaves, rand()) })
    })
    return { land, lamps, vines, trees }
  }, [stage, look, small])
  const build = useCallback((yard: (x: number) => Yard) => {
    const rand = seeded(38)
    plan.land.forEach((s, i) => {
      const mid = s.x + s.w / 2
      // the wall, course by course darker toward the clouds
      for (let x = s.x; x < s.x + s.w - 0.01;) {
        const w = Math.min(3, s.x + s.w - x)
        yard(x).stand(x + w / 2, s.y, 0, 0).put('brick', PANE, '#b3a7ae', [0, -5, FRONT], [w, 10, 1], [0, 0, 0], 0, a => lerp(0.42, 1, smoothstep(a, -9, -0.5)))
        x += w
      }
      for (const k of [-1, 1]) yard(s.x).stand(k < 0 ? s.x : s.x + s.w, s.y, 0, 0).put('brick', PANE, '#9c9098', [0, -5, (FRONT + BACK) / 2], [FRONT - BACK, 10, 1], [0, (k * Math.PI) / 2, 0], 0, a => lerp(0.42, 1, smoothstep(a, -9, -0.5)))
      const n = Math.max(2, Math.round(s.w / 0.86))
      for (let k = 0; k < n; k++) for (let j = 0; j < 5; j++) { const x = s.x + ((k + 0.5) * s.w) / n; yard(x).stand(0, 0, 0, 0).box('trim', pick(STONE, rand()), x, s.y - 0.06, BACK + ((j + 0.5) * (FRONT - BACK)) / 5, s.w / n - 0.03, 0.12, (FRONT - BACK) / 5 - 0.03) }
      yard(s.x).stand(0, 0, 0, 0)
      for (let k = 0; k < n; k++) { // battlements at the back, a ledge in front
        const x = s.x + ((k + 0.5) * s.w) / n
        const y = yard(x).stand(0, 0, 0, 0)
        y.box('trim', pick(STONE, rand()), x, s.y + 0.3, BACK, s.w / n, 0.6, 0.4)
        if (k % 2 === 0) { y.box('trim', pick(STONE, rand()), x, s.y + 0.9, BACK, s.w / n - 0.04, 0.62, 0.44); y.box('trim', '#cfc4ca', x, s.y + 1.24, BACK, s.w / n + 0.04, 0.08, 0.52) }
        y.box('trim', '#cfc4ca', x, s.y - 0.16, FRONT + 0.06, s.w / n, 0.2, 0.2)
      }
      if (s.w > 6) for (let x = s.x + 2.4; x < s.x + s.w - 1.6; x += 5.2) { // banners
        const y = yard(x).stand(0, 0, 0, 0)
        const c = pick(['#b03a5b', BLUE, '#7a55b8'], rand())
        y.box('trim', c, x, s.y - 1.7, FRONT + 0.14, 1, 2.5, 0.03)
        y.box('trim', '#ffd15c', x, s.y - 0.5, FRONT + 0.16, 1.16, 0.08, 0.08)
        y.box('trim', '#ffd15c', x, s.y - 1.6, FRONT + 0.165, 0.36, 0.36, 0.02, [0, 0, Math.PI / 4])
      }
      if (i % 2 === 0 || s.w > 9) tower(yard(s.x).stand(s.x + 0.6, s.y, BACK - 1.5, 0), 1.35, -11, 4 + (i % 3) * 1.3)
      if (s.w > 12) tower(yard(mid).stand(s.x + s.w - 1, s.y, BACK - 2, 0), 1.6, -11, 5.4)
    })
    for (const l of plan.lamps) lantern(yard(l.x).stand(l.x, l.y, -1.75, 0))
  }, [plan])
  const made = useMemo(() => ({
    keep: castle(), mat: new THREE.ShaderMaterial({ vertexShader: CASTLE_VERTEX, fragmentShader: CASTLE_FRAGMENT, side: THREE.DoubleSide, uniforms: { low: { value: new THREE.Color(look.haze) }, night: { value: 0.42 }, haze: { value: 0.3 } } }),
    vine: ivy(), green: new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }),
    oak: leafTree(small ? 160 : 320, 31, 1.12, true), leaves: foliage(leafTexture(), BRIGHT), bark: new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#7a6470', roughness: 1 }),
    halo: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(plan.lamps.flatMap(l => [l.x + 0.46, l.y + 1.71, -1.75]), 3)),
  }), [look, small, plan])
  useEffect(() => () => { made.leaves.map?.dispose(); made.bark.map?.dispose(); [made.keep, made.mat, made.vine, made.green, made.oak.leaves, made.oak.wood, made.leaves, made.bark, made.halo].forEach(x => x.dispose()) }, [made])
  const keep = useRef<THREE.Group>(null)
  useFrame(({ camera }) => {
    if (!keep.current) return
    const on = Math.min(1, Math.max(0, camera.position.x / stage.end)) // nearer all the time
    keep.current.position.set(camera.position.x + lerp(15, 7, on), camera.position.y - lerp(9, 11, on), -62)
    keep.current.scale.setScalar(lerp(0.85, 1.25, on))
  })
  return (
    <>
      <Aurora night={night} />
      <group ref={keep}><mesh geometry={made.keep} material={made.mat} frustumCulled={false} /></group>
      <CloudSea />
      <Town build={build} sky={sky} dusk={0.95} />
      <Many geo={made.vine} mat={made.green} spots={plan.vines} />
      <Many geo={made.oak.leaves} mat={made.leaves} spots={plan.trees} /><Many geo={made.oak.wood} mat={made.bark} spots={plan.trees} />
      <points geometry={made.halo} frustumCulled={false} renderOrder={3}><pointsMaterial map={softDot()} color="#ffb35c" size={2.2} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></points>
    </>
  )
}
