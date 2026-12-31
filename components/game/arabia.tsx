'use client'

// The carpet ride: an old desert city by moonlight, from its gardens to the palace.

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LEAF, ROD, Town, type Yard } from '../three/city'
import { seeded, softDot } from '../three/creatures'
import { groundTexture } from '../three/flora'
import { cloudTexture, type Sky } from '../three/nature'
import { lerp, pick, smoothstep } from './parts'
import type { Run } from './run'
import type { Stage } from './stages'

const DOWN = -4 // the streets, far below the carpet
const SAND = ['#e0b98a', '#d3a374', '#e9cba2', '#c99a72', '#dcae86']
const TILE = ['#2a8f9c', '#2f6fb0', '#e2a93b', '#3aa58f', '#7a55b8']

const ARCH = (() => { // one wide, one high, pointed at the top
  const s = new THREE.Shape()
  s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 0.58); s.quadraticCurveTo(0.48, 0.84, 0, 1); s.quadraticCurveTo(-0.48, 0.84, -0.5, 0.58)
  const g = new THREE.ShapeGeometry(s, 8)
  const { uv, position: p } = g.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, p.getY(i)) // no curtains here
  return g
})()
const ONION = new THREE.LatheGeometry([[0.86, 0], [0.9, 0.05], [0.98, 0.2], [1, 0.42], [0.9, 0.7], [0.66, 0.96], [0.36, 1.18], [0.14, 1.4], [0.05, 1.62], [0, 1.8]].map(([x, y]) => new THREE.Vector2(x, y)), 32)
const SHAFT = new THREE.CylinderGeometry(1, 1.12, 1, 22, 1)
const FROND = (() => {
  const g = new THREE.PlaneGeometry(1, 0.34, 10, 2).translate(0.5, 0, 0).rotateX(-Math.PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)]
    p.setXYZ(i, x * 0.95, 0.34 * Math.sin(x * 2.1) - x * x * 0.62 - Math.abs(z) * 0.7, z * Math.sin(Math.min(1, x + 0.16) * Math.PI) * 1.1)
  }
  g.computeVertexNormals()
  return g
})()

