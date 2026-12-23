'use client'

// The month's decoration (one per month, stood at the trailhead and the camp)
// and the things that fill the air: petals, leaves, rain, kites, balloons.
// Pieces are in metres, stand on y = 0 and face +z.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ChristmasTree, Frog, mat, seeded, softDot } from './creatures'
import { Lantern, MarigoldPot, Muggu, Pennant } from './FestivalPieces'
import type { Treat } from './festivals'

type V3 = [number, number, number]
const glow = (color: string) => <meshBasicMaterial color={color} fog={false} />

/* ---------- shared shapes ---------- */

const heartShape = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, -0.5)
  s.bezierCurveTo(-0.75, 0.02, -0.5, 0.58, 0, 0.26)
  s.bezierCurveTo(0.5, 0.58, 0.75, 0.02, 0, -0.5)
  return s
})()

function HeartBalloon({ color, at, seed }: { color: string; at: V3; seed: number }) {
  const g = useRef<THREE.Group>(null)
  const geo = useMemo(() => new THREE.ExtrudeGeometry(heartShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 14 }).translate(0, 0, -0.06), [])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 0.9 + seed) * 0.12
  })
  const len = Math.hypot(...at)
  return (
    <group ref={g}>
      <mesh geometry={geo} position={at} scale={0.62}>
        <meshStandardMaterial color={color} roughness={0.25} />
      </mesh>
      <mesh position={[at[0] / 2, at[1] / 2 - 0.15, at[2] / 2]} rotation={[0, 0, -Math.atan2(at[0], at[1])]}>
        <cylinderGeometry args={[0.008, 0.008, len - 0.3, 4]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  )
}

export function Flame({ size = 0.1, at }: { size?: number; at: V3 }) {
  const m = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (m.current) m.current.scale.y = 1.5 + Math.sin(clock.elapsedTime * 11 + at[0] * 9) * 0.2
  })
  return (
    <group position={at}>
      <mesh ref={m}><icosahedronGeometry args={[size, 1]} />{glow('#ffd35a')}</mesh>
      <sprite scale={size * 11}>
        <spriteMaterial map={softDot()} color="#ff9a2e" transparent opacity={0.45} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  )
}

export function Diya({ at, scale = 1 }: { at: V3; scale?: number }) {
  return (
    <group position={at} scale={scale}>
      <mesh material={mat('#c2562e')} position={[0, 0.1, 0]}><cylinderGeometry args={[0.26, 0.13, 0.18, 12]} /></mesh>
      <mesh material={mat('#ffc233')} position={[0, 0.185, 0]}><cylinderGeometry args={[0.21, 0.21, 0.02, 12]} /></mesh>
      <Flame at={[0, 0.34, 0]} />
    </group>
  )
}

function Pumpkin({ at, scale = 1, turn = 0, lit = false }: { at: V3; scale?: number; turn?: number; lit?: boolean }) {
  return (
    <group position={at} scale={scale} rotation={[0, turn, 0]}>
      {[0, 1, 2, 3, 4, 5, 6].map(i => (
        <mesh key={i} material={mat(i % 2 ? '#f07a1f' : '#f98c2b')} position={[Math.sin(i * 0.8976) * 0.17, 0.3, Math.cos(i * 0.8976) * 0.17]} scale={[0.75, 1, 0.75]}>
          <icosahedronGeometry args={[0.31, 1]} />
        </mesh>
      ))}
      <mesh material={mat('#5d7a35')} position={[0.02, 0.65, 0]} rotation={[0, 0, -0.25]}><cylinderGeometry args={[0.035, 0.06, 0.2, 6]} /></mesh>
      {lit && (
        <group position={[0, 0.32, 0.4]}>
          {[-0.12, 0.12].map(x => (
            <mesh key={x} position={[x, 0.08, 0]} rotation={[0, 0, Math.PI / 2]}><circleGeometry args={[0.065, 3]} />{glow('#ffe27a')}</mesh>
          ))}
          <mesh position={[0, -0.03, 0]} rotation={[0, 0, Math.PI]}><circleGeometry args={[0.15, 14, 0, Math.PI]} />{glow('#ffe27a')}</mesh>
          <mesh material={mat('#f98c2b')} position={[0.04, -0.045, 0.005]}><boxGeometry args={[0.05, 0.045, 0.01]} /></mesh>
          <mesh material={mat('#f98c2b')} position={[-0.05, -0.12, 0.005]}><boxGeometry args={[0.05, 0.05, 0.01]} /></mesh>
        </group>
      )}
    </group>
  )
}

/* ---------- one decoration per month ---------- */

