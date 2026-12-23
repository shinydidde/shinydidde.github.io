'use client'

// One continuous landscape. Scrolling moves the camera along the trail behind
// me and Cherry while the light goes from dawn to a night campfire. The canvas
// is transparent: the sky (and my name) are DOM layers behind it, so the hills
// can overlap the letters.

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Bear, Bunny, Deer, Dog, Duck, Elephant, Fox, Frog, GINGER_CAT, Hedgehog, Lion, Owl, PALE_CAT, Sheep, Snake, Songbird, Squirrel, Tiger, Turtle, WalkingCat } from './animals'
import { Mushroom, Rock, mat, seeded, softDot } from './creatures'
import { allReady, trailheadReady } from './sculpt'
import { keepStill } from './still'
import { WishFinder, Wished } from './Wish'
import { FestivalPiece, PathGarland } from './FestivalPieces'
import { getLook, getWish } from './festivals'
import { getStyle } from './wardrobe'
import { Me } from './me'
import { createParty } from './play'
import { barkTexture, evenLight, firMaterial, foliage, firTree, firTrunk, flower, grassClump, groundTexture, leafTexture, leafTree, natural } from './flora'
import { Butterflies, Decoration, Drift, Rain, SkyThings, TrailTreat } from './festive'
import type { Theme } from './months'
import { ABOUT_AT, SKILLS_AT, campAt, educationAt, jobAt, trackTrail, trail } from './trail'

/* ---------- the lie of the land ---------- */

const { lerp, clamp, smoothstep } = THREE.MathUtils

const pathX = (d: number) => 2.4 * Math.sin(d * 0.085) + 1.1 * Math.sin(d * 0.19 + 1) - 0.93
const pathHeading = (d: number) => Math.atan2(pathX(d + 0.5) - pathX(d - 0.5), 1)

const POND = { d: ABOUT_AT + 9, off: 4.6, r: 2.6 }
const pondX = pathX(POND.d) + POND.off

function groundY(x: number, z: number) {
  const d = -z
  const off = Math.abs(x - pathX(d))
  // the trail climbs gently through the working years
  const base = 5 * smoothstep(d, 38, 100)
  const rolling = Math.sin(x * 0.21 + d * 0.05) * 0.9 + Math.sin(d * 0.13 - x * 0.11) * 0.8 + Math.sin(x * 0.5 + d * 0.37) * 0.25
  const rise = smoothstep(off, 2.2, 15)
  let y = base + rise * (2.3 + rolling * 1.5) + smoothstep(off, 13, 34) * 5
  const toPond = Math.hypot(x - pondX, d - POND.d)
  y = lerp(-0.35, y, smoothstep(toPond, POND.r * 0.7, POND.r + 2.2))
  return y
}

/* ---------- time of day ---------- */

type Light = { top: string; low: string; sun: string; sunI: number; fill: string; fillI: number; night: number }
const DAWN: Light = { top: '#ff9f8a', low: '#ffe6bd', sun: '#ffd0a0', sunI: 2.6, fill: '#ffd9d0', fillI: 1.5, night: 0 }
const MORNING: Light = { top: '#74cbee', low: '#e2f6e4', sun: '#fff3d6', sunI: 3.0, fill: '#d3efff', fillI: 1.6, night: 0 }
const NOON: Light = { top: '#4fb8ec', low: '#d5f3ee', sun: '#fffaf0', sunI: 3.2, fill: '#d8f0ff', fillI: 1.6, night: 0 }
const LATE: Light = { top: '#7cc3e6', low: '#fff0bd', sun: '#ffe9b0', sunI: 3.1, fill: '#e8efe0', fillI: 1.5, night: 0 }
const GOLDEN: Light = { top: '#ff9a62', low: '#ffdf8c', sun: '#ffb45a', sunI: 3.0, fill: '#ffd3b0', fillI: 1.4, night: 0 }
const DUSK: Light = { top: '#6b4a9c', low: '#ff8f78', sun: '#ff8a6a', sunI: 1.4, fill: '#b79ad8', fillI: 1.0, night: 0.35 }
const NIGHT: Light = { top: '#0b1233', low: '#27346f', sun: '#9fb4ff', sunI: 0.55, fill: '#5d6fc0', fillI: 0.7, night: 1 }

