'use client'

// Islands above the clouds: blossom trees, hanging green and waterfalls.

import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded, softDot } from '../three/creatures'
import { barkTexture, bush, foliage, groundTexture, leafTexture, leafTree, natural } from '../three/flora'
import { cloudTexture } from '../three/nature'
import type { Look } from './looks'
import { BACK, FRONT, Many, lerp, lit, pick, smoothstep, useSmall, type Spot } from './parts'
import type { Stage } from './stages'

export const MID = (FRONT + BACK) / 2
export const DEEP = 2.3
const noise = (a: number, b: number) => Math.sin(a * 5 + b * 7) * 0.5 + Math.sin(a * 11 - b * 13 + 1) * 0.3 + Math.sin(a * 23 + b * 29 + 2) * 0.2

/** Rock hanging in the air under a lawn: `w` across. */
function island(w: number, seed: number, look: Look) {
  const rand = seeded(seed)
  const [k1, k2] = [rand() * 6, rand() * 6]
  const g = new THREE.CylinderGeometry(1, 0.03, 1, 72, 30, false)
  const p = g.attributes.position
  const uv = g.attributes.uv
  const col = new Float32Array(p.count * 3)
  const [rock, pale, moss, lawn, c] = [new THREE.Color(look.earth), new THREE.Color('#c3ae92'), new THREE.Color('#5b7f3a'), new THREE.Color(natural(look.grass[1], 0.35)).multiplyScalar(0.72), new THREE.Color()]
  const hang = 1.8 + w * 0.3
  for (let i = 0; i < p.count; i++) {
    const down = 0.5 - p.getY(i) // 0 on top
    const ang = Math.atan2(p.getZ(i), p.getX(i))
    const r = Math.hypot(p.getX(i), p.getZ(i))
    const rough = noise(ang + k1, down * 2.2 + k2)
    const ledge = 0.05 * Math.sin(down * 34 + Math.sin(ang * 3 + k1) * 2) // layers in the stone
    const full = down < 0.001 ? r : Math.pow(1 - down, 0.72) * (1 + (0.2 * rough + ledge) * Math.min(1, down * 5))
    const y = -down * hang * (1 + 0.32 * Math.sin(ang * 3 + k2) * down + 0.2 * rough * down)
    p.setXYZ(i, Math.cos(ang) * full * (w / 2), y, MID + Math.sin(ang) * full * DEEP)
    if (down < 0.001) c.copy(lawn)
    else c.copy(rock).lerp(pale, smoothstep(Math.sin(down * 34 + Math.sin(ang * 3 + k1) * 2) + rough, -0.6, 1.2) * 0.75).multiplyScalar(lerp(1.05, 0.6, down)).lerp(moss, (1 - smoothstep(-y, 0.15, 0.55 + 0.7 * (rough + 0.6))) * 0.92)
    c.toArray(col, i * 3)
    uv.setXY(i, (down < 0.001 ? p.getX(i) : (ang * w) / 3) / 1.6, (down < 0.001 ? p.getZ(i) : y) / 1.6)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/** A few pointed leaves on a hanging stem. */
function ivy() {
  const s = new THREE.Shape()
  s.moveTo(0, 0); s.bezierCurveTo(0.5, -0.05, 0.5, -0.6, 0, -1.15); s.bezierCurveTo(-0.5, -0.6, -0.5, -0.05, 0, 0)
  const leaves = Array.from({ length: 7 }, (_, i) => new THREE.ShapeGeometry(s, 4).scale(0.85, 0.85, 1).rotateX(-0.5 - (i % 3) * 0.2).translate(0, 0, 0.25).rotateY(i * 2.4).translate(0, 0.9 - i * 0.3, 0))
  const g = mergeGeometries(leaves)
  leaves.forEach(l => l.dispose())
  return g
}

const FALL = `
  uniform float time; varying vec2 vUv;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    float y = 1.0 - vUv.y;
    float fall = sqrt(y + 0.02) * 7.0 - time * 1.9;
    float a = n(vec2(vUv.x * 9.0, fall)) * 0.55 + n(vec2(vUv.x * 24.0 + 3.0, fall * 2.1)) * 0.45;
    float side = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
    float alpha = side * smoothstep(0.1 + y * 0.42, 0.62 + y * 0.2, a + 0.24) * (1.0 - smoothstep(0.55, 1.0, y));
    gl_FragColor = vec4(mix(vec3(0.66, 0.86, 0.94), vec3(1.0), a), alpha * 0.94);
  }`

export function Islands({ stage, look }: { stage: Stage; look: Look }) {
  const small = useSmall()
  const made = useMemo(() => {
    const rand = seeded(9)
    const land = stage.solids.filter(s => s.kind === 'land')
    const trees: Spot[] = [], bushes: Spot[] = [], vines: Spot[] = []
    const falls: { x: number; y: number; z: number; w: number; h: number }[] = []
    const clear = (x: number, z: number) => z < -5 || Math.abs(x - stage.end - 3) > 3.6 // the sign at the end stays in view
    const add = (x: number, y: number, z: number, w: number, k: number, big = 1) => {
      for (let i = 0; i < k; i++) {
        const at = { x: x + (0.16 + rand() * 0.68) * w, y: y - 0.05, z: z - 1.35 - rand() * 0.5, s: (0.5 + rand() * 0.4) * big, turn: rand() * 6, c: natural(pick(look.leaves, rand()), 0.1) }
        if (clear(at.x, at.z)) trees.push(at)
      }
      for (let i = 0; i < w * 0.45; i++) { const bx = x + (0.12 + rand() * 0.76) * w; if (clear(bx, z)) bushes.push({ x: bx, y: y - 0.06, z: z - 1.2 - rand() * 0.8, s: 0.35 + rand() * 0.4, turn: rand() * 6, c: natural(pick(look.grass, rand()), 0.3) }) }
      // green hanging over the edge
      for (let i = 0; i < w * 5; i++) {
        const a = rand() * Math.PI // the side toward the visitor
        const [vx, vz] = [x + w / 2 + Math.cos(a) * (w / 2) * 0.98, z - MID + MID + Math.sin(a) * DEEP * 0.98 + MID * (z ? 0 : 1)]
        const n = 2 + Math.floor(rand() * 6)
        for (let j = 0; j < n; j++) vines.push({ x: vx + (rand() - 0.5) * 0.1, y: y - 0.03 - j * 0.15, z: vz + 0.03, s: 0.09 * (1 - j / (n + 4)) + 0.02, turn: rand() * 6, c: pick(['#5f8f3c', '#79a84a', '#4b7a34', '#8fbf5a'], rand()) })
      }
    }
    land.forEach((s, i) => {
      add(s.x, s.y, 0, s.w, s.w > 5 ? Math.round(s.w / 3.6) : 0)
      if (s.w > 3.8 && i % 2) falls.push({ x: s.x + s.w * 0.28, y: s.y + 0.02, z: MID + DEEP * 0.93, w: 0.95, h: 9 })
    })
    const far: { x: number; y: number; z: number; w: number; g: THREE.BufferGeometry }[] = []
    for (let x = -34, i = 0; x < stage.end + 54; x += 7 + rand() * 8, i++) {
      const near = land.reduce((a, s) => (Math.abs(s.x + s.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? s : a))
      const z = -13 - rand() * 40
      const [w, y] = [5 + rand() * 6 - z * 0.18, near.y - 5 + rand() * 9 - z * 0.05]
      far.push({ x, y, z, w, g: island(w, 60 + i, look) })
      add(x, y, z + MID, w, 2 + Math.floor(w / 3), 1.15)
      if (rand() < 0.65) falls.push({ x: x + w * (0.3 + rand() * 0.4), y, z: z + MID + DEEP * 0.95, w: 0.9 + rand() * 1.1, h: 10 + rand() * 6 })
    }
    const [oak, birch] = [leafTree(small ? 170 : 380, 31, 1.12, true), leafTree(small ? 150 : 320, 58, 0.78, true)]
    const map = groundTexture()
    const time = { value: 0 }
    return {
      isles: land.map((s, i) => ({ s, g: island(s.w, 30 + i, look) })), far, trees, bushes, vines, falls, oak, birch, bush: bush(small ? 40 : 70), time, map,
      vine: ivy(), mat: lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95 })),
      leaves: foliage(leafTexture()), bark: new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#7d6250', roughness: 1 }), green: lit(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide })),
      water: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FALL }),
      // over the edge, then straight down
      sheet: (() => { const g = new THREE.PlaneGeometry(1, 1, 6, 30).translate(0, -0.5, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = -p.getY(i); p.setX(i, p.getX(i) * (1 + y * 0.5)); p.setZ(i, 0.42 * (1 - Math.exp(-y * 14)) - 0.3 * Math.exp(-y * 60)) } return g })(),
    }
  }, [stage, look, small])
  useEffect(() => () => {
    ;[...made.isles, ...made.far].forEach(i => i.g.dispose())
    made.map.dispose(); made.leaves.map?.dispose(); made.bark.map?.dispose()
    ;[made.oak.leaves, made.oak.wood, made.birch.leaves, made.birch.wood, made.bush, made.vine, made.mat, made.leaves, made.bark, made.green, made.water, made.sheet].forEach(x => x.dispose())
  }, [made])
  useFrame(({ clock }) => { made.time.value = clock.elapsedTime })
  const [a, b] = useMemo(() => [made.trees.filter((_, i) => i % 2), made.trees.filter((_, i) => !(i % 2))], [made])
  return (
    <>
      {made.isles.map(({ s, g }) => <mesh key={s.x} geometry={g} material={made.mat} position={[s.x + s.w / 2, s.y, 0]} castShadow receiveShadow />)}
      {made.far.map(f => <mesh key={f.x} geometry={f.g} material={made.mat} position={[f.x + f.w / 2, f.y, f.z]} />)}
      <Many geo={made.oak.leaves} mat={made.leaves} spots={a} shadow /><Many geo={made.oak.wood} mat={made.bark} spots={a} shadow />
      <Many geo={made.birch.leaves} mat={made.leaves} spots={b} shadow /><Many geo={made.birch.wood} mat={made.bark} spots={b} shadow />
      <Many geo={made.bush} mat={made.leaves} spots={made.bushes} shadow />
      <Many geo={made.vine} mat={made.green} spots={made.vines} />
      {made.falls.map((f, i) => (
        <group key={i} position={[f.x, f.y, f.z]}>
          <mesh geometry={made.sheet} material={made.water} scale={[f.w, f.h, 1]} renderOrder={1} />
          <sprite position={[0, -f.h * 0.78, 0.5]} scale={[f.w * 4.2, f.w * 2.4, 1]} renderOrder={2}><spriteMaterial map={softDot()} transparent opacity={0.4} depthWrite={false} fog={false} /></sprite>
        </group>
      ))}
      <CloudSea />
    </>
  )
}