function Snowman() {
  return (
    <group>
      {([[0.55, 0.62], [1.32, 0.45], [1.95, 0.32]] as const).map(([y, r]) => (
        <mesh key={y} material={mat('#f7fbff')} position={[0, y, 0]}><icosahedronGeometry args={[r, 2]} /></mesh>
      ))}
      {[-0.11, 0.11].map(x => <mesh key={x} material={mat('#1b2320')} position={[x, 2.04, 0.29]}><sphereGeometry args={[0.04, 8, 8]} /></mesh>)}
      <mesh material={mat('#ff8a2b')} position={[0, 1.95, 0.45]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.055, 0.36, 7]} /></mesh>
      {[-0.13, -0.07, 0, 0.07, 0.13].map(x => <mesh key={x} material={mat('#1b2320')} position={[x, 1.8 + x * x * 3, 0.29]}><sphereGeometry args={[0.022, 6, 6]} /></mesh>)}
      {[1.12, 1.32, 1.52].map(y => <mesh key={y} material={mat('#1b2320')} position={[0, y, 0.43 - Math.abs(y - 1.32) * 0.25]}><sphereGeometry args={[0.04, 8, 8]} /></mesh>)}
      <mesh material={mat('#d91f3c')} position={[0, 1.69, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.3, 0.085, 7, 18]} /></mesh>
      <mesh material={mat('#d91f3c')} position={[0.18, 1.42, 0.38]} rotation={[-0.2, 0, 0.12]}><boxGeometry args={[0.16, 0.55, 0.06]} /></mesh>
      <mesh material={mat('#27323a')} position={[0, 2.2, 0]}><cylinderGeometry args={[0.42, 0.42, 0.05, 18]} /></mesh>
      <mesh material={mat('#27323a')} position={[0, 2.42, 0]}><cylinderGeometry args={[0.25, 0.27, 0.42, 16]} /></mesh>
      <mesh material={mat('#d91f3c')} position={[0, 2.27, 0]}><cylinderGeometry args={[0.275, 0.275, 0.09, 16]} /></mesh>
      {[-1, 1].map(s => <mesh key={s} material={mat('#6b4630')} position={[s * 0.75, 1.5, 0]} rotation={[0, 0, -s * 1.05]}><cylinderGeometry args={[0.025, 0.035, 0.85, 5]} /></mesh>)}
    </group>
  )
}

function Hearts() {
  return (
    <group>
      <mesh material={mat('#c98e62')} position={[0, 0.16, 0]}><boxGeometry args={[0.6, 0.34, 0.5]} /></mesh>
      <group position={[0, 0.3, 0]}>
        <HeartBalloon color="#e8324f" at={[0, 2.5, 0]} seed={0} />
        <HeartBalloon color="#ff7d9d" at={[-0.62, 2.05, 0.1]} seed={1} />
        <HeartBalloon color="#ffb3c6" at={[0.64, 2.1, -0.05]} seed={2} />
        <HeartBalloon color="#c81f43" at={[-0.3, 1.5, 0.25]} seed={3} />
        <HeartBalloon color="#ff5d7e" at={[0.36, 1.45, 0.25]} seed={4} />
      </group>
    </group>
  )
}

const HOLI = ['#ff2f87', '#ffc21a', '#22b8e6', '#58c93b', '#8a4dff']

/** Bowls of Holi powder, with clouds of colour puffing up from them. */
function HoliBowls() {
  const puffs = useRef<(THREE.Sprite | null)[]>([])
  useFrame(({ clock }) => {
    puffs.current.forEach((p, i) => {
      if (!p) return
      const t = (clock.elapsedTime * 0.32 + i * 0.137) % 1
      const b = i % HOLI.length
      p.position.set(Math.cos(b * 1.26) * 0.95 + Math.sin(i * 7.3) * t * 0.9, 0.5 + t * 2.3, Math.sin(b * 1.26) * 0.6 + Math.cos(i * 5.1) * t * 0.6)
      p.scale.setScalar(0.35 + t * 1.5)
      p.material.opacity = Math.sin(t * Math.PI) * 0.62
    })
  })
  return (
    <group>
      {HOLI.map((c, i) => (
        <group key={c} position={[Math.cos(i * 1.26) * 0.95, 0, Math.sin(i * 1.26) * 0.6]}>
          <mesh material={mat('#b9653c')} position={[0, 0.14, 0]}><cylinderGeometry args={[0.38, 0.22, 0.28, 14]} /></mesh>
          <mesh material={mat(c)} position={[0, 0.42, 0]}><coneGeometry args={[0.33, 0.34, 12]} /></mesh>
        </group>
      ))}
      {Array.from({ length: 15 }, (_, i) => (
        <sprite key={i} ref={s => { puffs.current[i] = s }}>
          <spriteMaterial map={softDot()} color={HOLI[i % HOLI.length]} transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </group>
  )
}

function Egg({ at, scale, base, band, tilt = 0 }: { at: V3; scale: number; base: string; band: string; tilt?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(0.5, 20, 22).toNonIndexed()
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3
      const zig = Math.abs(((Math.atan2(p.getX(i), p.getZ(i)) * 6) / Math.PI) % 2 - 1) * 0.08
      c.set(Math.abs(y + zig - 0.12) < 0.07 || Math.abs(y - zig + 0.14) < 0.06 ? band : base)
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      p.setXYZ(i, p.getX(i) * (y > 0 ? 1 - y * 0.42 : 1), y * (y > 0 ? 1.42 : 1.05), p.getZ(i) * (y > 0 ? 1 - y * 0.42 : 1))
    }
    g.computeVertexNormals()
    return g
  }, [base, band])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <mesh geometry={geo} position={[at[0], at[1] + 0.5 * scale, at[2]]} scale={scale} rotation={[0, at[0] * 2, tilt]}>
      <meshStandardMaterial vertexColors roughness={0.6} />
    </mesh>
  )
}

