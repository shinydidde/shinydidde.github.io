'use client'

// One continuous landscape. Scrolling moves the camera along the trail behind
// me and Cherry while the light goes from dawn to a night campfire. The canvas
// is transparent: the sky (and my name) are DOM layers behind it, so the hills
// can overlap the letters.

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Bunny, Deer, Dog, Duck, GINGER_CAT, Owl, PALE_CAT, Songbird, WalkingCat } from './animals'
import { Mushroom, Rock, mat, seeded, softDot } from './creatures'
import { allReady, trailheadReady } from './sculpt'
import { keepStill } from './still'
import { WishFinder, Wished } from './Wish'
import { FestivalPiece, PathGarland } from './FestivalPieces'
import { getLook, getWish } from './festivals'
import { getStyle } from './wardrobe'
import { Me } from './me'
import { createParty, newBody } from './play'
import { barkTexture, evenLight, firMaterial, foliage, bamboo, bambooTexture, bush, firTree, firTrunk, flower, grassClump, groundTexture, leafTexture, leafTree, natural, pebble } from './flora'
import { FANTASY, MAREDUMILLI, type WorldId } from './worlds'
import { BRIGHT, Fantasy, OLD_STONES } from './fantasy'
import { CITY, City, Skyline, paving, type Lie } from './city'
import { Campfire, stone } from './Campfire'
import { Clouds, Mist, Pond, Stream, type Sky } from './nature'
import { Butterflies, Decoration, Drift, Rain, SkyThings, TrailTreat } from './festive'
import type { Theme } from './months'
import { ABOUT_AT, SKILLS_AT, campAt, educationAt, jobAt, trackTrail, trail } from './trail'

/* ---------- the lie of the land ---------- */

const { lerp, clamp, smoothstep } = THREE.MathUtils

const pathX = (d: number) => 2.4 * Math.sin(d * 0.085) + 1.1 * Math.sin(d * 0.19 + 1) - 0.93
const pathHeading = (d: number) => Math.atan2(pathX(d + 0.5) - pathX(d - 0.5), 1)

const POND = { d: ABOUT_AT + 9, off: 4.6, r: 2.6 }
const pondX = pathX(POND.d) + POND.off

/** Which land this is; set by TrailScene before anything is planted. */
let world: WorldId = 'forest'

// the stream of Maredumilli: runs beside the road and turns off before the camp
const climb = (d: number) => 5 * smoothstep(d, 38, 100)
let bend = 1e6 // where it turns away
const streamX = (d: number) => pathX(d) + 6.4 + 0.7 * Math.sin(d * 0.21) + 0.4 * Math.sin(d * 0.47 + 1) + 26 * smoothstep(d, bend, bend + 26)
const streamLevel = (d: number) => climb(d) - 0.5

/** What may stand at x, d without covering my name, seen from the trailhead. */
const roomFor = (x: number, d: number) => d > 0 && d < (world === 'city' ? 150 : 70) && Math.abs(x - pathX(0)) < d * (world === 'city' ? 0.8 : 0.62) ? groundY(pathX(0), 0) + 1.95 + d * (world === 'city' && window.innerWidth < 768 ? 0.12 : 0.23) - groundY(x, -d) : Infinity

function groundY(x: number, z: number) {
  const d = -z
  const off = Math.abs(x - pathX(d))
  // the trail climbs gently through the working years
  const base = climb(d)
  const rolling = Math.sin(x * 0.21 + d * 0.05) * 0.9 + Math.sin(d * 0.13 - x * 0.11) * 0.8 + Math.sin(x * 0.5 + d * 0.37) * 0.25
  const rise = world === 'city' ? 0.45 * smoothstep(off, 9, 34) * smoothstep(d, bend + 8, bend + 24) : smoothstep(off, 2.2, 15) // streets are level; the park at the end is not
  let y = base + rise * (2.3 + rolling * 1.5) + (world === 'city' ? 0 : smoothstep(off, 13, 34) * 5)
  if (world === 'maredumilli') {
    const bed = base - 0.95 + 0.12 * Math.sin(x * 3.1 + d * 1.7) + 0.1 * Math.sin(d * 2.9 - x)
    return lerp(bed, y, smoothstep(Math.abs(x - streamX(d)), 1.1, 3.1))
  }
  const toPond = Math.hypot(x - pondX, d - POND.d)
  y = lerp(-0.35, y, smoothstep(toPond, POND.r * 0.7, POND.r + 2.2))
  return y
}

/* ---------- time of day ---------- */

type Light = { sunrise?: number; top: string; low: string; sun: string; sunI: number; fill: string; fillI: number; night: number }
const DAWN: Light = { sunrise: 1, top: '#ff9f8a', low: '#ffe6bd', sun: '#ffd0a0', sunI: 2.6, fill: '#ffd9d0', fillI: 1.5, night: 0 }
const MORNING: Light = { top: '#74cbee', low: '#e2f6e4', sun: '#fff3d6', sunI: 3.0, fill: '#d3efff', fillI: 1.6, night: 0 }
const NOON: Light = { top: '#4fb8ec', low: '#d5f3ee', sun: '#fffaf0', sunI: 3.2, fill: '#d8f0ff', fillI: 1.6, night: 0 }
const LATE: Light = { sunrise: 0.25, top: '#7cc3e6', low: '#fff0bd', sun: '#ffe9b0', sunI: 3.1, fill: '#e8efe0', fillI: 1.5, night: 0 }
const GOLDEN: Light = { sunrise: 0.8, top: '#ff9a62', low: '#ffdf8c', sun: '#ffb45a', sunI: 3.0, fill: '#ffd3b0', fillI: 1.4, night: 0 }
const DUSK: Light = { top: '#6b4a9c', low: '#ff8f78', sun: '#ff8a6a', sunI: 1.4, fill: '#b79ad8', fillI: 1.0, night: 0.35 }
const EVENING: Light = { top: '#6f63b8', low: '#ffb59a', sun: '#ff9a7a', sunI: 1.1, fill: '#b3a0dc', fillI: 1.15, night: 0.55 }
const NIGHT: Light = { top: '#0b1233', low: '#27346f', sun: '#9fb4ff', sunI: 0.55, fill: '#5d6fc0', fillI: 0.7, night: 1 }

/** Daylight as it is: a strong sun, and shade that is really darker. */
const contrast = ([d, l]: [number, Light]): [number, Light] => [d, l.night ? l : { ...l, sunI: l.sunI * 1.2, fillI: l.fillI * 0.92 }]

function lightKeys(jobs: number, { sky, snowCaps }: Theme): [number, Light][] {
  const edu = educationAt(jobs)
  const camp = campAt(jobs)
  const keys: [number, Light][] = [[0, DAWN], [ABOUT_AT, MORNING], [SKILLS_AT, NOON], [jobAt(Math.max(jobs - 3, 0)), LATE], [edu - 3, GOLDEN], [edu + 1, GOLDEN], [camp - 8, DUSK], [camp - 2, NIGHT]]
  // in the city evening falls earlier, while there are still windows and lamps to see it by
  if (world === 'city' || world === 'fantasy') keys.splice(3, 5, [jobAt(Math.max(jobs - 4, 0)), LATE], [jobAt(Math.max(jobs - 2, 0)) + 3, GOLDEN], [edu - 4, EVENING], [edu + 3, EVENING], [camp - 4, NIGHT])
  if (!sky) return keys.map(contrast)
  // the month tints the daylight
  const tint = new THREE.Color(sky[0])
  const mix = (hex: string, k: number, to = tint) => `#${new THREE.Color(hex).lerp(to, k).getHexString()}`
  const cool = new THREE.Color('#f4f8ff')
  const snow = snowCaps ? 0.7 : 0 // whiter light, so snow looks like snow even at dawn
  return keys.map(contrast).map(([d, l]) => [d, l.night ? l : { ...l, top: mix(l.top, sky[1]), low: mix(l.low, sky[1] * 0.6), sunI: l.sunI * (snowCaps ? (d ? 0.78 : 1) : 1 - sky[1] * 0.35), sun: mix(l.sun, snow, cool), fill: mix(l.fill, snow, cool), fillI: l.fillI * (snowCaps && !d ? 1.25 : 1) }])
}

