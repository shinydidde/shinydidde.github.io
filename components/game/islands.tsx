'use client'

// Islands above the clouds: blossom trees, hanging green and waterfalls.

import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { seeded, softDot } from '../three/creatures'
import { barkTexture, bush, foliage, groundTexture, leafTexture, leafTree, natural } from '../three/flora'
import { fallSheet, fallWater, island, ivy } from '../three/isle'
import { cloudTexture } from '../three/nature'
import type { Look } from './looks'
import { BACK, FRONT, Many, lit, pick, useSmall, type Spot } from './parts'
import type { Stage } from './stages'

export const MID = (FRONT + BACK) / 2
export const DEEP = 2.3
export function Islands({ stage, look }: { stage: Stage; look: Look }) {
  const small = useSmall()
  const made = useMemo(() => {
    const rand = seeded(9)
    const land = stage.solids.filter(s => s.kind === 'land')
    const trees: Spot[] = [], bushes: Spot[] = [], vines: Spot[] = []
    const falls: { x: number; y: number; z: number; w: number; h: number }[] = []
    const clear = (x: number, z: number) => z < -5 || Math.abs(x - stage.end - 3) > 3.6 // the sign at the end stays in view
    const add = (x: number, y: number, z: number, w: number, k: number, big = 1) => {
      for (let i = 0; i < k; i++) {
        const at = { x: x + (0.16 + rand() * 0.68) * w, y: y - 0.05, z: z - 1.35 - rand() * 0.5, s: (0.5 + rand() * 0.4) * big, turn: rand() * 6, c: natural(pick(look.leaves, rand()), 0.1) }
        if (clear(at.x, at.z)) trees.push(at)
      }
      for (let i = 0; i < w * 0.45; i++) { const bx = x + (0.12 + rand() * 0.76) * w; if (clear(bx, z)) bushes.push({ x: bx, y: y - 0.06, z: z - 1.2 - rand() * 0.8, s: 0.35 + rand() * 0.4, turn: rand() * 6, c: natural(pick(look.grass, rand()), 0.3) }) }
      // green hanging over the edge
      for (let i = 0; i < w * 5; i++) {
        const a = rand() * Math.PI // the side toward the visitor
        const [vx, vz] = [x + w / 2 + Math.cos(a) * (w / 2) * 0.98, z - MID + MID + Math.sin(a) * DEEP * 0.98 + MID * (z ? 0 : 1)]
        const n = 2 + Math.floor(rand() * 6)
        for (let j = 0; j < n; j++) vines.push({ x: vx + (rand() - 0.5) * 0.1, y: y - 0.03 - j * 0.15, z: vz + 0.03, s: 0.09 * (1 - j / (n + 4)) + 0.02, turn: rand() * 6, c: pick(['#5f8f3c', '#79a84a', '#4b7a34', '#8fbf5a'], rand()) })
      }
    }
    land.forEach((s, i) => {
      add(s.x, s.y, 0, s.w, s.w > 5 ? Math.round(s.w / 3.6) : 0)
      if (s.w > 3.8 && i % 2) falls.push({ x: s.x + s.w * 0.28, y: s.y + 0.02, z: MID + DEEP * 0.93, w: 0.95, h: 9 })
    })
    const far: { x: number; y: number; z: number; w: number; g: THREE.BufferGeometry }[] = []
    for (let x = -34, i = 0; x < stage.end + 54; x += 7 + rand() * 8, i++) {
      const near = land.reduce((a, s) => (Math.abs(s.x + s.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? s : a))
      const z = -13 - rand() * 40
      const [w, y] = [5 + rand() * 6 - z * 0.18, near.y - 5 + rand() * 9 - z * 0.05]
      far.push({ x, y, z, w, g: island(w, 60 + i, look.earth, look.grass[1], DEEP, MID) })
      add(x, y, z + MID, w, 2 + Math.floor(w / 3), 1.15)
      if (rand() < 0.65) falls.push({ x: x + w * (0.3 + rand() * 0.4), y, z: z + MID + DEEP * 0.95, w: 0.9 + rand() * 1.1, h: 10 + rand() * 6 })
    }
    const [oak, birch] = [leafTree(small ? 170 : 380, 31, 1.12, true), leafTree(small ? 150 : 320, 58, 0.78, true)]
    const map = groundTexture()
    const time = { value: 0 }
    return {
      isles: land.map((s, i) => ({ s, g: island(s.w, 30 + i, look.earth, look.grass[1], DEEP, MID) })), far, trees, bushes, vines, falls, oak, birch, bush: bush(small ? 40 : 70), time, map,
      vine: ivy(), mat: lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95 })),
      leaves: foliage(leafTexture()), bark: new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#7d6250', roughness: 1 }), green: lit(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide })),
      water: fallWater(time),
      // over the edge, then straight down
      sheet: fallSheet(),
    }
  }, [stage, look, small])
  useEffect(() => () => {
    ;[...made.isles, ...made.far].forEach(i => i.g.dispose())
    made.map.dispose(); made.leaves.map?.dispose(); made.bark.map?.dispose()
    ;[made.oak.leaves, made.oak.wood, made.birch.leaves, made.birch.wood, made.bush, made.vine, made.mat, made.leaves, made.bark, made.green, made.water, made.sheet].forEach(x => x.dispose())
  }, [made])
  useFrame(({ clock }) => { made.time.value = clock.elapsedTime })
  const [a, b] = useMemo(() => [made.trees.filter((_, i) => i % 2), made.trees.filter((_, i) => !(i % 2))], [made])
  return (
    <>
      {made.isles.map(({ s, g }) => <mesh key={s.x} geometry={g} material={made.mat} position={[s.x + s.w / 2, s.y, 0]} castShadow receiveShadow />)}
      {made.far.map(f => <mesh key={f.x} geometry={f.g} material={made.mat} position={[f.x + f.w / 2, f.y, f.z]} />)}
      <Many geo={made.oak.leaves} mat={made.leaves} spots={a} shadow /><Many geo={made.oak.wood} mat={made.bark} spots={a} shadow />
      <Many geo={made.birch.leaves} mat={made.leaves} spots={b} shadow /><Many geo={made.birch.wood} mat={made.bark} spots={b} shadow />
      <Many geo={made.bush} mat={made.leaves} spots={made.bushes} shadow />
      <Many geo={made.vine} mat={made.green} spots={made.vines} />
      {made.falls.map((f, i) => (
        <group key={i} position={[f.x, f.y, f.z]}>
          <mesh geometry={made.sheet} material={made.water} scale={[f.w, f.h, 1]} renderOrder={1} />
          <sprite position={[0, -f.h * 0.78, 0.5]} scale={[f.w * 4.2, f.w * 2.4, 1]} renderOrder={2}><spriteMaterial map={softDot()} transparent opacity={0.4} depthWrite={false} fog={false} /></sprite>
        </group>
      ))}
      <CloudSea />
    </>
  )
}

