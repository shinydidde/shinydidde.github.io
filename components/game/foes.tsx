'use client'

// What gets in the way: trolls of stone, balls of thorns, storm clouds and one giant. No animals.
// And what helps against them: bombs, and the bubble round me.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded, softDot } from '../three/creatures'
import { cloudTexture } from '../three/nature'
import type { Run } from './run'
import type { StageId } from './stages'

/** What the stones of a troll look like here, its moss (or snow), and its eyes. */
const SKIN: Record<StageId, [string, string, string]> = {
  forest: ['#8a7f72', '#6f9440', '#ffc04a'], river: ['#9a7d5c', '#7f9a4c', '#ffc04a'], maredumilli: ['#7a5f4c', '#5f8f3a', '#ffd35c'], autumn: ['#85705c', '#c9742b', '#ffc04a'], city: ['#8f8790', '#6a6478', '#ff9a4a'],
  snow: ['#9fc3da', '#f8fcff', '#3fb8ff'], fireflies: ['#5a6470', '#4f8a5a', '#b6ff6a'], sky: ['#a39482', '#7fb04f', '#ffd35c'], carpet: ['#c9a274', '#c9a274', '#ffc04a'], castle: ['#8f8598', '#7a6ab0', '#ff7ad0'],
}
/** A stone with broad broken faces, mossy on top. */
export function stone(seed: number, moss: string, w = 1, h = 1, d = 1) {
  const g = new THREE.IcosahedronGeometry(1, 5)
  const r = seeded(seed)
  const cuts = Array.from({ length: 12 }, () => ({ n: new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), d: 0.7 + r() * 0.2 }))
  const p = g.attributes.position
  const [v, c, top] = [new THREE.Vector3(), new THREE.Color(), new THREE.Color(moss)]
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    let k = 1
    for (const q of cuts) { const a = v.dot(q.n); if (a > 0.05) k = Math.min(k, q.d / a) }
    const rough = Math.sin(v.x * 9 + seed) * Math.sin(v.y * 11 - v.z * 8)
    const up = v.y
    v.multiplyScalar(k * (1 + rough * 0.03))
    p.setXYZ(i, v.x * w, v.y * h, v.z * d)
    c.setScalar(0.94 + rough * 0.16 - Math.max(0, -up) * 0.32).lerp(top, THREE.MathUtils.smoothstep(up + rough * 0.3, 0.42, 0.72) * 0.9)
    c.toArray(col, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

const PARTS: [string, number[], number[]][] = [ // name, where, how big; about 1.1 m in all, facing +z
  ['body', [0, 0.56, 0], [0.36, 0.34, 0.3]], ['head', [0, 0.9, 0.12], [0.25, 0.2, 0.22]],
  ['armL', [-0.42, 0.52, 0.05], [0.13, 0.24, 0.14]], ['armR', [0.42, 0.52, 0.05], [0.13, 0.24, 0.14]], ['footL', [-0.18, 0.13, 0.04], [0.16, 0.14, 0.21]], ['footR', [0.18, 0.13, 0.04], [0.16, 0.14, 0.21]],
]
function Troll({ i, run, id }: { i: number; run: Run; id: StageId }) {
  const f = run.foes[i]
  const [skin, moss, glow] = SKIN[id]
  const root = useRef<THREE.Group>(null)
  const bits = useRef<(THREE.Group | null)[]>([])
  const made = useMemo(() => ({
    geo: PARTS.map(([, , [w, h, d]], k) => stone(k * 7 + 3, k === 0 || k === 1 ? moss : '#ffffff', w, h, d)),
    mat: new THREE.MeshStandardMaterial({ vertexColors: true, color: skin, roughness: id === 'snow' ? 0.25 : 0.95 }), eye: new THREE.MeshBasicMaterial({ color: glow }),
    fly: PARTS.map((_, k) => { const r = seeded(k + 5); return [(r() - 0.5) * 5, 2.4 + r() * 3, r() * 3, (r() - 0.5) * 12] }),
  }), [skin, moss, glow, id])
  useEffect(() => () => { [...made.geo, made.mat, made.eye].forEach(x => x.dispose()) }, [made])
  const size = f.kind === 'giant' ? 1.85 : 1.08
  useFrame(({ clock }, dt) => {
    const g = root.current
    if (!g) return
    if (f.gone) { // the stones come apart and roll away
      const t = f.gone
      g.visible = t < 1.3
      made.fly.forEach(([x, y, z, spin], k) => { const b = bits.current[k]; if (!b) return; const [, [px, py, pz]] = PARTS[k]; b.position.set(px + x * t, Math.max(0.12, py + y * t - 8 * t * t), pz + z * t); b.rotation.set(spin * t, 0, spin * t * 0.7); b.scale.setScalar(Math.max(0.01, 1 - Math.max(0, t - 0.7) / 0.6)) })
      return
    }
    const p = run.foeAt(f)
    const going = Math.sign(p.x - g.position.x) || 1
    const walk = clock.elapsedTime * (f.kind === 'giant' ? 4 : 7) + i
    if (Math.abs(p.x - run.me.x) > 26) { g.visible = false; g.position.x = p.x; return }
    g.visible = true
    g.position.set(p.x, p.y, 0)
    g.rotation.y += ((going * Math.PI) / 2 * 0.5 - g.rotation.y) * Math.min(1, dt * 6)
    const dizzy = f.stun > 0 ? Math.sin(clock.elapsedTime * 40) * 0.08 : 0
    g.rotation.z = Math.sin(walk) * 0.07 + dizzy
    bits.current.forEach((b, k) => {
      if (!b) return
      const [name, [x, y, z]] = PARTS[k]
      const side = name.endsWith('L') ? 0 : Math.PI
      if (name.startsWith('foot')) b.position.set(x, y + Math.max(0, Math.sin(walk + side)) * 0.1, z + Math.cos(walk + side) * 0.13)
      else if (name.startsWith('arm')) b.position.set(x, y, z - Math.cos(walk + side) * 0.12)
      else b.position.set(x, y + Math.abs(Math.sin(walk)) * 0.03, z)
    })
  })
  return (
    <group ref={root} scale={size}>
      {PARTS.map(([name], k) => (
        <group key={name} ref={g => { bits.current[k] = g }}>
          <mesh geometry={made.geo[k]} material={made.mat} castShadow receiveShadow />
          {name === 'head' && [-1, 1].map(s => <group key={s} position={[s * 0.09, 0.0, 0.18]}><mesh material={made.eye} rotation-z={s * 0.35} scale={[1.25, 0.8, 0.6]}><sphereGeometry args={[0.038, 14, 10]} /></mesh><sprite scale={0.3} position={[0, 0, 0.03]}><spriteMaterial map={softDot()} color={glow} transparent opacity={0.55} depthWrite={false} fog={false} /></sprite></group>)}
        </group>
      ))}
    </group>
  )
}

/** Thorns all round, as on a chestnut. Of ice in the mountains. */
const BURR = (() => {
  const parts: THREE.BufferGeometry[] = [new THREE.IcosahedronGeometry(0.3, 3)]
  const up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion()
  for (let i = 0; i < 90; i++) {
    const y = 1 - (2 * (i + 0.5)) / 90, a = i * 2.39996, r = Math.sqrt(1 - y * y)
    v.set(Math.cos(a) * r, y, Math.sin(a) * r)
    parts.push(new THREE.ConeGeometry(0.036, 0.26, 5).translate(0, 0.37, 0).applyQuaternion(q.setFromUnitVectors(up, v)).toNonIndexed())
  }
  const g = mergeGeometries(parts)
  const p = g.attributes.position, c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) c.fill(0.45 + 0.75 * THREE.MathUtils.smoothstep(Math.hypot(p.getX(i), p.getY(i), p.getZ(i)), 0.3, 0.5), i * 3, i * 3 + 3)
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return g
})()
function Burr({ i, run, id }: { i: number; run: Run; id: StageId }) {
  const f = run.foes[i]
  const g = useRef<THREE.Mesh>(null)
  useFrame(() => {
    if (!g.current) return
    const p = run.foeAt(f)
    g.current.visible = f.gone < 0.25 && Math.abs(p.x - run.me.x) < 26
    if (f.gone) return g.current.scale.setScalar(Math.max(0.01, 1 - f.gone * 4))
    g.current.position.set(p.x, p.y + 0.44, 0)
    g.current.rotation.z = -p.x / 0.44
  })
  return <mesh ref={g} geometry={BURR} castShadow><meshStandardMaterial vertexColors color={id === 'snow' ? '#a6dcf5' : id === 'castle' || id === 'fireflies' ? '#7a5aa0' : '#8a5a34'} roughness={id === 'snow' ? 0.15 : 0.75} /></mesh>
}

