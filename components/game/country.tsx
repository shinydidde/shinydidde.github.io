'use client'

// What only one country has: the wide Godavari with its palms and boats, and ice in the mountains.

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Town, type Yard } from '../three/city'
import { seeded } from '../three/creatures'
import type { Sky } from '../three/nature'
import { palm } from './arabia'
import { BACK, FRONT, Many, landAt, useSmall, type Spot } from './parts'
import { Boat } from './shelves'
import type { Stage } from './stages'

const LEVEL = -0.45
/** Deep, slow water: blue-green to look into, the sky lying on it further off, the sun in its ripples. */
export const river = (sky: Sky) => new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 }, top: { value: sky.top }, low: { value: sky.low } },
  vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    uniform float time; uniform vec3 top, low; varying vec3 vW;
    float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
    float wave(vec2 p) { return n(p * vec2(0.55, 1.5) + vec2(time * 0.35, time * 0.12)) * 0.6 + n(p * vec2(1.5, 3.7) - vec2(time * 0.5, -time * 0.2)) * 0.28 + n(p * vec2(4.0, 9.0) + time * 0.6) * 0.12; }
    void main() {
      vec2 p = vW.xz; float a = wave(p); vec2 s = vec2(a - wave(p + vec2(0.07, 0.0)), a - wave(p + vec2(0.0, 0.07))) * 5.0;
      float far = length(cameraPosition - vW); s *= 1.0 / (1.0 + far * far * 0.0035); // further off the ripples melt together
      a = mix(a, 0.5, smoothstep(12.0, 45.0, far));
      vec3 N = normalize(vec3(s.x, 1.0, s.y)); vec3 V = normalize(cameraPosition - vW);
      float f = 0.06 + 0.94 * pow(1.0 - max(dot(N, V), 0.0), 3.6);
      vec3 deep = mix(vec3(0.012, 0.12, 0.17), vec3(0.03, 0.25, 0.28), a);
      vec3 c = mix(deep, mix(low, top, clamp(reflect(-V, N).y * 1.7, 0.0, 1.0)), f);
      c += vec3(1.0, 0.9, 0.7) * pow(max(dot(reflect(-V, N), normalize(vec3(0.35, 0.55, -0.75))), 0.0), 90.0) * 0.7;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
})
/** One sheet of water round everything, with boats going by. */
export function Water({ stage, sky }: { stage: Stage; sky: Sky }) {
  const boats = useRef<(THREE.Group | null)[]>([])
  const list = useMemo(() => { const r = seeded(5); return Array.from({ length: 9 }, (_, i) => ({ x: r() * (stage.end + 60), z: -13 - r() * 17, v: (i % 2 ? 1 : -1) * (0.5 + r() * 0.5), sail: i % 3 !== 1, c: ['#b8453a', '#2a7f86', '#e0a63a', '#5a5fb0'][i % 4] })) }, [stage])
  const water = useMemo(() => river(sky), [sky])
  useEffect(() => () => water.dispose(), [water])
  useFrame(({ clock }) => { water.uniforms.time.value = clock.elapsedTime; list.forEach((b, i) => {
    const wide = stage.end + 70
    boats.current[i]?.position.set((((b.x + clock.elapsedTime * b.v) % wide) + wide) % wide - 30, LEVEL + 0.32 + Math.sin(clock.elapsedTime * 1.3 + i) * 0.04, b.z)
  }) })
  return (
    <>
      <mesh material={water} position={[stage.end / 2, LEVEL, -14]} rotation-x={-Math.PI / 2}><planeGeometry args={[stage.end + 130, 58]} /></mesh>
      {list.map((b, i) => (
        <group key={i} ref={g => { boats.current[i] = g }} scale={[b.v < 0 ? -1.2 : 1.2, 1.2, 1.2]}>
          <Boat w={3.2} color={b.c} />
          {b.sail && <>
            <mesh position={[1.7, 1.7, 0]}><cylinderGeometry args={[0.04, 0.06, 3.5, 8]} /><meshStandardMaterial color="#7a5a40" /></mesh>
            <mesh position={[1.62, 0.7, 0]} geometry={SAIL}><meshStandardMaterial color={i % 2 ? '#f7ead0' : '#f0c9a0'} side={THREE.DoubleSide} roughness={0.9} /></mesh>
          </>}
        </group>
      ))}
    </>
  )
}
const SAIL = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 10, 10)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const [u, v] = [p.getX(i) + 0.5, p.getY(i) + 0.5]; p.setXYZ(i, -u * 1.9 * (1 - v * 0.75), v * 2.6 + u * 0.15, 0.4 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)) }
  g.computeVertexNormals()
  return g
})()

