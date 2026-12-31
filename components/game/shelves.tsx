'use client'

// What there is to stand on between the pieces of land: logs, boats, rafts, dry branches,
// thin ice, slabs of stone and lights that come and go. The top is always y = 0, from x = 0 to s.w.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { softDot } from '../three/creatures'
import { barkTexture } from '../three/flora'
import { seeded } from '../three/creatures'
import { BLINK, type Run } from './run'
import type { Solid, StageId } from './stages'

const bark = (() => { let t: THREE.Texture | null = null; return () => (t ??= barkTexture()) })()
const WOOD: Partial<Record<StageId, string>> = { forest: '#a87c55', river: '#c0a066', maredumilli: '#9a8a5a', autumn: '#7d5c44', snow: '#8a6a52', fireflies: '#7a6558' }

function Logs({ s, color, r = 0.16 }: { s: Solid; color: string; r?: number }) {
  return <>{[-0.5, -0.17, 0.17, 0.5].map(z => <mesh key={z} position={[s.w / 2, -r, z]} rotation-z={Math.PI / 2} castShadow receiveShadow><cylinderGeometry args={[r, r + 0.005, s.w, 12]} /><meshStandardMaterial map={bark()} color={color} roughness={0.9} /></mesh>)}</>
}
/** A wooden boat, painted along the side, with a raised bow and stern. */
export function Boat({ w, color = '#2a7f86' }: { w: number; color?: string }) {
  const geo = useMemo(() => {
    const hull = (lift: number, foot: number) => {
      const s = new THREE.Shape()
      s.moveTo(-0.62, 0.34 + lift)
      s.quadraticCurveTo(-0.1, -0.06 + lift, 0.5, -0.05 + lift)
      s.lineTo(w - 0.5, -0.05 + lift)
      s.quadraticCurveTo(w + 0.1, -0.06 + lift, w + 0.62, 0.34 + lift)
      s.quadraticCurveTo(w + 0.05, foot, w - 0.7, foot - 0.12)
      s.lineTo(0.7, foot - 0.12)
      s.quadraticCurveTo(-0.05, foot, -0.62, 0.34 + lift)
      const g = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.09, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.6)
      const p = g.attributes.position // narrower toward both ends
      for (let i = 0; i < p.count; i++) { const e = Math.max(0, Math.abs(p.getX(i) - w / 2) - w / 2 + 0.5) / 1.12; p.setZ(i, p.getZ(i) * (1 - 0.72 * e * e)) }
      g.computeVertexNormals()
      return g
    }
    return hull(0, -0.55)
  }, [w])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <>
      <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial color={color} roughness={0.55} /></mesh>
      {[-0.66, 0.66].map(z => <mesh key={z} position={[w / 2, -0.03, z]}><boxGeometry args={[w * 0.94, 0.1, 0.07]} /><meshStandardMaterial color="#f2dcae" roughness={0.7} /></mesh>)}
      {Array.from({ length: Math.round(w / 0.3) }, (_, i, n = Math.round(w / 0.3)) => <mesh key={i} position={[((i + 0.5) * w) / n, -0.03, 0]} receiveShadow><boxGeometry args={[w / n - 0.03, 0.06, 1.16]} /><meshStandardMaterial color={i % 2 ? '#c49a66' : '#b58a58'} roughness={0.85} /></mesh>)}
    </>
  )
}
const Rope = ({ x }: { x: number }) => <mesh position={[x, -0.13, 0]} scale={[1, 0.36, 1]} rotation-y={Math.PI / 2}><torusGeometry args={[0.66, 0.05, 6, 26]} /><meshStandardMaterial color="#e6d3a4" roughness={1} /></mesh>

