'use client'

// The fantasy world: an enchanted valley. An old stone way through blossom, arches
// overgrown with ivy, islands with waterfalls in the sky, a castle on the far hills,
// and in the evening lanterns, glowing flowers and northern lights.

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { POT, ROD, Town, tube, type Lie, type Yard } from './city'
import { seeded, softDot } from './creatures'
import { barkTexture, evenLight, foliage, groundTexture, leafTexture, leafTree } from './flora'
import { fallSheet, fallWater, island, ivy } from './isle'
import type { Sky } from './nature'
import { SKILLS_AT, campAt, educationAt, jobAt } from './trail'

const { lerp, smoothstep } = THREE.MathUtils
const pick = <T,>(list: T[], r: number) => list[Math.floor(r * list.length) % list.length]
const BLOSSOM = ['#f3b6d2', '#d9b8f0', '#fbdce8', '#c7a3e6']
export const BRIGHT = new THREE.Color(1.5, 1.42, 1.5) // the painted leaves are dark; blossom is not
const GREENS = ['#5f8f3c', '#79a84a', '#4b7a34', '#8fbf5a']

/** The way, for the ground shader (see `weather`): old flagstones of every shape, moss and grass between them. */
export const OLD_STONES = `
  if (vWorn > 0.01) { // only where the way is
  vec2 cell = q * 1.55; vec2 id = floor(cell); vec2 fr = fract(cell);
  float f1 = 9.0; float f2 = 9.0; vec2 who = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j));
    vec2 r = o + 0.14 + 0.72 * vec2(grit(id + o), grit(id + o + 17.3)) - fr;
    float dd = dot(r, r);
    if (dd < f1) { f2 = f1; f1 = dd; who = id + o; } else if (dd < f2) f2 = dd;
  }
  float joint = sqrt(f2) - sqrt(f1) + (fine - 0.5) * 0.05;
  float slab = smoothstep(0.05, 0.14, joint) * step(0.5, vWorn + (grit(who + 3.7) - 0.5) * 0.7);
  vec3 rock = mix(vec3(0.25, 0.24, 0.27), vec3(0.47, 0.43, 0.42), grit(who + 9.1)) * (0.8 + 0.4 * fine) * mix(0.82, 1.12, big);
  rock *= 0.72 + 0.28 * smoothstep(0.05, 0.3, joint);
  rock = mix(rock, turf * 1.1, 0.6 * smoothstep(0.55, 0.8, soft(q * 3.1)));
  diffuseColor.rgb = mix(turf * mix(1.0, 0.72, smoothstep(0.3, 0.8, vWorn)), rock, slab);
  }`

/* ---------- many of one thing, anywhere ---------- */

type Spot = { x: number; y: number; z: number; s: number; turn: number; c: string }
function Sown({ geo, mat, spots, shadow = false, reach = 80 }: { geo: THREE.BufferGeometry; mat: THREE.Material; spots: Spot[]; shadow?: boolean; reach?: number }) {
  const parts = useMemo(() => {
    const by = new Map<number, Spot[]>()
    for (const s of spots) { const k = Math.floor(s.z / 14); by.set(k, [...(by.get(k) ?? []), s]) }
    const [o, c] = [new THREE.Object3D(), new THREE.Color()]
    return [...by.values()].map(list => {
      const m = new THREE.InstancedMesh(geo, mat, list.length)
      list.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z); o.rotation.y = p.turn; o.scale.setScalar(p.s); o.updateMatrix()
        m.setMatrixAt(i, o.matrix)
        m.setColorAt(i, c.set(p.c))
      })
      m.castShadow = shadow
      m.receiveShadow = !shadow
      m.computeBoundingSphere()
      return m
    })
  }, [geo, mat, spots, shadow])
  useEffect(() => () => parts.forEach(m => m.dispose()), [parts])
  useFrame(({ camera }) => { // small things are lost in the mist further off
    for (const m of parts) { const { center, radius } = m.boundingSphere!; const ahead = camera.position.z - center.z; m.visible = ahead < reach + radius * 0.5 && ahead > -radius - 6 }
  })
  return <>{parts.map((m, i) => <primitive key={i} object={m} />)}</>
}

/* ---------- arches and lanterns ---------- */