function EggNest() {
  return (
    <group>
      {Array.from({ length: 26 }, (_, i) => (
        <mesh key={i} material={mat(i % 2 ? '#c99a55' : '#b38344')} position={[Math.cos(i * 0.242) * 1.05, 0.13 + (i % 3) * 0.07, Math.sin(i * 0.242) * 0.8]} rotation={[0.3, -i * 0.242, 1.45 + (i % 4) * 0.1]}>
          <cylinderGeometry args={[0.055, 0.055, 0.75, 5]} />
        </mesh>
      ))}
      <Egg at={[-0.45, 0.05, 0.05]} scale={1} base="#ff8fb0" band="#ffffff" tilt={0.12} />
      <Egg at={[0.4, 0.05, -0.12]} scale={1.15} base="#6fcdf0" band="#ffe15a" tilt={-0.08} />
      <Egg at={[0.1, 0.05, 0.42]} scale={0.8} base="#ffd23f" band="#ff6a4d" tilt={0.2} />
    </group>
  )
}

function Picnic() {
  return (
    <group rotation={[0, 0.35, 0]}>
      {Array.from({ length: 36 }, (_, i) => (
        <mesh key={i} material={mat((i + Math.floor(i / 6)) % 2 ? '#ffffff' : '#e23b4a')} position={[(i % 6) * 0.38 - 0.95, 0.06, Math.floor(i / 6) * 0.38 - 0.95]}>
          <boxGeometry args={[0.38, 0.03, 0.38]} />
        </mesh>
      ))}
      <group position={[-0.35, 0.08, -0.35]}>
        <mesh material={mat('#c08345')} position={[0, 0.22, 0]}><boxGeometry args={[0.8, 0.42, 0.52]} /></mesh>
        <mesh material={mat('#a56b34')} position={[0, 0.45, 0]}><boxGeometry args={[0.84, 0.06, 0.56]} /></mesh>
        <mesh material={mat('#a56b34')} position={[0, 0.46, 0]}><torusGeometry args={[0.34, 0.03, 6, 18, Math.PI]} /></mesh>
      </group>
      <group position={[0.5, 0.08, 0.1]}>
        <mesh material={mat('#3d9b45')} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.27, 0]}><cylinderGeometry args={[0.32, 0.32, 0.14, 20, 1, false, Math.PI / 2, Math.PI]} /></mesh>
        <mesh material={mat('#ff5a5f')} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.28, 0]}><cylinderGeometry args={[0.27, 0.27, 0.15, 20, 1, false, Math.PI / 2, Math.PI]} /></mesh>
      </group>
      {[[0.15, 0.6], [0.35, 0.7], [0.2, 0.8]].map(([x, z], i) => <mesh key={i} material={mat('#e2323f')} position={[x, 0.17, z]}><icosahedronGeometry args={[0.1, 1]} /></mesh>)}
    </group>
  )
}