/* ---------- terrain ---------- */

/** Breaks up the ground close by: patches in the turf; ruts, damp spots and grit on the path. */
export function weather(sh: { vertexShader: string; fragmentShader: string }, road: boolean, stones = '') {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float worn; varying float vWorn; varying vec3 vLand;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorn = worn; vLand = position;')
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vWorn; varying vec3 vLand;
      float grit(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(grit(i), grit(i + vec2(1, 0)), f.x), mix(grit(i + vec2(0, 1)), grit(i + vec2(1, 1)), f.x), f.y); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 q = vLand.xz;
        float near = 1.0 - smoothstep(8.0, 26.0, length(vViewPosition));
        float big = soft(q * 0.55) * 0.6 + soft(q * 1.7) * 0.4;
        float fine = soft(q * 19.0) * 0.6 + soft(q * 47.0) * 0.4;
        float edge = smoothstep(0.35, 0.65, vWorn + (soft(q * 5.0) - 0.5) * 0.75 * step(0.01, vWorn) * step(vWorn, 0.99));
        vec3 path = diffuseColor.rgb * mix(0.72, 1.14, big) * (1.0 + (fine - 0.5) * 0.55 * near);
        path *= 1.0 - 0.3 * near * step(0.86, soft(q * 31.0)); // small stones and the holes they leave
        ${road ? `// tar: pale grit in it, darker where it was mended, dust along its edges
        path = diffuse * vColor.rgb * (0.78 + 0.16 * big) * (1.0 + (fine - 0.5) * 0.4 * near) + 0.2 * near * smoothstep(0.76, 0.95, soft(q * 63.0));
        path = mix(path * vec3(0.94, 0.97, 1.05), vec3(0.4, 0.33, 0.24), 0.55 * (1.0 - smoothstep(0.55, 0.95, vWorn)));` : ''}
        vec3 turf = diffuseColor.rgb * mix(0.7, 1.2, big);
        diffuseColor.rgb = mix(turf, path, edge);
        ${stones}
      }`)
}

function Terrain({ length, theme }: { length: number; theme: Theme }) {
  const geo = useMemo(() => {
    const W = 96
    const L = length + 90
    const g0 = new THREE.PlaneGeometry(W, L, world === 'maredumilli' ? 200 : 120, Math.round(L / 0.7))
    g0.rotateX(-Math.PI / 2)
    g0.translate(0, 0, -L / 2 + 18)
    const p0 = g0.attributes.position
    const rand = seeded(5)
    for (let i = 0; i < p0.count; i++) {
      const z = p0.getZ(i)
      // squeeze columns toward the trail so it gets the detail
      const u = p0.getX(i) / (W / 2)
      const x = pathX(-z) + Math.sign(u) * Math.pow(Math.abs(u), 1.7) * (W / 2)
      p0.setXYZ(i, x, groundY(x, z), z)
    }
    const pos = p0
    const colors = new Float32Array(pos.count * 3)
    const uv = g0.attributes.uv
    const [meadow, woods, hills, late, gold, camp] = theme.ground.map(c => theme.snowCaps ? c : natural(c, 0.6))
    const bands: [number, string][] = [[0, meadow], [SKILLS_AT, woods], [SKILLS_AT + 14, hills], [length * 0.72, late], [length - 14, gold], [length + 2, camp]]
    const a = new THREE.Color()
    const b = new THREE.Color()
    const sand = new THREE.Color(natural(theme.path, 0.5)).lerp(new THREE.Color('#8f7356'), world === 'maredumilli' ? 0.06 : theme.snowCaps ? 0.2 : 0.5)
    const turf = theme.grass.concat(theme.lateGrass).map(c => new THREE.Color(natural(c, world === 'maredumilli' ? 0.4 : 0.8)))
    const worn = new Float32Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const d = -pos.getZ(i)
      let k = 0
      while (k < bands.length - 2 && bands[k + 1][0] < d) k++
      a.set(bands[k][1]).lerp(b.set(bands[k + 1][1]), clamp((d - bands[k][0]) / (bands[k + 1][0] - bands[k][0]), 0, 1))
      // between the blades: the same green, in their shade
      if (!theme.snowCaps) a.lerp(d < length * 0.7 ? turf[0] : turf[turf.length - 1], 0.55).multiplyScalar(world === 'maredumilli' ? 0.82 : 0.62)
      // drifts of lighter and darker turf, and an edge worn into the grass
      a.multiplyScalar(0.9 + 0.1 * Math.sin(x * 0.9 + d * 0.35) * Math.sin(d * 0.6 - x * 0.4) + rand() * 0.06)
      // stones and sand along the water
      if (world === 'maredumilli') a.lerp(b.set('#6f5f4c'), 1 - smoothstep(Math.abs(x - streamX(d)), 1.2, 2.0))
      const off = Math.abs(x - pathX(d)) + 0.16 * Math.sin(d * 1.9) + 0.1 * Math.sin(d * 4.3 + x)
      worn[i] = world === 'city' ? 0 : 1 - smoothstep(off, 0.85, 1.5)
      a.lerp(b.copy(sand).multiplyScalar(0.88 + rand() * 0.08), worn[i])
      a.toArray(colors, i * 3)
      uv.setXY(i, x / 2.2, d / 2.2)
    }
    g0.setAttribute('worn', new THREE.BufferAttribute(worn, 1))
    g0.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g0.computeVertexNormals()
    return g0
  }, [length, theme])
  const grain = useMemo(groundTexture, [])
  const earth = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 1, color: theme.snowCaps ? new THREE.Color(1.5, 1.5, 1.53) : '#ffffff' })
    const road = world === 'maredumilli'
    const stones = world === 'city' ? paving(length - 5, { x: pondX, d: POND.d, r: POND.r }, !!theme.snowCaps) : world === 'fantasy' ? OLD_STONES : ''
    m.onBeforeCompile = sh => weather(sh, road, stones)
    m.customProgramCacheKey = () => `ground ${road} ${stones}`
    return m
  }, [grain, theme, length])
  useEffect(() => () => earth.dispose(), [earth])
  useEffect(() => () => geo.dispose(), [geo])
  useEffect(() => () => grain.dispose(), [grain])
  return (
    <mesh geometry={geo} material={earth} receiveShadow />
  )
}

const RANGES = [ // distance, height, lift, how much of its own blue shows through the haze
  { z: -90, tall: 9, base: 0, own: 0.42 },
  { z: -115, tall: 17, base: 2, own: 0.3 },
  { z: -145, tall: 30, base: 3, own: 0.2 },
  { z: -180, tall: 48, base: 4, own: 0.12 },
]
const HILLS = [ // old, round and wooded
  { z: -80, tall: 13, base: 1, own: 0.62 },
  { z: -110, tall: 21, base: 2, own: 0.45 },
  { z: -145, tall: 31, base: 3, own: 0.3 },
  { z: -180, tall: 42, base: 4, own: 0.18 },
]
/** Mountain ranges that travel with the camera, each paler than the one before and sunk in mist at the foot. */
export function Ridges({ hills = world === 'maredumilli' }: { hills?: boolean }) {
  const g = useRef<THREE.Group>(null)
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const { scene } = useThree()
  const ranges = hills ? HILLS : RANGES
  const geos = useMemo(() => ranges.map(({ tall, base }, k) => {
    const rand = seeded(21 + k)
    const waves = Array.from({ length: 7 }, (_, o) => ({ f: 0.018 * Math.pow(1.95, o), a: Math.pow(0.52, o), p: rand() * 6.28 }))
    const n = 260, half = 190
    const pos: number[] = [], col: number[] = [], idx: number[] = []
    for (let i = 0; i <= n; i++) {
      const x = -half + (2 * half * i) / n
      // sharp crests, wide valleys
      const h = hills
        ? 0.5 + 0.34 * Math.sin(x * 0.034 + waves[0].p) + 0.2 * Math.sin(x * 0.071 + waves[1].p) + (k < 2 ? 0.018 * Math.abs(Math.sin(x * 1.3 + waves[2].p)) + 0.012 * Math.abs(Math.sin(x * 2.9)) : 0)
        : waves.reduce((s, w) => s + (1 - Math.abs(Math.sin(x * w.f + w.p))) * w.a, 0) / 2
      const top = base + tall * h * (0.45 + 0.55 * smoothstep(Math.abs(x), 0, 75))
      for (const [y, a] of [[top, 1], [top * 0.55, 0.72], [-6, 0]]) { pos.push(x, y, 0); col.push(1, 1, 1, a) }
      if (i < n) for (const r of [0, 1]) { const q = i * 3 + r; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3) }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4))
    geo.setIndex(idx)
    return geo
  }), [ranges, hills])
  useEffect(() => () => geos.forEach(x => x.dispose()), [geos])
  const tint = useMemo(() => new THREE.Color(hills ? '#2f6650' : '#2b5a72'), [hills])
  useFrame(({ camera }) => {
    if (g.current) g.current.position.set(camera.position.x * 0.8, camera.position.y - 4.5, camera.position.z)
    mats.current.forEach((m, k) => {
      if (m && scene.fog) m.color.copy(scene.fog.color).lerp(tint, ranges[k].own)
    })
  })
  return (
    <group ref={g}>
      {geos.map((geo, k) => (
        <mesh key={k} geometry={geo} position={[0, 0, ranges[k].z]} renderOrder={-5 - k}>
          <meshBasicMaterial ref={m => { mats.current[k] = m }} fog={false} vertexColors transparent depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- planting ---------- */

type Spot = { x: number; z: number; s: number; turn: number; c: string }
type Clear = { d: number; off: number; r: number }

/** Scatters spots beside the trail, leaving the path, pond and animals clear. */
function scatter(seed: number, tries: number, length: number, opts: {
  min: number; max: number; density: (d: number) => number; size: [number, number]; colors: (d: number, r: number) => string; clear: Clear[]; tall?: number // height of a full-size tree
}) {
  const rand = seeded(seed)
  const out: Spot[] = []
  for (let i = 0; i < tries; i++) {
    const d = -10 + rand() * (length + 60)
    const side = rand() < 0.5 ? -1 : 1
    const off = side * (opts.min + Math.pow(rand(), 1.5) * (opts.max - opts.min))
    let s = opts.size[0] + rand() * (opts.size[1] - opts.size[0])
    const turn = rand() * 6.28
    const c = opts.colors(d, rand())
    if (rand() > opts.density(d)) continue
    // tall trees keep back from the trailhead so my name in the sky stays readable
    if (opts.tall && d < 40 && Math.abs(off) < 12 - Math.max(0, d - 26) * 0.6) continue
    const x = pathX(d) + off
    if (world === 'maredumilli' ? Math.abs(x - streamX(d)) < (opts.tall ? 2.6 : 1.75) : Math.hypot(x - pondX, d - POND.d) < POND.r + 0.7) continue
    if (opts.clear.some(k => Math.hypot(d - k.d, off - k.off) < k.r)) continue
    // seen from the trailhead, trees in line with my name stay below it
    if (opts.tall && d > 0 && d < 70 && Math.abs(x - pathX(0)) < d * 0.62) {
      s = Math.min(s, roomFor(x, d) / opts.tall)
      if (s < 0.45) continue
    }
    out.push({ x, z: -d, s, turn, c })
  }
  return out
}

const STRETCH = 14 // metres of trail drawn or skipped together

type Planting = { geo: THREE.BufferGeometry; spots: Spot[]; material: THREE.Material; tinted?: boolean; shadow?: boolean; reach?: number }

/** Many copies of one plant, split along the trail so whatever is behind us or too far ahead costs nothing. */
function Instances({ spots, ...rest }: Planting) {
  const stretches = useMemo(() => {
    const m = new Map<number, Spot[]>()
    spots.forEach(p => {
      const k = Math.floor(-p.z / STRETCH)
      if (!m.has(k)) m.set(k, [])
      m.get(k)!.push(p)
    })
    return [...m]
  }, [spots])
  return <>{stretches.map(([k, list]) => <Stretch key={k} from={k * STRETCH} spots={list} {...rest} />)}</>
}

function Stretch({ from, geo, spots, material, tinted = false, shadow = true, reach = 90 }: Planting & { from: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    spots.forEach((p, i) => {
      o.position.set(p.x, groundY(p.x, p.z) - (reach < 45 ? 0.015 : 0.04), p.z)
      o.rotation.y = p.turn
      o.scale.setScalar(p.s)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      if (tinted) mesh.setColorAt(i, c.set(p.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [spots, tinted, reach])
  useFrame(({ camera }) => {
    const at = -camera.position.z
    if (ref.current) ref.current.visible = from + STRETCH > at - 3 && from < at + reach
  })
  return <instancedMesh ref={ref} args={[geo, material, spots.length]} castShadow={shadow} receiveShadow={!shadow} frustumCulled={false} />
}

function Plants({ swept, length, clear, small, theme }: { swept: Clear[]; length: number; clear: Clear[]; small: boolean; theme: Theme }) {
  const geos = useMemo(() => {
    const ghats = world === 'maredumilli'
    const [oak, birch] = [leafTree(small ? 200 : ghats ? 520 : 420, 31, 1.12, ghats), leafTree(small ? 170 : ghats ? 420 : 340, 58, 0.78, ghats)]
    const bloom = flower()
    const canes = ghats ? bamboo(small ? 9 : 16) : null
    return {
      fir: canes?.leaves ?? firTree(small ? 80 : 130), firTrunk: canes?.wood ?? firTrunk(),
      oakLeaves: oak.leaves, oakWood: oak.wood, birchLeaves: birch.leaves, birchWood: birch.wood, bush: bush(small ? 46 : 80), pebble: pebble(),
      clump: grassClump(small ? 14 : 24), ...bloom,
    }
  }, [small])
  useEffect(() => () => Object.values(geos).forEach(g => g.dispose()), [geos])

  const wind = useRef<{ value: number }>({ value: 0 })
  const mats = useMemo(() => {
    const sway = (m: THREE.MeshStandardMaterial, how: string) => {
      const before = m.onBeforeCompile
      const own = m.customProgramCacheKey()
      m.onBeforeCompile = (sh, gl) => {
        if (m.map) before.call(m, sh, gl)
        else evenLight(sh)
        sh.uniforms.uTime = wind.current
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>\n${how}`)
      }
      m.customProgramCacheKey = () => own + how
      return m
    }
    const rustle = 'float gust = uTime * 1.3 + instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.5; transformed.x += sin(gust + position.y * 1.4) * 0.012 * position.y; transformed.z += sin(gust * 1.7 + position.x * 5.0) * 0.012;'
    const blow = 'float bend = position.y * position.y; transformed.x += (sin(uTime * 1.7 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.7) + 0.4 * sin(uTime * 4.1 + instanceMatrix[3].x * 5.0)) * bend * 0.55;'
    const bark = barkTexture()
    return {
      leaves: sway(foliage(leafTexture()), rustle),
      needles: sway(world === 'maredumilli' ? foliage(bambooTexture()) : firMaterial(), rustle),
      bark: new THREE.MeshStandardMaterial({ map: bark, color: '#8a6a50', roughness: 1 }),
      darkBark: world === 'maredumilli' ? new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8c9a4a', roughness: 0.6 }) : new THREE.MeshStandardMaterial({ map: bark, color: '#6d5140', roughness: 1 }),
      grass: sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), blow),
      petals: sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), blow),
      stone: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }),
      heart: sway(new THREE.MeshStandardMaterial({ color: '#e8a91c', roughness: 0.9 }), blow),
      stem: sway(new THREE.MeshStandardMaterial({ color: '#567d36', side: THREE.DoubleSide, roughness: 0.9 }), blow),
    }
  }, [])
  useEffect(() => {
    // frost: lift the painted textures so snow on leaves and grass reads white, not grey
    const k = theme.snowCaps ? 1.6 : 1
    if (world === 'fantasy') mats.leaves.color.copy(BRIGHT)
    else mats.leaves.color.setScalar(k)
    mats.grass.color.setScalar(k)
    if (mats.needles.userData.snow) mats.needles.userData.snow.value = theme.snowCaps ? 1 : 0
  }, [mats, theme])
  useEffect(() => () => Object.values(mats).forEach(m => { m.map?.dispose(); m.dispose() }), [mats])
  useFrame(({ clock }) => { wind.current.value = clock.elapsedTime })

  const sets = useMemo(() => {
    const forest = (d: number) => Math.exp(-Math.pow((d - SKILLS_AT - 6) / 11, 2))
    const autumn = (d: number) => smoothstep(d, length * 0.55, length * 0.85)
    const k = small ? 0.55 : 1
    const ghats = world === 'maredumilli'
    // plants of a kind grow together
    const patch = (x: number, z: number, k: number) => 0.5 + 0.25 * (Math.sin(x * k + 1.3 * Math.sin(z * k * 0.7)) + Math.sin(z * k * 1.3 + 1.7 * Math.sin(x * k * 0.6 + 2)))
    const pick = (list: string[], r: number) => list[Math.floor(r * list.length)]
    const city = world === 'city'
    // in the city plants keep to the green strip, until the park
    const planted = (p: Spot) => { const off = Math.abs(p.x - pathX(-p.z)); return !city || -p.z > length - 3 || (off > CITY.walk + 0.2 && off < CITY.green - 0.12) }
    const park = (p: Spot) => !city || -p.z > length - 1
    const avenue: Spot[] = []
    if (city) for (let d = 15, i = 0; d < length - 3; d += 3.4, i++) {
      const off = (i % 2 ? 1 : -1) * 3.35
      const x = pathX(d) + off
      if (clear.some(k => Math.hypot(d - k.d, off - k.off) < k.r * 0.62) || Math.hypot(x - pondX, d - POND.d) < POND.r + 1.6) continue
      avenue.push({ x, z: -d, s: Math.min(0.92 + 0.1 * Math.sin(i * 7), roomFor(x, d) / 4.7), turn: i * 2.1, c: natural(pick(d > length * 0.6 ? theme.lateTrees : theme.trees, (i * 0.37) % 1), 0.5) })
    }
    const broad = scatter(2, (ghats ? 1250 : 560) * k, length, {
      min: 4.6, max: 32, size: ghats ? [1, 2.1] : [0.75, 1.6], clear, tall: ghats ? 5.3 : 4.6, density: d => ghats ? 0.4 + forest(d) * 0.5 : 0.34 - forest(d) * 0.1,
      colors: (d, r) => natural(r * 0.999 < autumn(d) ? pick(theme.lateTrees, (r * 7) % 1) : pick(theme.trees, (r * 13) % 1), ghats ? 0.15 : world === 'fantasy' ? 0.12 : 0.62),
    })
    return {
      oaks: broad.filter((p, i) => i % 5 < 3 && park(p)).concat(avenue.filter((_, i) => i % 3)), birches: broad.filter((p, i) => i % 5 >= 3 && park(p)).concat(avenue.filter((_, i) => !(i % 3))),
      bushes: scatter(6, (ghats ? 1150 : 620) * k, length, {
        min: 2.7, max: 24, size: [0.6, 1.9], clear, density: d => 0.4 + forest(d) * 0.5,
        colors: (d, r) => natural(r < autumn(d) * 0.6 ? pick(theme.lateGrass, (r * 9) % 1) : pick(theme.grass, (r * 11) % 1), ghats ? 0.1 : 0.55),
      }).filter(p => planted(p) && (park(p) || (-p.z * 7) % 1 < 0.3)).map(p => (park(p) ? p : { ...p, s: p.s * 0.55 })),
      pebbles: scatter(7, small ? 500 : 1300, length, {
        min: 0.05, max: 2, size: [0.25, 1.15], clear: swept, density: () => 1, colors: (_, r) => pick(['#8d8378', '#a4998b', '#776f68', '#b3a590'], r),
      }).filter(park),
      pines: scatter(1, (ghats ? 330 : 900) * k, length, {
        min: 4.2, max: ghats ? 20 : 34, size: ghats ? [0.7, 1.25] : [0.75, 1.75], clear, tall: ghats ? 6.1 : 4.6, density: d => ghats ? 0.45 : 0.16 + forest(d) * 0.75 + smoothstep(d, length - 12, length) * 0.4,
        colors: (_, r) => natural(pick(theme.pines, r), ghats ? 0.1 : 0.6),
      }).filter(() => !city),
      grass: scatter(3, Math.round((small ? 12000 : 38000) * theme.grassAmount), length, {
        min: 1.02, max: ghats ? 17 : 14, size: [0.75, 1.5], clear: swept, density: () => 1,
        colors: (d, r) => natural(r < autumn(d) ? pick(theme.lateGrass, (r * 9) % 1) : pick(theme.grass, (r * 9) % 1), ghats ? 0.35 : 0.8),
      }).filter(planted).map(p => {
        // taller and shorter stands, short where people walk
        const off = Math.abs(p.x - pathX(-p.z))
        return { ...p, s: p.s * lerp(0.62, 1.4, patch(p.x, p.z, 0.8)) * lerp(0.5, 1, smoothstep(off, 1.05, 1.9)) * (park(p) ? 1 : 0.62) }
      }),
      flowers: scatter(4, Math.round((small ? 1100 : 2600) * theme.flowerAmount), length, {
        min: 1.5, max: 10, size: [0.42, 0.85], clear: swept, density: d => 1 - forest(d) * 0.7,
        colors: () => '',
      }).filter(p => planted(p) && patch(p.x, p.z, 0.62) > (city ? 0.45 : 0.6)).map(p => ({ ...p, c: natural(pick(theme.flowers, Math.min(0.999, patch(p.z, p.x, 0.21))), 0.3) })),
    }
  }, [length, clear, swept, small, theme])

  const near = small ? 26 : 40 // small plants are lost beyond this
  return (
    <>
      <Instances geo={geos.fir} spots={sets.pines} material={mats.needles} tinted />
      <Instances geo={geos.firTrunk} spots={sets.pines} material={mats.darkBark} />
      <Instances geo={geos.oakLeaves} spots={sets.oaks} material={mats.leaves} tinted />
      <Instances geo={geos.oakWood} spots={sets.oaks} material={mats.bark} />
      <Instances geo={geos.birchLeaves} spots={sets.birches} material={mats.leaves} tinted />
      <Instances geo={geos.birchWood} spots={sets.birches} material={mats.bark} />
      <Instances geo={geos.bush} spots={sets.bushes} material={mats.leaves} tinted reach={60} />
      <Instances geo={geos.pebble} spots={sets.pebbles} material={mats.stone} tinted shadow={false} reach={near} />
      <Instances geo={geos.clump} spots={sets.grass} material={mats.grass} tinted shadow={false} reach={near} />
      <Instances geo={geos.petals} spots={sets.flowers} material={mats.petals} tinted shadow={false} reach={near} />
      <Instances geo={geos.heart} spots={sets.flowers} material={mats.heart} shadow={false} reach={near} />
      <Instances geo={geos.stem} spots={sets.flowers} material={mats.stem} shadow={false} reach={near} />
    </>
  )
}

