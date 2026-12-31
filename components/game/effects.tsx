'use client'

// Dust, sparkles and the wind: small things that make moving feel good.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { seeded, softDot } from '../three/creatures'
import type { Run } from './run'
import { smoothstep } from './parts'
import type { StageId } from './stages'

/* ---------- sparks ---------- */

type Spark = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; long: number; size: number; pull: number; color: THREE.Color }
const MANY = 340
export type Sparks = ReturnType<typeof createSparks>
export function createSparks() {
  const all: Spark[] = Array.from({ length: MANY }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, long: 1, size: 0, pull: 0, color: new THREE.Color() }))
  let next = 0
  const throwOne = (x: number, y: number, z: number, speed: number, up: number, long: number, size: number, pull: number, color: string) => {
    const p = all[next++ % MANY]
    const a = Math.random() * 6.28
    const v = speed * (0.4 + Math.random() * 0.6)
    Object.assign(p, { x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 + up, vz: (Math.random() - 0.5) * v, life: long * (0.7 + Math.random() * 0.3), long, size: size * (0.6 + Math.random() * 0.8), pull })
    p.color.set(color)
  }
  return {
    all,
    dust: (x: number, y: number, color: string, n = 6) => { for (let i = 0; i < n; i++) throwOne(x + (Math.random() - 0.5) * 0.5, y + 0.06, (Math.random() - 0.5) * 0.4, 1.1, 0.5, 0.5, 0.42, 0.4, color) },
    shine: (x: number, y: number, colors: string[], n = 9, speed = 2.6) => { for (let i = 0; i < n; i++) throwOne(x, y, 0.2, speed, 0.8, 0.6, 0.17, 3, colors[i % colors.length]) },
    /** A bomb: a flash, sparks, and smoke that hangs about. */
    boom: (x: number, y: number) => {
      const put = (vx: number, vy: number, long: number, size: number, pull: number, color: string) => { const p = all[next++ % MANY]; Object.assign(p, { x, y: y + 0.2, z: 0.3, vx, vy, vz: 0, life: long, long, size, pull }); p.color.set(color) }
      for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 2.6; put(Math.cos(a) * v, Math.sin(a) * v * 0.7 + 0.9, 0.7 + Math.random() * 0.5, 1.5, -0.4, ['#5a5450', '#7d746c', '#a89c90'][i % 3]) }
      for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, v = 1.4 + Math.random() * 2; put(Math.cos(a) * v, Math.sin(a) * v, 0.3 + Math.random() * 0.15, 1.7, 1.2, ['#ff8a1f', '#ffc23d', '#fff0b0'][i % 3]) }
      for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = 5 + Math.random() * 5; put(Math.cos(a) * v, Math.sin(a) * v + 1.5, 0.6, 0.16, 9, ['#ffd76a', '#ffffff', '#ff9a3a'][i % 3]) }
      put(0, 0, 0.16, 7, 1.2, '#fff6d8')
    },
    trail: (x: number, y: number, color: string) => throwOne(x + (Math.random() - 0.5) * 0.5, y + Math.random() * 1.6, (Math.random() - 0.5) * 0.4, 0.3, 0.2, 0.8, 0.15, 0.3, color),
  }
}
export function SparkCloud({ sparks }: { sparks: Sparks }) {
  const made = useMemo(() => {
    const g = new THREE.BufferGeometry()
    for (const [name, n] of [['position', 3], ['color', 4], ['size', 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MANY * n), n))
    const m = new THREE.PointsMaterial({ map: softDot(), vertexColors: true, transparent: true, depthWrite: false, fog: false, size: 1 })
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('uniform float size;', 'attribute float size;') }
    return { g, m }
  }, [])
  useEffect(() => () => { made.g.dispose(); made.m.dispose() }, [made])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05)
    const { position, color, size } = made.g.attributes as Record<string, THREE.BufferAttribute>
    sparks.all.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt
        p.vy -= p.pull * dt
        p.vx *= 1 - dt * 1.6; p.vz *= 1 - dt * 1.6
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      }
      const k = Math.max(0, p.life / p.long)
      position.setXYZ(i, p.x, p.y, p.z)
      color.setXYZW(i, p.color.r, p.color.g, p.color.b, Math.min(1, k * 1.6) * (p.pull < 1 ? 0.5 : 1))
      size.setX(i, k > 0 ? p.size * (p.pull < 1 ? 1.6 - k * 0.8 : 1) : 0)
    })
    position.needsUpdate = color.needsUpdate = size.needsUpdate = true
  })
  return <points geometry={made.g} material={made.m} frustumCulled={false} renderOrder={4} />
}