/** It darkens and flickers before it strikes. */
function Storm({ i, run }: { i: number; run: Run }) {
  const f = run.foes[i]
  const [g, bolt, spot] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Mesh>(null)]
  const maps = useMemo(() => [cloudTexture(61 + i), cloudTexture(83 + i)], [i])
  const zig = useMemo(() => [0, 1, 2].map(k => {
    const r = seeded(k * 13 + i + 2), s: [number, number][] = [[0, 0]]
    for (let n = 1; n <= 9; n++) s.push([n === 9 ? 0 : (r() - 0.5) * 0.62, (-n / 9) * 3.2])
    const pos: number[] = []
    for (let n = 0; n < 9; n++) { const [a, b] = [s[n], s[n + 1]], w = 0.06 - n * 0.004; pos.push(a[0] - w, a[1], 0, a[0] + w, a[1], 0, b[0] - w, b[1], 0, a[0] + w, a[1], 0, b[0] + w, b[1], 0, b[0] - w, b[1], 0) }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  }), [i])
  useEffect(() => () => { maps.forEach(m => m.dispose()); zig.forEach(z => z.dispose()) }, [maps, zig])
  useFrame(({ clock }) => {
    if (!g.current || !bolt.current || !spot.current) return
    const p = run.foeAt(f), t = clock.elapsedTime
    g.current.visible = f.gone < 0.5 && Math.abs(p.x - run.me.x) < 26
    g.current.position.set(p.x, p.y + Math.sin(t * 1.4 + i) * 0.06, 0)
    g.current.scale.setScalar(Math.max(0.01, 1 - f.gone * 2))
    const b = f.gone ? 0 : run.bolt(f)
    const lit = b === 2 ? 1 : b > 0 ? b * (0.35 + 0.35 * Math.sin(t * 38)) : 0
    g.current.children.forEach((c, k) => { if (k < 4) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setRGB(0.32 + lit * 0.6, 0.35 + lit * 0.58, 0.45 + lit * 0.5) })
    bolt.current.visible = b === 2
    bolt.current.children.forEach((c, k) => { c.visible = Math.floor(t * 22) % 3 === k })
    spot.current.visible = b > 0
    ;(spot.current.material as THREE.MeshBasicMaterial).opacity = b === 2 ? 0.95 : b * 0.5
  })
  return (
    <group ref={g}>
      {[[0, 0, 0, 2.7], [-0.55, 0.16, -0.1, 1.9], [0.6, 0.2, 0.1, 2], [0, 0.34, 0.15, 1.7]].map(([x, y, z, w], k) => <mesh key={k} position={[x, y, z]} scale={[k % 2 ? -w : w, w * 0.62, 1]} renderOrder={3 + k}><planeGeometry /><meshBasicMaterial map={maps[k % 2]} transparent depthWrite={false} /></mesh>)}
      <group ref={bolt} position={[0, -0.3, 0]}>{zig.map((z, k) => <mesh key={k} geometry={z} renderOrder={8}><meshBasicMaterial color="#fff6c4" side={THREE.DoubleSide} fog={false} toneMapped={false} /></mesh>)}<sprite scale={[2.4, 5, 1]} position={[0, -1.6, 0]}><spriteMaterial map={softDot()} color="#bcd6ff" transparent opacity={0.6} depthWrite={false} fog={false} /></sprite></group>
      <mesh ref={spot} rotation-x={-Math.PI / 2} position={[0, -3.56, 0]} scale={1.5}><planeGeometry /><meshBasicMaterial map={softDot()} color="#fff3a8" transparent depthWrite={false} fog={false} /></mesh>
    </group>
  )
}