const glow = (r: number) => (r < 0.72 ? 0.55 + r * 0.6 : 0)
function arch(y: Yard, x: number, h: number, z: number, w: number, tall: number, lit: number) {
  y.put('trim', ARCH, '#f3dfbe', [x, h - 0.05, z + 0.012], [w * 1.36, tall * 1.18, 1])
  y.put('glass', ARCH, '#ffffff', [x, h, z + 0.03], [w, tall, 1], [0, 0, 0], lit)
  y.box('trim', '#5c3b2a', x, h + tall * 0.4, z + 0.045, 0.035, tall * 0.8, 0.02)
  y.box('trim', '#5c3b2a', x, h + tall * 0.42, z + 0.045, w, 0.035, 0.02)
}
export function dome(y: Yard, x: number, h: number, z: number, r: number, color: string) {
  y.put('trim', SHAFT, '#f0d9b2', [x, h + r * 0.14, z], [r * 0.93, r * 0.3, r * 0.93])
  y.put('trim', ONION, color, [x, h + r * 0.28, z], [r, r, r])
  y.put('trim', ROD, '#ffd15c', [x, h + r * 2.2, z], [r * 0.03 + 0.012, r * 0.5, r * 0.03 + 0.012])
  y.put('trim', LEAF, '#ffd15c', [x, h + r * 2.1, z], [r * 0.09, r * 0.09, r * 0.09])
}
export function home(y: Yard, rand: () => number, w: number, h: number, d: number) {
  const wall = pick(SAND, rand())
  const shade = (at: number) => lerp(0.62, 1, smoothstep(at, 0, 2.4))
  const face = new THREE.PlaneGeometry(1, 1, 1, 8)
  y.put('plaster', face, wall, [0, h / 2, 0], [w, h, 1], [0, 0, 0], 0, shade)
  for (const s of [-1, 1]) y.put('plaster', face, wall, [s * (w / 2), h / 2, -d / 2], [d, h, 1], [0, (s * Math.PI) / 2, 0], 0, a => shade(a) * 0.9)
  face.dispose()
  y.box('trim', wall, 0, h - 0.05, -d / 2, w, 0.1, d)
  for (let i = 0, n = Math.round(w / 0.55); i <= n; i++) y.box('trim', wall, (i / n - 0.5) * (w - 0.24), h + 0.14, -0.1, 0.27, 0.3, 0.2)
  y.box('trim', '#f0d9b2', 0, h - 0.28, 0.03, w, 0.1, 0.1)
  for (let i = 0, n = Math.round(w / 0.7); i < n; i++) y.put('trim', ROD, '#6b4631', [((i + 0.5) / n - 0.5) * w, h - 0.6, 0.12], [0.05, 0.34, 0.05], [Math.PI / 2, 0, 0])
  const bays = Math.max(1, Math.round(w / 1.5))
  for (let f = 0; f * 2.2 + 1.9 < h; f++) for (let b = 0; b < bays; b++) {
    if (rand() < 0.16) continue
    const x = ((b + 0.5) / bays - 0.5) * w
    const door = f === 0 && b === Math.floor(bays / 2)
    arch(y, x, door ? 0.02 : f * 2.2 + 0.75, 0, door ? 0.8 : 0.5, door ? 1.65 : 0.95, glow(rand()))
    if (f > 0 && rand() < 0.2) { // a carpet out to air
      const c = pick(['#8f2f5a', '#2a7f86', '#6a4bb0', '#c0563a'], rand())
      y.box('trim', c, x, f * 2.2 + 0.36, 0.06, 0.62, 0.8, 0.04); y.box('trim', '#f0d9b2', x, f * 2.2 + 0.36, 0.07, 0.42, 0.56, 0.04); y.box('trim', c, x, f * 2.2 + 0.36, 0.08, 0.26, 0.36, 0.04)
    }
  }
  if (rand() < 0.4) { // cloth over the door
    const c = pick(['#b03a5b', '#2a7f86', '#6a4bb0', '#d08a2e'], rand())
    for (let i = 0; i < 6; i++) y.box('trim', i % 2 ? '#f7ead0' : c, (i - 2.5) * 0.3, 2.05, 0.6, 0.3, 0.03, 1.2, [0.3, 0, 0])
  }
}
export function minaret(y: Yard, w: number, h: number, color: string) {
  const r = w * 0.36
  y.put('plaster', SHAFT, '#e6c79c', [0, (h - w * 1.7) / 2, 0], [r, h - w * 1.7, r], [0, 0, 0], 0, a => lerp(0.6, 1, smoothstep(a, 0, 3)))
  for (let i = 1; i * 1.7 < h - w * 1.9; i++) { y.put('trim', SHAFT, i % 2 ? '#2a8f9c' : '#f3dfbe', [0, i * 1.7, 0], [r * 1.1, 0.13, r * 1.1]); arch(y, 0, i * 1.7 + 0.35, r * 1.08, r * 0.5, 0.75, 0.9) }
  const top = h - w * 1.7
  y.put('trim', SHAFT, '#f3dfbe', [0, top, 0], [w * 0.5, 0.18, w * 0.5]) // the gallery
  for (let i = 0; i < 18; i++) y.box('trim', '#f3dfbe', Math.cos(i * 0.349) * w * 0.47, top + 0.24, Math.sin(i * 0.349) * w * 0.47, 0.05, 0.34, 0.05)
  y.put('trim', new THREE.TorusGeometry(w * 0.47, 0.035, 6, 30), '#ffd15c', [0, top + 0.42, 0], [1, 1, 1], [Math.PI / 2, 0, 0])
  y.put('glass', SHAFT, '#ffffff', [0, top + w * 0.3, 0], [r * 0.7, w * 0.52, r * 0.7], [0, 0, 0], 1.7)
  for (let i = 0; i < 8; i++) y.put('trim', ROD, '#f3dfbe', [Math.cos(i * 0.785) * r * 0.86, top + w * 0.3, Math.sin(i * 0.785) * r * 0.86], [0.055, w * 0.56, 0.055])
  const k = w * 0.4
  y.put('trim', SHAFT, '#f3dfbe', [0, top + w * 0.58, 0], [k * 1.06, 0.1, k * 1.06])
  y.put('trim', ONION, color, [0, top + w * 0.6, 0], [k, k * 1.25, k])
  y.put('trim', LEAF, '#ffd15c', [0, h - w * 0.1, 0], [0.09, 0.13, 0.09])
}
export function palm(y: Yard, rand: () => number, h: number) {
  const lean = (rand() - 0.5) * 1.1
  const at = (t: number) => [lean * t * t, h * t, 0]
  for (let i = 0; i < 9; i++) { const [a, b] = [at(i / 9), at((i + 1) / 9)]; y.put('trim', SHAFT, i % 2 ? '#7a5a40' : '#8f6b4c', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], [0.15 - i * 0.008, h / 9 + 0.02, 0.15 - i * 0.008], [0, 0, -(b[0] - a[0]) / (h / 9)]) }
  const [tx, ty] = at(1)
  for (let i = 0; i < 15; i++) y.put('trim', FROND, pick(['#3f7a48', '#4f8f4a', '#2f6440'], rand()), [tx, ty, 0], [1.7 + rand() * 0.6, 1.5 - (i % 3) * 0.45, 1.5], [0, i * 2.4, (i % 3) * 0.25])
  for (let i = 0; i < 6; i++) y.put('trim', LEAF, '#a5642e', [tx + Math.cos(i) * 0.16, ty - 0.14, Math.sin(i) * 0.16], [0.08, 0.1, 0.08])
}