/* ---------- things standing on the ground ---------- */

/** Shadows from the parts big enough to notice; eyes, bulbs and noses are skipped to save draws. */
function castShadows(root: THREE.Object3D | null) {
  if (!root) return
  root.updateWorldMatrix(true, true)
  const size = new THREE.Vector3()
  root.traverse(o => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
    m.getWorldScale(size)
    if (m.userData.noShadow) return
    m.castShadow = m.geometry.boundingSphere!.radius * Math.max(size.x, size.y, size.z) > 0.09
  })
}

/** Stands children on the ground `off` metres to the right of the trail, facing `turn` (0 = toward the camera). */
function At({ d, off, turn = 0, scale = 1, lift = 0, children }: { d: number; off: number; turn?: number; scale?: number; lift?: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const x = pathX(d) + off
  useEffect(() => {
    castShadows(g.current)
  }, [])
  // skip drawing (and animating shadows for) anything well out of view
  useFrame(({ camera }) => {
    if (g.current) g.current.visible = Math.abs(-camera.position.z + 12 - d) < 34
  })
  return (
    <group ref={g} position={[x, groundY(x, -d) + lift, -d]} rotation={[0, turn, 0]} scale={scale}>
      {children}
    </group>
  )
}

export type Result = { value: string; label: string } | null

/** Wooden signpost: where and since when, and the best result from there. */
function Signpost({ year, place, result }: { year: string; place: string; result: Result }) {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null)
  useEffect(() => {
    let t: THREE.CanvasTexture | null = null
    let alive = true
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display') || 'sans-serif'
    const draw = () => {
      if (!alive) return
      const c = document.createElement('canvas')
      c.width = 640
      c.height = 320
      const ctx = c.getContext('2d')!
      const rand = seeded(+year || 1)
      // two pale planks with a little grain
      ctx.fillStyle = '#f6e7c8'
      ctx.fillRect(0, 0, 640, 320)
      for (let i = 0; i < 70; i++) {
        const y = rand() * 320
        ctx.strokeStyle = `rgba(150,104,58,${0.05 + rand() * 0.13})`
        ctx.lineWidth = 1 + rand() * 2.5
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.bezierCurveTo(200, y + rand() * 12 - 6, 420, y + rand() * 12 - 6, 640, y + rand() * 8 - 4)
        ctx.stroke()
      }
      ctx.fillStyle = '#14302b'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const line = (text: string, px: number, y: number) => { ctx.font = `800 ${px}px ${family}`; ctx.fillText(text, 320, y, 590) }
      if (result) {
        line(`${place} ${year}`, 58, 50)
        ctx.fillStyle = 'rgba(96,60,30,0.55)'
        ctx.fillRect(0, 92, 640, 4)
        ctx.fillStyle = '#b3122b'
        line(result.value, result.value.length > 6 ? 118 : 160, 180)
        ctx.fillStyle = '#14302b'
        line(result.label, 54, 283)
      } else {
        line(year, 206, 112)
        line(place, 78, 266)
      }
      t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      setTex(t)
    }
    document.fonts.load(`800 190px ${family}`, year + place + (result ? result.value + result.label : '')).then(draw, draw)
    return () => { alive = false; t?.dispose() }
  }, [year, place, result])
  return (
    <group>
      {[-0.62, 0.62].map(x => (
        <mesh key={x} material={mat('#7b4f35')} position={[x, 0.85, -0.06]}>
          <boxGeometry args={[0.11, 1.8, 0.11]} />
        </mesh>
      ))}
      <mesh material={mat('#a56b45')} position={[0, 1.4, 0]}>
        <boxGeometry args={[1.82, 0.94, 0.1]} />
      </mesh>
      {tex && (
        <mesh position={[0, 1.4, 0.056]}>
          <planeGeometry args={[1.68, 0.8]} />
          <meshStandardMaterial map={tex} roughness={0.9} />
        </mesh>
      )}
    </group>
  )
}