const STONE = ['#a79d95', '#8f8780', '#b8aea2', '#9a918c', '#837b78']
const [HALF, SPRING] = [1.95, 2.45] // half the opening, and where the curve begins
function arch(y: Yard, rand: () => number) {
  for (const s of [-1, 1]) {
    for (let h = -0.5; h < SPRING - 0.1;) {
      const tall = 0.26 + rand() * 0.16
      y.box('plaster', pick(STONE, rand()), s * (HALF + 0.34) + (rand() - 0.5) * 0.05, h + tall / 2, (rand() - 0.5) * 0.05, 0.68 + rand() * 0.1, tall - 0.02, 0.72 + rand() * 0.1, [0, (rand() - 0.5) * 0.08, 0])
      h += tall
    }
    y.box('trim', '#b8aea2', s * (HALF + 0.3), SPRING, 0, 0.92, 0.16, 0.95)
  }
  const n = 13
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI
    const r = HALF + 0.32 + (i === 6 ? 0.07 : (rand() - 0.5) * 0.05)
    y.box('plaster', pick(STONE, rand()), Math.cos(a) * r, SPRING + 0.06 + Math.sin(a) * r, 0, 0.62, ((HALF + 0.3) * Math.PI) / n - 0.02, i === 6 ? 0.9 : 0.74, [0, 0, a])
  }
}
export function lantern(y: Yard) {
  const iron = '#2d2a33'
  y.put('trim', ROD, iron, [0, 1.05, 0], [0.032, 2.3, 0.032])
  let was = [0, 2.2, 0]
  for (let i = 1; i <= 9; i++) { // the hook
    const a = (i / 9) * Math.PI * 1.12
    const at = [0.24 - Math.cos(a) * 0.24, 2.2 + Math.sin(a) * 0.26, 0]
    tube(y, iron, was, at, 0.022)
    was = at
  }
  y.put('trim', ROD, iron, [0.46, 2.03, 0], [0.008, 0.16, 0.008])
  y.put('trim', new THREE.ConeGeometry(0.15, 0.13, 8), iron, [0.46, 1.9, 0])
  y.put('glass', POT, '#ffffff', [0.46, 1.71, 0], [0.105, 0.25, 0.105], [0, 0, 0], 1.7)
  y.put('trim', POT, iron, [0.46, 1.56, 0], [0.12, 0.05, 0.12])
  for (let i = 0; i < 6; i++) y.box('trim', iron, 0.46 + Math.cos(i * 1.047) * 0.108, 1.71, Math.sin(i * 1.047) * 0.108, 0.012, 0.27, 0.012)
}

/* ---------- the castle ---------- */