export function Arabia({ stage, sky, run }: { stage: Stage; sky: Sky; run: Run }) {
  const build = useCallback((yard: (x: number) => Yard) => {
    const rand = seeded(41)
    for (const s of stage.solids) if (s.kind === 'block') minaret(yard(s.x).stand(s.x + s.w / 2, DOWN, 0, 0), s.w, s.y - DOWN + 0.1, pick(TILE, rand()))
    // rows of houses, higher the further back
    for (const [z, low, high, step] of [[5.4, 1.4, 1.9, 7.5], [-4.6, 2, 4.4, 0.7], [-11, 3.2, 6.6, 0.9], [-19, 4.6, 9, 1.4], [-30, 6.5, 12, 2.4]]) {
      for (let x = -34; x < stage.end + 50;) {
        const w = 3 + rand() * 3.2
        const h = low + rand() * (high - low)
        const mid = x + w / 2
        if (!(z > -12 && mid > stage.end - 13)) { // room for the palace garden
          home(yard(mid).stand(mid, DOWN, z + (rand() - 0.5) * 1.4, (rand() - 0.5) * 0.12), rand, w, h, 4)
          const r = rand()
          if (z < 0 && r < 0.3) dome(yard(mid).stand(mid, DOWN, z, 0), 0, h, -2, Math.min(w * 0.36, 1.7), pick(TILE, rand()))
          else if (z < -10 && r < 0.4) minaret(yard(mid).stand(mid, DOWN, z - 2, 0), 1.7, h + 5 + rand() * 4, pick(TILE, rand()))
        }
        x += w + rand() * step
        if (z < 0 && z > -15 && rand() < 0.5) { palm(yard(x).stand(x + 0.5, DOWN, z + 1.6, rand() * 6), rand, 3.4 + rand() * 2.6); x += 1.2 }
      }
    }
    // the palace, and the terrace where the ride ends
    const land = stage.solids.find(s => s.kind === 'land')!
    const [mid, y0] = [land.x + land.w / 2, land.y]
    const t = yard(land.x + 1).stand(mid, 0, 0, 0)
    t.box('plaster', '#ecd2a8', 0, (y0 + DOWN - 1) / 2, -0.45, land.w, y0 - DOWN + 1, 4.3)
    for (let i = 0; i < 40; i++) for (let k = 0; k < 6; k++) t.box('trim', (i + k) % 2 ? '#f4e6cb' : '#3f8f98', (i - 19.5) * 0.75, y0 - 0.03, -2.2 + k * 0.72, 0.74, 0.07, 0.7)
    for (let i = 0; i < 15; i++) arch(t, (i - 7) * 2, DOWN + 1.6, 1.71, 1.1, 2.6, 0.85)
    t.box('trim', '#ffd15c', 0, y0 - 0.2, 1.74, land.w, 0.1, 0.1)
    const p = yard(stage.end).stand(stage.end + 5, DOWN, -9, 0)
    const wall = (x: number, w: number, h: number, z: number) => {
      p.box('plaster', '#f0dcb8', x, h / 2, z - 2.5, w, h, 5)
      p.box('trim', '#ffd15c', x, h - 0.3, z + 0.02, w, 0.12, 0.1)
      for (let i = 0, n = Math.round(w / 0.6); i <= n; i++) p.put('trim', ARCH, '#fbeccc', [x + (i / n - 0.5) * (w - 0.3), h, z - 0.1], [0.4, 0.55, 1])
    }
    wall(0, 26, 10.5, 0); wall(0, 13, 14.5, -2.5)
    for (let i = 0; i < 11; i++) { arch(p, (i - 5) * 2.2, 6.6, 0.02, 1.15, 2.4, 0.95); if (Math.abs(i - 5) < 3) arch(p, (i - 5) * 2.2, 11, -2.48, 1.1, 2.1, 0.95) }
    dome(p, 0, 14.5, -5, 3.6, '#e2a93b')
    for (const s of [-1, 1]) {
      dome(p, s * 5, 14.5, -4.5, 1.5, '#2a8f9c'); dome(p, s * 9.6, 10.5, -2.5, 2.1, '#2f6fb0')
      minaret(yard(stage.end).stand(stage.end + 5 + s * 14.6, DOWN, -9.5, 0), 2.4, 21, '#e2a93b')
    }
    for (let i = 0; i < 9; i++) palm(yard(stage.end).stand(stage.end - 9 + i * 3.6, DOWN, -4.4 - (i % 2), i), rand, 5.6 + rand() * 1.6)
  }, [stage])

  const sand = useMemo(() => {
    const map = groundTexture()
    map.repeat.set(60, 24)
    const g = new THREE.PlaneGeometry(stage.end + 160, 110, 160, 50).rotateX(-Math.PI / 2).translate(stage.end / 2, DOWN, -42)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const [x, z] = [p.getX(i), p.getZ(i)]; p.setY(i, DOWN + smoothstep(-z, 32, 80) * (3 + 3.4 * Math.sin(x * 0.07 + z * 0.05) + 1.6 * Math.sin(x * 0.16 - z * 0.11))) }
    g.computeVertexNormals()
    return { map, g, m: new THREE.MeshStandardMaterial({ map, color: '#c99a6c', roughness: 1 }) }
  }, [stage])
  useEffect(() => () => { sand.map.dispose(); sand.g.dispose(); sand.m.dispose() }, [sand])
  return (
    <>
      <Town build={build} sky={sky} dusk={1} />
      <mesh geometry={sand.g} material={sand.m} receiveShadow />
      <Lanterns end={stage.end} />
      {stage.critters.map((_, i) => <Storm key={i} i={i} run={run} />)}
    </>
  )
}