function Sunflowers() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (g.current) g.current.children.forEach((c, i) => { c.rotation.z = Math.sin(clock.elapsedTime * 1.1 + i) * 0.05 })
  })
  const petals = useMemo(() => Array.from({ length: 13 }, (_, i) => (i / 13) * Math.PI * 2), [])
  return (
    <group ref={g}>
      {([[-1.15, 1.75, -0.2], [-0.62, 2.25, -0.4], [0, 2.6, -0.3], [0.62, 2.15, -0.45], [1.12, 1.65, -0.1], [-0.3, 1.5, 0.35], [0.42, 1.4, 0.4]] as V3[]).map(([x, h, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh material={mat('#4f9a3c')} position={[0, h / 2, 0]}><cylinderGeometry args={[0.035, 0.05, h, 6]} /></mesh>
          {[0.35, 0.58].map((k, j) => (
            <mesh key={k} material={mat('#5fb047')} position={[j ? 0.2 : -0.2, h * k, 0.02]} rotation={[0.3, 0, j ? -1.1 : 1.1]} scale={[0.6, 1, 0.2]}><icosahedronGeometry args={[0.22, 1]} /></mesh>
          ))}
          <group position={[0, h, 0.08]} rotation={[-0.12, x * -0.2, 0]}>
            {petals.map((a, k) => (
              <mesh key={k} material={mat(k % 2 ? '#ffc21a' : '#ffd23f')} position={[Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0]} rotation={[0, 0, a]} scale={[1.5, 0.62, 0.3]}><icosahedronGeometry args={[0.13, 1]} /></mesh>
            ))}
            <mesh material={mat('#6a3f1f')} position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.21, 0.21, 0.1, 16]} /></mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

/** A puddle with a paper boat and a frog enjoying the rain. */
function Puddle() {
  const boat = useRef<THREE.Group>(null)
  const rings = useRef<(THREE.Mesh | null)[]>([])
  const hull = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(-0.5, 0.3), new THREE.Vector2(0.5, 0.3), new THREE.Vector2(0.28, 0), new THREE.Vector2(-0.28, 0)])
    const sail = new THREE.Shape([new THREE.Vector2(-0.24, 0.26), new THREE.Vector2(0.24, 0.26), new THREE.Vector2(0, 0.74)])
    const o = { depth: 0.18, bevelEnabled: false }
    return [new THREE.ExtrudeGeometry(s, { ...o, depth: 0.26 }).translate(0, 0, -0.13), new THREE.ExtrudeGeometry(sail, { ...o, depth: 0.05 }).translate(0, 0, -0.025)]
  }, [])
  useEffect(() => () => hull.forEach(h => h.dispose()), [hull])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (boat.current) {
      boat.current.rotation.z = Math.sin(t * 1.6) * 0.07
      boat.current.rotation.y = 0.3 + Math.sin(t * 0.3) * 0.5
    }
    rings.current.forEach((r, i) => {
      if (!r) return
      const k = (t * 0.7 + i * 0.27) % 1
      r.scale.setScalar(0.1 + k * 0.6)
      ;(r.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7
    })
  })
  return (
    <group>
      <mesh position={[0, 0.13, 0]} scale={[1.75, 1, 1.05]}><cylinderGeometry args={[1, 1, 0.02, 26]} /><meshStandardMaterial color="#7fc4e0" roughness={0.12} /></mesh>
      {[[-1, 0.3], [0.9, -0.3], [0.7, 0.55], [-0.5, -0.5]].map(([x, z], i) => (
        <mesh key={i} ref={m => { rings.current[i] = m }} position={[x, 0.155, z]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.8, 0.9, 24]} /><meshBasicMaterial color="#ffffff" transparent /></mesh>
      ))}
      <group ref={boat} position={[0.1, 0.12, 0]} scale={1.35}>
        {hull.map((h, i) => <mesh key={i} geometry={h} material={mat(i ? '#ffffff' : '#ff6a5c')} />)}
      </group>
      <group position={[-1.15, 0.14, 0.45]} rotation={[0, 0.5, 0]} scale={7}><Frog /></group>
    </group>
  )
}

function Beach() {
  return (
    <group>
      <mesh material={mat('#f6dfa8')} position={[0, 0.07, 0]} scale={[1.9, 1, 1.25]}><cylinderGeometry args={[1, 1.08, 0.1, 18]} /></mesh>
      <group position={[0.35, 0, -0.3]} rotation={[0, 0, -0.16]}>
        <mesh material={mat('#ffffff')} position={[0, 1.25, 0]}><cylinderGeometry args={[0.035, 0.035, 2.5, 7]} /></mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[0, 2.35, 0]}><coneGeometry args={[1.35, 0.55, 3, 1, true, (i * Math.PI) / 4, Math.PI / 4 + 0.01]} /><meshStandardMaterial color={i % 2 ? '#ffffff' : '#ff5a5f'} roughness={0.8} side={THREE.DoubleSide} /></mesh>
        ))}
      </group>
      <group position={[-0.75, 0.42, 0.45]} rotation={[0.3, 0.4, 0.2]}>
        {['#ff5a5f', '#ffffff', '#ffd23f', '#ffffff', '#3fb4f0', '#ffffff'].map((c, i) => (
          <mesh key={i}><sphereGeometry args={[0.32, 6, 16, (i * Math.PI) / 3, Math.PI / 3]} /><meshStandardMaterial color={c} roughness={0.4} /></mesh>
        ))}
      </group>
      <group position={[0.45, 0.13, 0.45]} rotation={[0, 0.35, 0]}>
        <mesh material={mat('#3fb4f0')}><boxGeometry args={[1.4, 0.03, 0.62]} /></mesh>
        {[-0.45, -0.15, 0.15, 0.45].map(x => <mesh key={x} material={mat('#ffffff')} position={[x, 0.004, 0]}><boxGeometry args={[0.12, 0.03, 0.625]} /></mesh>)}
      </group>
    </group>
  )
}