function lightKeys(jobs: number, { sky, snowCaps }: Theme): [number, Light][] {
  const edu = educationAt(jobs)
  const camp = campAt(jobs)
  const keys: [number, Light][] = [[0, DAWN], [ABOUT_AT, MORNING], [SKILLS_AT, NOON], [jobAt(Math.max(jobs - 3, 0)), LATE], [edu - 3, GOLDEN], [edu + 1, GOLDEN], [camp - 8, DUSK], [camp - 2, NIGHT]]
  if (!sky) return keys
  // the month tints the daylight
  const tint = new THREE.Color(sky[0])
  const mix = (hex: string, k: number, to = tint) => `#${new THREE.Color(hex).lerp(to, k).getHexString()}`
  const cool = new THREE.Color('#f4f8ff')
  const snow = snowCaps ? 0.7 : 0 // whiter light, so snow looks like snow even at dawn
  return keys.map(([d, l]) => [d, l.night ? l : { ...l, top: mix(l.top, sky[1]), low: mix(l.low, sky[1] * 0.6), sunI: l.sunI * (snowCaps ? (d ? 0.78 : 1) : 1 - sky[1] * 0.35), sun: mix(l.sun, snow, cool), fill: mix(l.fill, snow, cool), fillI: l.fillI * (snowCaps && !d ? 1.25 : 1) }])
}

/* ---------- terrain ---------- */

function Terrain({ length, theme }: { length: number; theme: Theme }) {
  const geo = useMemo(() => {
    const W = 96
    const L = length + 90
    const g0 = new THREE.PlaneGeometry(W, L, 120, Math.round(L / 0.7))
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
    const sand = new THREE.Color(natural(theme.path, 0.5))
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const d = -pos.getZ(i)
      let k = 0
      while (k < bands.length - 2 && bands[k + 1][0] < d) k++
      a.set(bands[k][1]).lerp(b.set(bands[k + 1][1]), clamp((d - bands[k][0]) / (bands[k + 1][0] - bands[k][0]), 0, 1))
      // drifts of lighter and darker turf, and an edge worn into the grass
      a.multiplyScalar(0.9 + 0.1 * Math.sin(x * 0.9 + d * 0.35) * Math.sin(d * 0.6 - x * 0.4) + rand() * 0.06)
      const off = Math.abs(x - pathX(d)) + 0.16 * Math.sin(d * 1.9) + 0.1 * Math.sin(d * 4.3 + x)
      a.lerp(b.copy(sand).multiplyScalar(0.88 + rand() * 0.08), 1 - smoothstep(off, 1.0, 1.5))
      a.toArray(colors, i * 3)
      uv.setXY(i, x / 2.2, d / 2.2)
    }
    g0.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g0.computeVertexNormals()
    return g0
  }, [length, theme])
  const grain = useMemo(groundTexture, [])
  useEffect(() => () => geo.dispose(), [geo])
  useEffect(() => () => grain.dispose(), [grain])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors map={grain} roughness={1} color={theme.snowCaps ? new THREE.Color(1.5, 1.5, 1.53) : '#ffffff'} />
    </mesh>
  )
}