/** Paper lanterns, rising slowly all over the city. */
function Lanterns({ end }: { end: number }) {
  const N = 90
  const [body, halo] = [useRef<THREE.InstancedMesh>(null), useRef<THREE.Points>(null)]
  const made = useMemo(() => {
    const r = seeded(6)
    const lathe = new THREE.LatheGeometry([[0.16, -0.24], [0.21, -0.1], [0.25, 0.1], [0.2, 0.24], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 12)
    const p = lathe.attributes.position
    const col = new Float32Array(p.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < p.count; i++) c.set('#ffe9a8').lerp(new THREE.Color('#f07a35'), smoothstep(p.getY(i), -0.24, 0.3)).toArray(col, i * 3)
    lathe.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return {
      lathe, mat: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }),
      spots: Array.from({ length: N }, () => ({ x: -20 + r() * (end + 50), y: r(), z: r() < 0.2 ? 2.6 + r() * 1.5 : -3 - r() ** 1.4 * 34, v: 0.012 + r() * 0.012, s: 0.8 + r() * 0.8, k: r() * 6 })),
      geo: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)),
    }
  }, [end])
  useEffect(() => () => { made.lathe.dispose(); made.mat.dispose(); made.geo.dispose() }, [made])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const p = made.geo.attributes.position
    made.spots.forEach((s, i) => {
      const up = (s.y + t * s.v) % 1
      O.position.set(s.x + Math.sin(t * 0.4 + s.k) * 0.7, DOWN + 2 + up * 24, s.z)
      O.rotation.set(Math.sin(t + s.k) * 0.08, s.k, Math.cos(t * 0.8 + s.k) * 0.08)
      O.scale.setScalar(s.s * smoothstep(up, 0, 0.06) * (1 - smoothstep(up, 0.9, 1)))
      O.updateMatrix()
      body.current?.setMatrixAt(i, O.matrix)
      p.setXYZ(i, O.position.x, O.position.y, O.position.z)
    })
    if (body.current) body.current.instanceMatrix.needsUpdate = true
    p.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={body} args={[made.lathe, made.mat, N]} frustumCulled={false} />
      <points ref={halo} geometry={made.geo} frustumCulled={false} renderOrder={3}><pointsMaterial map={softDot()} color="#ff9a3c" size={1.7} transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></points>
    </>
  )
}
const O = new THREE.Object3D()

