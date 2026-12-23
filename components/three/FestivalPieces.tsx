'use client'

// Festival decorations, plus the garland strung over the path.
// Metres, standing on y = 0, facing +z.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mat, softDot } from './creatures'
import { Diya, Flame } from './festive'
import { newYear, type Piece } from './festivals'

type V3 = [number, number, number]
const GOLD = '#f2b632'
const shiny = (color: string) => <meshStandardMaterial color={color} roughness={0.28} metalness={0.25} />

function Ball({ at, r, color, scale }: { at: V3; r: number; color: string; scale?: V3 }) {
  return <mesh material={mat(color)} position={at} scale={scale}><icosahedronGeometry args={[r, 1]} /></mesh>
}

/** A smooth tube through some points. */
function Tube({ points, r, color, gloss }: { points: V3[]; r: number; color: string; gloss?: boolean }) {
  const key = JSON.stringify(points)
  const geo = useMemo(() => {
    const pts = (JSON.parse(key) as V3[]).map(p => new THREE.Vector3(...p))
    const loop = pts[0].equals(pts[pts.length - 1])
    if (loop) pts.pop()
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, loop, 'centripetal'), 48, r, 10, loop)
  }, [key, r])
  useEffect(() => () => geo.dispose(), [geo])
  return gloss ? <mesh geometry={geo}>{shiny(color)}</mesh> : <mesh geometry={geo} material={mat(color)} />
}

/** Flowers threaded between two points, sagging in the middle. */
function Garland({ from, to, sag, colors = ['#ff9a1f', '#ffc21a'], r = 0.09, leaves }: { from: V3; to: V3; sag: number; colors?: string[]; r?: number; leaves?: boolean }) {
  const n = Math.max(3, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / (r * 1.55)))
  return (
    <group>
      {Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n
        const p = from.map((v, k) => v + (to[k] - v) * t) as V3
        p[1] -= Math.sin(t * Math.PI) * sag
        return (
          <group key={i} position={p}>
            <mesh material={mat(colors[i % colors.length])}><icosahedronGeometry args={[r, 0]} /></mesh>
            {leaves && i % 2 === 0 && <mesh material={mat(i % 4 ? '#3d9142' : '#57ab4a')} position={[0, -0.28, 0]} rotation={[0, i, Math.PI]} scale={[0.5, 1, 0.16]}><coneGeometry args={[0.13, 0.42, 6]} /></mesh>}
          </group>
        )
      })}
    </group>
  )
}

/** Marigolds and mango leaves over the path: everyone walks underneath. */
export function PathGarland() {
  const W = 2.5
  const H = 3.75
  return (
    <group>
      {[-W, W].map(x => (
        <group key={x} position={[x, 0, 0]}>
          <mesh material={mat('#7fb24f')} position={[0, H / 2, 0]}><cylinderGeometry args={[0.09, 0.13, H, 8]} /></mesh>
          {[0, 1, 2, 3, 4].map(i => (
            <mesh key={i} material={mat(i % 2 ? '#4f9f45' : '#66b552')} position={[Math.cos(i * 1.26) * 0.42, H + 0.12, Math.sin(i * 1.26) * 0.42]} rotation={[Math.sin(i * 1.26) * 1.25, 0, -Math.cos(i * 1.26) * 1.25]} scale={[1, 1, 0.3]}><coneGeometry args={[0.17, 1, 5]} /></mesh>
          ))}
          <Garland from={[0, H - 0.1, 0.12]} to={[0, H - 1.5, 0.14]} sag={0} colors={['#ff7a1a', '#ffc21a']} />
        </group>
      ))}
      {[0, 1, 2].map(i => <Garland key={i} from={[-W + (i * 2 * W) / 3, H, 0]} to={[-W + ((i + 1) * 2 * W) / 3, H, 0]} sag={0.32} leaves />)}
    </group>
  )
}

/* ---------- New Year ---------- */

const DIGITS: Record<string, V3[][]> = {
  '0': [[[0, 1, 0], [0.24, 0.88, 0], [0.33, 0.5, 0], [0.24, 0.12, 0], [0, 0, 0], [-0.24, 0.12, 0], [-0.33, 0.5, 0], [-0.24, 0.88, 0], [0, 1, 0]]],
  '1': [[[-0.22, 0.76, 0], [0.04, 1, 0], [0.04, 0.5, 0], [0.04, 0, 0]]],
  '2': [[[-0.3, 0.75, 0], [0, 1, 0], [0.3, 0.72, 0], [0.05, 0.36, 0], [-0.3, 0, 0], [0.02, 0.01, 0], [0.34, 0, 0]]],
  '3': [[[-0.28, 0.86, 0], [0.05, 1, 0], [0.27, 0.76, 0], [-0.02, 0.54, 0]], [[-0.02, 0.54, 0], [0.31, 0.28, 0], [0.02, 0, 0], [-0.31, 0.15, 0]]],
  '4': [[[0.12, 0, 0], [0.12, 1, 0], [-0.34, 0.32, 0], [0.34, 0.3, 0]]],
  '5': [[[0.28, 1, 0], [-0.22, 1, 0], [-0.26, 0.56, 0], [0.08, 0.62, 0], [0.3, 0.32, 0], [0.02, 0, 0], [-0.3, 0.13, 0]]],
  '6': [[[0.2, 1, 0], [-0.2, 0.62, 0], [-0.3, 0.26, 0], [0, 0, 0], [0.3, 0.28, 0], [0, 0.55, 0], [-0.27, 0.36, 0]]],
  '7': [[[-0.3, 1, 0], [0, 1, 0], [0.31, 0.99, 0], [0.1, 0.5, 0], [-0.08, 0, 0]]],
  '8': [[[0, 0.54, 0], [0.26, 0.77, 0], [0, 1, 0], [-0.26, 0.77, 0], [0, 0.54, 0], [0.31, 0.26, 0], [0, 0, 0], [-0.31, 0.26, 0], [0, 0.54, 0]]],
  '9': [[[-0.2, 0, 0], [0.2, 0.38, 0], [0.3, 0.74, 0], [0, 1, 0], [-0.3, 0.72, 0], [0, 0.45, 0], [0.27, 0.64, 0]]],
}