export const CASTLE_VERTEX = `
  attribute vec3 color; attribute float glow; varying vec3 vC; varying vec3 vN; varying float vG; varying float vY;
  void main() { vC = color; vN = normalize(mat3(modelMatrix) * normal); vG = glow; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
export const CASTLE_FRAGMENT = `
  uniform vec3 low; uniform float night; uniform float haze; varying vec3 vC; varying vec3 vN; varying float vG; varying float vY;
  void main() {
    float sun = max(dot(vN, normalize(vec3(-0.75, 0.5, 0.45))), 0.0);
    vec3 c = vC * mix(vec3(0.42, 0.42, 0.58) + sun * vec3(0.85, 0.74, 0.62), vec3(0.09, 0.1, 0.2), night);
    c = mix(c, low, haze + (1.0 - haze) * 0.5 * smoothstep(9.0, 0.0, vY));
    c = mix(c, vec3(1.0, 0.72, 0.34), vG * (0.12 + 0.88 * smoothstep(0.05, 0.5, night)));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`
/** Towers and walls on a rock, about 25 high. */
export function castle(rock = true) {
  const parts: THREE.BufferGeometry[] = []
  const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, glow = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.translate(x, y, z)
    const n = g.attributes.position.count
    const c = new THREE.Color(color)
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3))
    g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(n).fill(glow), 1))
    parts.push(g)
  }
  const [WALL, ROOF, TRIM] = ['#e9dfe2', '#5a6fae', '#cfc2cc']
  const tower = (x: number, z: number, r: number, from: number, h: number, roof: number) => {
    add(new THREE.CylinderGeometry(r, r * 1.06, h, 20), WALL, x, from + h / 2, z)
    add(new THREE.CylinderGeometry(r * 1.24, r * 0.98, r * 0.55, 20), TRIM, x, from + h, z)
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; add(new THREE.BoxGeometry(r * 0.3, r * 0.3, r * 0.3), TRIM, x + Math.cos(a) * r * 1.13, from + h + r * 0.4, z + Math.sin(a) * r * 1.13) }
    add(new THREE.CylinderGeometry(r * 0.9, r * 0.9, r * 0.6, 20), WALL, x, from + h + r * 0.5, z)
    // the roof sweeps out at the foot
    add(new THREE.LatheGeometry([[1.22, 0], [0.92, 0.09], [0.62, 0.32], [0.3, 0.66], [0, 1]].map(([a, b]) => new THREE.Vector2(a * r, b * roof)), 20), ROOF, x, from + h + r * 0.8, z)
    add(new THREE.CylinderGeometry(0.02, 0.03, 1, 5), '#e8c46a', x, from + h + r * 0.8 + roof + 0.4, z)
    const flag = new THREE.PlaneGeometry(0.75, 0.34)
    add(flag, '#d0506f', x + 0.4, from + h + r * 0.8 + roof + 0.7, z)
    for (let y = from + 1.3; y < from + h - 0.7; y += 1.7) for (const a of [-0.45, 0.4]) add(new THREE.PlaneGeometry(0.2, 0.5).rotateY(a), '#4a4560', x + Math.sin(a) * r * 1.06, y + (a > 0 ? 0.7 : 0), z + Math.cos(a) * r * 1.06, 1)
  }
  const wall = (x0: number, x1: number, z: number, from: number, h: number) => {
    add(new THREE.BoxGeometry(x1 - x0, h, 1.2), WALL, (x0 + x1) / 2, from + h / 2, z)
    for (let x = x0 + 0.3; x < x1; x += 0.8) add(new THREE.BoxGeometry(0.42, 0.45, 1.3), TRIM, x, from + h + 0.2, z)
    for (let x = x0 + 0.9; x < x1 - 0.4; x += 1.25) add(new THREE.PlaneGeometry(0.24, 0.6), '#4a4560', x, from + h * 0.6, z + 0.62, 1)
  }
  const hill = new THREE.SphereGeometry(1, 60, 30)
  const p = hill.attributes.position
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const k = 1 + 0.05 * Math.sin(x * 9 + z * 5) + 0.04 * Math.sin(x * 21 - y * 11); p.setXYZ(i, x * 24 * k, y * 8 * k, z * 12) }
  hill.computeVertexNormals()
  if (rock) add(hill, '#6f8f74', 0, 0, -1)
  if (rock) for (let i = 0; i < 11; i++) { const g = new THREE.SphereGeometry(1, 9, 7).scale(1.9 + (i % 3) * 0.7, 2.6 + (i % 4) * 0.8, 1.4); add(g, i % 2 ? '#8d8398' : '#7f778c', -8.5 + i * 1.75, 5.7 - Math.abs(i - 5) * 0.36, 4.4 - (i % 2)) }
  wall(-7, 7, 3, 7, 3.1)
  wall(-4, 4.4, 0.4, 8, 6)
  wall(-1.9, 2.3, -0.8, 12, 5.2)
  tower(-7.2, 3, 1.15, 5.8, 5.4, 3.4); tower(7.2, 3, 1.15, 5.8, 5, 3.2)
  tower(-3.9, 0.8, 1.2, 7, 9.4, 4.4); tower(4.4, 0.6, 1.05, 7, 8, 3.9)
  tower(0.3, -1, 1.5, 9, 12.4, 5.6); tower(2.5, 0.6, 0.72, 9, 9.6, 3.1); tower(-1.9, 0.7, 0.66, 9, 8.4, 2.8)
  add(new THREE.CircleGeometry(0.9, 20), '#4a4560', 0, 8.2, 3.63, 0.8) // the gate
  add(new THREE.PlaneGeometry(1.8, 1.3), '#4a4560', 0, 7.6, 3.63, 0.8)
  parts.forEach(g => { g.deleteAttribute('uv') })
  const g = mergeGeometries(parts)
  parts.forEach(x => x.dispose())
  return g
}
function Castle({ end, small, sky, night }: { end: number; small: boolean; sky: Sky; night: { current: number } }) {
  const g = useRef<THREE.Mesh>(null)
  const made = useMemo(() => ({ geo: castle(), mat: new THREE.ShaderMaterial({ vertexShader: CASTLE_VERTEX, fragmentShader: CASTLE_FRAGMENT, side: THREE.DoubleSide, uniforms: { low: { value: sky.low }, night: { value: 0 }, haze: { value: 0.5 } } }) }), [sky])
  useEffect(() => () => { made.geo.dispose(); made.mat.dispose() }, [made])
  useFrame(({ camera }) => {
    if (!g.current) return
    const on = smoothstep(-camera.position.z, 4, end) // always ahead, larger the closer we come
    made.mat.uniforms.night.value = night.current
    made.mat.uniforms.haze.value = lerp(0.52, 0.24, on)
    g.current.position.set(camera.position.x * 0.75 + (small ? 1.5 : 6), camera.position.y - 5.5, camera.position.z - 105)
    g.current.scale.setScalar(lerp(small ? 0.6 : 0.84, small ? 0.95 : 1.4, on))
  })
  return <mesh ref={g} geometry={made.geo} material={made.mat} frustumCulled={false} />
}

/* ---------- islands in the sky ---------- */

function Isles({ lie, to, small }: { lie: Lie; to: number; small: boolean }) {
  const g = useRef<THREE.Group>(null)
  const made = useMemo(() => {
    const rand = seeded(23)
    const isles: { x: number; y: number; z: number; g: THREE.BufferGeometry }[] = []
    const [trees, vines]: Spot[][] = [[], []]
    const falls: { x: number; y: number; z: number; w: number; h: number }[] = []
    for (let d = 40, i = 0; d < to; d += small ? 13 : 9.5, i++) {
      const w = 7 + rand() * 6.5
      const far = rand()
      const x = lie.pathX(d) + (i % 2 ? 1 : -1) * ((small ? 7 : 11) + far * (small ? 9 : 15))
      const y = lie.groundY(lie.pathX(d), -d) + 8 + rand() * 2 + far * 3.5
      isles.push({ x, y, z: -d, g: island(w, 70 + i, '#8a7a78', '#7db06a') })
      for (let k = 0; k < 2 + w / 3; k++) { const [a, r] = [rand() * 6.28, Math.sqrt(rand()) * 0.62]; trees.push({ x: x + Math.cos(a) * r * w * 0.5, y: y - 0.06, z: -d + Math.sin(a) * r * w * 0.44, s: 0.42 + rand() * 0.36, turn: a, c: rand() < 0.72 ? pick(BLOSSOM, rand()) : pick(['#86b264', '#79a65c'], rand()) }) }
      for (let k = 0; k < w * (small ? 4 : 8); k++) {
        const a = rand() * 6.28
        const n = 3 + Math.floor(rand() * 6)
        for (let j = 0; j < n; j++) vines.push({ x: x + Math.cos(a) * w * 0.49 + (rand() - 0.5) * 0.1, y: y - 0.04 - j * 0.17, z: -d + Math.sin(a) * w * 0.43, s: 0.12 * (1 - j / (n + 4)) + 0.02, turn: rand() * 6, c: pick(GREENS, rand()) })
      }
      if (i % 3 !== 1) falls.push({ x: x + (rand() - 0.5) * w * 0.4, y: y + 0.02, z: -d + w * 0.4, w: 0.8 + rand() * 0.9, h: 9 + rand() * 4 })
    }
    const time = { value: 0 }
    const map = groundTexture()
    return { isles, trees, vines, falls, time, map, rock: new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95 }), water: fallWater(time), sheet: fallSheet() }
  }, [lie, to, small])
  const plants = usePlants(true) // they are far off
  useEffect(() => () => { made.isles.forEach(i => i.g.dispose()); [made.map, made.rock, made.water, made.sheet].forEach(x => x.dispose()) }, [made])
  useFrame(({ camera, clock }) => {
    made.time.value = clock.elapsedTime
    // they rise from behind the trees once we set off, so nothing covers my name
    if (g.current) { const up = smoothstep(-camera.position.z, 3, 17); g.current.visible = up > 0.01; g.current.position.y = (up - 1) * 34 + Math.sin(clock.elapsedTime * 0.35) * 0.16 }
  })
  return (
    <group ref={g}>
      {made.isles.map(i => <mesh key={i.z} geometry={i.g} material={made.rock} position={[i.x, i.y, i.z]} />)}
      <Sown geo={plants.oak.leaves} mat={plants.leaves} spots={made.trees} /><Sown geo={plants.oak.wood} mat={plants.bark} spots={made.trees} />
      <Sown geo={plants.vine} mat={plants.green} spots={made.vines} reach={42} />
      {made.falls.map((f, i) => (
        <group key={i} position={[f.x, f.y, f.z]}>
          <mesh geometry={made.sheet} material={made.water} scale={[f.w, f.h, 1]} renderOrder={1} />
          <sprite position={[0, -f.h * 0.76, 0.5]} scale={[f.w * 4, f.w * 2.4, 1]} renderOrder={2}><spriteMaterial map={softDot()} transparent opacity={0.32} depthWrite={false} /></sprite>
        </group>
      ))}
    </group>
  )
}
function usePlants(small: boolean) {
  const plants = useMemo(() => {
    const bark = barkTexture()
    const green = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide })
    green.onBeforeCompile = evenLight
    return { oak: leafTree(small ? 170 : 300, 31, 1.12, true), vine: ivy(), leaves: foliage(leafTexture(), BRIGHT), bark: new THREE.MeshStandardMaterial({ map: bark, color: '#7a6470', roughness: 1 }), green }
  }, [small])
  useEffect(() => () => {
    plants.leaves.map?.dispose(); plants.bark.map?.dispose()
    ;[plants.oak.leaves, plants.oak.wood, plants.vine, plants.leaves, plants.bark, plants.green].forEach(x => x.dispose())
  }, [plants])
  return plants
}

/* ---------- evening ---------- */

/** Northern lights: curtains of green and violet, only at night. */
export function Aurora({ night }: { night: { current: number } }) {
  const g = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, on: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float time; uniform float on; varying vec2 vUv;
      float h(float n) { return fract(sin(n) * 43758.5453); }
      float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
      void main() {
        vec3 c = vec3(0.0);
        for (int k = 0; k < 3; k++) {
          float s = float(k);
          float x = vUv.x * (3.0 + s) + s * 7.0;
          float foot = 0.16 + 0.17 * s + 0.16 * n1(x + time * 0.05) + 0.05 * sin(x * 3.0 + time * 0.22);
          float up = vUv.y - foot;
          float rays = 0.45 + 0.55 * n1(vUv.x * (90.0 + 30.0 * s) + time * (0.4 + s * 0.2)) * n1(vUv.x * 21.0 - time * 0.15);
          float curtain = smoothstep(0.0, 0.035, up) * exp(-max(up, 0.0) * 6.5) * rays;
          c += curtain * mix(vec3(0.16, 0.95, 0.6), vec3(0.62, 0.3, 0.95), smoothstep(0.0, 0.3, up + s * 0.05));
        }
        float side = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        // the page's own sky lies behind the canvas, so it has to stay see-through
        float a = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c / max(a, 0.001), min(1.0, a * side * on * 0.62));
      }`,
  }), [])
  useEffect(() => () => mat.dispose(), [mat])
  useFrame(({ camera, clock }) => {
    if (!g.current) return
    mat.uniforms.time.value = clock.elapsedTime
    mat.uniforms.on.value = smoothstep(night.current, 0.35, 1)
    g.current.visible = night.current > 0.36
    g.current.position.set(camera.position.x, camera.position.y + 46, camera.position.z - 168)
  })
  return <mesh ref={g} material={mat} renderOrder={-9} frustumCulled={false}><planeGeometry args={[340, 84]} /></mesh>
}