/** Soft far ridges that travel with the camera. */
function Ridges() {
  const g = useRef<THREE.Group>(null)
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const { scene } = useThree()
  const geos = useMemo(
    () =>
      [0, 1].map(k => {
        const rand = seeded(21 + k)
        const shape = new THREE.Shape()
        const half = 150
        shape.moveTo(-half, -30)
        for (let x = -half; x <= half; x += 9 - k * 2) {
          const away = smoothstep(Math.abs(x), 0, 70)
          shape.lineTo(x, 3 + k * 3.5 + away * (8 + k * 8) + rand() * (5 + k * 6))
        }
        shape.lineTo(half, -30)
        return new THREE.ShapeGeometry(shape)
      }),
    []
  )
  const tint = useMemo(() => new THREE.Color('#2f6f73'), [])
  useFrame(({ camera }) => {
    if (g.current) g.current.position.set(camera.position.x * 0.8, camera.position.y - 4.5, camera.position.z)
    mats.current.forEach((m, k) => {
      if (m && scene.fog) m.color.copy(scene.fog.color).lerp(tint, k ? 0.2 : 0.36)
    })
  })
  return (
    <group ref={g}>
      {geos.map((geo, k) => (
        <mesh key={k} geometry={geo} position={[0, 0, k ? -140 : -100]} renderOrder={-5 - k}>
          <meshBasicMaterial ref={m => { mats.current[k] = m }} fog={false} />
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
    if (Math.hypot(x - pondX, d - POND.d) < POND.r + 0.7) continue
    if (opts.clear.some(k => Math.hypot(d - k.d, off - k.off) < k.r)) continue
    // seen from the trailhead, trees in line with my name stay below it
    if (opts.tall && d > 0 && d < 70 && Math.abs(x - pathX(0)) < d * 0.62) {
      const room = groundY(pathX(0), 0) + 1.95 + d * 0.23 - groundY(x, -d)
      s = Math.min(s, room / opts.tall)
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
      o.position.set(p.x, groundY(p.x, p.z) - 0.04, p.z)
      o.rotation.y = p.turn
      o.scale.setScalar(p.s)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      if (tinted) mesh.setColorAt(i, c.set(p.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [spots, tinted])
  useFrame(({ camera }) => {
    const at = -camera.position.z
    if (ref.current) ref.current.visible = from + STRETCH > at - 3 && from < at + reach
  })
  return <instancedMesh ref={ref} args={[geo, material, spots.length]} castShadow={shadow} receiveShadow={!shadow} frustumCulled={false} />
}

function Plants({ swept, length, clear, small, theme }: { swept: Clear[]; length: number; clear: Clear[]; small: boolean; theme: Theme }) {
  const geos = useMemo(() => {
    const tree = leafTree(small ? 120 : 210)
    const bloom = flower()
    return {
      fir: firTree(small ? 80 : 130), firTrunk: firTrunk(),
      leaves: tree.leaves, wood: tree.wood, clump: grassClump(small ? 12 : 18), ...bloom,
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
      needles: sway(firMaterial(), rustle),
      bark: new THREE.MeshStandardMaterial({ map: bark, color: '#8a6a50', roughness: 1 }),
      darkBark: new THREE.MeshStandardMaterial({ map: bark, color: '#6d5140', roughness: 1 }),
      grass: sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), blow),
      petals: sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), blow),
      heart: sway(new THREE.MeshStandardMaterial({ color: '#e8a91c', roughness: 0.9 }), blow),
      stem: sway(new THREE.MeshStandardMaterial({ color: '#567d36', side: THREE.DoubleSide, roughness: 0.9 }), blow),
    }
  }, [])
  useEffect(() => {
    // frost: lift the painted textures so snow on leaves and grass reads white, not grey
    const k = theme.snowCaps ? 1.6 : 1
    mats.leaves.color.setScalar(k)
    mats.grass.color.setScalar(k)
    mats.needles.userData.snow.value = theme.snowCaps ? 1 : 0
  }, [mats, theme])
  useEffect(() => () => Object.values(mats).forEach(m => { m.map?.dispose(); m.dispose() }), [mats])
  useFrame(({ clock }) => { wind.current.value = clock.elapsedTime })

  const sets = useMemo(() => {
    const forest = (d: number) => Math.exp(-Math.pow((d - SKILLS_AT - 6) / 11, 2))
    const autumn = (d: number) => smoothstep(d, length * 0.55, length * 0.85)
    const k = small ? 0.55 : 1
    const pick = (list: string[], r: number) => list[Math.floor(r * list.length)]
    return {
      pines: scatter(1, 900 * k, length, {
        min: 4.2, max: 34, size: [0.75, 1.75], clear, tall: 4.6, density: d => 0.16 + forest(d) * 0.75 + smoothstep(d, length - 12, length) * 0.4,
        colors: (_, r) => natural(pick(theme.pines, r), 0.6),
      }),
      rounds: scatter(2, 520 * k, length, {
        min: 4.6, max: 32, size: [0.8, 1.6], clear, tall: 3.95, density: d => 0.34 - forest(d) * 0.1,
        colors: (d, r) => natural(r * 0.999 < autumn(d) ? pick(theme.lateTrees, (r * 7) % 1) : pick(theme.trees, (r * 13) % 1), 0.35),
      }),
      grass: scatter(3, Math.round((small ? 9000 : 26000) * theme.grassAmount), length, {
        min: 1.25, max: 13, size: [0.7, 1.35], clear: swept, density: () => 1,
        colors: (d, r) => natural(r < autumn(d) ? pick(theme.lateGrass, (r * 9) % 1) : pick(theme.grass, (r * 9) % 1), 0.55),
      }),
      flowers: scatter(4, Math.round((small ? 420 : 900) * theme.flowerAmount), length, {
        min: 1.45, max: 9, size: [0.7, 1.3], clear: swept, density: d => 1 - forest(d) * 0.7,
        colors: (_, r) => pick(theme.flowers, r),
      }),
    }
  }, [length, clear, swept, small, theme])

  const near = small ? 26 : 40 // small plants are lost beyond this
  return (
    <>
      <Instances geo={geos.fir} spots={sets.pines} material={mats.needles} tinted />
      <Instances geo={geos.firTrunk} spots={sets.pines} material={mats.darkBark} />
      <Instances geo={geos.leaves} spots={sets.rounds} material={mats.leaves} tinted />
      <Instances geo={geos.wood} spots={sets.rounds} material={mats.bark} />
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

/** Wooden signpost with the year a job started. */
function Signpost({ text }: { text: string }) {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null)
  useEffect(() => {
    let t: THREE.CanvasTexture | null = null
    let alive = true
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display') || 'sans-serif'
    const draw = () => {
      if (!alive) return
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 224
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#fff7e2'
      ctx.fillRect(0, 0, 512, 224)
      ctx.fillStyle = '#14302b'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `800 190px ${family}`
      ctx.fillText(text, 256, 122, 470)
      t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      setTex(t)
    }
    document.fonts.load(`800 190px ${family}`, text).then(draw, draw)
    return () => { alive = false; t?.dispose() }
  }, [text])
  return (
    <group>
      {[-0.62, 0.62].map(x => (
        <mesh key={x} material={mat('#7b4f35')} position={[x, 0.85, -0.06]}>
          <boxGeometry args={[0.11, 1.8, 0.11]} />
        </mesh>
      ))}
      <mesh material={mat('#a56b45')} position={[0, 1.4, 0]}>
        <boxGeometry args={[1.75, 0.82, 0.1]} />
      </mesh>
      {tex && (
        <mesh position={[0, 1.4, 0.056]}>
          <planeGeometry args={[1.6, 0.7]} />
          <meshStandardMaterial map={tex} roughness={0.9} />
        </mesh>
      )}
    </group>
  )
}

function PondWater() {
  return (
    <mesh position={[pondX, -0.06, -POND.d]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[POND.r + 1.4, 22]} />
      <meshStandardMaterial color="#4fc3e8" roughness={0.15} metalness={0.1} flatShading />
    </mesh>
  )
}

function Campfire() {
  const light = useRef<THREE.PointLight>(null)
  const flames = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (light.current) light.current.intensity = 34 + Math.sin(t * 9) * 4 + Math.sin(t * 23) * 3
    flames.current.forEach((f, i) => {
      if (!f) return
      f.scale.y = 1 + Math.sin(t * (7 + i * 2) + i) * 0.18
      f.rotation.y = t * (0.6 + i * 0.3)
    })
  })
  return (
    <group>
      {[0, 1.05, 2.1].map(r => (
        <mesh key={r} material={mat('#6a4129')} position={[0, 0.12, 0]} rotation={[0, r, Math.PI / 2 - 0.12]}>
          <cylinderGeometry args={[0.08, 0.09, 1.15, 6]} />
        </mesh>
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} material={mat('#9aa0ad')} position={[Math.cos(i * 0.698) * 0.75, 0.06, Math.sin(i * 0.698) * 0.75]}>
          <dodecahedronGeometry args={[0.15, 0]} />
        </mesh>
      ))}
      {([['#ff6a2b', 0.34, 0.95], ['#ffab2e', 0.23, 0.72], ['#fff0a8', 0.12, 0.46]] as const).map(([c, r, h], i) => (
        <mesh key={c} ref={m => { flames.current[i] = m }} position={[i === 1 ? 0.08 : i === 2 ? -0.05 : 0, 0.16 + h / 2, i * 0.27]}>
          <coneGeometry args={[r, h, 5]} />
          <meshBasicMaterial color={c} fog={false} />
        </mesh>
      ))}
      <pointLight ref={light} position={[0, 1.1, 0]} color="#ff9a4a" distance={16} decay={1.7} />
    </group>
  )
}