function NewYear() {
  const digits = String(newYear()).split('')
  const balloons = useRef<THREE.Group>(null)
  useFrame(({ clock }) => balloons.current?.children.forEach((b, i) => { b.rotation.z = Math.sin(clock.elapsedTime * 0.8 + i) * 0.06 }))
  return (
    <group>
      <group ref={balloons}>
        {([[-1.8, 2.45, '#ff3d6e'], [-1.05, 2.85, '#22b8e6'], [1.05, 2.8, '#8a4dff'], [1.8, 2.5, '#58c93b'], [0, 2.95, '#ff8a3d']] as [number, number, string][]).map(([x, y, c], i) => (
          <group key={i} position={[x * 0.75, 0, -0.35]}>
            <mesh position={[x * 0.25, y, 0]} scale={[1, 1.2, 1]}><sphereGeometry args={[0.34, 18, 14]} />{shiny(c)}</mesh>
            <Tube points={[[0, 0, 0], [x * 0.2, y * 0.5, 0], [x * 0.25, y - 0.4, 0]]} r={0.01} color="#ffffff" />
          </group>
        ))}
      </group>
      {digits.map((n, i) => (
        <group key={i} position={[(i - 1.5) * 0.92, 0.95 + (i % 2) * 0.12, 0]} scale={1.3} rotation={[0, 0, (i % 2 ? -1 : 1) * 0.05]}>
          {DIGITS[n].map((p, k) => <Tube key={k} points={p} r={0.115} color={GOLD} gloss />)}
          {DIGITS[n].flatMap(p => [p[0], p[p.length - 1]]).map((p, k) => <mesh key={k} position={p}><sphereGeometry args={[0.115, 12, 10]} />{shiny(GOLD)}</mesh>)}
        </group>
      ))}
      {[['#e5233f', -1.2], ['#3b82f6', 0], ['#8a4dff', 1.15]].map(([c, x], i) => (
        <group key={i} position={[x as number, 0, 0.3]}>
          <mesh material={mat(c as string)} position={[0, 0.32, 0]}><boxGeometry args={[0.75, 0.64, 0.6]} /></mesh>
          <mesh material={mat('#ffd23f')} position={[0, 0.325, 0]}><boxGeometry args={[0.14, 0.65, 0.61]} /></mesh>
        </group>
      ))}
    </group>
  )
}

/* ---------- Sankranti ---------- */

/** White chalk pattern on swept earth. */
function Muggu({ r = 1.4 }: { r?: number }) {
  return (
    <group>
      <mesh material={mat('#a5673f')} position={[0, 0.06, 0]}><cylinderGeometry args={[r * 1.12, r * 1.18, 0.12, 28]} /></mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 4, 0]}>
          <mesh material={mat(i % 2 ? '#ffffff' : '#ff5d9e')} position={[0, 0.125, r * 0.56]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.55, 1, 0.3]}><torusGeometry args={[r * 0.3, r * 0.035, 5, 20]} /></mesh>
          <mesh material={mat(i % 2 ? '#ffc21a' : '#ffffff')} position={[0, 0.125, r * 0.98]} scale={[1, 0.25, 1]}><icosahedronGeometry args={[r * 0.06, 1]} /></mesh>
        </group>
      ))}
      <mesh material={mat('#ffffff')} position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1, 0.3]}><torusGeometry args={[r * 0.22, r * 0.04, 5, 24]} /></mesh>
    </group>
  )
}

/** Gangireddu: the bull dressed up for Sankranti. */
function Gangireddu() {
  const head = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (head.current) head.current.rotation.x = Math.sin(clock.elapsedTime * 1.6) * 0.1 })
  return (
    <group>
      <Ball at={[0, 1.05, -0.2]} r={0.5} color="#f6efe2" scale={[0.82, 0.9, 1.4]} />
      <Ball at={[0, 1.55, 0.2]} r={0.24} color="#e9dfcd" />
      {[[-0.24, 0.3], [0.24, 0.3], [-0.24, -0.7], [0.24, -0.7]].map(([x, z], i) => (
        <group key={i}>
          <mesh material={mat('#f6efe2')} position={[x, 0.42, z]}><cylinderGeometry args={[0.1, 0.075, 0.84, 7]} /></mesh>
          <mesh material={mat(GOLD)} position={[x, 0.2, z]}><cylinderGeometry args={[0.1, 0.1, 0.07, 8]} /></mesh>
        </group>
      ))}
      {/* cloth */}
      <mesh material={mat('#e5233f')} position={[0, 1.1, -0.3]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.49, 0.49, 0.72, 14, 1, true, Math.PI / 2, Math.PI]} /></mesh>
      {[-0.63, 0.03].map(z => <mesh key={z} material={mat('#ffc21a')} position={[0, 1.1, z]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.5, 0.5, 0.08, 14, 1, true, Math.PI / 2, Math.PI]} /></mesh>)}
      <group ref={head} position={[0, 1.35, 0.58]}>
        <Ball at={[0, 0.02, 0]} r={0.27} color="#f6efe2" scale={[0.9, 1, 1]} />
        <Ball at={[0, -0.15, 0.24]} r={0.17} color="#e9c9b4" />
        {[-1, 1].map(s => (
          <group key={s}>
            <Ball at={[s * 0.15, 0.06, 0.2]} r={0.035} color="#1b2320" />
            <mesh material={mat('#e9dfcd')} position={[s * 0.33, 0.03, -0.02]} rotation={[0, 0, s * 1.3]} scale={[0.6, 1, 0.3]}><icosahedronGeometry args={[0.17, 1]} /></mesh>
            <Tube points={[[s * 0.13, 0.2, 0], [s * 0.27, 0.42, 0], [s * 0.2, 0.72, 0.02]]} r={0.045} color={s < 0 ? '#22a8d8' : '#ff2f87'} />
            <Ball at={[s * 0.2, 0.75, 0.02]} r={0.06} color={GOLD} />
          </group>
        ))}
        <mesh material={mat('#ffc21a')} position={[0, 0.17, 0.2]} rotation={[-0.4, 0, 0]}><coneGeometry args={[0.1, 0.2, 4]} /></mesh>
        <Garland from={[-0.28, -0.12, -0.08]} to={[0.28, -0.12, -0.08]} sag={0.42} r={0.07} />
      </group>
    </group>
  )
}

