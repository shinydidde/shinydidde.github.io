'use client'

// The map: ten islands in the sky, a small model of a stage on each, and a plank way from one to
// the next. Cherry and I stand on the stage that is chosen. What isn't open yet lies in cloud.

import { useCallback, useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Dog } from '../three/animals'
import { Town, house, type Yard } from '../three/city'
import { seeded, softDot } from '../three/creatures'
import { BRIGHT, CASTLE_FRAGMENT, CASTLE_VERTEX, castle } from '../three/fantasy'
import { bamboo, bambooTexture, barkTexture, bush, firMaterial, firTree, firTrunk, foliage, groundTexture, leafTexture, leafTree, natural } from '../three/flora'
import { fallSheet, fallWater, island } from '../three/isle'
import { Me } from '../three/me'
import { cloudTexture, type Sky } from '../three/nature'
import { newBody } from '../three/play'
import type { Outfit } from '../three/wardrobe'
import { dome, home, minaret, palm } from './arabia'
import { river } from './country'
import { Fireflies } from './effects'
import { LOOKS } from './looks'
import { Many, lerp, lit, pick, smoothstep, type Spot } from './parts'
import { Boat } from './shelves'
import { STAGES } from './stages'

/** `open`: how many stages can be played. `was`: the map as it was last seen; from there we walk on. `tags`: the page's buttons, kept under their islands. */
export type MapState = { chosen: number; open: number; was: { at: number; open: number }; tags: MutableRefObject<(HTMLElement | null)[]> }

const [W, DEEP] = [9.4, 4.3] // of an island
type Place = { x: number; y: number; z: number }
/** Wide windows: two rows of five. Upright ones: five rows of two. From the bottom up, to and fro. */
function places(tall: boolean): Place[] {
  return STAGES.map((_, i) => {
    const across = tall ? 2 : 5
    const row = Math.floor(i / across)
    const col = row % 2 ? across - 1 - (i % across) : i % across
    const x = (col - (across - 1) / 2) * (tall ? 12 : 12.2) + (tall ? 0 : row ? 0.6 : -0.6)
    const up = row * (tall ? 9.6 : 14) + (tall ? (col ? 1.4 : 0) : Math.sin(col * 1.9 + row) * 1.1)
    return { x, y: up * 0.52, z: -up * 0.78 }
  })
}
/** Where the way from island i to the next one runs, k from 0 to 1. */
const way = (p: Place[], i: number, k: number, to = new THREE.Vector3()) => {
  const [a, b] = [p[i], p[Math.min(i + 1, p.length - 1)]]
  const sag = Math.sin(k * Math.PI)
  return to.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) - sag * 0.35, lerp(a.z + FRONT, b.z + FRONT, k) + sag * (a.x === b.x ? 0 : 0.5))
}
const FRONT = 2.1 // where we stand on an island, in front of its trees

const sky: Sky = { top: new THREE.Color('#4a93d6'), low: new THREE.Color('#d8ecf8'), night: 0 }