/* ---------- me and Cherry ---------- */

const ME_SCALE = 3.3
const DOG_SCALE = 2
const CAT_SCALE = 1.9

/**
 * The walking party: me, Cherry and the two cats, all off the leash. We go as
 * fast as the visitor scrolls, and play on the way (see play.ts).
 */
function Walkers({ end, umbrella, reduced }: { end: number; umbrella: boolean; reduced: boolean }) {
  const [style] = useState(getStyle) // today's dress, this month's hair
  const [party] = useState(() => createParty({ pathX, pathHeading, groundY, end }, !reduced))
  const groups = useRef<(THREE.Group | null)[]>([])
  const ball = useRef<THREE.Mesh>(null)
  const at = useRef<number | null>(null)
  const narrow = useThree(st => st.size.width < 768)
  useEffect(() => { groups.current.forEach(castShadows) }, [])
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const want = Math.min(trail.target + 6.6, end)
    if (at.current === null) at.current = want
    const prev = at.current
    at.current += (want - prev) * (1 - Math.exp(-dt * 3.2))
    party.update(at.current, (at.current - prev) / Math.max(dt, 1e-3), dt, narrow)
    party.all.forEach((w, i) => {
      const g = groups.current[i]
      if (!g) return
      g.position.set(w.x, w.y, w.z)
      g.rotation.y = w.turn
    })
    if (ball.current) {
      ball.current.visible = party.ball.size > 0.01
      ball.current.scale.setScalar(Math.max(party.ball.size, 0.01))
      ball.current.position.copy(party.ball.at)
    }
  })
  const [me, cherry, pale, ginger] = party.all
  const hold = (i: number) => (el: THREE.Group | null) => { groups.current[i] = el }
  return (
    <>
      <group ref={hold(0)} scale={ME_SCALE}><Me body={me.body} outfit={style.outfit} ends={style.hair} umbrella={umbrella} /></group>
      <group ref={hold(1)} scale={DOG_SCALE}><Dog body={cherry.body} /></group>
      <group ref={hold(2)} scale={CAT_SCALE}><WalkingCat body={pale.body} coat={PALE_CAT} /></group>
      <group ref={hold(3)} scale={CAT_SCALE}><WalkingCat body={ginger.body} coat={GINGER_CAT} seed={2.4} /></group>
      <mesh ref={ball} visible={false} castShadow>
        <sphereGeometry args={[party.radius, 20, 14]} />
        <meshStandardMaterial color="#ffd21f" roughness={0.7} />
      </mesh>
    </>
  )
}