/** Small lights among the flowers, breathing slowly; and the shine round each lantern. */
function Glimmer({ lie, to, small, night, lamps }: { lie: Lie; to: number; small: boolean; night: { current: number }; lamps: number[] }) {
  const g = useRef<THREE.Group>(null)
  const made = useMemo(() => {
    const rand = seeded(61)
    const [pos, col, own]: number[][] = [[], [], []]
    const c = new THREE.Color()
    for (let i = 0; i < (small ? 500 : 1300); i++) {
      const d = 4 + rand() * (to + 14)
      const x = lie.pathX(d) + (rand() < 0.5 ? -1 : 1) * (1.2 + rand() ** 1.6 * 10)
      pos.push(x, lie.groundY(x, -d) + 0.16 + rand() ** 2 * 0.9, -d)
      c.set(pick(['#9fe8ff', '#d7a8ff', '#ffd98a', '#ff9fd0', '#b6ffcf'], rand())).toArray(col, col.length)
      own.push(rand() * 6.28)
    }
    return {
      g: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setAttribute('own', new THREE.Float32BufferAttribute(own, 1)),
      halo: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3)),
      m: new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, on: { value: 0 }, tall: { value: 800 } },
        vertexShader: `attribute vec3 color; attribute float own; uniform float time; uniform float tall; varying vec3 vC; varying float vA;
          void main() { vC = color; vec3 p = position; p.y += 0.07 * sin(time * 0.8 + own * 3.0); p.x += 0.1 * sin(time * 0.4 + own * 5.0);
            vec4 v = modelViewMatrix * vec4(p, 1.0); float far = -v.z; vA = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(time * 1.1 + own * 7.0), 2.0)) * (1.0 - smoothstep(26.0, 46.0, far));
            gl_Position = projectionMatrix * v; gl_PointSize = min(40.0, 0.17 * tall / far); }`,
        fragmentShader: `uniform float on; varying vec3 vC; varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-r * r * 5.0) - 0.0067 + 0.7 * smoothstep(0.24, 0.08, r); gl_FragColor = vec4(mix(vC, vec3(1.0), smoothstep(0.3, 0.0, r) * 0.7), max(a, 0.0) * vA * on); }`,
      }),
      shine: new THREE.PointsMaterial({ map: softDot(), color: '#ffb35c', size: 1.7, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    }
  }, [lie, to, small, lamps])
  useEffect(() => () => { made.g.dispose(); made.halo.dispose(); made.m.dispose(); made.shine.dispose() }, [made])
  useFrame(({ clock, size, viewport }) => {
    const on = smoothstep(night.current, 0.12, 0.6)
    made.m.uniforms.time.value = clock.elapsedTime
    made.m.uniforms.on.value = on
    made.m.uniforms.tall.value = size.height * viewport.dpr
    made.shine.opacity = on * 0.6
    if (g.current) g.current.visible = on > 0.01
  })
  return <group ref={g}><points geometry={made.g} material={made.m} frustumCulled={false} renderOrder={3} /><points geometry={made.halo} material={made.shine} frustumCulled={false} renderOrder={3} /></group>
}