/** Clouds far below, sheet behind sheet, moving past at their own pace. */
function CloudSea() {
  const mats = useMemo(() => [4, 19, 33].map(s => new THREE.MeshBasicMaterial({ map: cloudTexture(s), transparent: true, depthWrite: false, fog: false, opacity: 0.94, color: '#fff3f0' })), [])
  useEffect(() => () => mats.forEach(m => { m.map?.dispose(); m.dispose() }), [mats])
  const rows = useMemo(() => {
    const r = seeded(17)
    return [[-75, -13, 46], [-52, -11.5, 34], [-34, -10.5, 26], [-20, -10, 20], [-8, -10, 15]].flatMap(([z, y, w], k) => Array.from({ length: 9 }, (_, i) => ({ z: z - r() * 4, y: y + r() * 2.4, w: w * (0.8 + r() * 0.5), at: (i / 9) * w * 6.3 + r() * 4, wide: w * 6.3, k, flip: r() < 0.5 })))
  }, [])
  const refs = useMemo(() => [] as (THREE.Mesh | null)[], [])
  useFrame(({ camera, clock }) => rows.forEach((c, i) => {
    const m = refs[i]
    if (!m) return
    const x = c.at + clock.elapsedTime * (0.3 + c.k * 0.08) - camera.position.x
    m.position.set(camera.position.x + ((((x + c.wide / 2) % c.wide) + c.wide) % c.wide) - c.wide / 2, camera.position.y * 0.55 + c.y, c.z)
  }))
  return <>{rows.map((c, i) => <mesh key={i} ref={m => { refs[i] = m }} material={mats[i % 3]} scale={[c.flip ? -c.w : c.w, c.w * 0.42, 1]} renderOrder={-1}><planeGeometry /></mesh>)}</>
}