/* ---------- me and Cherry ---------- */

const ME_SCALE = 3.3
const DOG_SCALE = 2
const CAT_SCALE = 1.9
const SITTING = newBody({ sit: 1 }) // the cats wait at the camp

/** Cherry and me, walking as fast as the visitor scrolls (see play.ts). */
function Walkers({ end, umbrella, reduced }: { end: number; umbrella: boolean; reduced: boolean }) {
  const [style] = useState(getStyle) // today's dress, this month's hair
  const [party] = useState(() => createParty({ pathX, pathHeading, groundY, end }, !reduced))
  const groups = useRef<(THREE.Group | null)[]>([])
  const at = useRef<number | null>(null)
  useEffect(() => { groups.current.forEach(castShadows) }, [])
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const want = Math.min(trail.target + 6.6, end)
    if (at.current === null) at.current = want
    const prev = at.current
    at.current += (want - prev) * (1 - Math.exp(-dt * 3.2))
    party.update(at.current, (at.current - prev) / Math.max(dt, 1e-3), dt)
    party.all.forEach((w, i) => {
      const g = groups.current[i]
      if (!g) return
      g.position.set(w.x, w.y, w.z)
      g.rotation.y = w.heading
    })
  })
  const [me, cherry] = party.all
  const hold = (i: number) => (el: THREE.Group | null) => { groups.current[i] = el }
  return (
    <>
      <group ref={hold(0)} scale={ME_SCALE}><Me body={me.body} outfit={style.outfit} ends={style.hair} umbrella={umbrella} /></group>
      <group ref={hold(1)} scale={DOG_SCALE}><Dog body={cherry.body} /></group>
    </>
  )
}