/* ---------- a breeze that carries me up ---------- */

const PETALS: Record<StageId, string[]> = {
  forest: ['#f7a8c8', '#ffffff', '#f4c6d8', '#8fc05a'], maredumilli: ['#8fc05a', '#c5dd6e', '#5f9a3c', '#ffffff'],
  river: ['#8fc05a', '#ffffff', '#ffd76a'], autumn: ['#e0892f', '#c9552b', '#e8b23c'], snow: ['#ffffff', '#cfe6fa'], fireflies: ['#c9f58a', '#ffe9a0', '#8fe0ff'], castle: ['#f7a8c8', '#d9b8f0', '#ffffff'],
  city: ['#ffd38a', '#f7a8c8', '#ffffff'], sky: ['#f7a8c8', '#ffd0e2', '#ffffff'], carpet: ['#ffd38a'],
}
const PETAL = new THREE.CircleGeometry(0.1, 8).scale(1, 0.62, 1)
export function Breeze({ at, id }: { at: { x: number; y: number }; id: StageId }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const seeds = useMemo(() => { const r = seeded(Math.round(at.x * 7)); return Array.from({ length: 64 }, () => [r(), r(), r(), r()]) }, [at])
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, opacity: 0.32, depthWrite: false, fog: false, color: '#ffffff' }), [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.95 }), [])
  useEffect(() => { const c = new THREE.Color(); seeds.forEach(([a], i) => ref.current?.setColorAt(i, c.set(PETALS[id][Math.floor(a * PETALS[id].length)]))) }, [seeds, id])
  useEffect(() => () => { glow.dispose(); mat.dispose() }, [glow, mat])
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    seeds.forEach(([a, b, c, d], i) => {
      const up = (a + t * (0.3 + b * 0.22)) % 1
      const turn = t * (2.4 + c) + d * 6.28 + up * 5
      const r = 0.25 + up * 0.55 + b * 0.25
      O.position.set(at.x + Math.cos(turn) * r, at.y + 0.1 + up * 4.6, Math.sin(turn) * r)
      O.rotation.set(turn, turn * 0.7 + d * 6, d * 6)
      O.scale.setScalar(smoothstep(up, 0, 0.1) * (1 - smoothstep(up, 0.75, 1)) * (0.7 + c * 0.7))
      O.updateMatrix()
      ref.current!.setMatrixAt(i, O.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <mesh position={[at.x, at.y + 1.7, -0.4]} scale={[2, 4.6, 1]} material={glow} renderOrder={2}><planeGeometry /></mesh>
      <instancedMesh ref={ref} args={[PETAL, mat, seeds.length]} frustumCulled={false} />
    </>
  )
}
const O = new THREE.Object3D()

/* ---------- powers, as they look on us ---------- */

const WING = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.1, 0.34, 0.42, 0.5, 0.52, 0.36); s.bezierCurveTo(0.58, 0.24, 0.44, 0.06, 0.3, 0.02)
  s.bezierCurveTo(0.44, -0.06, 0.42, -0.26, 0.28, -0.32); s.bezierCurveTo(0.14, -0.34, 0.04, -0.14, 0, 0)
  return new THREE.ShapeGeometry(s, 16)
})()
function wingTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(20, 128, 10, 20, 128, 250)
  ;[[0, '#fff0fa'], [0.3, '#ff9ad5'], [0.62, '#8a5fe0'], [0.85, '#2b6fd8'], [1, '#14204d']].forEach(([k, v]) => g.addColorStop(k as number, v as string))
  x.fillStyle = g
  x.fillRect(0, 0, 256, 256)
  x.strokeStyle = 'rgba(20,20,60,0.55)'
  for (let i = 0; i < 11; i++) { x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, 128); x.quadraticCurveTo(110, 128 + (i - 5) * 16, 256, 128 + (i - 5) * 42); x.stroke() }
  x.fillStyle = 'rgba(255,255,255,0.9)'
  for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(222 + (i % 2) * 14, 14 + i * 20, 5, 0, 7); x.fill() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
