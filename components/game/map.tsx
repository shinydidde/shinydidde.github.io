'use client'

// The map: ten islands in the sky, a small model of a stage on each, and a rope bridge from one to
// the next. Cherry and I stand on the stage that is chosen. What isn't open yet lies in cloud.

import { useCallback, useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Dog } from '../three/animals'
import { Town, cafe, house, type Yard } from '../three/city'
import { seeded } from '../three/creatures'
import { BRIGHT, castle, lantern } from '../three/fantasy'
import { bamboo, bambooTexture, barkTexture, bush, firMaterial, firTree, firTrunk, flower, foliage, grassClump, groundTexture, leafTexture, leafTree, natural } from '../three/flora'
import { Me } from '../three/me'
import type { Sky } from '../three/nature'
import { newBody } from '../three/play'
import type { Outfit } from '../three/wardrobe'
import { dome, home, minaret, palm } from './arabia'
import { Fireflies } from './effects'
import { stone } from './foes'
import { DEEP, LAKE, LANDS, W, cobbles, frozen, allIsles, puffTexture, ribbon, spray, waterMaterial, type Isle } from './isles'
import { LOOKS } from './looks'
import { Many, clamp, lerp, lit, pick, smoothstep, type Spot } from './parts'
import { Boat } from './shelves'
import { STAGES } from './stages'

/** `open`: how many stages can be played. `was`: the map as it was last seen; from there we walk on. `tags`: the page's buttons, kept under their islands. */
export type MapState = { chosen: number; open: number; was: { at: number; open: number }; tags: MutableRefObject<(HTMLElement | null)[]>; pan: MutableRefObject<Pan> }
/** Phones scroll the map: pixels dragged since the last picture, whether a finger is down, and a stage to go to. */
export type Pan = { by: number; held: boolean; to: number | null }

const TOP = (tall: boolean) => (tall ? 74 : 76) // pixels kept free for the header, and for the words below
const BOTTOM = (tall: boolean, h: number) => (tall ? (h < 640 ? 208 : 236) : h < 480 ? 84 : 134)
/** Where there is no room for all ten islands they stay large, and the map scrolls. */
const scrolls = (tall: boolean, h: number) => tall || h < 480
const UP = new THREE.Vector3(0, 0.52, -0.78) // from one row to the next
type Place = { x: number; y: number; z: number }
/** Wide windows: two rows of five. Upright ones: five rows of two. From the bottom up, to and fro. */
function places(tall: boolean, w: number, h: number): Place[] {
  const gap = tall ? 13.6 : h < 480 ? 13 : clamp(((62 * (h - TOP(false) - BOTTOM(false, h))) / w - 9) / 0.85, 12.6, 18) // the rows use the height there is
  return STAGES.map((_, i) => {
    const across = tall ? 2 : 5
    const row = Math.floor(i / across)
    const col = row % 2 ? across - 1 - (i % across) : i % across
    const x = (col - (across - 1) / 2) * (tall ? 11 : 12.3)
    const up = row * gap + (tall ? (col ? 3.4 : 0) : Math.sin(col * 1.9 + row) * 1.1)
    return { x, y: up * 0.52, z: -up * 0.78 }
  })
}
/** The way from each island to the next: over the lawn, across the bridge, over the next lawn. */
function ways(p: Place[], isles: Isle[]) {
  const end = (i: number, side: number) => { let x = 0; while (isles[i].out(side * x, isles[i].front) < 0.93) x += 0.05; return new THREE.Vector3(p[i].x + side * x, p[i].y + isles[i].up(side * x, isles[i].front), p[i].z + isles[i].front) }
  const mid = (i: number) => new THREE.Vector3(p[i].x, p[i].y, p[i].z + isles[i].front)
  return p.slice(0, -1).map((a, i) => {
    const b = p[i + 1]
    const stacked = Math.abs(a.x - b.x) < 3
    const side = stacked ? Math.sign(a.x) : Math.sign(b.x - a.x)
    const [from, to] = [end(i, side), end(i + 1, stacked ? side : -side)]
    const bend = from.clone().lerp(to, 0.5)
    if (stacked) bend.x = Math.max(Math.abs(from.x), Math.abs(to.x)) * side + side * 1.6; else bend.y -= 1.5
    const [A, B] = [mid(i), mid(i + 1)]
    const bridge = new THREE.QuadraticBezierCurve3(from, bend, to)
    const [l1, l2, l3] = [A.distanceTo(from), bridge.getLength(), to.distanceTo(B)]
    const all = l1 + l2 + l3
    const ground = (v: THREE.Vector3, k: number) => { const [x, z] = [v.x - p[k].x, v.z - p[k].z]; v.y = p[k].y + (isles[k].near(x, z).far < 1.35 ? 0.13 : isles[k].up(x, z)); return v }
    return { bridge, long: l2, at: (k: number, v = new THREE.Vector3()) => { const d = k * all; return d < l1 ? ground(v.lerpVectors(A, from, d / l1), i) : d < l1 + l2 ? bridge.getPointAt((d - l1) / l2, v) : ground(v.lerpVectors(to, B, (d - l1 - l2) / l3), i + 1) } }
  })
}

const sky: Sky = { top: new THREE.Color('#4a93d6'), low: new THREE.Color('#d8ecf8'), night: 0 }