function Harvest() {
  const bale = (at: V3, turn: number) => (
    <group position={at} rotation={[0, turn, 0]}>
      <mesh material={mat('#e3bd58')} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.6, 0.6, 1.05, 16]} /></mesh>
      {[-0.28, 0.28].map(z => <mesh key={z} material={mat('#b98a34')} position={[0, 0, z]}><torusGeometry args={[0.605, 0.022, 5, 24]} /></mesh>)}
      {[0.2, 0.38].map(r => <mesh key={r} material={mat('#c99b3f')} position={[0, 0, 0.53]}><torusGeometry args={[r, 0.018, 4, 20]} /></mesh>)}
    </group>
  )
  return (
    <group>
      {bale([-0.62, 0.6, -0.2], 0.25)}
      {bale([0.62, 0.6, -0.3], -0.2)}
      {bale([0, 1.6, -0.28], 0.05)}
      <group position={[0.55, 0, 0.85]} rotation={[0, -0.3, 0]}>
        {[0.1, 0.27].map(y => [0.27, -0.27].map(z => <mesh key={`${y}${z}`} material={mat('#a9713f')} position={[0, y, z]}><boxGeometry args={[0.85, 0.13, 0.04]} /></mesh>))}
        {[0.42, -0.42].map(x => <mesh key={x} material={mat('#8e5c32')} position={[x, 0.18, 0]}><boxGeometry args={[0.05, 0.36, 0.55]} /></mesh>)}
        {Array.from({ length: 10 }, (_, i) => <mesh key={i} material={mat(i % 3 ? '#d8303b' : '#9cc63f')} position={[(i % 5) * 0.16 - 0.32, 0.33 + (i % 2) * 0.05, i < 5 ? -0.11 : 0.12]}><icosahedronGeometry args={[0.1, 1]} /></mesh>)}
      </group>
    </group>
  )
}

function Pumpkins() {
  return (
    <group>
      <Pumpkin at={[-0.5, 0, 0]} scale={1.45} turn={0.12} lit />
      <Pumpkin at={[0.62, 0, -0.1]} scale={1.1} turn={-0.2} lit />
      <Pumpkin at={[0.2, 0, 0.65]} scale={0.72} turn={0.1} lit />
      <Pumpkin at={[-1.25, 0, 0.35]} scale={0.6} turn={0.5} />
      <pointLight position={[0, 0.8, 1.2]} color="#ff9a2e" intensity={5} distance={5} />
    </group>
  )
}

/** Rangoli drawn on the ground, ringed with oil lamps. */
function Rangoli() {
  const rows = [[8, 0.34, 0.2, '#ffc21a'], [12, 0.68, 0.19, '#ff2f87'], [16, 1.02, 0.18, '#22b8e6'], [20, 1.32, 0.15, '#ffffff']] as const
  return (
    <group rotation={[0.12, 0, 0]}>
      <mesh material={mat('#6b2f55')} position={[0, 0.13, 0]}><cylinderGeometry args={[1.52, 1.55, 0.05, 36]} /></mesh>
      {rows.map(([n, r, s, c]) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2
        return <mesh key={`${r}-${i}`} material={mat(c)} position={[Math.cos(a) * r, 0.165, Math.sin(a) * r]} rotation={[0, -a, 0]} scale={[1, 0.1, 0.55]}><icosahedronGeometry args={[s, 1]} /></mesh>
      }))}
      <Diya at={[0, 0.15, 0]} scale={1.3} />
      {Array.from({ length: 9 }, (_, i) => <Diya key={i} at={[Math.cos((i / 9) * 6.283) * 1.75, 0.02, Math.sin((i / 9) * 6.283) * 1.75]} scale={0.75} />)}
      <pointLight position={[0, 1, 0]} color="#ffa53a" intensity={7} distance={6} />
    </group>
  )
}

const DECOR = [Snowman, Hearts, HoliBowls, EggNest, Picnic, Sunflowers, Puddle, Beach, Harvest, Pumpkins, Rangoli, ChristmasTree]

export function Decoration({ month }: { month: number }) {
  const Piece = DECOR[month - 1]
  return <group scale={month === 12 ? 5.4 : 1.12}><Piece /></group>
}