function Sankranti() {
  const foam = useRef<THREE.Group>(null)
  useFrame(({ clock }) => foam.current?.children.forEach((f, i) => { f.position.y = Math.sin(clock.elapsedTime * 2.4 + i * 1.7) * 0.035 }))
  return (
    <group>
      <group position={[-0.65, 0, 0.45]}>
        <Muggu r={1.15} />
        {[0, 1, 2].map(i => <Ball key={i} at={[Math.sin(i * 2.09) * 0.34, 0.24, Math.cos(i * 2.09) * 0.34]} r={0.17} color="#8c8379" />)}
        {[-0.16, 0, 0.16].map(x => <Flame key={x} at={[x, 0.24, 0.12]} size={0.1} />)}
        {/* the pot, milk boiling over */}
        <Ball at={[0, 0.78, 0]} r={0.46} color="#c65f35" scale={[1, 0.88, 1]} />
        <mesh material={mat('#a94c28')} position={[0, 1.17, 0]}><cylinderGeometry args={[0.36, 0.3, 0.14, 14]} /></mesh>
        <group ref={foam}>
          {[[0, 1.26, 0, 0.27], [0.24, 1.22, 0.14, 0.16], [-0.23, 1.21, 0.17, 0.17], [0.05, 1.19, 0.31, 0.15], [0.33, 1.02, 0.26, 0.1], [-0.31, 0.98, 0.3, 0.1]].map(([x, y, z, r], i) => (
            <group key={i}><Ball at={[x, y, z]} r={r} color="#fffaf0" /></group>
          ))}
        </group>
        <Garland from={[-0.4, 0.98, 0.18]} to={[0.4, 0.98, 0.18]} sag={0.24} r={0.055} />
      </group>
      {/* sugarcane */}
      {[-0.32, 0, 0.32].map((lean, i) => (
        <group key={i} position={[-0.6 - lean * 1.6, 0, -0.55]} rotation={[0, 0, -lean * 0.55]}>
          {Array.from({ length: 7 }, (_, k) => <mesh key={k} material={mat(k % 2 ? '#7d4b7a' : '#9a5f86')} position={[0, 0.2 + k * 0.4, 0]}><cylinderGeometry args={[0.05, 0.055, 0.39, 7]} /></mesh>)}
          {[0, 1, 2, 3].map(k => <mesh key={k} material={mat(k % 2 ? '#79bb4d' : '#5da548')} position={[(k - 1.5) * 0.22, 3.05, 0]} rotation={[0, 0, -(k - 1.5) * 0.55]} scale={[1, 1, 0.3]}><coneGeometry args={[0.07, 0.95, 4]} /></mesh>)}
        </group>
      ))}
      <group position={[1.15, 0, -0.1]} rotation={[0, -0.55, 0]} scale={1.05}><Gangireddu /></group>
    </group>
  )
}

/* ---------- the flag ---------- */

function flagTexture() {
  const c = document.createElement('canvas')
  c.width = 600
  c.height = 400
  const x = c.getContext('2d')!
  ;['#ff9933', '#ffffff', '#138808'].forEach((col, i) => { x.fillStyle = col; x.fillRect(0, (i * 400) / 3, 600, 134) })
  x.translate(300, 200)
  x.strokeStyle = x.fillStyle = '#000080'
  x.lineWidth = 7
  x.beginPath(); x.arc(0, 0, 55, 0, 7); x.stroke()
  x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill()
  x.lineWidth = 2.6
  for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 53); x.stroke() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function Flag() {
  const [geo, tex] = useMemo(() => [new THREE.PlaneGeometry(2.1, 1.4, 24, 6).translate(1.05, 0, 0), flagTexture()], [])
  useEffect(() => () => { geo.dispose(); tex.dispose() }, [geo, tex])
  useFrame(({ clock }) => {
    const p = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3.4 - clock.elapsedTime * 3.2) * 0.1 * p.getX(i) * 0.7)
    p.needsUpdate = true
    geo.computeVertexNormals()
  })
  return (
    <group>
      {[0.95, 0.68, 0.42].map((r, i) => <mesh key={i} material={mat(['#e9e3d6', '#f7f2e7', '#e9e3d6'][i])} position={[0, 0.1 + i * 0.19, 0]}><cylinderGeometry args={[r, r, 0.2, 24]} /></mesh>)}
      {Array.from({ length: 26 }, (_, i) => <Ball key={i} at={[Math.cos(i * 0.2417) * 0.98, 0.14, Math.sin(i * 0.2417) * 0.98]} r={0.12} color={['#ff9933', '#ffffff', '#1f9a1a'][i % 3]} />)}
      <mesh material={mat('#f4f4f0')} position={[0, 1.85, 0]}><cylinderGeometry args={[0.035, 0.05, 2.9, 10]} /></mesh>
      <mesh position={[0, 3.34, 0]}><sphereGeometry args={[0.09, 14, 10]} />{shiny(GOLD)}</mesh>
      <mesh geometry={geo} position={[0.04, 2.68, 0]} scale={[0.82, 0.82, 1]}><meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.8} /></mesh>
    </group>
  )
}