export function MapWorld({ chosen, open, was, tags, pan, outfit, ends }: MapState & { outfit: Outfit; ends: [string, string] }) {
  const { camera, size, viewport } = useThree()
  const tall = size.height > size.width * 1.05
  const small = size.width < 768 || size.height < 480
  const p = useMemo(() => places(tall, size.width, size.height), [tall, size.width, size.height])

  // the camera stands back until every island fits between the header and the words below
  const view = useRef({ base: new THREE.Vector3(), low: 0, high: 0, mid: 0, px: 1, at: 0, speed: 0, seen: -1 })
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera
    c.fov = 24; c.near = 5; c.far = 420
    const [top, bottom, side] = [TOP(tall), BOTTOM(tall, size.height), tall ? 6 : 14]
    const look = new THREE.Vector3(), v = new THREE.Vector3(), back = new THREE.Vector3(0, 0.52, 0.86).normalize()
    const box = p.flatMap(q => [[-W / 2, 4.6, -2], [W / 2, 4.6, -2], [-W / 2 - 0.3, -1.1, DEEP], [W / 2 + 0.3, -1.1, DEEP]].map(([x, y, z]) => new THREE.Vector3(q.x + x, q.y + y, q.z + z)))
    const mid = new THREE.Box3().setFromPoints(box).getCenter(new THREE.Vector3())
    let [near, far, shift] = [20, 400, 0]
    const free = scrolls(tall, size.height)
    for (let i = 0; i < 40; i++) {
      const d = (near + far) / 2
      look.copy(mid); look.y += shift
      c.position.copy(look).addScaledVector(back, d)
      c.lookAt(look); c.updateProjectionMatrix(); c.updateMatrixWorld()
      let [x, lo, hi] = [0, 1, -1]
      for (const b of box) { v.copy(b).project(c); x = Math.max(x, Math.abs(v.x)); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y) }
      const [roof, floor] = [1 - (2 * top) / size.height, -1 + (2 * bottom) / size.height]
      if (!free) shift += ((hi + lo) / 2 - (roof + floor) / 2) * d * Math.tan((12 * Math.PI) / 180) * 0.8
      if (x > 1 - (2 * side) / size.width - (tall ? 0.09 : 0) || (!free && hi - lo > roof - floor)) near = d; else far = d
    }
    const q = view.current
    const ups = p.map(o => o.y / 0.52)
    const [first, last] = [Math.min(...ups), Math.max(...ups)]
    q.mid = (first + last) / 2
    q.px = (0.853 * size.height) / (2 * far * Math.tan((12 * Math.PI) / 180)) // pixels for a metre up the map
    q.low = q.high = 0
    if (free) {
      const [half, tilt] = [(size.height - top - bottom) / 2 / q.px, (bottom - top) / 2 / q.px]
      c.position.copy(look.set(0, q.mid * 0.52, q.mid * -0.78)).addScaledVector(back, far).addScaledVector(c.up.clone().applyQuaternion(c.quaternion), -tilt * 0.853)
      q.low = first - q.mid + half - 7.4; q.high = last - q.mid - half + 7.6
      if (q.low > q.high) q.low = q.high = (q.low + q.high) / 2
    }
    q.base.copy(c.position)
    q.seen = -1
  }, [camera, size, p, tall])

  // the islands stay the same whatever the window; only where they are changes
  const { isles, islets } = useMemo(() => allIsles(small), [small])
  const path = useMemo(() => ways(p, isles), [p, isles])

  const made = useMemo(() => {
    const rand = seeded(64)
    const map = groundTexture(), stoneMap = cobbles()
    const spots: Record<'oak' | 'oak2' | 'fir' | 'snowy' | 'cane' | 'bush' | 'bloom' | 'grass' | 'flower' | 'rock' | 'ice', Spot[]> = { oak: [], oak2: [], fir: [], snowy: [], cane: [], bush: [], bloom: [], grass: [], flower: [], rock: [], ice: [] }
    const flies: [number, number, number][] = []
    const planks: { at: THREE.Vector3; turn: number; tip: number; i: number; k: number }[] = []
    isles.forEach((isle, i) => {
      const { id } = STAGES[i]
      const [look, land, q] = [LOOKS[id], LANDS[id], p[i]]
      const taken: [number, number, number][] = []
      /** Somewhere free on the lawn; `r` is how much room it needs, `front` how far forward it may stand. */
      const free = (r: number, front: number, edge = 0.88): [number, number] | null => {
        for (let t = 0; t < 30; t++) {
          const [x, z] = [(rand() * 2 - 1) * isle.half, front - rand() * (front + isle.deep)]
          if (isle.out(x, z) > edge || isle.near(x, z).far < 1.35 || isle.onPath(x, z) > 0.1 || taken.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + r)) continue
          taken.push([x, z, r])
          return [x, z]
        }
        return null
      }
      const plant = (list: Spot[], n: number, size: number, colors: string[], { r = 0.42, front = 0.5, mute = 0.12, edge = 0.88, sink = 0.05 } = {}) => {
        for (let k = 0; k < (small ? Math.ceil(n * 0.7) : n); k++) { const at = free(r, front, edge); if (at) list.push({ x: q.x + at[0], y: q.y + isle.up(...at) - sink, z: q.z + at[1], s: size * (0.72 + rand() * 0.56), turn: rand() * 6.28, c: natural(pick(colors, rand()), mute) }) }
      }
      const both = (n: number, size: number, colors: string[], o = {}) => { plant(spots.oak, Math.ceil(n / 2), size, colors, o); plant(spots.oak2, Math.floor(n / 2), size, colors, o) }
      if (id === 'forest') { plant(spots.fir, 9, 0.5, ['#4f9150', '#5fa05a']); both(14, 0.5, ['#7fb84a', '#95c855', '#5f9f3c', '#aed265']); plant(spots.bloom, 2, 0.42, ['#f3b6d2']); plant(spots.bush, 9, 0.34, look.grass, { r: 0.2, front: 1.2 }) }
      if (id === 'river') { taken.push([-3.4, 0.8, 0.5], [-2, -2.9, 0.5], [0.6, -2.8, 0.5], [2.6, -2.2, 0.5], [4, -0.6, 0.5], [-0.8, 1.35, 0.3]); plant(spots.oak, 4, 0.34, ['#8fc05a'], { front: -1.4 }); plant(spots.bush, 8, 0.3, look.grass, { r: 0.2, front: 1.4 }) }
      if (id === 'maredumilli') { plant(spots.cane, 11, 0.46, ['#8cc04a', '#a5cf5c'], { r: 0.36 }); both(13, 0.46, ['#5f9f3c', '#7cb545', '#4b8f38', '#93c552']); plant(spots.bush, 14, 0.36, ['#5f9f3c', '#7cb545'], { r: 0.18, front: 1.2 }); plant(spots.rock, 7, 0.2, ['#9a8674', '#7d6c60'], { r: 0.15, front: 3.6 }) }
      if (id === 'autumn') { both(21, 0.5, ['#f09a35', '#df6a2e', '#f4c548', '#c4502f', '#e8b23c'], { mute: 0 }); plant(spots.bush, 7, 0.32, ['#e0892f', '#c9552b'], { r: 0.2, front: 1.2 }) }
      if (id === 'city') { taken.push([-2.9, -1.4, 1.1], [-0.9, -1.8, 1.1], [1.1, -1.7, 1.1], [2.9, -1.2, 1.1]); for (const x of [-3.6, -1.9, 0.2, 2, 3.6]) { const z = 0.75 + Math.abs(x) * -0.08; taken.push([x, z, 0.3]); spots.oak.push({ x: q.x + x, y: q.y, z: q.z + z, s: 0.27, turn: rand() * 6, c: '#8fc05a' }) } }
      if (id === 'snow') { taken.push([LAKE.x - 1, LAKE.z, 1], [LAKE.x, LAKE.z, 1.1], [LAKE.x + 1, LAKE.z, 1]); plant(spots.snowy, 21, 0.5, ['#7aa888'], { front: 0.9, r: 0.36 }); plant(spots.rock, 5, 0.2, ['#8d9aaa'], { front: 3.6, r: 0.2 }) }
      if (id === 'fireflies') { plant(spots.fir, 12, 0.5, ['#3f8f78', '#4f9f80']); both(8, 0.46, ['#5f9a88', '#7a78c8', '#8f86d8'], { mute: 0 }); plant(spots.bush, 10, 0.32, ['#4f9a78', '#7a78c8'], { r: 0.2, front: 1.2 }); for (let k = 0; k < (small ? 40 : 80); k++) { const [x, z] = [(rand() * 2 - 1) * isle.half * 0.9, (rand() * 2 - 1) * isle.deep * 0.8]; flies.push([q.x + x, q.y + Math.max(0, isle.up(x, z)) + 0.2 + rand() * 1.8, q.z + z]) } }
      if (id === 'sky') { plant(spots.bloom, 7, 0.44, ['#f7b0d0', '#ffd0e2', '#f79fc4'], { front: 0.2, mute: 0 }); plant(spots.oak, 4, 0.4, ['#95c855'], { front: 0.2 }); plant(spots.bush, 5, 0.28, look.grass, { r: 0.2, front: 0.8 }) }
      if (id === 'carpet') plant(spots.rock, 4, 0.16, ['#c9986a'], { front: 3.8, r: 0.2 })
      if (id === 'castle') { taken.push([0, -1.2, 3.2]); plant(spots.bloom, 12, 0.4, ['#f3b6d2', '#d9b8f0', '#fbdce8'], { front: 1.2, mute: 0 }); plant(spots.bush, 7, 0.28, ['#8fb46c', '#e8a8cc'], { r: 0.2, front: 1.4 }) }
      if (id !== 'city' && id !== 'snow' && id !== 'carpet') {
        for (let k = 0; k < (small ? 190 : 520); k++) { // grass, taller by the water
          const a = rand() * 6.28, e = Math.sqrt(rand()) * 0.99
          const [x, z] = [Math.cos(a) * e * isle.rim(a) * isle.half, Math.sin(a) * e * isle.rim(a) * isle.deep]
          const wet = isle.near(x, z).far
          if (wet < 1.08 || isle.onPath(x, z) > 0.35) continue
          spots.grass.push({ x: q.x + x, y: q.y + isle.up(x, z) - 0.02, z: q.z + z, s: (wet < 1.6 ? 1.05 : 0.62) * (0.7 + rand() * 0.6), turn: rand() * 6.28, c: natural(pick(land.grass, rand()), 0.1) })
        }
        for (let k = 0; k < 110; k++) { const a = rand() * 6.28, e = 0.975 + rand() * 0.02; const [x, z] = [Math.cos(a) * e * isle.rim(a) * isle.half, Math.sin(a) * e * isle.rim(a) * isle.deep]; if (isle.near(x, z).far > 1.1) spots.grass.push({ x: q.x + x, y: q.y + isle.up(x, z) - 0.05, z: q.z + z, s: 0.75 + rand() * 0.5, turn: rand() * 6.28, c: natural(pick(land.grass, rand()), 0.1) }) }
        if (id !== 'autumn') plant(spots.flower, 26, 1.35, id === 'fireflies' ? ['#8fe0ff', '#c9b8ff'] : ['#ffffff', '#ffd76a', '#f48fb8', '#b78ae0'], { r: 0.1, front: 4, mute: 0, sink: 0 })
        plant(spots.rock, 6, 0.15, [land.rock[1]], { r: 0.16, front: 4 })
      }
      // stones in and beside the water, most of them at the lip
      isle.streams.forEach(w => { for (let k = 0; k < 16; k++) { const o = w[k < 6 ? w.length - 1 - Math.floor(rand() * 5) : Math.floor(rand() * w.length)], side = rand() < 0.5 ? -1 : 1, off = (0.46 + rand() * 0.2) * o.wide * side; const [x, z] = [o.x - o.dz * off, o.z + o.dx * off]; spots.rock.push({ x: q.x + x, y: q.y + o.y + 0.02, z: q.z + z, s: 0.1 + rand() ** 2 * 0.17, turn: rand() * 6, c: pick([land.rock[0], land.rock[1], '#a59a8c'], rand()) }) } })
      if (id === 'snow') for (let k = 0; k < 90; k++) { const a = rand() * 6.28; spots.ice.push({ x: q.x + Math.cos(a) * 0.965 * isle.rim(a) * isle.half, y: q.y - 0.32, z: q.z + Math.sin(a) * 0.965 * isle.rim(a) * isle.deep, s: 0.2 + rand() ** 2 * 1.1 }) }
      // a few planks where the way crosses water
      for (let x = -isle.half; x < isle.half; x += 0.3) if (isle.near(x, isle.front).far < 1.3 && isle.out(x, isle.front) < 0.95) planks.push({ at: new THREE.Vector3(q.x + x, q.y + 0.1, q.z + isle.front), turn: 0, tip: 0, i: -1, k: 0 })
    })
    // the bridges
    const ropes: THREE.BufferGeometry[] = path.map((w, i) => {
      const n = Math.round(w.long / 0.36)
      const parts: THREE.BufferGeometry[] = []
      const rails: THREE.Vector3[][] = [[], []]
      for (let j = 0; j <= n; j++) {
        const at = w.bridge.getPointAt(j / n), d = w.bridge.getTangentAt(j / n)
        const turn = Math.atan2(-d.z, d.x)
        if (j && j < n) planks.push({ at, turn, tip: Math.asin(clamp(d.y, -1, 1)), i, k: j / n })
        const side = new THREE.Vector3(-d.z, 0, d.x).normalize()
        const post = j === 0 || j === n
        ;[-1, 1].forEach((k, m) => {
          const foot = at.clone().addScaledVector(side, k * 0.6)
          const high = post ? 1 : 0.62 + 0.3 * Math.abs((j / n) * 2 - 1) ** 2
          rails[m].push(foot.clone().setY(foot.y + high))
          if (post) parts.push(new THREE.CylinderGeometry(0.07, 0.085, 1.3, 8).translate(foot.x, foot.y + 0.45, foot.z))
          else if (j % 3 === 0) parts.push(new THREE.CylinderGeometry(0.016, 0.016, high, 4).translate(foot.x, foot.y + high / 2, foot.z))
        })
      }
      for (const r of rails) parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r), n, 0.034, 5))
      const g = mergeGeometries(parts)
      parts.forEach(x => x.dispose())
      return g
    })
    const time = { value: 0 }, high = { value: 800 }
    // from the upper little island into the pond of the big one
    const up = p[STAGES.findIndex(s => s.id === 'sky')]
    const [ax, ay, az] = ISLETS[0]
    const pour = ribbon(Array.from({ length: 14 }, (_, k) => { const t = k / 13; return { x: ax + 0.2 + t * 1.12, z: az + 0.2 + t * 0.72, y: ay + islets[0].up(0.2 + t * 1.12, 0.2 + t * 0.72) + 0.03 - t * 0.02, wide: 0.42 + 0.1 * t, dx: 0.84, dz: 0.54 } }), ay + 0.5)
    const flows = [...isles.flatMap((isle, i) => isle.water.map(w => ({ ...w, at: p[i] }))), { ...pour, at: up }]
    const falls = flows.map(f => ({ drop: f.drop, lip: { ...f.lip, x: f.lip.x + f.at.x, y: f.lip.y + f.at.y, z: f.lip.z + f.at.z }, foot: { x: f.foot.x + f.at.x, y: f.foot.y + f.at.y, z: f.foot.z + f.at.z } }))
    const snowy = firMaterial()
    snowy.userData.snow.value = 0.9
    const f = flower()
    return {
      spots, flies, planks, ropes, map, time, high, flows, falls, pour, spray: spray(falls, time, high), waters: flows.map(f => waterMaterial(time, f.drop)),
      oak: leafTree(small ? 130 : 260, 31, 1.05, true), oak2: leafTree(small ? 130 : 260, 47, 0.85, true), fir: { leaves: firTree(small ? 50 : 90), wood: firTrunk() }, cane: bamboo(small ? 6 : 9), bush: bush(small ? 30 : 54), clump: grassClump(small ? 9 : 14), f, rock: stone(5, '#8aa05a', 1.25, 0.85, 1), icicle: new THREE.ConeGeometry(0.1, 1, 6).rotateX(Math.PI).translate(0, -0.45, 0),
      land: lit(new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.2, vertexColors: true, roughness: 0.95 })), leaves: foliage(leafTexture(), new THREE.Color(1.75, 1.7, 1.5)), bloom: foliage(leafTexture(), BRIGHT), needles: firMaterial(), snowy, bamboo: foliage(bambooTexture(), new THREE.Color(1.25, 1.25, 1.15)),
      blade: lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 })), petal: lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 })),
      stones: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), ice: new THREE.MeshPhysicalMaterial({ color: '#cfeeff', roughness: 0.12, transparent: true, opacity: 0.85, emissive: '#7fc0e8', emissiveIntensity: 0.35 }),
      bark: new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#a08068', roughness: 1 }), stalk: new THREE.MeshStandardMaterial({ vertexColors: true, color: '#a5b458', roughness: 0.6 }), rope: new THREE.MeshStandardMaterial({ color: '#b58a5c', roughness: 1 }),
      keep: castle(false), street: new THREE.MeshStandardMaterial({ map: stoneMap, bumpMap: stoneMap, bumpScale: 1.5, vertexColors: true, roughness: 0.85 }), stoneMap, lake: frozen(),
      puffs: [2, 5, 9].map(puffTexture),
    }
  }, [p, path, isles, islets, small])
  useEffect(() => () => {
    for (const m of [made.leaves, made.bloom, made.needles, made.snowy, made.bamboo, made.bark]) m.map?.dispose()
    ;[...made.ropes, ...made.waters, ...made.puffs, made.pour.geo, made.spray.g, made.spray.m, made.map, made.oak.leaves, made.oak.wood, made.oak2.leaves, made.oak2.wood, made.fir.leaves, made.fir.wood, made.cane.leaves, made.cane.wood, made.bush, made.clump, made.f.petals, made.f.heart, made.f.stem, made.rock, made.icicle, made.land, made.leaves, made.bloom, made.needles, made.snowy, made.bamboo, made.blade, made.petal, made.stones, made.ice, made.bark, made.stalk, made.rope, made.keep, made.street, made.stoneMap, made.lake].forEach(x => x.dispose())
  }, [made])

  // houses and palaces are built at their own size and shown smaller
  const spot = useCallback((id: string) => { const i = STAGES.findIndex(s => s.id === id); return { ...p[i], up: isles[i].up } }, [p, isles])
  const build = useCallback((yard: (x: number) => Yard) => {
    const rand = seeded(9)
    const on = (id: string, x: number, z: number, turn: number, sink = 0) => { const q = spot(id); return yard(q.x / SMALL).stand((q.x + x) / SMALL, (q.y + q.up(x, z) - sink) / SMALL, (q.z + z) / SMALL, turn) }
    for (const [x, z, w, floors] of [[-2.95, -1.1, 5.4, 2], [-1.1, -1.6, 6, 3], [0.95, -1.5, 6, 4], [2.85, -1, 5.6, 2]]) house(on('city', x, z, x * -0.09), rand, { w, floors, word: -1, snow: false })
    for (const x of [-2.8, -0.9, 1.1, 2.9]) lantern(on('city', x, 1.05, 0))
    for (const [x, z, c] of [[-2.7, 0.1, '#b8453a'], [2.5, 0.2, '#2f7f8c'], [-1.9, 2.9, '#e8e0d0'], [1.9, 2.95, '#b8453a']] as const) cafe(on('city', x, z, x), c)
    for (const [x, z] of [[-3.6, 1.2], [3.7, 1.15]]) lantern(on('fireflies', x, z, 0))
    home(on('carpet', -2.7, -0.5, 0.15, 0.1), rand, 5.4, 5.6, 5); home(on('carpet', 2.8, -0.4, -0.15, 0.1), rand, 5.4, 4.6, 5); home(on('carpet', 0, -1.2, 0, 0.2), rand, 8, 8, 6)
    dome(on('carpet', 0, -2, 0, 0.2), 0, 8, 0, 3, '#e2a93b'); dome(on('carpet', -2.7, -1.2, 0, 0.1), 0, 5.6, 0, 1.9, '#2a8f9c'); dome(on('carpet', 2.8, -1.1, 0, 0.1), 0, 4.6, 0, 1.8, '#2f6fb0')
    minaret(on('carpet', -1.7, -2.4, 0, 0.2), 2.2, 15, '#3aa58f'); minaret(on('carpet', 1.8, -2.4, 0, 0.2), 2.2, 15, '#7a55b8')
  }, [spot])
  const plant = useCallback((yard: (x: number) => Yard) => {
    const rand = seeded(12)
    const on = (id: string, x: number, z: number, h: number) => { const q = spot(id); palm(yard(q.x / PALM).stand((q.x + x) / PALM, (q.y + q.up(x, z)) / PALM - 0.1, (q.z + z) / PALM, rand() * 6), rand, h) }
    for (const [x, z, h] of [[-3.4, 0.8, 5], [-3.9, 0.2, 4.2], [-2, -2.9, 6.4], [-1.2, -3.2, 5.4], [0.6, -2.8, 6.8], [2.6, -2.2, 6], [3.2, -1.9, 5], [4, -0.6, 5.2], [4.2, 0.1, 4]]) on('river', x, z, h)
    for (const [x, z, h] of [[-4, 0.7, 4.4], [-3.5, 1.1, 3.4], [4, 0.8, 4.6], [3.4, 1.2, 3.2]]) on('carpet', x, z, h)
  }, [spot])

  const [me, dog] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)]
  const veils = useRef<(THREE.Group | null)[]>([])
  const wood = useRef<THREE.InstancedMesh>(null)
  const ropes = useRef<(THREE.Mesh | null)[]>([])
  const bodies = useMemo(() => [newBody(), newBody()] as const, [])
  const s = useRef({ at: was.at, still: 0, clear: STAGES.map((_, i): number => (i < was.open ? 1 : 0)), laid: was.open - 1 })
  useEffect(() => { for (const g of [me.current, dog.current]) g?.traverse(o => { if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) o.castShadow = true }) })

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05)
    const t = clock.elapsedTime
    made.time.value = t
    made.high.value = size.height * viewport.dpr
    const c = s.current
    // the cloud over a stage drifts apart when it opens, and the planks come one by one
    c.clear.forEach((k, i) => {
      if (i < open && k < 1) c.clear[i] = Math.min(1, k + dt / 1.8)
      const v = veils.current[i]
      if (!v) return
      v.visible = c.clear[i] < 1
      const gone = c.clear[i]
      v.children.forEach((m, j) => {
        m.position.x = (j % 2 ? 1 : -1) * gone * gone * 7 + Math.sin(t * 0.35 + j * 2 + i) * 0.14
        ;((m as THREE.InstancedMesh).material as THREE.MeshBasicMaterial).opacity = 1 - smoothstep(gone, 0.1, 1)
      })
    })
    if (c.laid < open - 1) c.laid = Math.min(open - 1, c.laid + dt / 1.5)
    ropes.current.forEach((r, i) => { if (r) r.visible = c.laid > i + 0.92 })
    if (wood.current) wood.current.count = made.planks.reduce((n, q) => (q.i + q.k < c.laid ? n + 1 : n), 0)

    // we walk along the planks to the stage that is chosen
    const far = chosen - c.at
    const speed = Math.min(0.95, 0.5 + Math.abs(far) * 0.22)
    const go = Math.sign(far) * Math.min(Math.abs(far), speed * dt)
    if (c.laid >= Math.min(chosen, open - 1) - 0.02) c.at += go
    const moving = Math.abs(far) > 0.001
    c.still = moving ? 0 : c.still + dt
    const place = (at: number) => { const i = Math.min(STAGES.length - 2, Math.max(0, Math.floor(at))); return path[i].at(at - i) }
    const here = place(c.at)
    const next = place(Math.min(STAGES.length - 1, Math.max(0, c.at + Math.sign(far) * 0.03)))
    const [mine, his] = bodies
    const to = moving ? Math.atan2(next.x - here.x, next.z - here.z) : 0.1
    if (me.current && dog.current) {
      me.current.position.copy(here)
      const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
      me.current.rotation.y += near(to - me.current.rotation.y) * (1 - Math.exp(-dt * 9))
      const goal = moving ? place(Math.min(STAGES.length - 1, Math.max(0, c.at - Math.sign(far) * 0.13))) : here.clone().add(BESIDE)
      const was = dog.current.position.clone()
      if (was.lengthSq() === 0) dog.current.position.copy(goal)
      dog.current.position.lerp(goal, 1 - Math.exp(-dt * 7))
      const v = dog.current.position.distanceTo(was) / Math.max(dt, 1e-3)
      dog.current.rotation.y += near((moving ? to : 0.35) - dog.current.rotation.y) * (1 - Math.exp(-dt * 8))
      his.phase += Math.min(v * 2.4, 15) * dt
      his.amp += ((v > 0.4 ? 1 : 0) - his.amp) * Math.min(1, dt * 10)
      his.run += ((v > 4 ? 1 : 0) - his.run) * Math.min(1, dt * 10)
      his.sit += ((c.still > 0.8 ? 1 : 0) - his.sit) * Math.min(1, dt * 4)
    }
    mine.phase += (moving ? 11 : 0) * dt
    mine.amp += ((moving ? 1 : 0) - mine.amp) * Math.min(1, dt * 10)
    mine.run += ((moving ? 0.7 : 0) - mine.run) * Math.min(1, dt * 10)
    mine.wave += ((c.still > 0.5 && c.still < 3 ? 1 : 0) - mine.wave) * Math.min(1, dt * 5)

    // the map scrolls with the finger, glides on, and otherwise keeps us in the picture
    const q = view.current, hand = pan.current
    const goal = (i: number) => clamp(p[i].y / 0.52 - q.mid + 1, q.low, q.high)
    if (q.seen < 0) { q.at = goal(Math.round(c.at)); q.seen = chosen; hand.to = chosen }
    if (q.seen !== chosen) { q.seen = chosen; hand.to = chosen }
    if (hand.by) { q.speed = lerp(q.speed, hand.by / q.px / Math.max(dt, 0.008), 0.5); q.at += hand.by / q.px; hand.by = 0; hand.to = null }
    else if (hand.held) q.speed *= Math.exp(-dt * 20)
    else if (hand.to !== null) { q.speed = 0; q.at = lerp(q.at, goal(hand.to), 1 - Math.exp(-dt * 3.2)); if (Math.abs(q.at - goal(hand.to)) < 0.02) hand.to = null }
    else { q.at += q.speed * dt; q.speed *= Math.exp(-dt * 3.5) }
    q.at = clamp(q.at, q.low, q.high)
    camera.position.copy(q.base).addScaledVector(UP, q.at)
    camera.updateMatrixWorld()

    // the page's buttons sit under their islands
    const v = new THREE.Vector3()
    const edge = (x: number, y: number, z: number, i: number) => { v.set(p[i].x + x, p[i].y + y, p[i].z + z).project(camera); return [(v.x * 0.5 + 0.5) * size.width, (0.5 - v.y * 0.5) * size.height] }
    tags.current.forEach((el, i) => {
      if (!el || !p[i]) return
      const [l] = edge(-W / 2, 0, 0, i), [r] = edge(W / 2, 0, 0, i)
      const [, top] = edge(0, 3.2, -1, i), [, foot] = edge(0, -0.95, DEEP, i)
      el.style.transform = `translate(${l.toFixed(1)}px, ${top.toFixed(1)}px)`
      el.style.width = `${(r - l).toFixed(1)}px`
      const shown = q.low === q.high || (foot > TOP(tall) - 14 && foot < size.height - BOTTOM(tall, size.height) - 24)
      el.style.opacity = shown ? '1' : '0'
      el.style.pointerEvents = shown ? '' : 'none'
      el.style.paddingTop = `${(foot - top).toFixed(1)}px`
    })
  })
  useEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    made.planks.forEach((q, k) => {
      o.position.copy(q.at); o.position.y -= 0.05
      o.rotation.set(0, q.turn, q.tip, 'YXZ'); o.updateMatrix()
      wood.current?.setMatrixAt(k, o.matrix)
      wood.current?.setColorAt(k, c.set(['#c49a66', '#b3875a', '#d0a873'][k % 3]))
    })
    if (wood.current) { wood.current.instanceMatrix.needsUpdate = true; if (wood.current.instanceColor) wood.current.instanceColor.needsUpdate = true }
  }, [made])

  const [c, q, r, k, d] = [spot('city'), spot('castle'), spot('river'), spot('snow'), spot('sky')]
  const { spots } = made
  const middle = (p[0].y + p[STAGES.length - 1].y) / 1.04
  return (
    <>
      <hemisphereLight args={['#e2f0ff', '#b8a08c', 1.9]} />
      <group position={[0, middle * 0.52, middle * -0.78]}><directionalLight color="#fff0d4" intensity={3.1} position={[-34, 58, 44]} castShadow={!small} shadow-mapSize={[4096, 4096]} shadow-camera-left={-38} shadow-camera-right={38} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-camera-far={200} shadow-bias={-0.0006} shadow-normalBias={0.05}><object3D attach="target" /></directionalLight></group>
      {isles.map((g, i) => <mesh key={i} geometry={g.geo} material={[g.id === 'city' ? made.street : made.land, made.land]} position={[p[i].x, p[i].y, p[i].z]} castShadow receiveShadow />)}
      {islets.map((g, i) => <mesh key={i} geometry={g.geo} material={[made.land, made.land]} position={[d.x + ISLETS[i][0], d.y + ISLETS[i][1], d.z + ISLETS[i][2]]} castShadow receiveShadow />)}
      <Many geo={made.oak.leaves} mat={made.leaves} spots={spots.oak} shadow /><Many geo={made.oak.wood} mat={made.bark} spots={spots.oak} shadow />
      <Many geo={made.oak2.leaves} mat={made.leaves} spots={spots.oak2} shadow /><Many geo={made.oak2.wood} mat={made.bark} spots={spots.oak2} shadow />
      <Many geo={made.oak.leaves} mat={made.bloom} spots={spots.bloom} shadow /><Many geo={made.oak.wood} mat={made.bark} spots={spots.bloom} shadow />
      <Many geo={made.fir.leaves} mat={made.needles} spots={spots.fir} shadow /><Many geo={made.fir.wood} mat={made.bark} spots={spots.fir} shadow />
      <Many geo={made.fir.leaves} mat={made.snowy} spots={spots.snowy} shadow /><Many geo={made.fir.wood} mat={made.bark} spots={spots.snowy} shadow />
      <Many geo={made.cane.leaves} mat={made.bamboo} spots={spots.cane} shadow /><Many geo={made.cane.wood} mat={made.stalk} spots={spots.cane} shadow />
      <Many geo={made.bush} mat={made.leaves} spots={spots.bush} shadow />
      <Many geo={made.clump} mat={made.blade} spots={spots.grass} /><Many geo={made.f.petals} mat={made.petal} spots={spots.flower} />
      <Many geo={made.rock} mat={made.stones} spots={spots.rock} shadow /><Many geo={made.icicle} mat={made.ice} spots={spots.ice} />
      <group scale={SMALL}><Town build={build} sky={sky} dusk={0.25} /></group>
      <group scale={PALM}><Town build={plant} sky={sky} dusk={0} /></group>
      <mesh geometry={made.keep} material={made.stones} position={[q.x, q.y + q.up(0, -0.65) - 1.44, q.z - 1.3]} scale={0.2} castShadow />
      <mesh rotation-x={-Math.PI / 2} position={[k.x + LAKE.x, k.y + 0.06, k.z + LAKE.z]} scale={[LAKE.w * 1.1, LAKE.d * 1.15, 1]} receiveShadow><planeGeometry args={[2, 2]} /><meshStandardMaterial map={made.lake} transparent roughness={0.25} /></mesh>
      <group position={[c.x + 0.1, c.y, c.z + 0.35]}><Fountain /></group>
      <group position={[r.x - 1.1, r.y - 0.02, r.z - 0.75]} scale={0.42} rotation-y={-0.35}><Boat w={2.6} color="#b8453a" /></group>
      {made.flows.map((f, i) => <mesh key={i} geometry={f.geo} material={made.waters[i]} position={[f.at.x, f.at.y, f.at.z]} renderOrder={1} />)}
      <points geometry={made.spray.g} material={made.spray.m} frustumCulled={false} renderOrder={3} />
      {made.falls.map((f, i) => <Puffs key={i} map={made.puffs[i % 3]} list={FOAM.map(([x, y, w]) => [f.foot.x + x * f.lip.wide, f.foot.y + f.drop * 0.2 + y, f.foot.z + 0.2, w * (0.4 + f.lip.wide * 0.6)])} opacity={0.42} order={2} sway={0.12} />)}
      <Fireflies spots={made.flies} />
      <instancedMesh key={made.planks.length} ref={wood} args={[PLANK, WOOD, made.planks.length]} castShadow receiveShadow frustumCulled={false} />
      {made.ropes.map((g, i) => <mesh key={i} ref={m => { ropes.current[i] = m }} geometry={g} material={made.rope} castShadow />)}
      {p.map((o, i) => (
        <group key={i} ref={g => { veils.current[i] = g }} position={[o.x, o.y, o.z]}>
          {VEIL.map((list, j) => <Puffs key={j} map={made.puffs[j % 3]} list={list} order={5 + j} />)}
        </group>
      ))}
      <Sea maps={made.puffs} />
      <group ref={me} scale={2.7}><Me key={outfit.cut} body={bodies[0]} outfit={outfit} ends={ends} /></group>
      <group ref={dog} scale={1.8}><Dog body={bodies[1]} /></group>
    </>
  )
}
/** A fountain for the square. */
function Fountain() {
  const [stone, water] = useMemo(() => {
    const lathe = (list: number[][]) => new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), 40)
    return [
      lathe([[0, 0.04], [0.78, 0.04], [0.8, 0.26], [0.9, 0.28], [0.92, 0.2], [0.88, 0], [0.94, -0.05]]),
      mergeGeometries([new THREE.CircleGeometry(0.8, 40).rotateX(-Math.PI / 2).translate(0, 0.2, 0), new THREE.CircleGeometry(0.34, 32).rotateX(-Math.PI / 2).translate(0, 0.86, 0)]),
    ]
  }, [])
  const middle = useMemo(() => new THREE.LatheGeometry([[0.2, 0.05], [0.1, 0.2], [0.09, 0.6], [0.2, 0.7], [0.4, 0.86], [0.37, 0.88], [0.12, 0.8], [0.07, 1.1], [0, 1.16]].map(([x, y]) => new THREE.Vector2(x, y)), 32), [])
  useEffect(() => () => { stone.dispose(); water.dispose(); middle.dispose() }, [stone, water, middle])
  return <>{[stone, middle].map((g, i) => <mesh key={i} geometry={g} castShadow receiveShadow><meshStandardMaterial color="#d8cdbd" roughness={0.8} side={THREE.DoubleSide} /></mesh>)}<mesh geometry={water}><meshStandardMaterial color="#4fa3b8" roughness={0.1} /></mesh></>
}
const [SMALL, PALM] = [0.3, 0.5]
const ISLETS = [[-2.7, 3.1, -2.3], [3.5, 2.1, -1.4], [2.1, 4.2, -3]]
const BESIDE = new THREE.Vector3(1.35, 0, 0.1)
const PLANK = new THREE.BoxGeometry(0.29, 0.07, 1.15)
const WOOD = new THREE.MeshStandardMaterial({ roughness: 0.9 })
const FOAM = [[-0.5, 0, 1.1], [0.45, 0.1, 1.2], [0, -0.35, 1.6], [0.05, 0.35, 0.9]]