/** A small storm cloud going up and down: rain below it, lightning inside. */
function Storm({ i, run }: { i: number; run: Run }) {
  const g = useRef<THREE.Group>(null)
  const made = useMemo(() => {
    const r = seeded(i + 5)
    const drops = Array.from({ length: 34 }, () => [(r() - 0.5) * 1.5, r(), (r() - 0.5) * 0.6])
    return { drops, rain: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(34 * 6), 3)), map: cloudTexture(50 + i) }
  }, [i])
  const flash = useRef<THREE.SpriteMaterial>(null)
  useEffect(() => () => { made.rain.dispose(); made.map.dispose() }, [made])
  useFrame(({ clock }) => {
    const c = run.stage.critters[i]
    const t = clock.elapsedTime + i * 1.7
    g.current?.position.set(run.critterAt(c), run.critterUp(c), 0.1)
    const p = made.rain.attributes.position
    made.drops.forEach(([x, y, z], k) => { const at = -0.2 - ((y + t * 1.5) % 1) * 1.5; p.setXYZ(k * 2, x, at, z); p.setXYZ(k * 2 + 1, x - 0.03, at - 0.16, z) })
    p.needsUpdate = true
    if (flash.current) flash.current.opacity = (t % 2.3 < 0.09 || (t % 2.3 > 0.16 && t % 2.3 < 0.22)) ? 0.9 : 0
  })
  return (
    <group ref={g}>
      <lineSegments geometry={made.rain}><lineBasicMaterial color="#a9c4ff" transparent opacity={0.6} /></lineSegments>
      {[[0, 0, 0, 3.3], [-0.45, -0.1, 0.14, 2.3], [0.5, 0.06, 0.2, 2.2]].map(([x, y, z, w], k) => <mesh key={k} position={[x, y, z]} scale={[w, w * 0.55, 1]} renderOrder={2 + k}><planeGeometry /><meshBasicMaterial map={made.map} color={k ? '#6d6f9c' : '#4b4d78'} transparent depthWrite={false} fog={false} /></mesh>)}
      <sprite position={[0, 0, 0.3]} scale={[2.4, 1.4, 1]} renderOrder={6}><spriteMaterial ref={flash} map={softDot()} color="#e6edff" transparent opacity={0} depthWrite={false} fog={false} /></sprite>
    </group>
  )
}

/* ---------- the carpet ---------- */