/* ---------- small things along the path ---------- */

export function TrailTreat({ kind, i }: { kind: Treat; i: number }) {
  if (kind === 'heart') return <group scale={0.8}><HeartBalloon color={['#e8324f', '#ff9ab3', '#ff5d7e'][i % 3]} at={[0, 1.25, 0]} seed={i} /></group>
  if (kind === 'egg') return <Egg at={[0, 0, 0]} scale={0.42} base={['#ff8fb0', '#6fcdf0', '#ffd23f', '#b79cf5'][i % 4]} band={['#ffffff', '#ffe15a', '#ff6a4d', '#c8f07a'][i % 4]} tilt={i % 2 ? 0.2 : -0.2} />
  if (kind === 'pumpkin') return <Pumpkin at={[0, 0, 0]} scale={0.55 + (i % 3) * 0.12} lit={i % 2 === 0} />
  if (kind === 'lamp') return <Diya at={[0, 0.03, 0]} scale={0.85} />
  if (kind === 'pennant') return <Pennant />
  if (kind === 'lantern') return <group position={[0, 0.36, 0]}><Lantern color={['#ffc94d', '#3fd0b8', '#ff7fb0', '#ff8a3d'][i % 4]} scale={0.8} /></group>
  if (kind === 'marigold') return <MarigoldPot i={i} />
  if (kind === 'muggu') return <Muggu r={0.55} />
  if (kind === 'colour') return (
    <group scale={0.8}>
      <mesh material={mat('#b9653c')} position={[0, 0.14, 0]}><cylinderGeometry args={[0.38, 0.22, 0.28, 14]} /></mesh>
      <mesh material={mat(HOLI[i % HOLI.length])} position={[0, 0.42, 0]}><coneGeometry args={[0.33, 0.34, 12]} /></mesh>
    </group>
  )
  return null
}

/* ---------- in the air ---------- */

/** Petals or leaves tumbling down around the camera. */
export function Drift({ colors, leaf, count }: { colors: string[]; leaf: boolean; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, -0.5)
    s.quadraticCurveTo(leaf ? 0.45 : 0.55, 0, 0, 0.5)
    s.quadraticCurveTo(leaf ? -0.45 : -0.55, 0, 0, -0.5)
    return new THREE.ShapeGeometry(s, 5)
  }, [leaf])
  useEffect(() => () => geo.dispose(), [geo])
  const flakes = useMemo(() => {
    const rand = seeded(31)
    return Array.from({ length: count }, () => ({ p: new THREE.Vector3((rand() - 0.5) * 24, (rand() - 0.5) * 12, -rand() * 22 - 3), v: 0.45 + rand() * 0.6, s: rand() * 6.28, k: 0.07 + rand() * (leaf ? 0.11 : 0.05) }))
  }, [count, leaf])
  const o = useMemo(() => new THREE.Object3D(), [])
  useEffect(() => {
    const c = new THREE.Color()
    flakes.forEach((_, i) => ref.current?.setColorAt(i, c.set(colors[i % colors.length])))
    if (ref.current?.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [flakes, colors])
  useFrame(({ camera, clock }, dt) => {
    const m = ref.current
    if (!m) return
    const t = clock.elapsedTime
    m.position.set(camera.position.x, camera.position.y + 1.5, camera.position.z)
    flakes.forEach((f, i) => {
      f.p.y -= f.v * Math.min(dt, 0.1)
      f.p.x += Math.sin(t * 0.8 + f.s) * 0.006 + 0.003
      if (f.p.y < -6) f.p.y = 6
      if (f.p.x > 12) f.p.x = -12
      o.position.copy(f.p)
      o.rotation.set(t * f.v + f.s, t * 0.7 + f.s, Math.sin(t + f.s))
      o.scale.setScalar(f.k)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, undefined, count]} frustumCulled={false}><meshLambertMaterial side={THREE.DoubleSide} /></instancedMesh>
}

export function Rain({ count }: { count: number }) {
  const ref = useRef<THREE.LineSegments>(null)
  const geo = useMemo(() => {
    const rand = seeded(8)
    const p = new Float32Array(count * 6)
    for (let i = 0; i < count; i++) {
      const x = (rand() - 0.5) * 24, y = (rand() - 0.5) * 14, z = -rand() * 24 + 1, l = 0.35 + rand() * 0.4
      p.set([x, y, z, x + l * 0.12, y + l, z], i * 6)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3))
  }, [count])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(({ camera }, dt) => {
    ref.current?.position.set(camera.position.x, camera.position.y + 1, camera.position.z)
    const p = geo.attributes.position as THREE.BufferAttribute
    const fall = 13 * Math.min(dt, 0.1)
    for (let i = 0; i < p.count; i += 2) {
      const wrap = p.getY(i) - fall < -7 ? 14 : 0
      p.setY(i, p.getY(i) - fall + wrap)
      p.setY(i + 1, p.getY(i + 1) - fall + wrap)
    }
    p.needsUpdate = true
  })
  return <lineSegments ref={ref} geometry={geo} frustumCulled={false}><lineBasicMaterial color="#e6f4ff" transparent opacity={0.5} fog={false} /></lineSegments>
}

function Kite({ colors, seed }: { colors: [string, string]; seed: number }) {
  const g = useRef<THREE.Group>(null)
  const tail = useRef<(THREE.Mesh | null)[]>([])
  const tri = (a: number[], b: number[], c: number[]) => new Float32Array([...a, 0, ...b, 0, ...c, 0])
  const geos = useMemo(() => [
    tri([0, 1.1], [-0.85, 0.2], [0, 0.2]), tri([0, 0.2], [0.85, 0.2], [0, -1.2]), tri([0, 1.1], [0, 0.2], [0.85, 0.2]), tri([-0.85, 0.2], [0, -1.2], [0, 0.2]),
  ].map(a => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3))), [])
  useEffect(() => () => geos.forEach(x => x.dispose()), [geos])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 3
    if (g.current) {
      g.current.position.set(Math.sin(t * 0.5) * 1.4, Math.sin(t * 0.8) * 0.8, 0)
      g.current.rotation.z = -0.4 + Math.sin(t * 0.9) * 0.3
    }
    tail.current.forEach((m, i) => { if (m) { m.position.x = Math.sin(t * 3 - i * 0.8) * 0.12 * (i + 1); m.rotation.z = Math.sin(t * 3 - i) * 0.6 } })
  })
  return (
    <group ref={g}>
      {geos.map((geo, i) => <mesh key={i} geometry={geo}><meshBasicMaterial color={colors[i < 2 ? 0 : 1]} side={THREE.DoubleSide} fog={false} /></mesh>)}
      {[0, 1, 2, 3, 4].map(i => (
        <mesh key={i} ref={m => { tail.current[i] = m }} position={[0, -1.5 - i * 0.38, 0]}><boxGeometry args={[0.34, 0.11, 0.02]} /><meshBasicMaterial color={colors[i % 2]} fog={false} /></mesh>
      ))}
    </group>
  )
}