/* ---------- a village temple ---------- */

function Temple() {
  const tiers = ['#e9674f', '#f5b82e', '#3aa6a0', '#e9679a', '#f5b82e']
  return (
    <group>
      {[[2.7, 0.18], [2.4, 0.36]].map(([w, y], i) => <mesh key={i} material={mat(i ? '#e8dcc6' : '#d3c3a7')} position={[0, y - 0.09, 0]}><boxGeometry args={[w, 0.18, w * 0.78]} /></mesh>)}
      <mesh material={mat('#f3e4c8')} position={[0, 0.95, -0.12]}><boxGeometry args={[1.75, 1.2, 1.25]} /></mesh>
      {/* doorway, lit from inside */}
      <mesh material={mat('#8a4a2b')} position={[0, 0.86, 0.51]}><boxGeometry args={[0.78, 1.02, 0.06]} /></mesh>
      <mesh position={[0, 0.82, 0.545]}><planeGeometry args={[0.56, 0.9]} /><meshBasicMaterial color="#ffb347" /></mesh>
      <mesh material={mat('#4a2a22')} position={[0, 0.62, 0.56]}><coneGeometry args={[0.13, 0.46, 12]} /></mesh>
      {[-0.68, 0.68].map(x => (
        <group key={x} position={[x, 0, 0.7]}>
          <mesh material={mat('#fff5e0')} position={[0, 0.94, 0]}><cylinderGeometry args={[0.1, 0.12, 1.16, 10]} /></mesh>
          {[0.42, 1.48].map(y => <mesh key={y} material={mat('#e9674f')} position={[0, y, 0]}><boxGeometry args={[0.3, 0.12, 0.3]} /></mesh>)}
        </group>
      ))}
      <mesh material={mat('#c9553f')} position={[0, 1.61, 0.05]}><boxGeometry args={[2, 0.14, 1.65]} /></mesh>
      {tiers.map((c, i) => {
        const w = 1.62 - i * 0.25
        return (
          <group key={i} position={[0, 1.85 + i * 0.35, -0.12]}>
            <mesh material={mat(c)}><boxGeometry args={[w, 0.3, w * 0.72]} /></mesh>
            <mesh material={mat('#fff0d2')} position={[0, 0.16, 0]}><boxGeometry args={[w + 0.1, 0.06, w * 0.72 + 0.1]} /></mesh>
            {Array.from({ length: 5 - i }, (_, k) => <mesh key={k} material={mat('#fff0d2')} position={[(k - (4 - i) / 2) * 0.27, -0.02, w * 0.36 + 0.01]}><boxGeometry args={[0.12, 0.19, 0.04]} /></mesh>)}
          </group>
        )
      })}
      <mesh material={mat('#e9674f')} position={[0, 3.58, -0.12]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.18, 0.18, 0.62, 12]} /></mesh>
      {[-0.2, 0, 0.2].map(x => <mesh key={x} position={[x, 3.84, -0.12]} scale={[1, 1.7, 1]}><sphereGeometry args={[0.065, 10, 8]} />{shiny(GOLD)}</mesh>)}
      <Garland from={[-0.8, 1.5, 0.88]} to={[0, 1.5, 0.88]} sag={0.2} r={0.055} />
      <Garland from={[0, 1.5, 0.88]} to={[0.8, 1.5, 0.88]} sag={0.2} r={0.055} />
      {[-1.05, -0.42, 0.42, 1.05].map(x => <Diya key={x} at={[x, 0.36, 0.8]} scale={0.5} />)}
      <pointLight position={[0, 1, 1.5]} color="#ffb347" intensity={4} distance={4} />
    </group>
  )
}

/* ---------- Ugadi ---------- */

function Kalasham() {
  return (
    <group>
      <mesh scale={[1, 0.92, 1]} position={[0, 0.42, 0]}><sphereGeometry args={[0.44, 22, 16]} />{shiny('#e08a2e')}</mesh>
      <mesh position={[0, 0.82, 0]}><cylinderGeometry args={[0.32, 0.22, 0.18, 20]} />{shiny('#e08a2e')}</mesh>
      {[-0.13, 0, 0.13].map(x => <mesh key={x} material={mat('#fff5e0')} position={[x * 0.2, 0.5 + x, 0.425 - Math.abs(x) * 0.12]}><boxGeometry args={[0.36, 0.035, 0.03]} /></mesh>)}
      <Ball at={[0, 0.5, 0.45]} r={0.05} color="#d91f3c" />
      {Array.from({ length: 9 }, (_, i) => (
        <group key={i} rotation={[0, i * 0.698, 0]}><mesh material={mat(i % 2 ? '#3d9142' : '#57ab4a')} position={[0, 1.08, 0.32]} rotation={[0.75, 0, 0]} scale={[1, 1, 0.22]}><coneGeometry args={[0.13, 0.62, 6]} /></mesh></group>
      ))}
      <Ball at={[0, 1.18, 0]} r={0.27} color="#8a5a34" scale={[1, 1.12, 1]} />
      <mesh material={mat('#6f4526')} position={[0, 1.52, 0]}><coneGeometry args={[0.1, 0.3, 7]} /></mesh>
      <Garland from={[-0.38, 0.68, 0.18]} to={[0.38, 0.68, 0.18]} sag={0.3} r={0.055} colors={['#ffffff', '#ff9a1f']} />
    </group>
  )
}