/* ---------- sky ---------- */

function NightSky({ night }: { night: { current: number } }) {
  const g = useRef<THREE.Group>(null)
  const stars = useRef<THREE.PointsMaterial>(null)
  const moon = useRef<THREE.MeshBasicMaterial>(null)
  const geo = useMemo(() => {
    const rand = seeded(77)
    const pos = new Float32Array(900 * 3)
    for (let i = 0; i < 900; i++) {
      const a = (rand() - 0.5) * 2.8
      const e = 0.05 + rand() * 1.1
      new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(170).toArray(pos, i * 3)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3))
  }, [])
  useFrame(({ camera, clock }) => {
    if (!g.current) return
    g.current.visible = night.current > 0.01
    g.current.position.copy(camera.position)
    if (stars.current) stars.current.opacity = night.current * (0.85 + Math.sin(clock.elapsedTime * 1.4) * 0.12)
    if (moon.current) moon.current.opacity = night.current
  })
  return (
    <group ref={g} renderOrder={-10}>
      <points geometry={geo}>
        <pointsMaterial ref={stars} map={softDot()} size={1.5} transparent depthWrite={false} fog={false} color="#fff6d8" />
      </points>
      <mesh position={[74, 40, -140]}>
        <circleGeometry args={[7, 40]} />
        <meshBasicMaterial ref={moon} color="#fff3c9" transparent fog={false} />
      </mesh>
    </group>
  )
}