/** Butterfly wings; stand them on my back. */
export function Wings({ run }: { run: Run }) {
  const g = useRef<THREE.Group>(null)
  const mat = useMemo(() => {
    const map = wingTexture()
    const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.94, roughness: 0.4 })
    return m
  }, [])
  const beat = useRef(0)
  useEffect(() => {
    const uv = WING.attributes.uv, p = WING.attributes.position
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.58, p.getY(i) + 0.5)
    uv.needsUpdate = true
    return () => { mat.map?.dispose(); mat.dispose() }
  }, [mat])
  useFrame((_, dt) => {
    if (!g.current) return
    const on = run.run.power?.kind === 'wings'
    const left = run.run.power?.left ?? 0
    const k = g.current.scale.x + ((on ? 1 : 0) - g.current.scale.x) * Math.min(1, dt * 9)
    g.current.scale.setScalar(k)
    g.current.visible = k > 0.02 && !(on && left < 3 && Math.floor(left * 6) % 2)
    beat.current += dt * (run.me.grounded ? 4 : run.me.vy > 2 ? 24 : 12)
    const flap = 0.5 + Math.sin(beat.current) * (run.me.grounded ? 0.2 : 0.62)
    g.current.children.forEach((w, i) => { w.rotation.y = (i ? Math.PI - flap : flap) })
  })
  return (
    <group ref={g} scale={0}>
      {[0, 1].map(i => <group key={i}><mesh geometry={WING} material={mat} scale={0.92} /></group>)}
    </group>
  )
}
/** A soft light round me while nothing can hurt. */
export function Glow({ run }: { run: Run }) {
  const ref = useRef<THREE.Sprite>(null)
  useFrame(({ clock }, dt) => {
    if (!ref.current) return
    const { power } = run.run
    const on = power?.kind === 'star' && !(power.left < 2.5 && Math.floor(power.left * 6) % 2)
    const m = ref.current.material
    m.opacity += ((on ? 0.6 : 0) - m.opacity) * Math.min(1, dt * 10)
    ref.current.scale.setScalar(3.4 + Math.sin(clock.elapsedTime * 7) * 0.2)
    ref.current.visible = m.opacity > 0.01
  })
  return <sprite ref={ref} position={[0, 0.95, -0.5]}><spriteMaterial map={softDot()} color="#ffd76a" transparent opacity={0} depthWrite={false} fog={false} /></sprite>
}

/* ---------- in the air ---------- */