const mango = (at: V3, i: number) => <mesh key={i} material={mat(i % 3 ? '#ffb52e' : '#a8c94a')} position={at} rotation={[0, i, 0.6]} scale={[0.8, 1.1, 0.8]}><icosahedronGeometry args={[0.17, 1]} /></mesh>

function Ugadi() {
  return (
    <group>
      <mesh material={mat('#d9b98a')} position={[0, 0.2, 0]}><boxGeometry args={[2.5, 0.4, 1.3]} /></mesh>
      <mesh material={mat('#d91f3c')} position={[0, 0.41, 0]}><boxGeometry args={[2.56, 0.05, 1.36]} /></mesh>
      <mesh material={mat('#ffc21a')} position={[0, 0.3, 0.685]}><boxGeometry args={[2.56, 0.08, 0.02]} /></mesh>
      <group position={[0, 0.43, -0.12]} scale={1.15}><Kalasham /></group>
      {/* ugadi pachadi */}
      <group position={[0.85, 0.43, 0.2]}>
        <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.36, 0.2, 0.26, 18]} />{shiny('#d8dde0')}</mesh>
        <mesh material={mat('#a8622a')} position={[0, 0.255, 0]}><cylinderGeometry args={[0.32, 0.32, 0.03, 18]} /></mesh>
        {Array.from({ length: 7 }, (_, i) => <Ball key={i} at={[Math.cos(i * 2.4) * 0.2, 0.29, Math.sin(i * 2.4) * 0.2]} r={0.05} color={['#a8d04a', '#ffffff', '#ffc21a'][i % 3]} />)}
      </group>
      {([[-0.95, 0.6, 0.1], [-0.68, 0.6, 0.25], [-0.98, 0.6, 0.42], [-0.72, 0.62, -0.1], [-0.82, 0.84, 0.18]] as V3[]).map(mango)}
      {/* doorway garland */}
      {[-1.4, 1.4].map(x => <mesh key={x} material={mat('#8a4a2b')} position={[x, 1.4, -0.45]}><boxGeometry args={[0.16, 2.8, 0.16]} /></mesh>)}
      <mesh material={mat('#8a4a2b')} position={[0, 2.82, -0.45]}><boxGeometry args={[3.2, 0.18, 0.2]} /></mesh>
      <Garland from={[-1.35, 2.72, -0.32]} to={[1.35, 2.72, -0.32]} sag={0.1} leaves />
    </group>
  )
}

/* ---------- Eid ---------- */

export function Lantern({ color, scale = 1 }: { color: string; scale?: number }) {
  return (
    <group scale={scale}>
      {[-0.34, 0.34].map(y => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.24, 0.24, 0.07, 6]} />{shiny(GOLD)}</mesh>)}
      <mesh><cylinderGeometry args={[0.21, 0.21, 0.62, 6]} /><meshBasicMaterial color={color} /></mesh>
      {[0, 1, 2, 3, 4, 5].map(i => <mesh key={i} position={[Math.sin((i * Math.PI) / 3) * 0.215, 0, Math.cos((i * Math.PI) / 3) * 0.215]}><cylinderGeometry args={[0.022, 0.022, 0.66, 5]} />{shiny(GOLD)}</mesh>)}
      <mesh position={[0, 0.52, 0]}><coneGeometry args={[0.24, 0.3, 6]} />{shiny(GOLD)}</mesh>
      <sprite scale={1.5}><spriteMaterial map={softDot()} color={color} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}

function Eid() {
  const swing = useRef<THREE.Group>(null)
  const [moon, star] = useMemo(() => {
    const m = new THREE.Shape()
    m.absarc(0, 0, 1, 0.62, Math.PI * 2 - 0.62, false)
    m.absarc(0.42, 0, 0.7, -0.98, 0.98, true)
    const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin((i * Math.PI) / 5), Math.cos((i * Math.PI) / 5)).multiplyScalar(i % 2 ? 0.13 : 0.31)))
    const o = { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 40 }
    return [new THREE.ExtrudeGeometry(m, o), new THREE.ExtrudeGeometry(s, { ...o, depth: 0.06 })]
  }, [])
  useEffect(() => () => { moon.dispose(); star.dispose() }, [moon, star])
  useFrame(({ clock }) => swing.current?.children.forEach((c, i) => { c.rotation.z = Math.sin(clock.elapsedTime * 1.2 + i * 1.4) * 0.07 }))
  return (
    <group>
      <mesh material={mat('#1f6f63')} position={[0, 0.14, 0]}><cylinderGeometry args={[0.85, 0.95, 0.28, 8]} /></mesh>
      <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.06, 0.09, 0.7, 10]} />{shiny(GOLD)}</mesh>
      <group position={[0, 1.95, 0]} rotation={[0, 0, 0.5]}>
        <mesh geometry={moon}>{shiny('#ffd873')}</mesh>
        <mesh geometry={star} position={[0.55, 0, 0.03]} rotation={[0, 0, -0.5]}>{shiny('#ffd873')}</mesh>
      </group>
      {[-1.55, 1.55].map(x => <Tube key={x} points={[[x, 0, -0.1], [x, 2.3, -0.1], [x * 0.93, 2.8, -0.1], [x * 0.68, 2.85, -0.1]]} r={0.045} color="#1f6f63" />)}
      <group ref={swing}>
        {([[-1.08, '#ff8a3d'], [1.08, '#3fd0b8']] as const).map(([x, c]) => (
          <group key={x} position={[x, 2.83, -0.1]}><mesh material={mat('#c9a040')} position={[0, -0.2, 0]}><cylinderGeometry args={[0.012, 0.012, 0.4, 4]} /></mesh><group position={[0, -1, 0]}><Lantern color={c} scale={0.95} /></group></group>
        ))}
      </group>
      <group position={[-0.95, 0.33, 0.55]}><Lantern color="#ffc94d" scale={0.8} /></group>
      <group position={[0.95, 0.33, 0.55]}><Lantern color="#ff7fb0" scale={0.8} /></group>
    </group>
  )
}