/** Drifting motes: snow in December, fireflies at the camp. */
function Motes({ count, box, size, color, fall, follow, at }: { count: number; box: [number, number, number]; size: number; color: string; fall: number; follow?: boolean; at?: [number, number, number] }) {
  const ref = useRef<THREE.Points>(null)
  const { geo, seeds } = useMemo(() => {
    const rand = seeded(count)
    const pos = new Float32Array(count * 3)
    const seeds = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = (rand() - 0.5) * box[k]
      seeds[i] = rand() * 6.28
    }
    return { geo: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), seeds }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])
  useFrame(({ camera, clock }, dt) => {
    if (follow && ref.current) ref.current.position.set(camera.position.x, camera.position.y + 1, camera.position.z - box[2] / 2)
    const p = geo.attributes.position as THREE.BufferAttribute
    const t = clock.elapsedTime
    for (let i = 0; i < count; i++) {
      let y = p.getY(i) - fall * Math.min(dt, 0.1) * (0.6 + (seeds[i] % 1)) + (fall ? 0 : Math.sin(t + seeds[i]) * 0.003)
      if (y < -box[1] / 2) y = box[1] / 2
      p.setXYZ(i, p.getX(i) + Math.sin(t * 0.7 + seeds[i]) * 0.004, y, p.getZ(i))
    }
    p.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo} position={at} frustumCulled={false}>
      <pointsMaterial map={softDot()} size={size} color={color} transparent opacity={0.95} depthWrite={false} fog={false} />
    </points>
  )
}

/** Fireworks over the camp at night, or in daylight (`day`) over the trailhead, in deeper colours that show on a pale sky. */
function Fireworks({ at, night, day = false }: { at: [number, number, number]; night: { current: number }; day?: boolean }) {
  const N = 64, TAIL = 9 // rays, and sparks trailing along each
  const life = 2.4
  const bursts = useMemo(() => Array.from({ length: day ? 6 : 4 }, (_, k) => ({
    geo: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * TAIL * 3), 3)),
    m: new THREE.PointsMaterial({ map: softDot(), size: day ? 0.62 : 0.8, transparent: true, depthWrite: false, fog: false, blending: day ? THREE.NormalBlending : THREE.AdditiveBlending }),
    // evenly round, so each opens like a flower
    dirs: Array.from({ length: N }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / N
      const flat = Math.sqrt(1 - y * y)
      return new THREE.Vector3(Math.cos(i * 2.39996) * flat, y, Math.sin(i * 2.39996) * flat).multiplyScalar((day ? 4.6 : 6) + Math.random() * 0.9)
    }),
    o: new THREE.Vector3(), age: life - k * 0.4, k,
  })), [day])
  useFrame((_, dt) => bursts.forEach(b => {
    b.age += dt
    if (b.age > life) {
      b.age = 0
      // by day each keeps to its own part of the sky, so they fill it from side to side
      if (day) b.o.set((((b.k * 5) % 6) - 2.5) * 7.5 + (Math.random() - 0.5) * 4, 12.5 + Math.random() * 7, -30 - Math.random() * 6)
      else b.o.set((Math.random() - 0.5) * 46, 14 + Math.random() * 12, -30 - Math.random() * 12)
      b.m.color.set((day ? ['#e0115f', '#ffb000', '#0a8fd6', '#7a2fe0', '#ff4d1a'] : ['#ff5d8f', '#ffd23f', '#7be0ff', '#b8f53a', '#ff8a3d'])[Math.floor(Math.random() * 5)])
    }
    const t = b.age / life
    const p = b.geo.attributes.position as THREE.BufferAttribute
    for (let j = 0; j < TAIL; j++) {
      const then = Math.max(0, t - j * 0.018 * (1 + t)) // where the spark was a moment ago
      const e = 1 - Math.pow(1 - then, 3.4)
      const drop = (then * life) ** 2 * 0.55
      b.dirs.forEach((v, i) => p.setXYZ(i * TAIL + j, b.o.x + v.x * e, b.o.y + v.y * e - drop, b.o.z + v.z * e))
    }
    p.needsUpdate = true
    b.m.opacity = Math.min(1, Math.max(0, 1 - t) * 1.7) * (day ? 1 - smoothstep(trail.target, 5, 12) : night.current)
  }))
  return <group position={at}>{bursts.map((b, i) => <points key={i} geometry={b.geo} material={b.m} frustumCulled={false} />)}</group>
}

/* ---------- camera and light ---------- */

function Director({ jobs, small, reduced, night, sky, theme }: { jobs: number; small: boolean; reduced: boolean; night: { current: number }; sky: Sky; theme: Theme }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.HemisphereLight>(null)
  const front = useRef<THREE.DirectionalLight>(null) // soft light from the visitor's side, so faces read
  const { scene, size } = useThree()
  const s = useRef({ d: -1, side: 0, mx: 0, my: 0 })
  const skyNow = useRef(sky)
  const keys = useMemo(() => lightKeys(jobs, theme), [jobs, theme])
  const c = useMemo(() => ({ top: new THREE.Color(), low: new THREE.Color(), b: new THREE.Color(), look: new THREE.Vector3() }), [])

  useEffect(() => trackTrail(), [])
  useEffect(() => {
    scene.fog = new THREE.Fog('#ffe6bd', 20, 96)
    if (sun.current) scene.add(sun.current.target)
    if (front.current) scene.add(front.current.target)
    return () => { scene.fog = null }
  }, [scene])

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const st = s.current
    const k = st.d < 0 || reduced ? 1 : 1 - Math.exp(-dt * 3.4)
    st.d = Math.max(0, st.d) + (trail.target - Math.max(0, st.d)) * k
    st.side += (trail.side - st.side) * k
    st.mx += (trail.mx - st.mx) * (1 - Math.exp(-dt * 3))
    st.my += (trail.my - st.my) * (1 - Math.exp(-dt * 3))

    const d = st.d
    const cx = pathX(d) * 0.75 + pathX(d + 6) * 0.25
    camera.position.set(cx + (reduced ? 0 : st.mx * 0.35), groundY(pathX(d), -d) + 1.95 - (reduced ? 0 : st.my * 0.15), -d)
    const ld = d + 10
    c.look.set(pathX(ld) * 0.8 + cx * 0.2 + (reduced ? 0 : st.mx * 0.8), groundY(pathX(ld), -ld) + 2.35, -ld)
    camera.lookAt(c.look)
    // slide the picture away from whichever side the text is on
    const cam = camera as THREE.PerspectiveCamera
    const wide = size.width >= 1024
    // upright phones and tablets: raised above the introduction at first; everywhere, low on the screen under the words in the sky
    const camp = campAt(jobs)
    const under = smoothstep(d, 6, 15) * (1 - smoothstep(d, camp - 9, camp - 1))
    const lift = !wide && size.height > size.width ? 0.1 * (1 - smoothstep(d, 0, 9)) - 0.08 * under : -0.05 * under
    cam.setViewOffset(size.width, size.height, wide ? -st.side * size.width * 0.215 : 0, lift * size.height, size.width, size.height)

    let i = 0
    while (i < keys.length - 2 && keys[i + 1][0] <= d) i++
    const [da, A] = keys[i]
    const [db, B] = keys[i + 1]
    const t = clamp((d - da) / (db - da), 0, 1)
    c.top.set(A.top).lerp(c.b.set(B.top), t)
    c.low.set(A.low).lerp(c.b.set(B.low), t)
    scene.fog?.color.copy(c.low)
    const root = document.documentElement.style
    root.setProperty('--sky-top', `#${c.top.getHexString()}`)
    root.setProperty('--sky-low', `#${c.low.getHexString()}`)
    root.setProperty('--trail', d.toFixed(2))
    root.setProperty('--sun', lerp(A.sunrise ?? 0, B.sunrise ?? 0, t).toFixed(3))
    night.current = lerp(A.night, B.night, t)
    skyNow.current.top.copy(c.top)
    skyNow.current.low.copy(c.low)
    skyNow.current.night = night.current
    if (sun.current) {
      sun.current.color.set(A.sun).lerp(c.b.set(B.sun), t)
      sun.current.intensity = lerp(A.sunI, B.sunI, t)
      const arc = clamp(d / campAt(jobs), 0, 1)
      sun.current.target.position.set(cx, c.look.y - 2, -d - 11)
      // between houses it has to stand higher to reach the street
      const high = world === 'city' ? 12 : 0
      sun.current.position.set(cx + lerp(20, -20, arc) * (high ? 0.6 : 1), c.look.y + 10 + high + Math.sin(arc * Math.PI) * 14, -d - 1)
    }
    if (front.current) {
      front.current.position.set(cx - 1.5, camera.position.y + 1.5, -d + 2)
      front.current.target.position.set(cx, camera.position.y - 0.6, -d - 7)
      front.current.intensity = lerp(1.05, 0.4, night.current)
    }
    if (fill.current) {
      fill.current.color.set(A.fill).lerp(c.b.set(B.fill), t)
      fill.current.intensity = lerp(A.fillI, B.fillI, t)
    }
  })

  return (
    <>
      <hemisphereLight ref={fill} groundColor={theme.snowCaps ? '#c3ccd6' : '#8c8f66'} />
      <directionalLight ref={front} color="#fff1e2" />
      <directionalLight
        ref={sun}
        castShadow={!small}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={17} shadow-camera-bottom={-17}
        shadow-camera-near={1} shadow-camera-far={60}
        shadow-bias={-0.0006} shadow-normalBias={0.04}
      />
    </>
  )
}