export function Palms({ stage, sky }: { stage: Stage; sky: Sky }) {
  const small = useSmall()
  const build = useCallback((yard: (x: number) => Yard) => {
    const rand = seeded(29)
    for (let x = -18; x < stage.end + 26; x += 2.2 + rand() * (small ? 5 : 3)) {
      const land = landAt(stage, x)
      if (!land || x < land.x + 0.8 || x > land.x + land.w - 0.8 || Math.abs(x - stage.end - 3) < 3.4) continue
      palm(yard(x).stand(x, land.y - 0.15, BACK + 0.35 - rand() * 2, rand() * 6), rand, 4 + rand() * 2.8)
    }
    for (let i = 0; i < (small ? 22 : 46); i++) { const x = -30 + rand() * (stage.end + 70); palm(yard(x).stand(x, 0.3, -39 - rand() * 9, rand() * 6), rand, 5.5 + rand() * 3.5) } // on the other bank
  }, [stage, small])
  return <Town build={build} sky={sky} dusk={0} />
}

/** Ice on the way, scratched and shining, and icicles along the edge. */
export function Ice({ stage }: { stage: Stage }) {
  const small = useSmall()
  const made = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024; c.height = 256
    const x = c.getContext('2d')!
    const r = seeded(3)
    x.fillStyle = '#a6d6ee'; x.fillRect(0, 0, 1024, 256)
    for (let i = 0; i < 60; i++) { const [a, b, q] = [r() * 1024, r() * 256, 30 + r() * 90]; const g = x.createRadialGradient(a, b, 0, a, b, q); g.addColorStop(0, i % 2 ? 'rgba(236,249,255,0.5)' : 'rgba(96,170,214,0.4)'); g.addColorStop(1, 'rgba(200,230,245,0)'); x.fillStyle = g; x.fillRect(a - q, b - q, q * 2, q * 2) }
    for (let i = 0; i < 46; i++) { // cracks and the marks of skates
      let [a, b] = [r() * 1024, r() * 256]
      x.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; x.lineWidth = 0.8 + r() * 1.6
      x.beginPath(); x.moveTo(a, b)
      const way = r() * 6.28
      for (let k = 0; k < 6; k++) { a += Math.cos(way + (r() - 0.5) * 1.3) * 34; b += Math.sin(way + (r() - 0.5) * 1.3) * 14; x.lineTo(a, b) }
      x.stroke()
    }
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = THREE.RepeatWrapping
    map.anisotropy = 8
    const sheets = stage.solids.filter(s => s.kind === 'land' && s.ice).map(s => {
      const g = new THREE.PlaneGeometry(s.w, 2, Math.round(s.w * 3), 6).rotateX(-Math.PI / 2).translate(s.x + s.w / 2, s.y + 0.014, -0.1)
      const { position: p, uv } = g.attributes
      for (let i = 0; i < p.count; i++) { uv.setX(i, p.getX(i) / 8); const k = p.getZ(i) + 0.1; p.setZ(i, k * (0.86 + 0.13 * Math.sin(p.getX(i) * 1.7) + 0.08 * Math.sin(p.getX(i) * 4.3)) - 0.1) }
      return g
    })
    const spikes: Spot[] = []
    for (const s of stage.solids) if (s.kind === 'land') for (let i = 0; i < s.w * (small ? 3 : 6); i++) { const k = 0.12 + r() ** 2 * 0.6; spikes.push({ x: s.x + 0.1 + r() * (s.w - 0.2), y: s.y - 0.3 - r() * 0.12, z: FRONT + 0.04, s: k, c: '#e4f4fd' }) }
    return { map, sheets, spikes, spike: new THREE.ConeGeometry(0.12, 1, 7).rotateX(Math.PI).translate(0, -0.45, 0), m: new THREE.MeshPhysicalMaterial({ map, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 }), icy: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.85, emissive: '#7fb8dc', emissiveIntensity: 0.25 }) }
  }, [stage, small])
  useEffect(() => () => { [made.map, ...made.sheets, made.spike, made.m, made.icy].forEach(x => x.dispose()) }, [made])
  return <>{made.sheets.map((g, i) => <mesh key={i} geometry={g} material={made.m} receiveShadow />)}<Many geo={made.spike} mat={made.icy} spots={made.spikes} /></>
}