/* ---------- Raksha Bandhan ---------- */

function Rakhi() {
  return (
    <group>
      <mesh material={mat('#8a4a2b')} position={[0, 0.22, -0.2]}><boxGeometry args={[1.5, 0.44, 0.9]} /></mesh>
      <group position={[0, 1.42, 0]} rotation={[-0.28, 0, 0]}>
        {/* the tray, tipped up so you can see it */}
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.18, 1.18, 0.08, 40]} />{shiny('#e6a93a')}</mesh>
        <mesh position={[0, 0, 0.05]}><torusGeometry args={[1.15, 0.06, 8, 48]} />{shiny('#ffd25e')}</mesh>
        {/* thread */}
        {[-1, 1].map(s => <Tube key={s} points={[[s * 0.4, 0.15, 0.1], [s * 0.75, 0.28, 0.12], [s * 1.2, 0.02, 0.1], [s * 1.35, -0.5, 0.12]]} r={0.035} color="#e5233f" />)}
        {/* rakhi */}
        <group position={[0, 0.15, 0.1]}>
          {Array.from({ length: 16 }, (_, i) => <mesh key={i} material={mat(i % 2 ? '#ff2f87' : '#ffc21a')} position={[Math.cos(i * 0.3927) * 0.45, Math.sin(i * 0.3927) * 0.45, 0]} rotation={[0, 0, i * 0.3927]} scale={[1.5, 0.7, 0.4]}><icosahedronGeometry args={[0.11, 1]} /></mesh>)}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.03]}><cylinderGeometry args={[0.36, 0.38, 0.1, 24]} />{shiny('#d91f3c')}</mesh>
          {Array.from({ length: 10 }, (_, i) => <mesh key={i} position={[Math.cos(i * 0.628) * 0.27, Math.sin(i * 0.628) * 0.27, 0.09]}><sphereGeometry args={[0.045, 10, 8]} />{shiny('#fff3d0')}</mesh>)}
          <mesh position={[0, 0, 0.09]} scale={[1, 1, 0.6]}><sphereGeometry args={[0.15, 16, 12]} />{shiny('#22b8e6')}</mesh>
        </group>
        {[-0.5, -0.17, 0.17, 0.5].map((x, i) => <Ball key={x} at={[x, -0.66 - (i % 3 ? 0.1 : 0), 0.14]} r={0.15} color={i % 2 ? '#ffb347' : '#ff9a1f'} />)}
      </group>
      <Diya at={[-1.05, 0, 0.55]} scale={1.1} />
      <Diya at={[1.05, 0, 0.55]} scale={1.1} />
    </group>
  )
}

/* ---------- Krishnashtami ---------- */

function Krishna() {
  const pot = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (pot.current) pot.current.rotation.z = Math.sin(clock.elapsedTime * 1.3) * 0.1 })
  return (
    <group>
      {[-1.35, 1.35].map(x => (
        <group key={x}>
          <mesh material={mat('#b98a4a')} position={[x, 1.65, 0]} rotation={[0, 0, x * 0.03]}><cylinderGeometry args={[0.06, 0.09, 3.3, 8]} /></mesh>
          <Garland from={[x, 3.1, 0.1]} to={[x, 0.5, 0.12]} sag={0} r={0.075} colors={['#ff9a1f', '#ffffff', '#ff2f87']} />
        </group>
      ))}
      <Garland from={[-1.35, 3.2, 0]} to={[1.35, 3.2, 0]} sag={0.2} leaves />
      {/* butter pot on a rope */}
      <group ref={pot} position={[0, 3.02, 0]}>
        {[-0.3, 0.3].map(x => <Tube key={x} points={[[0, 0, 0], [x * 0.6, -0.45, 0], [x, -0.85, 0]]} r={0.018} color="#e8dcc0" />)}
        <Ball at={[0, -1.22, 0]} r={0.46} color="#c65f35" scale={[1, 0.88, 1]} />
        <mesh material={mat('#a94c28')} position={[0, -0.86, 0]}><cylinderGeometry args={[0.34, 0.28, 0.13, 14]} /></mesh>
        {[[0, -0.76, 0, 0.27], [0.2, -0.8, 0.16, 0.15], [-0.22, -0.82, 0.17, 0.16], [-0.24, -0.98, 0.33, 0.1]].map(([x, y, z, r], i) => <Ball key={i} at={[x, y, z]} r={r} color="#fff8e4" />)}
        {[0, 1, 2, 3, 4].map(i => <Ball key={i} at={[(i - 2) * 0.19, -1.2, 0.46 - Math.abs(i - 2) * 0.07]} r={0.055} color={i % 2 ? '#ffc21a' : '#ffffff'} />)}
      </group>
      {/* flute and peacock feathers */}
      <mesh material={mat('#8a4a2b')} position={[0, 0.2, 0]}><boxGeometry args={[1.7, 0.4, 0.8]} /></mesh>
      <mesh material={mat('#ffc21a')} position={[0, 0.41, 0]}><boxGeometry args={[1.76, 0.05, 0.86]} /></mesh>
      <group position={[0, 0.58, 0.2]} rotation={[0, 0, 0.13]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.065, 0.065, 1.5, 12]} />{shiny('#d99a3f')}</mesh>
        {[-0.45, -0.1, 0.06, 0.22, 0.38].map(x => <mesh key={x} material={mat('#4a2a1a')} position={[x, 0.03, 0.055]}><sphereGeometry args={[0.024, 8, 6]} /></mesh>)}
        {[-0.62, 0.62].map(x => <mesh key={x} material={mat('#e5233f')} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.072, 0.072, 0.1, 12]} /></mesh>)}
      </group>
      {[-0.32, 0, 0.32].map((a, i) => (
        <group key={i} position={[a * 1.5, 0.43, -0.18]} rotation={[0, 0, -a * 0.7]} scale={0.72}>
          <mesh material={mat('#5aa05a')} position={[0, 0.4, 0]}><cylinderGeometry args={[0.014, 0.018, 0.85, 5]} /></mesh>
          {([[0.27, '#2f9d63', 0], [0.19, '#c9a83a', 0.03], [0.145, '#1fb0c4', 0.05], [0.085, '#1b2f86', 0.07]] as const).map(([r, c, z]) => <mesh key={r} material={mat(c)} position={[0, 0.98, z]} scale={[0.85, 1.25, 0.15]}><icosahedronGeometry args={[r, 2]} /></mesh>)}
        </group>
      ))}
    </group>
  )
}