export const BombShape = ({ lit = true }: { lit?: boolean }) => (
  <>
    <mesh castShadow><sphereGeometry args={[0.21, 28, 20]} /><meshPhysicalMaterial color="#23252e" roughness={0.28} clearcoat={1} /></mesh>
    <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.075, 0.085, 0.08, 16]} /><meshStandardMaterial color="#4a4d5a" roughness={0.5} /></mesh>
    <mesh position={[0.06, 0.28, 0]} rotation-z={-0.6}><cylinderGeometry args={[0.016, 0.016, 0.16, 8]} /><meshStandardMaterial color="#e0c890" roughness={1} /></mesh>
    {lit && <sprite position={[0.12, 0.36, 0]} scale={0.34}><spriteMaterial map={softDot()} color="#ffb52e" transparent depthWrite={false} fog={false} /></sprite>}
  </>
)
/** Bombs in the air and the flash when one goes off. */
function Bombs({ run }: { run: Run }) {
  const all = useRef<THREE.Group>(null)
  useFrame(({ clock }) => all.current?.children.forEach((g, i) => {
    const b = run.run.thrown[i]
    g.visible = !!b
    if (!b) return
    g.position.set(b.x, b.y, 0)
    g.rotation.z = -b.x / 0.21
    g.scale.setScalar(1 + Math.max(0, 0.35 - b.left) * Math.abs(Math.sin(clock.elapsedTime * 30)) * 0.9)
  }))
  return <group ref={all}>{[0, 1, 2, 3, 4].map(i => <group key={i} visible={false}><BombShape /></group>)}</group>
}
export function Bubble({ run }: { run: Run }) {
  const m = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float time; varying vec3 vN, vV; void main() { float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.4); vec3 c = 0.65 + 0.35 * cos(6.28 * (f * 0.9 + vN.y * 0.3 + time * 0.12) + vec3(0.0, 2.1, 4.2)); float s = pow(max(dot(vN, normalize(vec3(-0.5, 0.7, 0.6))), 0.0), 40.0); gl_FragColor = vec4(mix(c, vec3(1.0), s), f * 0.75 + s * 0.8 + 0.05); }',
  }), [])
  useEffect(() => () => mat.dispose(), [mat])
  const on = useRef(0)
  useFrame(({ clock }, dt) => {
    if (!m.current) return
    mat.uniforms.time.value = clock.elapsedTime
    on.current += ((run.run.guard ? 1 : 0) - on.current) * Math.min(1, dt * 9)
    m.current.visible = on.current > 0.02
    m.current.position.set(run.me.x, run.me.y + 0.92, 0)
    m.current.scale.set(0.86, 1.14, 0.86).multiplyScalar(run.run.guard ? on.current : 1.5 - on.current * 0.5)
  })
  return <mesh ref={m} material={mat} renderOrder={6}><sphereGeometry args={[1, 40, 28]} /></mesh>
}

export function Foes({ run, id }: { run: Run; id: StageId }) {
  return (
    <>
      {run.foes.map((f, i) => f.kind === 'cloud' ? <Storm key={i} i={i} run={run} /> : f.kind === 'burr' ? <Burr key={i} i={i} run={run} id={id} /> : <Troll key={i} i={i} run={run} id={id} />)}
      <Bombs run={run} />
      <Bubble run={run} />
    </>
  )
}