/** Tufts of cloud that all face the visitor: x, y, z and size, the ones behind first. */
function Puffs({ map, list, order, opacity = 1, sway = 0 }: { map: THREE.Texture; list: number[][]; order: number; opacity?: number; sway?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const { camera, size } = useThree()
  useFrame(({ clock }) => { if (sway && ref.current) ref.current.position.set(Math.sin(clock.elapsedTime * 0.8 + order) * sway, Math.sin(clock.elapsedTime * 1.3) * sway * 0.5, 0) })
  useEffect(() => { // after the map has set the camera
    const id = requestAnimationFrame(() => {
      const o = new THREE.Object3D()
      o.quaternion.copy(camera.quaternion)
      list.forEach(([x, y, z, w], i) => { o.position.set(x, y, z); o.scale.set(i % 2 ? -w : w, w * (0.72 + (i % 3) * 0.08), 1); o.updateMatrix(); ref.current?.setMatrixAt(i, o.matrix) })
      if (ref.current) ref.current.instanceMatrix.needsUpdate = true
    })
    return () => cancelAnimationFrame(id)
  }, [list, camera, size])
  return <instancedMesh ref={ref} args={[undefined, undefined, list.length]} frustumCulled={false} renderOrder={order}><planeGeometry /><meshBasicMaterial map={map} transparent opacity={opacity} depthWrite={false} /></instancedMesh>
}
/** Round a stage that isn't open: low and wide in front, higher at the back, so the tops look out. */
const VEIL = (() => {
  const r = seeded(33)
  const all = Array.from({ length: 60 }, (_, i) => { const back = 1 - i / 59, a = r() * 2 - 1, wide = 5 * Math.sqrt(1 - (back * 1.5 - 0.75) ** 2); return [a * wide, 0.15 + back * 1.3 + r() * 0.5 - Math.abs(a) * 0.4, lerp(4, -2, back), 1.7 + r() * 1.5 + (1 - Math.abs(a)) * 0.7] })
  return [all.slice(0, 20), all.slice(20, 40), all.slice(40)]
})()

/** Clouds far below and between the islands, going by slowly. */
function Sea({ maps }: { maps: THREE.Texture[] }) {
  const g = useRef<THREE.Group>(null)
  const list = useMemo(() => {
    const r = seeded(21)
    return Array.from({ length: 15 }, (_, i) => {
      const w = 7 + r() * 5, up = -30 + (i / 14) * 78
      const puffs = Array.from({ length: 30 }, (_, k) => { const t = (r() + r() + r() - 1.5) / 1.5, high = (1 - Math.abs(t)) * (1 - k / 30); return [t * w * 1.3, high * w * (0.25 + 0.5 * r()), k * 0.02, w * (0.26 + 0.5 * (1 - Math.abs(t))) * (0.6 + r() * 0.5)] })
      return { x: (r() - 0.5) * 150, y: -15 - r() * 6 + up * 0.52, z: -up * 0.78 - 12, v: 0.25 + r() * 0.4, puffs, i }
    })
  }, [])
  useFrame(({ clock }) => g.current?.children.forEach((c, i) => { c.position.x = ((((list[i].x + clock.elapsedTime * list[i].v + 75) % 150) + 150) % 150) - 75 }))
  return <group ref={g}>{list.map(c => <group key={c.i} position={[c.x, c.y, c.z]}><Puffs map={maps[c.i % 3]} list={c.puffs} order={-3} opacity={0.85} /></group>)}</group>
}