/* ---------- all of it ---------- */

export function Fantasy({ lie, jobs, small, night, sky }: { lie: Lie; jobs: number; small: boolean; night: { current: number }; sky: Sky }) {
  const camp = campAt(jobs)
  const plan = useMemo(() => {
    const rand = seeded(5)
    const { pathX, groundY, heading } = lie
    const arches = [...(small ? [] : [16.5]), SKILLS_AT - 1.8, ...Array.from({ length: jobs }, (_, i) => jobAt(i) - 1.8).filter((_, i) => i % 2), educationAt(jobs) + 1, camp - 3]
    const signs = Array.from({ length: jobs }, (_, i) => ({ d: jobAt(i) + 8.4, side: i % 2 ? -1 : 1 }))
    const posts: { d: number; side: number }[] = []
    for (let d = 8.6, i = 0; d < camp + 3; d += 6.2, i++) {
      const side = i % 2 ? 1 : -1
      if (!arches.some(a => Math.abs(a - d) < 1.6)) posts.push({ d, side: signs.some(s => s.side === side && Math.abs(s.d - d) < 3.4) ? -side : side })
    }
    const leaves: Spot[] = [], strands: Spot[] = [], great: Spot[] = []
    // ivy over the arches, blossom here and there in it
    for (const d of arches) {
      const [x0, y0, turn] = [pathX(d), groundY(pathX(d), -d), heading(d)]
      const put = (x: number, y: number, z: number, s: number) => leaves.push({ x: x0 + x * Math.cos(turn) + z * Math.sin(turn), y: y0 + y, z: -d - x * Math.sin(turn) + z * Math.cos(turn), s, turn: rand() * 6.28, c: rand() < 0.13 ? pick(BLOSSOM, rand()) : pick(GREENS, rand()) })
      for (let i = 0; i < (small ? 150 : 300); i++) {
        const t = rand() ** 0.8
        const side = rand() < 0.62 ? -1 : 1
        const face = rand() < 0.5 ? 0.42 : -0.42
        if (t < 0.45) put(side * (HALF + 0.05 + rand() * 0.66), t * 2 * SPRING * 1.1, face + (rand() - 0.5) * 0.08, 0.09 + rand() * 0.07)
        else { const a = Math.PI / 2 - side * (1 - (t - 0.45) / 0.55) * 1.6; const r = HALF + 0.12 + rand() * 0.62; put(Math.cos(a) * r, SPRING + Math.sin(a) * r, face * (rand() < 0.4 ? 0.3 : 1), 0.1 + rand() * 0.08) }
      }
      for (let i = 0; i < 9; i++) { const a = 0.5 + rand() * 2.1; const n = 2 + Math.floor(rand() * 4); for (let j = 0; j < n; j++) put(Math.cos(a) * HALF, SPRING + Math.sin(a) * HALF - 0.05 - j * 0.15, 0.3 * (i % 2 ? 1 : -1), 0.09 - j * 0.01) }
    }
    // great old blossom trees, their flowers hanging down in strands
    const beside = [{ d: 21, side: -1 }, { d: SKILLS_AT + 6, side: 1 }, ...signs.map(s => ({ d: s.d - 4.6, side: -s.side })), { d: educationAt(jobs) + 5, side: -1 }, { d: camp + 1.5, side: 1 }]
    for (const { d, side } of beside) {
      const x = pathX(d) + side * (5.4 + rand() * 1.2)
      const y = groundY(x, -d)
      const s = Math.min(1.75, lie.room(x, d) / 5.2)
      if (s < 0.7) continue
      const c = pick(BLOSSOM, rand())
      great.push({ x, y: y - 0.1, z: -d, s, turn: rand() * 6, c })
      for (let i = 0; i < (small ? 40 : 76); i++) {
        const [a, r] = [rand() * 6.28, (0.35 + 0.65 * Math.sqrt(rand())) * 1.75 * s]
        const top = y + s * (3.3 - 0.85 * (r / (1.75 * s)) ** 2 + (rand() - 0.5) * 0.4)
        const n = 4 + Math.floor(rand() * 6)
        for (let j = 0; j < n; j++) strands.push({ x: x + Math.cos(a) * r, y: top - j * 0.17, z: -d + Math.sin(a) * r, s: 0.105 * (1 - j / (n + 2)) + 0.018, turn: rand() * 6.28, c: j < 2 ? c : pick(BLOSSOM, rand()) })
      }
    }
    const lamps = posts.flatMap(({ d, side }) => { const x = pathX(d) + side * 2.15; return [x - side * 0.46, groundY(x, -d) + 1.71, -d] })
    return { arches, posts, leaves, strands, great, lamps }
  }, [lie, jobs, camp, small])

  const build = useCallback((yard: (at: number) => Yard) => {
    const rand = seeded(8)
    const { pathX, groundY, heading } = lie
    for (const d of plan.arches) arch(yard(d).stand(pathX(d), groundY(pathX(d), -d), -d, heading(d)), rand)
    for (const { d, side } of plan.posts) { const x = pathX(d) + side * 2.15; lantern(yard(d).stand(x, groundY(x, -d), -d, side > 0 ? Math.PI : 0)) }
  }, [lie, plan])
  const plants = usePlants(small)
  return (
    <>
      <Castle end={camp} small={small} sky={sky} night={night} />
      <Aurora night={night} />
      <Isles lie={lie} to={camp + 40} small={small} />
      <Town build={build} sky={sky} dusk={night} />
      <Sown geo={plants.vine} mat={plants.green} spots={plan.leaves} reach={40} />
      <Sown geo={plants.oak.leaves} mat={plants.leaves} spots={plan.great} shadow /><Sown geo={plants.oak.wood} mat={plants.bark} spots={plan.great} shadow />
      <Sown geo={plants.vine} mat={plants.green} spots={plan.strands} reach={36} />
      <Glimmer lie={lie} to={camp} small={small} night={night} lamps={plan.lamps} />
    </>
  )
}