/* ---------- sky ---------- */

function Clouds({ night }: { night: { current: number } }) {
  const g = useRef<THREE.Group>(null)
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, fog: false, transparent: true, opacity: 0.95 }), [])
  useFrame(({ camera, clock }) => {
    if (!g.current) return
    // they roll in once we set off, so they never cover the name
    m.opacity = smoothstep(-camera.position.z, 5, 12) * (1 - night.current) * 0.95
    g.current.visible = m.opacity > 0
    g.current.position.set(camera.position.x * 0.9, camera.position.y, camera.position.z)
    g.current.children.forEach((c, i) => {
      c.position.x = ((((i * 23 + clock.elapsedTime * (0.25 + i * 0.05)) % 120) + 120) % 120) - 60
    })
  })
  return (
    <group ref={g}>
      {[[16, 58, 1], [23, 72, 1.6], [13, 64, 0.8], [27, 80, 1.8], [19, 66, 1.2]].map(([y, z, s], i) => (
        <group key={i} position={[0, y, -z]} scale={s}>
          {[[0, 0, 1.6], [1.9, -0.25, 1.15], [-1.8, -0.3, 1.05], [0.7, 0.65, 1.05]].map(([x, yy, r], k) => (
            <mesh key={k} material={m} position={[x, yy, 0]} scale={[1.25, 0.72, 1]}>
              <icosahedronGeometry args={[r, 1]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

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

function Director({ jobs, small, reduced, night, theme }: { jobs: number; small: boolean; reduced: boolean; night: { current: number }; theme: Theme }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.HemisphereLight>(null)
  const front = useRef<THREE.DirectionalLight>(null) // soft light from the visitor's side, so faces read
  const { scene, size } = useThree()
  const s = useRef({ d: -1, side: 0, mx: 0, my: 0 })
  const keys = useMemo(() => lightKeys(jobs, theme), [jobs, theme])
  const c = useMemo(() => ({ top: new THREE.Color(), low: new THREE.Color(), b: new THREE.Color(), look: new THREE.Vector3() }), [])

  useEffect(() => trackTrail(), [])
  useEffect(() => {
    scene.fog = new THREE.Fog('#ffe6bd', 16, 78)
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
    night.current = lerp(A.night, B.night, t)
    if (sun.current) {
      sun.current.color.set(A.sun).lerp(c.b.set(B.sun), t)
      sun.current.intensity = lerp(A.sunI, B.sunI, t)
      const arc = clamp(d / campAt(jobs), 0, 1)
      sun.current.target.position.set(cx, c.look.y - 2, -d - 11)
      sun.current.position.set(cx + lerp(20, -20, arc), c.look.y + 10 + Math.sin(arc * Math.PI) * 14, -d - 1)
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

function World({ years, small, reduced }: { years: string[]; small: boolean; reduced: boolean }) {
  const jobs = years.length
  const camp = campAt(jobs)
  const fire = camp + 8.6
  const night = useRef(0)
  const [look] = useState(getLook) // the festival, if there is one today, or the season where the visitor is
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

  const fireX = pathX(fire)
  const wildlife = [Elephant, Tiger, Lion, Bear, Sheep, Snake] as const
  const sizes = [6.6, 4.4, 4.6, 5, 4.2, 5]
  const offs = [4.7, 3.6, 3.6, 3.8, 3.4, 2.6]

  return (
    <>
      <Director jobs={jobs} small={small} reduced={reduced} night={night} theme={theme} />
      <Ridges />
      <Clouds night={night} />
      <NightSky night={night} />
      <Terrain length={camp} theme={theme} />
      <Plants swept={swept} length={camp} clear={clear} small={small} theme={theme} />
      <Walkers end={fire - 2.4} umbrella={theme.weather === 'rain'} reduced={reduced} />
      <SkyThings balloons={look.balloons} rainbow={look.rainbow} kites={look.kites} bats={look.bats} night={night} />

      {/* trailhead */}
      <At d={11} off={-3.4} turn={0.7} scale={1.7}><Bunny /></At>
      <At d={12.5} off={-4.4} turn={1.2} scale={1.5}><Bunny /></At>
      <At d={14} off={4.2} turn={-0.7} scale={4}><Sheep /></At>
      <At d={17} off={6.2} turn={-0.3} scale={3.6}><Sheep /></At>
      {/* the decoration, here and again at the camp */}
      {decor(0)}
      {look.garland && <At d={13} off={0}><PathGarland /></At>}
      {treat && Array.from({ length: Math.floor((camp - 8) / 4.4) }, (_, i) => {
        const d = 12 + i * 4.4
        // stay out of the pond
        return Math.abs(d - POND.d) < 5 && i % 2 === 0 ? null : (
          <At key={i} d={d} off={(i % 2 ? -1 : 1) * 1.75} turn={i % 2 ? 0.4 : -0.4}><Wished><TrailTreat kind={treat} i={i} /></Wished></At>
        )
      })}

      {/* about: the pond */}
      <PondWater />
      <group position={[pondX, -0.08, -POND.d]} scale={7}><Duck /></group>
      <group position={[pondX - 1.3, -0.08, -POND.d + 1.5]} scale={5.5}><Frog /></group>
      <At d={POND.d + 0.4} off={1.7} turn={-0.9} scale={4.5}><Turtle /></At>

      {/* skills: the woods */}
      <At d={SKILLS_AT + 10} off={-4.6} turn={0.6} scale={3.8}><Deer /></At>
      <At d={SKILLS_AT + 12} off={-6.4} turn={1.1} scale={3.4}><Deer /></At>
      <At d={SKILLS_AT + 6.4} off={-2.3} turn={0.4} scale={2.1}><Fox /></At>
      <At d={SKILLS_AT + 5} off={-1.5} turn={0.5} scale={3.4}><Hedgehog /></At>
      <At d={SKILLS_AT + 7.5} off={2.1} turn={-0.4} scale={2}><Squirrel /></At>
      {[[4.2, -2.8], [7.7, -3.6], [9, 1.8], [5.8, 2.4]].map(([dd, off], i) => (
        <At key={i} d={SKILLS_AT + dd} off={off} scale={3.6}><Mushroom /></At>
      ))}

      {/* one signpost and one animal per job */}
      {years.map((y, i) => {
        const Animal = wildlife[i % wildlife.length]
        const k = i % wildlife.length
        const o = open(i)
        return (
          <group key={`${y}-${i}`}>
            <At d={jobAt(i) + 8.4} off={o * 1.95} turn={-o * 0.18}><Signpost text={y} /></At>
            <At d={jobAt(i) + 8.4} off={o * 1.95} lift={1.8} scale={3}><Songbird color={i % 2 ? '#3b82f6' : '#e5233f'} belly="#fff3dc" seed={i} /></At>
            <At d={jobAt(i) + (k === 0 ? 10.2 : 9.6)} off={o * offs[k]} turn={-o * 0.7} scale={sizes[k]}><Animal /></At>
            <At d={jobAt(i) + 5.2} off={o * 3.2} scale={4}><Rock /></At>
          </group>
        )
      })}

      {/* education: golden hour */}
      <At d={educationAt(jobs) + 7} off={2.4} turn={-0.5} scale={3}><Owl /></At>
      <At d={educationAt(jobs) + 9} off={-3.6} turn={0.7} scale={3.8}><Deer /></At>

      {/* everyone round the fire */}
      <At d={fire} off={0}><Campfire /></At>
      {([
        [Fox, -2.3, 0.9, 2.1], [Bunny, -1.9, -0.9, 1.7],
        [Bear, -3.6, 3, 5], [Elephant, 5.6, 4.6, 6.6], [Lion, 2.9, 2.8, 4.6], [Tiger, -5.4, 1.6, 4.4], [Deer, -0.9, 4.4, 3.8], [Hedgehog, 1, 1.5, 3.4], [Squirrel, 2.2, 0.3, 2],
      ] as const).map(([Animal, off, back, scale], i) => (
        <At key={i} d={fire + back} off={pathX(fire) + off - pathX(fire + back)} turn={Math.atan2(-off, back)} scale={scale}><Animal /></At>
      ))}
      {decor(1)}
      {!reduced && <Motes count={50} box={[16, 3, 14]} size={0.16} color="#ffe27a" fall={0} at={[fireX, groundY(fireX, -fire) + 1.8, -fire]} />}
      {!reduced && (
        <>
          {theme.weather === 'snow' && <Motes count={small ? 260 : 600} box={[26, 14, 24]} size={0.15} color="#ffffff" fall={0.9} follow />}
          {theme.weather === 'flurry' && <Motes count={small ? 120 : 260} box={[26, 14, 24]} size={0.13} color="#ffffff" fall={0.6} follow />}
          {(theme.weather === 'petals' || theme.weather === 'leaves') && <Drift colors={theme.drift ?? ['#ffffff']} leaf={theme.weather === 'leaves'} count={small ? 70 : 150} />}
          {theme.weather === 'rain' && <Rain count={small ? 260 : 650} />}
          {look.butterflies && <Butterflies count={small ? 5 : 9} night={night} />}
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

export default function TrailScene({ years }: { years: string[] }) {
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
      <World years={years} small={small} reduced={reduced} />
      <Ready />
      <Steady />
      <WishFinder bubble={bubble} />
    </Canvas>
    </>
  )
}