/** Leaves, snow or petals round us. They fly as the wind blows, so a gust can be seen coming. */
export function Blown({ run, colors, count, kind }: { run: Run; colors: string[]; count: number; kind: 'leaf' | 'flake' }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const made = useMemo(() => {
    const s = new THREE.Shape()
    if (kind === 'leaf') { s.moveTo(0, -0.13); s.quadraticCurveTo(0.1, 0, 0, 0.13); s.quadraticCurveTo(-0.1, 0, 0, -0.13) } else s.absarc(0, 0, 0.035, 0, 6.3)
    const rand = seeded(77)
    return {
      g: new THREE.ShapeGeometry(s, kind === 'leaf' ? 5 : 8), m: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: kind === 'flake', opacity: 0.92 }),
      all: Array.from({ length: count }, () => ({ x: rand() * 34, y: rand() * 15, z: 3.4 - rand() ** 1.5 * 15, v: 0.5 + rand() * 0.7, k: rand() * 6.28, s: 0.7 + rand() * 0.9 })),
    }
  }, [count, kind])
  useEffect(() => { const c = new THREE.Color(); made.all.forEach((_, i) => ref.current?.setColorAt(i, c.set(colors[i % colors.length]))); if (ref.current?.instanceColor) ref.current.instanceColor.needsUpdate = true }, [made, colors])
  useEffect(() => () => { made.g.dispose(); made.m.dispose() }, [made])
  const wind = useRef(0)
  useFrame(({ camera, clock }, raw) => {
    const m = ref.current
    if (!m) return
    const dt = Math.min(raw, 0.05), t = clock.elapsedTime
    const blow = run.stage.winds.reduce((sum, w) => (run.me.x > w.x - 5 && run.me.x < w.x + w.w + 5 ? sum + w.push * run.gust(w) : sum), 0)
    wind.current += (blow - wind.current) * Math.min(1, dt * 5)
    const hard = Math.abs(wind.current)
    made.all.forEach((f, i) => {
      f.x += (0.35 + wind.current * 3.6 * (0.7 + f.s * 0.3) + Math.sin(t * 0.9 + f.k) * 0.4) * dt
      f.y -= f.v * dt * (1 - Math.min(0.7, hard * 0.2)) - Math.sin(t * 2.4 + f.k) * hard * 0.25 * dt
      const wrap = (v: number, size: number) => ((v % size) + size) % size
      O.position.set(camera.position.x - 17 + wrap(f.x - camera.position.x, 34), camera.position.y - 9 + wrap(f.y - camera.position.y, 15), f.z)
      if (kind === 'leaf') O.rotation.set(t * (1.2 + hard) + f.k, f.k + t * 0.7, t * 0.8 + f.k); else O.rotation.set(0, 0, 0)
      O.scale.setScalar(f.s)
      if (hard > 0.6 && kind === 'flake') O.scale.x *= 1 + hard
      O.updateMatrix()
      m.setMatrixAt(i, O.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[made.g, made.m, count]} frustumCulled={false} />
}

/** Fireflies between the trees, breathing. */
export function Fireflies({ spots }: { spots: [number, number, number][] }) {
  const made = useMemo(() => {
    const r = seeded(15)
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots.flat(), 3)).setAttribute('own', new THREE.Float32BufferAttribute(spots.map(() => r()), 1))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, tall: { value: 800 } },
      vertexShader: `attribute float own; uniform float time, tall; varying float vOwn, vA;
        void main() { float k = own * 90.0; vec3 p = position + vec3(sin(time * 0.5 + k) * 0.5, sin(time * 0.8 + k * 1.7) * 0.25, cos(time * 0.4 + k) * 0.4);
          vec4 v = modelViewMatrix * vec4(p, 1.0); vOwn = own; vA = pow(0.5 + 0.5 * sin(time * (0.9 + own) + k), 2.0) * 0.85 + 0.15;
          gl_Position = projectionMatrix * v; gl_PointSize = min(60.0, 0.5 * tall / -v.z); }`,
      fragmentShader: `varying float vOwn, vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-r * r * 6.0) * 0.8 + 0.9 * smoothstep(0.2, 0.05, r) - 0.004;
        vec3 c = mix(vec3(0.72, 1.0, 0.42), vec3(1.0, 0.85, 0.42), step(0.55, vOwn)); gl_FragColor = vec4(mix(c, vec3(1.0), smoothstep(0.25, 0.0, r) * 0.7), max(a, 0.0) * vA * step(r, 1.0)); }`,
    })
    return { g, m }
  }, [spots])
  useEffect(() => () => { made.g.dispose(); made.m.dispose() }, [made])
  useFrame(({ clock, size, viewport }) => { made.m.uniforms.time.value = clock.elapsedTime; made.m.uniforms.tall.value = size.height * viewport.dpr })
  return <points geometry={made.g} material={made.m} frustumCulled={false} renderOrder={3} />
}