/* ---------- Vinayaka Chavithi ---------- */

function Ganesha() {
  const skin = '#f3a96b'
  const S = ({ at, r, scale, color = skin }: { at: V3; r: number; scale?: V3; color?: string }) => (
    <mesh position={at} scale={scale}><sphereGeometry args={[r, 24, 18]} /><meshStandardMaterial color={color} roughness={0.6} /></mesh>
  )
  return (
    <group>
      <mesh material={mat('#d91f3c')} position={[0, 0.16, 0]}><cylinderGeometry args={[1.15, 1.2, 0.32, 8]} /></mesh>
      <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[1.02, 1.02, 0.07, 32]} />{shiny(GOLD)}</mesh>
      {/* halo */}
      <mesh position={[0, 1.75, -0.4]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.92, 0.92, 0.05, 40]} />{shiny('#ffd25e')}</mesh>
      {Array.from({ length: 18 }, (_, i) => <mesh key={i} material={mat(i % 2 ? '#ff7a1a' : '#ffc21a')} position={[Math.cos(i * 0.349) * 0.97, 1.75 + Math.sin(i * 0.349) * 0.97, -0.38]}><icosahedronGeometry args={[0.13, 0]} /></mesh>)}
      {/* folded legs in a yellow dhoti */}
      {[-1, 1].map(s => (
        <group key={s}>
          <S at={[s * 0.45, 0.58, 0.18]} r={0.3} scale={[1.45, 0.72, 1]} color="#ffc93a" />
          <S at={[s * 0.16, 0.5, 0.52]} r={0.12} scale={[1.7, 0.7, 0.9]} />
        </group>
      ))}
      <S at={[0, 0.98, 0.06]} r={0.5} scale={[1, 0.92, 0.88]} />
      <S at={[0, 1.32, 0]} r={0.36} scale={[1.2, 0.8, 0.8]} />
      <mesh position={[0, 0.76, 0.06]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.47, 0.045, 8, 32]} />{shiny(GOLD)}</mesh>
      {/* arms: two raised, a blessing, a modak */}
      {[-1, 1].map(s => (
        <group key={s}>
          <Tube points={[[s * 0.34, 1.38, -0.05], [s * 0.66, 1.3, -0.02], [s * 0.76, 1.62, 0.06]]} r={0.085} color={skin} />
          <S at={[s * 0.76, 1.68, 0.07]} r={0.1} />
          <Tube points={[[s * 0.36, 1.25, 0.08], [s * 0.64, 0.98, 0.22], [s * 0.5, 0.98, 0.52]]} r={0.09} color={skin} />
          <S at={[s * 0.48, 1.02, 0.56]} r={0.105} />
        </group>
      ))}
      <mesh position={[0.48, 1.17, 0.58]}><coneGeometry args={[0.1, 0.18, 14]} /><meshStandardMaterial color="#fff3d8" /></mesh>
      <mesh position={[-0.76, 1.86, 0.07]} rotation={[0, 0, 0.2]}><coneGeometry args={[0.09, 0.26, 3]} />{shiny('#dfe6ea')}</mesh>
      <S at={[0.76, 1.85, 0.07]} r={0.09} scale={[1, 1.3, 1]} color="#ff7fb0" />
      {/* head */}
      <S at={[0, 1.83, 0.1]} r={0.36} scale={[1.05, 1, 0.9]} />
      {[-1, 1].map(s => (
        <group key={s}>
          <S at={[s * 0.52, 1.82, 0]} r={0.29} scale={[1, 1.25, 0.2]} />
          <S at={[s * 0.51, 1.8, 0.05]} r={0.2} scale={[1, 1.25, 0.15]} color="#f7c08f" />
          <S at={[s * 0.15, 1.87, 0.385]} r={0.062} scale={[1.2, 0.8, 0.5]} color="#ffffff" />
          <S at={[s * 0.15, 1.87, 0.415]} r={0.034} scale={[1, 1, 0.5]} color="#22150f" />
          <mesh material={mat('#fffaf0')} position={[s * 0.2, 1.62, 0.42]} rotation={[2, 0, s * 0.35]}><coneGeometry args={[0.04, s > 0 ? 0.2 : 0.11, 8]} /></mesh>
        </group>
      ))}
      {/* trunk curls to the sweet */}
      {([[0.125, 1.76, 0.4], [0.115, 1.64, 0.49], [0.106, 1.52, 0.54], [0.097, 1.4, 0.57], [0.089, 1.29, 0.6], [0.081, 1.2, 0.63], [0.075, 1.14, 0.67]] as V3[]).map(([r, y, z], i) => <S key={i} at={[i > 3 ? (i - 3) * 0.075 : 0, y, z]} r={r * 1.05} />)}
      {[-0.05, 0, 0.05].map(y => <mesh key={y} material={mat('#ffffff')} position={[0, 2.01 + y, 0.4 - y * 0.8]}><boxGeometry args={[0.24, 0.02, 0.02]} /></mesh>)}
      <S at={[0, 2, 0.41]} r={0.032} color="#d91f3c" />
      {/* crown */}
      {[[0.32, 0.36, 0.12, 2.16], [0.24, 0.31, 0.16, 2.29], [0.13, 0.23, 0.2, 2.46]].map(([a, b, h, y], i) => <mesh key={i} position={[0, y, 0.06]}><cylinderGeometry args={[a, b, h, 20]} />{shiny(i % 2 ? '#e5233f' : GOLD)}</mesh>)}
      <mesh position={[0, 2.62, 0.06]}><sphereGeometry args={[0.09, 14, 10]} />{shiny(GOLD)}</mesh>
      {Array.from({ length: 15 }, (_, i) => {
        const a = Math.PI + (i / 14) * Math.PI
        return <mesh key={i} material={mat(i % 2 ? '#ff7a1a' : '#ffffff')} position={[Math.cos(a) * 0.4, 1.36 + Math.sin(a) * 0.5, 0.3 + Math.sin(-a) * 0.24]}><icosahedronGeometry args={[0.06, 0]} /></mesh>
      })}
      {/* the mouse, and a plate of modaks */}
      <group position={[-0.95, 0, 0.95]}>
        <Ball at={[0, 0.17, 0]} r={0.17} color="#9a8f8a" scale={[0.85, 0.9, 1.2]} />
        <Ball at={[0, 0.3, 0.18]} r={0.11} color="#9a8f8a" />
        {[-1, 1].map(s => <group key={s}><Ball at={[s * 0.09, 0.41, 0.14]} r={0.065} color="#c9a9a4" scale={[1, 1, 0.4]} /><Ball at={[s * 0.045, 0.33, 0.275]} r={0.018} color="#1b1210" /></group>)}
      </group>
      <group position={[0.95, 0, 0.95]}>
        <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.38, 0.28, 0.1, 20]} />{shiny(GOLD)}</mesh>
        {[[0, 0.15], [-0.17, -0.08], [0.17, -0.08]].map(([x, z], i) => <mesh key={i} material={mat('#fff3d8')} position={[x, 0.24, z]}><coneGeometry args={[0.12, 0.22, 9]} /></mesh>)}
      </group>
    </group>
  )
}