/** A slab broken off a cliff, a sheet of ice or a piece of wall: rough below, flat on top. */
function Slab({ w, color, icy, seed }: { w: number; color: string; icy: boolean; seed: number }) {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(w, 0.5, 1.5, 22, 5, 9)
    const p = g.attributes.position
    const r = seeded(seed)
    const [a, b] = [r() * 9, r() * 9]
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const down = 0.25 - y
      const teeth = Math.abs(Math.sin(x * 4.1 + a) * Math.sin(x * 2.3 + z * 2 + b))
      p.setXYZ(i, x * (1 - down * 0.32), y - 0.25 - down * teeth * (icy ? 1.5 : 0.7), z * (1 - down * 0.5))
    }
    g.computeVertexNormals()
    return g
  }, [w, icy, seed])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <group position={[w / 2, 0, 0]}>
      <mesh geometry={geo} castShadow receiveShadow>{icy ? <meshPhysicalMaterial color={color} roughness={0.12} clearcoat={1} transparent opacity={0.88} emissive="#5fa8d8" emissiveIntensity={0.22} /> : <meshStandardMaterial color={color} roughness={0.95} flatShading />}</mesh>
      {[-0.22, 0.05, 0.3].map((x, i) => <mesh key={x} position={[x * w, 0.006, 0.1 * (i - 1)]} rotation={[-Math.PI / 2, 0, 0.5 + i * 0.9]}><planeGeometry args={[0.022, 0.8]} /><meshBasicMaterial color={icy ? '#ffffff' : '#3a3036'} transparent opacity={0.65} /></mesh>)}
    </group>
  )
}
/** A leaf of light, held up by fireflies. It flickers before it goes. */
function Light({ s, run, cold }: { s: Solid; run: Run; cold: boolean }) {
  const [body, halo] = [useRef<THREE.MeshBasicMaterial>(null), useRef<THREE.SpriteMaterial>(null)]
  const rim = useRef<THREE.MeshBasicMaterial>(null)
  const shape = useMemo(() => {
    const r = 0.22, w = s.w, q = new THREE.Shape()
    q.moveTo(r, 0); q.lineTo(w - r, 0); q.quadraticCurveTo(w, 0, w, -r / 2); q.quadraticCurveTo(w * 0.75, -0.42, w / 2, -0.46); q.quadraticCurveTo(w * 0.25, -0.42, 0, -r / 2); q.quadraticCurveTo(0, 0, r, 0)
    return { in: new THREE.ExtrudeGeometry(q, { depth: 1.1, bevelSize: 0.04, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 12 }).translate(0, -0.04, -0.55), top: new THREE.BoxGeometry(w, 0.05, 1.2).translate(w / 2, -0.02, 0) }
  }, [s.w])
  useEffect(() => () => { shape.in.dispose(); shape.top.dispose() }, [shape])
  const [c, pale] = cold ? ['#a58bff', '#f0e8ff'] : ['#8fd45a', '#f4ffc9']
  useFrame(({ clock }) => {
    const t = (run.run.clock + (s.at ?? 0)) % (BLINK.on + BLINK.off)
    const left = BLINK.on - t
    const k = left < 0 ? 0.07 : Math.min(1, t * 6) * (left < 0.7 ? 0.45 + 0.4 * Math.sin(clock.elapsedTime * 32) : 1)
    if (body.current) body.current.opacity = k * 0.62
    if (rim.current) rim.current.opacity = k * 0.8
    if (halo.current) halo.current.opacity = k * 0.55
  })
  return (
    <>
      <mesh geometry={shape.in}><meshBasicMaterial ref={body} color={c} transparent depthWrite={false} fog={false} /></mesh>
      <mesh geometry={shape.top}><meshBasicMaterial ref={rim} color={pale} transparent opacity={0.9} depthWrite={false} fog={false} /></mesh>
      <sprite position={[s.w / 2, -0.2, -0.8]} scale={[s.w * 2, 2.4, 1]}><spriteMaterial ref={halo} map={softDot()} color={c} transparent depthWrite={false} fog={false} blending={THREE.AdditiveBlending} /></sprite>
    </>
  )
}

export function Shelf({ s, id, run }: { s: Solid; id: StageId; run: Run }) {
  const seed = Math.round(s.x * 3)
  if (s.soft === 'blinks') return <Light s={s} run={run} cold={id === 'castle'} />
  if (s.soft === 'sinks') return <><Logs s={s} color="#c9b06a" r={0.15} /><Rope x={0.32} /><Rope x={s.w - 0.32} /></>
  if (s.soft === 'crumbles') return id === 'autumn'
    ? <group>
        {[-0.3, 0.08, 0.42].map((z, i) => <mesh key={z} position={[s.w / 2, -0.11 - i * 0.012, z]} rotation-z={Math.PI / 2 + (i - 1) * 0.02} castShadow receiveShadow><cylinderGeometry args={[0.07, 0.115, s.w + 0.3 * i, 9]} /><meshStandardMaterial map={bark()} color={['#8a6a50', '#6f5240', '#94765a'][i]} roughness={1} /></mesh>)}
        {[0.25, 0.7].map((k, i) => <mesh key={k} position={[s.w * k, -0.24, 0.1]} rotation-z={i ? 0.7 : -0.6}><cylinderGeometry args={[0.018, 0.04, 0.5, 6]} /><meshStandardMaterial color="#6f5240" /></mesh>)}
      </group>
    : <Slab w={s.w} seed={seed} icy={id === 'snow'} color={id === 'snow' ? '#bfe4f6' : id === 'castle' ? '#a99fa8' : '#6d7480'} />
  if (id === 'river' && s.move) return <Boat w={s.w} color={seed % 2 ? '#2a7f86' : '#b8453a'} />
  return (
    <>
      {id === 'city' || id === 'castle'
        ? <mesh position={[s.w / 2, -0.09, 0]} castShadow receiveShadow><boxGeometry args={[s.w, 0.18, 1.5]} /><meshStandardMaterial color={id === 'city' ? '#a5805c' : '#c4bac2'} roughness={0.9} /></mesh>
        : <Logs s={s} color={WOOD[id] ?? '#b48a68'} />}
      {id === 'snow' && <mesh position={[s.w / 2, -0.015, 0]} receiveShadow><boxGeometry args={[s.w * 0.98, 0.07, 1.15]} /><meshStandardMaterial color="#f4f8fc" roughness={0.9} /></mesh>}
      {s.move && <mesh position={[s.w / 2, -0.24, 0.62]}><boxGeometry args={[s.w * 0.9, 0.05, 0.05]} /><meshBasicMaterial color="#ffc233" /></mesh>}
    </>
  )
}