export function MapWorld({ chosen, open, was, tags, outfit, ends }: MapState & { outfit: Outfit; ends: [string, string] }) {
  const { camera, size } = useThree()
  const tall = size.height > size.width * 1.05
  const small = size.width < 768
  const p = useMemo(() => places(tall), [tall])

  // the camera stands back until every island fits between the header and the words below
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera
    c.fov = 24; c.near = 5; c.far = 420
    const [top, bottom, side] = [tall ? 74 : 92, tall ? 240 : 196, tall ? 4 : 22]
    const look = new THREE.Vector3(), v = new THREE.Vector3(), back = new THREE.Vector3(0, 0.52, 0.86).normalize()
    const box = p.flatMap(q => [[-W / 2, 5, -2], [W / 2, 5, -2], [-W / 2, -2, 3], [W / 2, -2, 3]].map(([x, y, z]) => new THREE.Vector3(q.x + x, q.y + y, q.z + z)))
    const mid = new THREE.Box3().setFromPoints(box).getCenter(new THREE.Vector3())
    let [near, far, shift] = [20, 400, 0]
    for (let i = 0; i < 40; i++) {
      const d = (near + far) / 2
      look.copy(mid); look.y += shift
      c.position.copy(look).addScaledVector(back, d)
      c.lookAt(look); c.updateProjectionMatrix(); c.updateMatrixWorld()
      let [x, lo, hi] = [0, 1, -1]
      for (const b of box) { v.copy(b).project(c); x = Math.max(x, Math.abs(v.x)); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y) }
      const [roof, floor] = [1 - (2 * top) / size.height, -1 + (2 * bottom) / size.height]
      shift += ((hi + lo) / 2 - (roof + floor) / 2) * d * Math.tan((12 * Math.PI) / 180) * 0.8
      if (x > 1 - (2 * side) / size.width || hi - lo > roof - floor) near = d; else far = d
    }
  }, [camera, size, p, tall])

  const made = useMemo(() => {
    const rand = seeded(64)
    const map = groundTexture()
    const spots: Record<'oak' | 'fir' | 'snowy' | 'cane' | 'bush' | 'bloom', Spot[]> = { oak: [], fir: [], snowy: [], cane: [], bush: [], bloom: [] }
    const flies: [number, number, number][] = []
    const falls: { x: number; y: number; z: number; w: number; h: number }[] = []
    const isles = STAGES.map((s, i) => {
      const look = LOOKS[s.id]
      const q = p[i]
      const at = (x: number, z: number, size: number, c: string): Spot => ({ x: q.x + x, y: q.y - 0.05, z: q.z + z, s: size, turn: rand() * 6.28, c })
      const wood = (list: Spot[], n: number, colors: string[], size: number, mute = 0.25) => { for (let k = 0; k < n; k++) { const a = Math.PI * (0.06 + (0.88 * (k + 0.2 + rand() * 0.6)) / n); const r = 0.5 + rand() * 0.42; list.push(at(-Math.cos(a) * r * W * 0.47, 0.6 - Math.sin(a) * r * DEEP * 0.95, size * (0.8 + rand() * 0.45), natural(pick(colors, rand()), mute))) } }
      const shrubs = (n: number, colors: string[]) => { for (let k = 0; k < n; k++) { const a = rand() * 6.28; if (Math.sin(a) < 0.35) spots.bush.push(at(Math.cos(a) * W * 0.4, Math.sin(a) * DEEP * 0.75, 0.4 + rand() * 0.35, natural(pick(colors, rand()), 0.3))) } }
      if (s.id === 'forest') { wood(spots.oak, 6, look.leaves, 0.95); wood(spots.fir, 4, ['#4a8a4c'], 0.75); shrubs(7, look.grass) }
      if (s.id === 'river') shrubs(4, look.grass)
      if (s.id === 'maredumilli') { wood(spots.cane, 7, ['#76a845'], 0.8, 0.3); wood(spots.oak, 4, look.leaves, 0.85); shrubs(8, look.leaves); falls.push({ x: q.x + 2.6, y: q.y + 0.02, z: q.z + DEEP * 0.8, w: 1.1, h: 5.4 }) }
      if (s.id === 'autumn') { wood(spots.oak, 9, look.leaves, 0.95); shrubs(5, look.leaves) }
      if (s.id === 'city') shrubs(5, ['#5f9a40'])
      if (s.id === 'snow') wood(spots.snowy, 10, ['#6a9a78'], 0.82, 0.3)
      if (s.id === 'fireflies') { wood(spots.fir, 7, ['#2f6a58'], 0.85, 0.2); wood(spots.oak, 4, ['#3f6f68', '#5a5aa0'], 0.85, 0.2); for (let k = 0; k < 46; k++) flies.push([q.x + (rand() - 0.5) * W * 0.95, q.y + 0.3 + rand() * 3.6, q.z + (rand() - 0.4) * DEEP * 1.4]) }
      if (s.id === 'sky') { wood(spots.bloom, 7, look.leaves, 0.85, 0.1); for (const x of [-2.9, 2.2]) falls.push({ x: q.x + x, y: q.y + 0.02, z: q.z + DEEP * 0.82, w: 1, h: 6 }) }
      if (s.id === 'castle') { for (const [x, z] of [[-4, -0.6], [-3.5, 1], [4, -0.5], [3.6, 1.1]]) spots.bloom.push(at(x, z, 0.42 + rand() * 0.12, pick(look.leaves, rand()))) }
      const lawn = { snow: '#f6faff', carpet: '#e6bf8a', city: '#b9b0a4', fireflies: '#3f6f5a' }[s.id as string] ?? look.grass[1]
      const g = island(W, 80 + i, look.earth, lawn, DEEP)
      if (s.id === 'snow') { const c = g.attributes.color, y = g.attributes.position; for (let k = 0; k < c.count; k++) { const w = 1 - smoothstep(-y.getY(k), 0.1, 0.7); c.setXYZ(k, lerp(c.getX(k), 0.93, w), lerp(c.getY(k), 0.96, w), lerp(c.getZ(k), 1, w)) } }
      const y = g.attributes.position // not so deep that it covers the stage below
      for (let k = 0; k < y.count; k++) y.setY(k, y.getY(k) * 0.66)
      return g
    })
    // planks from island to island
    const planks: { at: THREE.Vector3; turn: number; tip: number; i: number; k: number }[] = []
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()]
    for (let i = 0; i < p.length - 1; i++) {
      const far = way(p, i, 0, a).distanceTo(way(p, i, 1, b))
      const off = Math.abs(p[i].x - p[i + 1].x) > 6 ? (W / 2) * 0.86 : 3.4 // begins at the edge of the lawn
      for (let d = off; d < far - off * 0.98; d += 0.44) {
        const k = d / far
        way(p, i, k, a); way(p, i, k + 0.01, b)
        planks.push({ at: a.clone(), turn: Math.atan2(-(b.z - a.z), b.x - a.x), tip: Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), i, k })
      }
    }
    const bark = barkTexture()
    const snowy = firMaterial()
    snowy.userData.snow.value = 0.95
    const time = { value: 0 }
    return {
      isles, spots, flies, falls, planks, map, time, oak: leafTree(small ? 170 : 340, 31, 1.12, true), fir: { leaves: firTree(small ? 60 : 100), wood: firTrunk() }, cane: bamboo(small ? 7 : 10), bush: bush(small ? 36 : 60),
      rock: lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95 })), leaves: foliage(leafTexture()), bloom: foliage(leafTexture(), BRIGHT), needles: firMaterial(), snowy, bamboo: foliage(bambooTexture()),
      bark: new THREE.MeshStandardMaterial({ map: bark, color: '#8a6a50', roughness: 1 }), stalk: new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8c9a4a', roughness: 0.6 }),
      water: fallWater(time), sheet: fallSheet(), pond: river(sky), keep: castle(false),
      walls: new THREE.ShaderMaterial({ vertexShader: CASTLE_VERTEX, fragmentShader: CASTLE_FRAGMENT, side: THREE.DoubleSide, uniforms: { low: { value: new THREE.Color('#e8c9e6') }, night: { value: 0.03 }, haze: { value: 0 } } }),
      clouds: [3, 14, 27].map(s => cloudTexture(s)),
    }
  }, [p, small])
  useEffect(() => () => {
    for (const m of [made.leaves, made.bloom, made.needles, made.snowy, made.bamboo, made.bark]) m.map?.dispose()
    ;[...made.isles, ...made.clouds, made.map, made.oak.leaves, made.oak.wood, made.fir.leaves, made.fir.wood, made.cane.leaves, made.cane.wood, made.bush, made.rock, made.leaves, made.bloom, made.needles, made.snowy, made.bamboo, made.bark, made.stalk, made.water, made.sheet, made.pond, made.keep, made.walls].forEach(x => x.dispose())
  }, [made])

  // houses and palaces are built at their own size and shown smaller
  const spot = useCallback((id: string) => p[STAGES.findIndex(s => s.id === id)], [p])
  const SMALL = 0.3
  const build = useCallback((yard: (x: number) => Yard) => {
    const rand = seeded(9)
    const on = (id: string, x: number, z: number, turn: number) => { const q = spot(id); return yard(q.x / SMALL).stand((q.x + x) / SMALL, q.y / SMALL, (q.z + z) / SMALL, turn) }
    for (const [x, z, w, floors] of [[-2.9, -1, 5.4, 2], [-1.1, -1.5, 6, 3], [0.9, -1.4, 6, 4], [2.8, -0.9, 5.6, 2]]) house(on('city', x, z, (x * -0.09)), rand, { w, floors, word: -1, snow: false })
    home(on('carpet', -2.7, -0.5, 0.15), rand, 5.4, 5.6, 5); home(on('carpet', 2.8, -0.4, -0.15), rand, 5.4, 4.6, 5); home(on('carpet', 0, -1.2, 0), rand, 8, 8, 6)
    dome(on('carpet', 0, -2, 0), 0, 8, 0, 3, '#e2a93b'); dome(on('carpet', -2.7, -1.2, 0), 0, 5.6, 0, 1.9, '#2a8f9c'); dome(on('carpet', 2.8, -1.1, 0), 0, 4.6, 0, 1.8, '#2f6fb0')
    minaret(on('carpet', -1.7, -2.4, 0), 2.2, 15, '#3aa58f'); minaret(on('carpet', 1.8, -2.4, 0), 2.2, 15, '#7a55b8')
  }, [spot])
  const PALM = 0.62
  const plant = useCallback((yard: (x: number) => Yard) => {
    const rand = seeded(12)
    const on = (id: string, x: number, z: number, h: number) => { const q = spot(id); palm(yard(q.x / PALM).stand((q.x + x) / PALM, q.y / PALM - 0.1, (q.z + z) / PALM, rand() * 6), rand, h) }
    for (const [x, z, h] of [[-3.6, -0.5, 5.4], [-2.6, -1.9, 6.4], [-0.7, -2.7, 5.6], [1.5, -2.6, 6.6], [3.3, -1.5, 5.6], [3.9, -0.2, 4.6]]) on('river', x, z, h)
    for (const [x, h] of [[-4, 3.6], [4, 3.8]]) on('carpet', x, 0.9, h)
  }, [spot])

  const [me, dog] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)]
  const veils = useRef<(THREE.Group | null)[]>([])
  const wood = useRef<THREE.InstancedMesh>(null)
  const bodies = useMemo(() => [newBody(), newBody()] as const, [])
  const s = useRef({ at: was.at, still: 0, clear: STAGES.map((_, i): number => (i < was.open ? 1 : 0)), laid: was.open - 1 })
  useEffect(() => { for (const g of [me.current, dog.current]) g?.traverse(o => { if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) o.castShadow = true }) })

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05)
    const t = clock.elapsedTime
    made.time.value = made.pond.uniforms.time.value = t
    const c = s.current
    // the cloud over a stage drifts apart when it opens, and the planks come one by one
    c.clear.forEach((k, i) => {
      if (i < open && k < 1) c.clear[i] = Math.min(1, k + dt / 1.8)
      const v = veils.current[i]
      if (!v) return
      v.visible = c.clear[i] < 1
      v.children.forEach((m, j) => {
        const side = j % 2 ? 1 : -1
        m.position.x = VEIL[j][0] + side * c.clear[i] * 8 + Math.sin(t * 0.3 + j + i) * 0.3
        ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - c.clear[i]) * 0.96
      })
    })
    if (c.laid < open - 1) c.laid = Math.min(open - 1, c.laid + dt / 1.5)
    if (wood.current) wood.current.count = made.planks.reduce((n, q) => (q.i + q.k < c.laid ? n + 1 : n), 0)

    // we walk along the planks to the stage that is chosen
    const far = chosen - c.at
    const speed = Math.min(0.95, 0.5 + Math.abs(far) * 0.22)
    const go = Math.sign(far) * Math.min(Math.abs(far), speed * dt)
    if (c.laid >= Math.min(chosen, open - 1) - 0.02) c.at += go
    const moving = Math.abs(far) > 0.001
    c.still = moving ? 0 : c.still + dt
    const place = (at: number) => { const i = Math.min(STAGES.length - 2, Math.max(0, Math.floor(at))); return way(p, i, at - i, new THREE.Vector3()) }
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

    // the page's buttons sit under their islands
    const v = new THREE.Vector3()
    const edge = (x: number, y: number, z: number, i: number) => { v.set(p[i].x + x, p[i].y + y, p[i].z + z).project(camera); return [(v.x * 0.5 + 0.5) * size.width, (0.5 - v.y * 0.5) * size.height] }
    tags.current.forEach((el, i) => {
      if (!el || !p[i]) return
      const [l] = edge(-W / 2, 0, 0, i), [r] = edge(W / 2, 0, 0, i)
      const [, top] = edge(0, 3.2, -1, i), [, foot] = edge(0, -1.1, DEEP, i)
      el.style.transform = `translate(${l.toFixed(1)}px, ${top.toFixed(1)}px)`
      el.style.width = `${(r - l).toFixed(1)}px`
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

  const [q, r, k, d] = [spot('castle'), spot('river'), spot('snow'), spot('maredumilli')]
  return (
    <>
      <hemisphereLight args={['#dcecff', '#a9907f', 1.6]} />
      <directionalLight color="#fff0d4" intensity={3.1} position={[-30, 60, 46]} castShadow={!small} shadow-mapSize={[2048, 2048]} shadow-camera-left={-46} shadow-camera-right={46} shadow-camera-top={46} shadow-camera-bottom={-46} shadow-camera-far={200} shadow-bias={-0.0008} shadow-normalBias={0.06} />
      {made.isles.map((g, i) => <mesh key={i} geometry={g} material={made.rock} position={[p[i].x, p[i].y, p[i].z]} castShadow receiveShadow />)}
      <Many geo={made.oak.leaves} mat={made.leaves} spots={made.spots.oak} shadow /><Many geo={made.oak.wood} mat={made.bark} spots={made.spots.oak} shadow />
      <Many geo={made.oak.leaves} mat={made.bloom} spots={made.spots.bloom} shadow /><Many geo={made.oak.wood} mat={made.bark} spots={made.spots.bloom} shadow />
      <Many geo={made.fir.leaves} mat={made.needles} spots={made.spots.fir} shadow /><Many geo={made.fir.wood} mat={made.bark} spots={made.spots.fir} shadow />
      <Many geo={made.fir.leaves} mat={made.snowy} spots={made.spots.snowy} shadow /><Many geo={made.fir.wood} mat={made.bark} spots={made.spots.snowy} shadow />
      <Many geo={made.cane.leaves} mat={made.bamboo} spots={made.spots.cane} shadow /><Many geo={made.cane.wood} mat={made.stalk} spots={made.spots.cane} shadow />
      <Many geo={made.bush} mat={made.leaves} spots={made.spots.bush} shadow />
      <group scale={SMALL}><Town build={build} sky={sky} dusk={0.25} /></group>
      <group scale={PALM}><Town build={plant} sky={sky} dusk={0} /></group>
      <mesh geometry={made.keep} material={made.walls} position={[q.x, q.y - 1.45, q.z - 1.4]} scale={0.215} />
      {/* the river's bend with a boat on it, ice in the mountains, a brook in the forest hills */}
      {[[r, 3.1, 1.35, made.pond], [d, 0.5, 2.6, made.pond]].map(([at, w, h, m], i) => { const o = at as Place; return <mesh key={i} material={m as THREE.Material} rotation-x={-Math.PI / 2} position={[o.x + (i ? 2.6 : 0.3), o.y + 0.03, o.z + (i ? 1.2 : -0.5)]} scale={[w as number, h as number, 1]}><circleGeometry args={[1, 48]} /></mesh> })}
      <mesh rotation-x={-Math.PI / 2} position={[k.x, k.y + 0.03, k.z + 0.5]} scale={[2.3, 0.8, 1]}><circleGeometry args={[1, 40]} /><meshStandardMaterial color="#a6d8f0" roughness={0.1} /></mesh>
      <group position={[r.x - 0.7, r.y + 0.3, r.z - 0.4]} scale={0.62} rotation-y={0.2}><Boat w={2.6} color="#b8453a" /></group>
      {made.falls.map((f, i) => (
        <group key={i} position={[f.x, f.y, f.z]}>
          <mesh geometry={made.sheet} material={made.water} scale={[f.w, f.h, 1]} renderOrder={1} />
          <sprite position={[0, -f.h * 0.76, 0.5]} scale={[f.w * 4, f.w * 2.2, 1]} renderOrder={2}><spriteMaterial map={softDot()} transparent opacity={0.4} depthWrite={false} /></sprite>
        </group>
      ))}
      <Fireflies spots={made.flies} />
      <instancedMesh key={made.planks.length} ref={wood} args={[PLANK, WOOD, made.planks.length]} castShadow receiveShadow frustumCulled={false} />
      {p.map((o, i) => (
        <group key={i} ref={g => { veils.current[i] = g }} position={[o.x, o.y, o.z]}>
          {VEIL.map(([x, y, z, w], j) => <mesh key={j} position={[x, y, z]} rotation-x={-0.5} scale={[j % 2 ? -w : w, w * 0.72, 1]} renderOrder={4 + j}><planeGeometry /><meshBasicMaterial map={made.clouds[j % 3]} transparent depthWrite={false} color="#eef4fb" /></mesh>)}
        </group>
      ))}
      <Sea maps={made.clouds} />
      <group ref={me} scale={3.1}><Me key={outfit.cut} body={bodies[0]} outfit={outfit} ends={ends} /></group>
      <group ref={dog} scale={2}><Dog body={bodies[1]} /></group>
    </>
  )
}
const BESIDE = new THREE.Vector3(1.6, 0, 0.1)
const PLANK = new THREE.BoxGeometry(0.34, 0.09, 1.15)
const WOOD = new THREE.MeshStandardMaterial({ roughness: 0.9 })
const VEIL = [[-2.6, 3.4, 0.4, 9.5], [2.4, 3.7, 0.2, 9.5], [0, 2.5, 1.8, 11.5], [2.7, 1.5, 3, 10], [-2.8, 1.3, 3, 10], [0.6, 0.3, 4.4, 12.5]]

/** Clouds far below and between the islands, going by slowly. */
function Sea({ maps }: { maps: THREE.Texture[] }) {
  const g = useRef<THREE.Group>(null)
  const list = useMemo(() => { const r = seeded(21); return Array.from({ length: 34 }, (_, i) => ({ x: (r() - 0.5) * 150, y: -13 - r() * 7, up: -34 + r() * 74, w: 20 + r() * 20, i })) }, [])
  useFrame(({ clock }) => g.current?.children.forEach((c, i) => { c.position.x = ((((list[i].x + clock.elapsedTime * 0.5 + 75) % 150) + 150) % 150) - 75 }))
  return <group ref={g}>{list.map(c => <mesh key={c.i} position={[c.x, c.y + c.up * 0.52, -c.up * 0.78 - 8]} rotation-x={-0.5} scale={[c.i % 2 ? -c.w : c.w, c.w * 0.5, 1]} renderOrder={-3}><planeGeometry /><meshBasicMaterial map={maps[c.i % 3]} transparent opacity={0.8} depthWrite={false} color="#ffffff" /></mesh>)}</group>
}