function HotAirBalloon({ colors, seed }: { colors: [string, string]; seed: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (g.current) g.current.position.y = Math.sin(clock.elapsedTime * 0.4 + seed) * 0.7 })
  return (
    <group ref={g}>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} scale={[1, 1.12, 1]}><sphereGeometry args={[2, 4, 16, (i * Math.PI) / 5, Math.PI / 5, 0, Math.PI * 0.82]} /><meshStandardMaterial color={colors[i % 2]} fog={false} side={THREE.DoubleSide} /></mesh>
      ))}
      <mesh position={[0, -2.95, 0]}><boxGeometry args={[0.7, 0.55, 0.7]} /><meshStandardMaterial color="#a56b34" fog={false} /></mesh>
      {[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, z], i) => <mesh key={i} position={[x * 1.5, -2.3, z * 1.5]}><cylinderGeometry args={[0.02, 0.02, 1.1, 4]} /><meshStandardMaterial color="#6a4527" fog={false} /></mesh>)}
    </group>
  )
}

function Bat({ seed }: { seed: number }) {
  const g = useRef<THREE.Group>(null)
  const wings = useRef<(THREE.Group | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.7 + seed * 2.1
    g.current?.position.set(Math.sin(t) * 4, Math.sin(t * 2.3) * 0.9, Math.cos(t) * 3)
    wings.current.forEach((w, i) => { if (w) w.rotation.y = (i ? -1 : 1) * Math.sin(clock.elapsedTime * 13 + seed) * 0.7 })
  })
  const wing = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.12); s.lineTo(0.55, 0.3); s.lineTo(0.85, 0.02); s.quadraticCurveTo(0.65, 0.06, 0.55, -0.12); s.quadraticCurveTo(0.4, 0.02, 0.26, -0.14); s.quadraticCurveTo(0.15, 0, 0, -0.1)
    return new THREE.ShapeGeometry(s)
  }, [])
  useEffect(() => () => wing.dispose(), [wing])
  return (
    <group ref={g} scale={0.9}>
      <mesh scale={[1, 1.4, 1]}><icosahedronGeometry args={[0.11, 1]} /><meshBasicMaterial color="#1a1030" fog={false} /></mesh>
      {[1, -1].map((s, i) => <group key={s} ref={w => { wings.current[i] = w }} scale={[s, 1, 1]}><mesh geometry={wing}><meshBasicMaterial color="#1a1030" side={THREE.DoubleSide} fog={false} /></mesh></group>)}
    </group>
  )
}