function weave() {
  const [W, H] = [1024, 576]
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const x = c.getContext('2d')!
  const [plum, teal, gold, cream, night] = ['#7a2456', '#1f7f86', '#e8b04a', '#f7e6c4', '#2a1f55']
  const frame = (m: number, color: string) => { x.fillStyle = color; x.fillRect(48 + m, m, W - 96 - 2 * m, H - 2 * m) }
  frame(0, plum); frame(16, gold); frame(24, night); frame(76, gold); frame(84, plum)
  const star = (px: number, py: number, r: number, color: string, n = 8) => { x.fillStyle = color; x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n; const q = i % 2 ? r * 0.55 : r; x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q) } x.fill() }
  for (let i = 0; i < 19; i++) for (const y of [50, H - 50]) { star(98 + i * 46, y, 18, i % 2 ? teal : gold); star(98 + i * 46, y, 8, cream, 4) }
  for (let i = 0; i < 9; i++) for (const px of [98, W - 98]) { star(px, 96 + i * 48, 18, i % 2 ? teal : gold); star(px, 96 + i * 48, 8, cream, 4) }
  // the middle: a large medallion, vines and small stars
  for (const [r, col] of [[178, gold], [168, teal], [128, cream], [118, night], [84, gold], [72, plum], [36, cream], [20, teal]] as [number, string][]) star(W / 2, H / 2, r, col, r > 100 ? 12 : 8)
  for (const s of [-1, 1]) for (const v of [-1, 1]) {
    for (const [r, col] of [[84, gold], [74, teal], [44, cream], [30, plum]] as [number, string][]) star(W / 2 + s * 300, H / 2 + v * 122, r, col)
    x.strokeStyle = gold; x.lineWidth = 6
    x.beginPath(); x.moveTo(W / 2 + s * 178, H / 2); x.bezierCurveTo(W / 2 + s * 250, H / 2 + v * 80, W / 2 + s * 190, H / 2 + v * 130, W / 2 + s * 228, H / 2 + v * 150); x.stroke()
  }
  star(W / 2 - 330, H / 2, 40, cream); star(W / 2 + 330, H / 2, 40, cream); star(W / 2 - 330, H / 2, 24, plum); star(W / 2 + 330, H / 2, 24, plum)
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${i % 2 ? '255,255,255' : '20,0,30'},0.07)`; x.fillRect(48 + Math.random() * (W - 96), Math.random() * H, 5, 1.5) }
  x.strokeStyle = gold; x.lineWidth = 3.4 // the fringe
  for (let y = 4; y < H; y += 9) for (const [a, b] of [[48, 4], [W - 48, W - 4]]) { x.beginPath(); x.moveTo(a, y); x.lineTo(b, y + Math.sin(y) * 4); x.stroke() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
/** Rippling from front to back, the front a little curled up. */
export function Carpet({ speed }: { speed: () => number }) {
  const made = useMemo(() => {
    const g = new THREE.PlaneGeometry(3.1, 1.75, 40, 14).rotateX(-Math.PI / 2)
    return { g, rest: Float32Array.from(g.attributes.position.array), map: weave() }
  }, [])
  useEffect(() => () => { made.g.dispose(); made.map.dispose() }, [made])
  useFrame(({ clock }) => {
    const p = made.g.attributes.position
    const t = clock.elapsedTime * 5.4
    const v = 0.6 + speed() * 0.07
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [made.rest[i * 3], made.rest[i * 3 + 2]]
      const loose = 0.25 + 0.75 * Math.max(Math.abs(x) / 1.55, Math.abs(z) / 0.88) ** 2 // still where we stand
      p.setY(i, Math.sin(x * 2.6 + t + z * 0.8) * 0.085 * loose * v + Math.sin(z * 4 + t * 0.7) * 0.03 * loose + Math.max(0, x - 1) ** 2 * 0.7)
    }
    p.needsUpdate = true
    made.g.computeVertexNormals()
  })
  return <mesh geometry={made.g} castShadow receiveShadow><meshStandardMaterial map={made.map} side={THREE.DoubleSide} roughness={0.85} transparent alphaTest={0.4} emissive="#ffffff" emissiveMap={made.map} emissiveIntensity={0.16} /></mesh>
}