/* ---------- the whole trail ---------- */

/** Boulders in the stream and along it, brown and worn round. */
function boulders(to: number, small: boolean) {
    const rand = seeded(33)
    const at: Spot[] = []
    for (let i = 0; i < (small ? 170 : 420); i++) {
      const d = -6 + rand() * (to + 6)
      const off = (rand() < 0.5 ? -1 : 1) * (0.5 + Math.sqrt(rand()) * 1.9)
      at.push({ x: streamX(d) + off, z: -d, s: 0.09 + Math.pow(rand(), 3) * 0.42, turn: rand() * 6.28, c: ['#6b4f3f', '#7a6352', '#584a42', '#8a7763'][Math.floor(rand() * 4)] })
    }
    // shingle washed up along both edges
    for (let i = 0; i < (small ? 500 : 1500); i++) {
      const d = -6 + rand() * (to + 6)
      at.push({ x: streamX(d) + (rand() < 0.5 ? -1 : 1) * (1.55 + (rand() + rand()) * 0.42), z: -d, s: 0.03 + rand() ** 2 * 0.09, turn: rand() * 6.28, c: ['#6b5a49', '#857767', '#58504a', '#94846f'][Math.floor(rand() * 4)] })
    }
    return at
}
function Boulders({ at }: { at: Spot[] }) {
  const made = useMemo(() => {
    return { sets: [0, 1, 2].map(k => at.filter((_, i) => i % 3 === k)), geos: [81, 82, 83].map(s => stone(s).scale(1.25, 0.72, 1)), mat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 }) }
  }, [at])
  useEffect(() => () => { made.geos.forEach(g => g.dispose()); made.mat.dispose() }, [made])
  return <>{made.sets.map((s, k) => <Instances key={k} geo={made.geos[k]} spots={s} material={made.mat} tinted />)}</>
}