function Rainbow() {
  return (
    <group>
      {['#ff5a5f', '#ff9a3d', '#ffd84a', '#6fcf5a', '#4bb4f0', '#8f7bf0'].map((c, i) => (
        <mesh key={c}><ringGeometry args={[33 - i * 1.15, 34.15 - i * 1.15, 64, 1, 0, Math.PI]} /><meshBasicMaterial color={c} transparent opacity={0.5} depthWrite={false} fog={false} /></mesh>
      ))}
    </group>
  )
}

/** Things high in the sky. They wait until we set off, so they never cover the name. */
export function SkyThings({ month, kites, bats: hasBats, night }: { month: number; kites: [string, string][]; bats: boolean; night: { current: number } }) {
  const g = useRef<THREE.Group>(null)
  const bats = useRef<THREE.Group>(null)
  const wide = useThree(s => s.size.width > s.size.height)
  useFrame(({ camera }) => {
    const d = -camera.position.z
    const day = 1 - THREE.MathUtils.smoothstep(night.current, 0.05, 0.6)
    if (g.current) {
      const k = THREE.MathUtils.smoothstep(d, 5, 13) * day
      g.current.visible = k > 0.01
      g.current.scale.setScalar(Math.max(0.01, k))
      g.current.position.set(camera.position.x * 0.9, camera.position.y, camera.position.z)
    }
    if (bats.current) {
      bats.current.visible = night.current > 0.3
      bats.current.position.set(camera.position.x, camera.position.y + 5.5, camera.position.z - 15)
    }
  })
  const x = wide ? 1 : 0.45
  return (
    <>
      <group ref={g}>
        {kites.map((c, i) => (
          <group key={i} position={[[-13, 9, 18, -4, 3, -20][i % 6] * x, [11, 13.5, 9, 14.5, 10.5, 14][i % 6], -34 - i * 3]}><Kite colors={c} seed={i} /></group>
        ))}
        {month === 8 && ([[-15, 12, 44, ['#ff5a5f', '#ffffff']], [13, 15, 54, ['#ffc21a', '#ff7a2b']], [24, 10, 62, ['#3fb4f0', '#ffffff']]] as [number, number, number, [string, string]][]).map(([px, y, z, c], i) => (
          <group key={i} position={[px * x, y, -z]}><HotAirBalloon colors={c} seed={i * 2} /></group>
        ))}
        {month === 7 && <group position={[4, -6, -95]}><Rainbow /></group>}
      </group>
      {hasBats && <group ref={bats}>{[0, 1, 2, 3, 4].map(i => <Bat key={i} seed={i} />)}</group>}
    </>
  )
}

/** Butterflies keeping us company in late spring and early summer. */
export function Butterflies({ count, night }: { count: number; night: { current: number } }) {
  const g = useRef<THREE.Group>(null)
  const wing = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, -0.02); s.bezierCurveTo(0.1, 0.24, 0.34, 0.24, 0.24, 0.03); s.bezierCurveTo(0.3, -0.16, 0.1, -0.2, 0, -0.02)
    return new THREE.ShapeGeometry(s, 6)
  }, [])
  useEffect(() => () => wing.dispose(), [wing])
  useFrame(({ camera, clock }) => {
    if (!g.current) return
    const t = clock.elapsedTime
    g.current.visible = night.current < 0.3 // asleep after dusk
    g.current.position.set(camera.position.x, camera.position.y - 0.4, camera.position.z - 9)
    g.current.children.forEach((b, i) => {
      const a = t * (0.25 + (i % 3) * 0.07) + i * 1.9
      b.position.set(Math.sin(a) * (2.6 + (i % 4) * 0.6), Math.sin(a * 2.3) * 0.55 + (i % 3) * 0.35, Math.cos(a * 0.8) * 3)
      b.rotation.set(-0.9, 0, -Math.cos(a) * 0.9)
      const flap = Math.sin(t * 13 + i * 2) * 0.95
      b.children[0].rotation.y = flap
      b.children[1].rotation.y = -flap
    })
  })
  return (
    <group ref={g}>
      {Array.from({ length: count }, (_, i) => (
        <group key={i} scale={0.42}>
          {[1, -1].map(s => (
            <group key={s}><mesh geometry={wing} scale={[s, 1, 1]}><meshBasicMaterial color={['#ff8a3d', '#ffffff', '#6fb8ff', '#ffd23f', '#ff7fb0'][i % 5]} side={THREE.DoubleSide} /></mesh></group>
          ))}
        </group>
      ))}
    </group>
  )
}
