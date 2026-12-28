'use client'

// Water, waterside plants and clouds. Colours follow the sky, which TrailScene
// repaints as the day passes (see `Sky`).

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from './creatures'

/** The sky's colours right now, and how much of it is night. */
export type Sky = { top: THREE.Color; low: THREE.Color; night: number }

const { smoothstep } = THREE.MathUtils

const WATER_VERTEX = /* glsl */ `
attribute float depth;
varying float vDepth;
varying vec3 vPos;
void main() {
  vDepth = depth;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPos = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const WATER_FRAGMENT = /* glsl */ `
uniform float time;
uniform float night;
uniform float flow;
uniform vec3 top;
uniform vec3 low;
varying float vDepth;
varying vec3 vPos;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float waves(vec2 p) {
  return noise(p * 2.1 + vec2(time * 0.35, time * 0.2)) + 0.35 * noise(p * 4.7 - vec2(time * 0.5, time * 0.3)) + 0.1 * noise(p * 10.0 + vec2(time * 0.7, -time * 0.6));
}
void main() {
  vec2 p = vPos.xz;
  vec3 view = normalize(vPos - cameraPosition);
  float calm = 0.024 / (1.0 + 0.05 * distance(vPos, cameraPosition));
  p.y -= time * flow; // running water comes down the hill toward us
  p = mix(p, p * vec2(1.7, 0.75), step(0.01, flow));
  float h = waves(p);
  vec3 n = normalize(vec3((h - waves(p + vec2(0.06, 0.0))) * calm / 0.06, 1.0, (h - waves(p + vec2(0.0, 0.06))) * calm / 0.06));
  vec3 r = reflect(view, n);
  r.y = abs(r.y);
  // what the water mirrors: the sky, and the trees standing round it
  vec3 mirror = mix(low, top, smoothstep(0.05, 0.75, r.y));
  float bearing = atan(r.x, -r.z);
  float trees = 0.13 + 0.17 * noise(vec2(bearing * 7.0, 1.0)) + 0.07 * noise(vec2(bearing * 26.0, 4.0));
  vec3 wood = mix(vec3(0.045, 0.13, 0.07), low * 0.35, 0.25);
  mirror = mix(mirror, wood, 0.72 * (1.0 - smoothstep(trees - 0.05, trees + 0.04, r.y)));
  float fresnel = 0.16 + 0.84 * pow(1.0 - clamp(dot(-view, n), 0.0, 1.0), 3.0);
  // the bed shows through at the edge, and is lost in the green deeper in
  float light = 1.0 - night * 0.85;
  vec3 bed = mix(vec3(0.19, 0.2, 0.1), vec3(0.018, 0.12, 0.13), smoothstep(0.0, 0.28, vDepth)) * light;
  vec3 c = mix(bed, mirror, fresnel);
  float glint = pow(max(dot(r, normalize(vec3(0.35, 0.42, -0.84))), 0.0), 220.0);
  c += vec3(1.0, 0.95, 0.82) * glint * 1.4 * light;
  // a thin bright line where it meets the bank
  c += 0.12 * light * smoothstep(0.035, 0.0, abs(vDepth - 0.022 - 0.008 * sin(time * 1.1 + bearing * 9.0)));
  if (flow > 0.0) { // white where it is shallow and quick
    float froth = noise(p * vec2(3.2, 1.5)) * 0.6 + noise(p * vec2(9.0, 4.0)) * 0.4;
    c = mix(c, vec3(0.86, 0.92, 0.94) * light, 0.6 * smoothstep(0.68, 0.86, froth + 0.2 * smoothstep(0.32, 0.05, vDepth)));
  }
  gl_FragColor = vec4(c, smoothstep(0.0, 0.05, vDepth) * 0.97);
  #include <colorspace_fragment>
}`

/** Reeds and cattails: one clump, a metre or so tall, standing on y = 0. */
function reedClump() {
  const rand = seeded(9)
  const parts: THREE.BufferGeometry[] = []
  const c = new THREE.Color()
  const paint = (g: THREE.BufferGeometry, from: string, to: string, tall: number) => {
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    const [a, b] = [new THREE.Color(from), new THREE.Color(to)]
    for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, Math.min(1, Math.max(0, p.getY(i) / tall))).toArray(col, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    parts.push(g)
  }
  for (let i = 0; i < 13; i++) {
    const tall = 0.55 + rand() * 0.5
    const g = new THREE.PlaneGeometry(0.03, tall, 1, 6).translate(0, tall / 2, 0)
    const p = g.attributes.position
    const lean = 0.1 + rand() * 0.28
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / tall
      p.setX(k, p.getX(k) * (1 - t * t * 0.94))
      p.setZ(k, lean * t * t)
    }
    g.rotateY(rand() * 6.28).translate((rand() - 0.5) * 0.2, 0, (rand() - 0.5) * 0.2)
    g.computeVertexNormals()
    paint(g, '#3c6b2c', '#8fb450', tall)
  }
  for (let i = 0; i < 3; i++) {
    const tall = 0.85 + rand() * 0.35
    const [x, z, tilt] = [(rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.16]
    const place = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0).rotateZ(tilt).translate(x, 0, z)
    paint(place(new THREE.CylinderGeometry(0.006, 0.009, tall, 5), tall / 2), '#4f7a35', '#8a9a4c', tall)
    paint(place(new THREE.CapsuleGeometry(0.02, 0.13, 3, 8), tall - 0.05), '#6b4226', '#7d5030', tall)
  }
  const flat = parts.map(g => (g.index ? g.toNonIndexed() : g))
  const all = mergeGeometries(flat)!
  parts.forEach(g => g.dispose())
  return all
}

/** A lotus: rings of pointed petals round a small heart, about 20 cm across. */
function lotus() {
  const parts: THREE.BufferGeometry[] = []
  const [root, tip, c] = [new THREE.Color('#fff2f6'), new THREE.Color('#f08cb8'), new THREE.Color()]
  ;[[8, 0.16, 1.15], [8, 0.145, 0.75], [6, 0.115, 0.4]].forEach(([n, long, open], ring) => {
    for (let i = 0; i < n; i++) {
      const g = new THREE.PlaneGeometry(1, long, 4, 5).translate(0, long / 2, 0)
      const p = g.attributes.position
      const col = new Float32Array(p.count * 3)
      for (let k = 0; k < p.count; k++) {
        const t = p.getY(k) / long
        const x = p.getX(k) * 0.075 * Math.sin(Math.PI * Math.min(0.96, t * 0.82 + 0.14))
        p.setXYZ(k, x, p.getY(k), x * x * 9 - Math.sin(t * Math.PI) * 0.02)
        c.copy(root).lerp(tip, t * t).toArray(col, k * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      g.rotateX(open).rotateY(((i + ring * 0.5) / n) * Math.PI * 2).translate(0, 0.02, 0)
      g.computeVertexNormals()
      parts.push(g)
    }
  })
  const heart = new THREE.SphereGeometry(0.022, 8, 6).translate(0, 0.045, 0)
  heart.setAttribute('color', new THREE.BufferAttribute(new Float32Array(heart.attributes.position.count * 3).map((_, i) => [0.95, 0.66, 0.1][i % 3]), 3))
  parts.push(heart)
  const all = mergeGeometries(parts)!
  parts.forEach(g => g.dispose())
  return all
}

/** A pond that mirrors the sky, with reeds on its far bank and lotus on the water. */
export function Pond({ x, z, r, level, land, sky }: { x: number; z: number; r: number; level: number; land: (x: number, z: number) => number; sky: Sky }) {
  const made = useMemo(() => {
    const water = new THREE.RingGeometry(0.01, r, 56, 22).rotateX(-Math.PI / 2)
    const p = water.attributes.position
    const depth = new Float32Array(p.count)
    for (let i = 0; i < p.count; i++) depth[i] = level - land(x + p.getX(i), z + p.getZ(i))
    water.setAttribute('depth', new THREE.BufferAttribute(depth, 1))
    const material = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT, transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, night: { value: 0 }, flow: { value: 0 }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
    })
    const leafy = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 })
    const pad = new THREE.CircleGeometry(0.2, 26, 0.2, Math.PI * 2 - 0.42).rotateX(-Math.PI / 2)
    const green = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 })

    const rand = seeded(31)
    const o = new THREE.Object3D()
    const at: THREE.Matrix4[] = []
    // reeds stand in the shallows, thickest at the back so the water stays open to the path
    for (let i = 0; i < 400 && at.length < 22; i++) {
      const a = rand() * Math.PI * 2
      if (Math.cos(a - 0.9) < rand() * 1.1 - 0.05) continue
      for (let q = r; q > r * 0.4; q -= 0.05) {
        const [px, pz] = [Math.cos(a) * q, -Math.sin(a) * q]
        const y = land(x + px, z + pz)
        if (y > level - 0.05 - rand() * 0.06) continue
        o.position.set(px, y - level, pz)
        o.rotation.set(0, rand() * 6.28, 0)
        o.scale.setScalar(0.75 + rand() * 0.5)
        o.updateMatrix()
        at.push(o.matrix.clone())
        break
      }
    }
    const reeds = new THREE.InstancedMesh(reedClump(), leafy, at.length)
    at.forEach((m, i) => reeds.setMatrixAt(i, m))

    // pads lie together in two drifts, some with a lotus open beside them
    const spots = [[-0.9, -1.1, 1.1], [-0.5, -1.35, 0.8], [-1.25, -0.75, 0.75], [-0.62, -0.82, 0.62], [1.35, 0.35, 1], [1.62, -0.05, 0.75], [1.08, 0.72, 0.68], [0.35, -1.6, 0.85]]
    const pads = new THREE.InstancedMesh(pad, green, spots.length)
    const c = new THREE.Color()
    spots.forEach(([px, pz, s], i) => {
      o.position.set(px, 0.012, pz)
      o.rotation.set(0, i * 2.1, 0)
      o.scale.setScalar(s)
      o.updateMatrix()
      pads.setMatrixAt(i, o.matrix)
      pads.setColorAt(i, c.set(['#4f8a3c', '#639a43', '#47803d'][i % 3]))
    })
    const blooms = new THREE.InstancedMesh(lotus(), leafy, 3)
    ;[[-0.72, -1.08, 1.5], [1.4, 0.12, 1.35], [0.4, -1.42, 1.1]].forEach(([px, pz, s], i) => {
      o.position.set(px, 0.01, pz)
      o.rotation.set(0, i, 0)
      o.scale.setScalar(s)
      o.updateMatrix()
      blooms.setMatrixAt(i, o.matrix)
    })
    return { water, material, leafy, green, pad, reeds, pads, blooms }
  }, [x, z, r, level, land])
  useEffect(() => () => {
    made.reeds.geometry.dispose()
    made.blooms.geometry.dispose()
    ;[made.water, made.pad, made.material, made.leafy, made.green, made.reeds, made.pads, made.blooms].forEach(t => t.dispose())
  }, [made])
  const surface = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!surface.current) return
    const u = (surface.current.material as THREE.ShaderMaterial).uniforms
    u.time.value = clock.elapsedTime
    u.night.value = sky.night
    u.top.value.copy(sky.top)
    u.low.value.copy(sky.low)
  })
  return (
    <group position={[x, level, z]}>
      <mesh ref={surface} geometry={made.water} material={made.material} />
      <primitive object={made.reeds} /><primitive object={made.pads} /><primitive object={made.blooms} />
    </group>
  )
}

/** Running water along the way. `mid` and `level`: where its middle is and how high it stands, `d` metres along. */
export function Stream({ from, to, half, mid, level, land, sky }: { from: number; to: number; half: number; mid: (d: number) => number; level: (d: number) => number; land: (x: number, z: number) => number; sky: Sky }) {
  const made = useMemo(() => {
    const rows = Math.round((to - from) / 0.5), cols = 14
    const g = new THREE.PlaneGeometry(1, 1, cols, rows)
    const p = g.attributes.position
    const depth = new Float32Array(p.count)
    for (let i = 0; i < p.count; i++) {
      const d = from + (0.5 + p.getY(i)) * (to - from)
      const [x, y] = [mid(d) + p.getX(i) * 2 * half, level(d)]
      p.setXYZ(i, x, y, -d)
      depth[i] = y - land(x, -d)
    }
    g.setAttribute('depth', new THREE.BufferAttribute(depth, 1))
    const material = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { time: { value: 0 }, night: { value: 0 }, flow: { value: 0.9 }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
    })
    return { g, material }
  }, [from, to, half, mid, level, land])
  useEffect(() => () => { made.g.dispose(); made.material.dispose() }, [made])
  useFrame(({ clock }) => {
    const u = made.material.uniforms
    u.time.value = clock.elapsedTime
    u.night.value = sky.night
    u.top.value.copy(sky.top)
    u.low.value.copy(sky.low)
  })
  return <mesh geometry={made.g} material={made.material} frustumCulled={false} />
}

/** Mist lying between the trees and along the hills, drifting slowly. */
export function Mist({ sky }: { sky: Sky }) {
  const g = useRef<THREE.Group>(null)
  const made = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512; c.height = 128
    const ctx = c.getContext('2d')!
    const rand = seeded(8)
    for (let i = 0; i < 90; i++) {
      const [x, y, r] = [70 + rand() * 372, 64 + (rand() - 0.5) * 46, 24 + rand() * 40]
      const q = ctx.createRadialGradient(x, y, 0, x, y, r)
      q.addColorStop(0, 'rgba(255,255,255,0.13)'); q.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = q
      ctx.fillRect(0, 0, 512, 128)
    }
    // nothing left at the edges, so the sheet itself never shows
    ctx.globalCompositeOperation = 'destination-in'
    const e = ctx.createLinearGradient(0, 0, 0, 128)
    e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.35, '#000'); e.addColorStop(0.65, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = e; ctx.fillRect(0, 0, 512, 128)
    const map = new THREE.CanvasTexture(c)
    return { map, material: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }) }
  }, [])
  useEffect(() => () => { made.map.dispose(); made.material.dispose() }, [made])
  useFrame(({ camera, clock }) => {
    if (!g.current) return
    g.current.position.set(camera.position.x * 0.9, camera.position.y, camera.position.z)
    const away = smoothstep(-camera.position.z, 5, 14) // the high ones stay off my name at the start
    made.material.opacity = 0.8 * (1 - sky.night * 0.75)
    made.material.color.set('#ffffff').lerp(sky.low, 0.45)
    g.current.children.forEach((c, i) => { c.visible = c.position.y < 2 || away > 0.99; c.position.x = ((((i * 31 + clock.elapsedTime * (0.35 + (i % 3) * 0.12)) % 130) + 130) % 130) - 65 })
  })
  return (
    <group ref={g}>
      {[[1.5, 26, 34, 5], [5, 44, 60, 9], [2.5, 34, 46, 6], [10, 72, 90, 14], [4, 52, 70, 9], [14, 86, 100, 15], [7, 62, 80, 11]].map(([y, z, w, h], i) => (
        <mesh key={i} position={[0, y, -z]} scale={[w, h, 1]} material={made.material} renderOrder={1}><planeGeometry /></mesh>
      ))}
    </group>
  )
}

/** A heap of fair-weather cloud: many soft puffs, bright on top and grey-blue beneath. */
function cloudTexture(seed: number) {
  const [W, H] = [512, 256]
  const rand = seeded(seed)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const puff = (x: number, y: number, r: number, rgb: string, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(${rgb},${a})`)
    g.addColorStop(0.55, `rgba(${rgb},${a * 0.55})`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const base = H * 0.74
  // a few domes give the outline; small puffs along them give it its curls
  const domes = Array.from({ length: 6 }, (_, i) => {
    const t = (i + 0.5) / 6
    const r = (0.42 + 0.58 * Math.sin(t * Math.PI)) * (52 + rand() * 28)
    return { x: W * (0.17 + t * 0.66), y: base - r * 0.55, r }
  })
  for (const d of domes) puff(d.x, d.y, d.r * 1.05, '232,238,246', 0.9)
  for (let i = 0; i < 260; i++) {
    const d = domes[Math.floor(rand() * domes.length)]
    const a = Math.PI * (1 + rand())
    const q = d.r * (0.35 + rand() * 0.55)
    const [x, y] = [d.x + Math.cos(a) * q * 1.15, d.y + Math.sin(a) * q * 0.9 + rand() * 16]
    const up = smoothstep(base - y, 0, 110)
    const v = Math.round(222 + up * 33)
    puff(x, y, 9 + rand() * 22, `${v},${Math.min(255, v + 3)},${Math.min(255, v + 9)}`, 0.42)
  }
  // flat, shaded underside
  ctx.globalCompositeOperation = 'source-atop'
  const shade = ctx.createLinearGradient(0, base - 70, 0, base + 24)
  shade.addColorStop(0, 'rgba(150,170,196,0)')
  shade.addColorStop(1, 'rgba(176,188,206,0.34)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'destination-out'
  const cut = ctx.createLinearGradient(0, base - 34, 0, base + 26)
  cut.addColorStop(0, 'rgba(0,0,0,0)')
  cut.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.fillStyle = cut
  ctx.fillRect(0, 0, W, H)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function Clouds({ sky }: { sky: Sky }) {
  const g = useRef<THREE.Group>(null)
  const mats = useMemo(() => [3, 14, 27].map(s => new THREE.MeshBasicMaterial({ map: cloudTexture(s), transparent: true, depthWrite: false, fog: false, opacity: 0 })), [])
  useEffect(() => () => mats.forEach(m => { m.map?.dispose(); m.dispose() }), [mats])
  useFrame(({ camera, clock }) => {
    if (!g.current) return
    // they roll in once we set off, so they never cover the name
    const show = smoothstep(-camera.position.z, 5, 12) * (1 - sky.night) * 0.95
    g.current.visible = show > 0
    g.current.position.set(camera.position.x * 0.9, camera.position.y, camera.position.z)
    g.current.children.forEach((c, i) => {
      const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial
      m.opacity = show
      m.color.set('#ffffff').lerp(sky.low, 0.35) // warm in the evening
      c.position.x = ((((i * 27 + clock.elapsedTime * (0.25 + (i % 5) * 0.05)) % 150) + 150) % 150) - 75
    })
  })
  return (
    <group ref={g}>
      {[[13, 66, 15], [21, 80, 26], [11, 74, 13], [25, 88, 30], [16, 76, 19], [29, 84, 22]].map(([y, z, w], i) => (
        <mesh key={i} position={[0, y, -z]} scale={[i % 2 ? -w : w, w / 2, 1]} material={mats[i % 3]} renderOrder={-3}>
          <planeGeometry />
        </mesh>
      ))}
    </group>
  )
}