function World({ years, places, results, small, reduced }: { years: string[]; places: string[]; results: Result[]; small: boolean; reduced: boolean }) {
  const jobs = years.length
  const camp = campAt(jobs)
  const fire = camp + 8.6
  const night = useRef(0)
  const [sky] = useState<Sky>(() => ({ top: new THREE.Color(DAWN.top), low: new THREE.Color(DAWN.low), night: 0 }))
  const ghats = world === 'maredumilli'
  const city = world === 'city'
  const fantasy = world === 'fantasy'
  const wild = !ghats && !city && !fantasy
  const own = ghats || fantasy // these keep their own season, whatever the month
  const [look] = useState(() => own ? { ...getLook(), theme: ghats ? MAREDUMILLI : FANTASY, treat: null, balloons: false, rainbow: false } : getLook()) // the festival, if there is one today, or the season where the visitor is
  const rocks = useMemo(() => (ghats ? boulders(camp, small) : []), [ghats, camp, small])
  const { decor: kind, theme, piece, treat } = look
  const tree = kind === 12 && !piece
  const rangoli = kind === 11 && !piece
  // where the decoration stands: at the trailhead and again at the camp
  const spots = useMemo(() => {
    const first = small // a phone only shows a narrow strip, so it stands closer to the path
      ? { d: 12, off: 2.05, turn: -0.2, scale: 0.6 }
      : tree ? { d: 10.5, off: 3.3, turn: 0, scale: 1 } : rangoli ? { d: 9.8, off: 3.5, turn: -0.25, scale: 1 } : { d: 9.6, off: 3.1, turn: -0.25, scale: 1 }
    const last = { d: tree ? fire + 6.5 : fire - 0.4, off: tree ? -7.4 : 4.1, turn: tree ? 0 : -0.45, scale: tree ? 1 : piece === 'newyear' ? 0.62 : 0.8 }
    return [first, last].map(s => {
      const k = s.scale * 1.12
      const x0 = pathX(s.d) + s.off
      const land = (x: number, z: number) => (groundY(x0 + (x * Math.cos(s.turn) + z * Math.sin(s.turn)) * k, -s.d + (z * Math.cos(s.turn) - x * Math.sin(s.turn)) * k) - groundY(x0, -s.d)) / k
      return { ...s, land }
    })
  }, [small, tree, rangoli, piece, fire])
  // grass is kept off the rangoli, and short of it so it can be seen
  const swept = useMemo<Clear[]>(() => rangoli ? spots.flatMap(s => [{ d: s.d, off: s.off, r: 2.05 * s.scale }, { d: s.d - 1.1 * s.scale, off: s.off - 0.2, r: 1.75 * s.scale }]) : [], [rangoli, spots])
  const decor = (i: number) => <At {...spots[i]}><Wished>{piece ? <FestivalPiece piece={piece} /> : <Decoration kind={kind} land={spots[i].land} />}</Wished></At>

  // the text panel for job i is on side (i even: left, odd: right), so life happens on the other
  const open = (i: number) => (i % 2 === 0 ? 1 : -1)
  const clear = useMemo<Clear[]>(() => [
    ...years.map((_, i) => ({ d: jobAt(i) + 8.5, off: (i % 2 === 0 ? 1 : -1) * 3.6, r: 6 })),
    { d: fire, off: 0, r: 9 },
    { d: camp + 3, off: -6, r: 5 },
    { d: 9, off: 0, r: 5 },
    { d: educationAt(jobs) + 8, off: 3, r: 4 },
    { d: SKILLS_AT + 8, off: 3.5, r: 3 },
  ], [years, fire, camp, jobs])

  const homes = useMemo(() => { // of the butterflies
    const rand = seeded(19)
    return Array.from({ length: small ? 22 : 44 }, (_, i): [number, number, number] => {
      const d = 9 + ((i + rand() * 0.8) * (camp - 12)) / (small ? 22 : 44)
      const x = pathX(d) + (i % 2 ? 1 : -1) * (1.7 + rand() * (small ? 1.6 : 3.4))
      return [x, Math.max(groundY(x, -d), 0) + 0.65 + rand() * 0.8, -d]
    })
  }, [camp, small])
  const fireX = pathX(fire)
  const lie = useMemo<Lie>(() => ({ pathX, heading: pathHeading, groundY, end: camp - 5, pond: POND, room: roomFor }), [camp])

  return (
    <>
      <Director jobs={jobs} small={small} reduced={reduced} night={night} sky={sky} theme={theme} />
      {city ? <Skyline night={night} /> : <Ridges />}
      {city && <City lie={lie} clear={clear} snow={!!theme.snowCaps} night={night} sky={sky} />}
      {fantasy && <Fantasy lie={lie} jobs={jobs} small={small} night={night} sky={sky} />}
      <Clouds sky={sky} />
      {ghats && <Mist sky={sky} />}
      <NightSky night={night} />
      <Terrain length={camp} theme={theme} />
      <Plants swept={swept} length={camp} clear={clear} small={small} theme={theme} />
      <Walkers end={fire - 2.4} umbrella={theme.weather === 'rain'} reduced={reduced} />
      <SkyThings balloons={look.balloons} rainbow={look.rainbow} kites={look.kites} bats={look.bats} night={night} />

      {/* trailhead */}
      {(wild || fantasy) && <At d={11} off={-3.4} turn={0.7} scale={1.7}><Bunny /></At>}
      {(wild || fantasy) && <At d={12.5} off={-4.4} turn={1.2} scale={1.5}><Bunny /></At>}
      {/* the decoration, here and again at the camp */}
      {(!own || piece) && decor(0)}
      {look.garland && <At d={13} off={0}><PathGarland /></At>}
      {treat && Array.from({ length: Math.floor((camp - 8) / 4.4) }, (_, i) => {
        const d = 12 + i * 4.4
        // stay out of the pond
        return Math.abs(d - POND.d) < 5 && i % 2 === 0 ? null : (
          <At key={i} d={d} off={(i % 2 ? -1 : 1) * 1.75} turn={i % 2 ? 0.4 : -0.4}><Wished><TrailTreat kind={treat} i={i} /></Wished></At>
        )
      })}

      {/* about: the pond */}
      {ghats ? (
        <>
          <Stream rocks={rocks} from={-10} to={camp + 14} half={2.7} mid={streamX} level={streamLevel} land={groundY} sky={sky} />
          <Boulders at={rocks} />
        </>
      ) : (
        <>
          <Pond x={pondX} z={-POND.d} r={POND.r + 1.4} level={-0.06} land={groundY} sky={sky} />
          <group position={[pondX, -0.08, -POND.d]} scale={7}><Duck /></group>
        </>
      )}

      {/* skills: the woods */}
      {!city && <At d={SKILLS_AT + 10} off={-4.6} turn={0.6} scale={3.8}><Deer /></At>}
      {!city && <At d={SKILLS_AT + 12} off={-6.4} turn={1.1} scale={3.4}><Deer /></At>}
      {wild && [[4.2, -2.8], [7.7, -3.6], [9, 1.8], [5.8, 2.4]].map(([dd, off], i) => (
        <At key={i} d={SKILLS_AT + dd} off={off} scale={3.6}><Mushroom /></At>
      ))}

      {/* one signpost per job, with what came of it */}
      {years.map((y, i) => {
        const o = open(i)
        return (
          <group key={`${y}-${i}`}>
            <At d={jobAt(i) + 8.4} off={o * 2.25} turn={-o * 0.18} scale={1.3}><Signpost year={y} place={places[i]} result={results[i]} /></At>
            <At d={jobAt(i) + 8.4} off={o * 2.25} lift={2.42} scale={3}><Songbird color={i % 2 ? '#3b82f6' : '#e5233f'} belly="#fff3dc" seed={i} /></At>
            {!city && <At d={jobAt(i) + 5.2} off={o * 3.2} scale={4}><Rock /></At>}
          </group>
        )
      })}

      {/* education: golden hour */}
      <At d={educationAt(jobs) + 7} off={2.4} turn={-0.5} scale={3}><Owl /></At>
      {!city && <At d={educationAt(jobs) + 9} off={-3.6} turn={0.7} scale={3.8}><Deer /></At>}

      {/* the cats are home already, by the fire */}
      <At d={fire} off={0}><Campfire calm={reduced} /></At>
      {([[-2.3, 0.9, PALE_CAT], [2.4, 0.7, GINGER_CAT]] as const).map(([off, back, coat], i) => (
        <At key={i} d={fire + back} off={pathX(fire) + off - pathX(fire + back)} turn={Math.atan2(-off, back)} scale={CAT_SCALE}><WalkingCat body={SITTING} coat={coat} seed={i * 2.4} /></At>
      ))}
      {(!own || piece) && decor(1)}
      {!reduced && <Motes count={50} box={[16, 3, 14]} size={0.16} color="#ffe27a" fall={0} at={[fireX, groundY(fireX, -fire) + 1.8, -fire]} />}
      {!reduced && (
        <>
          {theme.weather === 'snow' && <Motes count={small ? 260 : 600} box={[26, 14, 24]} size={0.15} color="#ffffff" fall={0.9} follow />}
          {theme.weather === 'flurry' && <Motes count={small ? 120 : 260} box={[26, 14, 24]} size={0.13} color="#ffffff" fall={0.6} follow />}
          {(theme.weather === 'petals' || theme.weather === 'leaves') && <Drift colors={theme.drift ?? ['#ffffff']} leaf={theme.weather === 'leaves'} count={small ? 70 : 150} />}
          {theme.weather === 'rain' && <Rain count={small ? 260 : 650} />}
          {(look.butterflies || fantasy) && <Butterflies homes={homes} night={night} />}
          {look.midnight && <Fireworks day night={night} at={[pathX(0), 0, -14]} />}
          {look.fireworks && <Fireworks night={night} at={[fireX, groundY(fireX, -fire), -fire]} />}
        </>
      )}
    </>
  )
}

/** Tells the splash and the CSS that the land is on screen (the first frame is slow: shaders compile). */
function Ready() {
  const frames = useRef(0)
  const moved = useRef(false)
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    const move = () => { moved.current = true }
    const leave = () => { if (document.documentElement.dataset.sceneReady) keepStill(gl, scene, camera) }
    const away = () => { if (document.visibilityState === 'hidden') leave() }
    const wake = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const
    wake.forEach(e => window.addEventListener(e, move, { passive: true }))
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', away) // phones may never send pagehide
    return () => {
      wake.forEach(e => window.removeEventListener(e, move))
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', away)
    }
  }, [gl, scene, camera])
  useFrame(() => {
    // further along, the picture of a reload stays until every animal is there, unless the visitor sets off
    const ready = document.documentElement.dataset.still && trail.target > 3 && !moved.current ? allReady() : trailheadReady()
    if (ready && ++frames.current === 3) document.documentElement.dataset.sceneReady = '1'
  })
  return null
}

/** On a machine that struggles, draws at a lower resolution, and goes back if that did not help. */
function Steady() {
  const s = useRef({ frames: 0, time: 0, was: 0, done: false })
  useFrame(({ viewport, setDpr }, dt) => {
    const st = s.current
    if (st.done || dt > 0.25 || !trailheadReady()) return
    st.time += dt
    if (++st.frames < 90) return
    const each = st.time / st.frames
    st.frames = st.time = 0
    if (st.was) {
      if (each > st.was * 0.88) setDpr(viewport.initialDpr) // capped by the display, not by us
      st.done = true
    } else if (each > 0.026 && viewport.dpr > 0.8) {
      st.was = each
      setDpr(Math.max(0.8, viewport.dpr * 0.7))
    }
  })
  return null
}

export default function TrailScene({ years, places, results, world: here }: { years: string[]; places: string[]; results: Result[]; world: WorldId }) {
  useState(() => { world = here; bend = campAt(years.length) - 16 }) // one scene per world: SceneBackground makes a new one for each
  // client-only (loaded with ssr: false)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const small = window.innerWidth < 768
  const [wish] = useState(getWish)
  const bubble = useRef<HTMLDivElement>(null)
  return (
    <>
    {createPortal(<div ref={bubble} className="wish" aria-hidden>{wish}</div>, document.body)}
    <Canvas
      shadows={!small}
      flat
      dpr={[1, small ? 1.5 : 1.75]}
      className="trail-canvas"
      camera={{ position: [0, 2, 0], fov: small ? 58 : 46, near: 0.1, far: 260 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <World years={years} places={places} results={results} small={small} reduced={reduced} />
      <Ready />
      <Steady />
      <WishFinder bubble={bubble} />
    </Canvas>
    </>
  )
}