/** Clouds far below, sheet behind sheet, moving past at their own pace. */
export function CloudSea() {
  const mats = useMemo(() => [4, 19, 33].map(s => new THREE.MeshBasicMaterial({ map: cloudTexture(s), transparent: true, depthWrite: false, fog: false, opacity: 0.94, color: '#fff3f0' })), [])
  useEffect(() => () => mats.forEach(m => { m.map?.dispose(); m.dispose() }), [mats])
  const rows = useMemo(() => {
    const r = seeded(17)
    return [[-75, -13, 46], [-52, -11.5, 34], [-34, -10.5, 26], [-20, -10, 20], [-8, -10, 15]].flatMap(([z, y, w], k) => Array.from({ length: 9 }, (_, i) => ({ z: z - r() * 4, y: y + r() * 2.4, w: w * (0.8 + r() * 0.5), at: (i / 9) * w * 6.3 + r() * 4, wide: w * 6.3, k, flip: r() < 0.5 })))
  }, [])
  const refs = useMemo(() => [] as (THREE.Mesh | null)[], [])
  useFrame(({ camera, clock }) => rows.forEach((c, i) => {
    const m = refs[i]
    if (!m) return
    const x = c.at + clock.elapsedTime * (0.3 + c.k * 0.08) - camera.position.x
    m.position.set(camera.position.x + ((((x + c.wide / 2) % c.wide) + c.wide) % c.wide) - c.wide / 2, camera.position.y * 0.55 + c.y, c.z)
  }))
  return <>{rows.map((c, i) => <mesh key={i} ref={m => { refs[i] = m }} material={mats[i % 3]} scale={[c.flip ? -c.w : c.w, c.w * 0.42, 1]} renderOrder={-1}><planeGeometry /></mesh>)}</>
}