/* ---------- Dasara ---------- */

/** Bathukamma: rings of flowers stacked into a cone. */
function Bathukamma() {
  const rows = ['#ff9a1f', '#ff2f87', '#ffffff', '#ffc21a', '#8a4dff', '#ff7a1a', '#ffffff', '#ff2f87', '#ffc21a']
  return (
    <group>
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[1.3, 1.05, 0.14, 32]} />{shiny('#d99a3f')}</mesh>
      <mesh material={mat('#3d9142')} position={[0, 1.2, 0]}><coneGeometry args={[1, 2.15, 18]} /></mesh>
      {rows.map((c, i) => {
        const r = 1.02 - i * 0.107
        const n = Math.max(6, Math.round(r * 25))
        return Array.from({ length: n }, (_, k) => {
          const a = (k / n) * Math.PI * 2 + i * 0.2
          return <mesh key={`${i}-${k}`} material={mat(c)} position={[Math.cos(a) * r, 0.3 + i * 0.215, Math.sin(a) * r]}><icosahedronGeometry args={[0.135, 0]} /></mesh>
        })
      })}
      <Ball at={[0, 2.28, 0]} r={0.19} color="#ffc21a" />
      <Ball at={[0, 2.46, 0]} r={0.1} color="#e8792b" />
      {[0, 1, 2, 3, 4].map(i => <Diya key={i} at={[Math.cos(0.25 + i * 0.66) * 1.55, 0, Math.sin(0.25 + i * 0.66) * 1.3]} scale={0.75} />)}
    </group>
  )
}

/* ---------- small ones for along the path ---------- */

export function Pennant() {
  return (
    <group>
      <mesh material={mat('#f4f4f0')} position={[0, 0.55, 0]}><cylinderGeometry args={[0.018, 0.018, 1.1, 6]} /></mesh>
      {['#ff9933', '#ffffff', '#138808'].map((c, i) => <mesh key={c} material={mat(c)} position={[0.24, 1.02 - i * 0.1, 0]}><boxGeometry args={[0.46, 0.1, 0.015]} /></mesh>)}
    </group>
  )
}

export function MarigoldPot({ i }: { i: number }) {
  return (
    <group>
      <mesh material={mat('#c65f35')} position={[0, 0.16, 0]}><cylinderGeometry args={[0.24, 0.16, 0.32, 12]} /></mesh>
      <Ball at={[0, 0.42, 0]} r={0.22} color="#3d9142" />
      {Array.from({ length: 8 }, (_, k) => <Ball key={k} at={[Math.cos(k * 2.4) * 0.19, 0.46 + (k % 3) * 0.08, Math.sin(k * 2.4) * 0.19]} r={0.095} color={(k + i) % 2 ? '#ff9a1f' : '#ffc21a'} />)}
    </group>
  )
}

export { Muggu }

const PIECES: Record<Piece, () => React.JSX.Element> = { newyear: NewYear, sankranti: Sankranti, flag: Flag, temple: Temple, ugadi: Ugadi, eid: Eid, rakhi: Rakhi, krishna: Krishna, ganesh: Ganesha, bathukamma: Bathukamma }

export function FestivalPiece({ piece }: { piece: Piece }) {
  const Item = PIECES[piece]
  return <group scale={piece === 'temple' ? 0.88 : 1.08}><Item /></group>
}
