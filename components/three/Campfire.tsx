// The fire at the camp: flames, embers, charred logs, river stones, sparks and a little smoke.
// Flames, sparks and smoke are sheets that turn to the camera and are drawn in shaders.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { barkTexture } from './flora'
import { seeded } from './creatures'

const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.9375; }
`

/** Sheets that stay upright and turn to the camera. `at` is the middle of the foot, `size` width and height. */
const SHEET = /* glsl */ `
attribute vec3 at; attribute vec2 size; attribute float seed;
varying vec2 vUv; varying float vSeed;
void main() {
  vUv = uv; vSeed = seed;
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec4 w = modelMatrix * vec4(at, 1.0);
  w.xyz += right * position.x * size.x + vec3(0, 1, 0) * (position.y + 0.5) * size.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const FLAME = /* glsl */ `
uniform float time; varying vec2 vUv; varying float vSeed;
${NOISE}
void main() {
  float y = vUv.y, x = (vUv.x - 0.5) * 2.0, t = time + vSeed * 7.3;
  // the whole flame sways, more towards its tip, and breaks up into tongues
  x += (fbm(vec2(vSeed * 9.0 + x * 0.5, y * 1.3 - t * 1.25)) - 0.5) * 1.25 * y;
  float lick = fbm(vec2(x * 2.6 + vSeed * 31.0, y * 1.7 - t * 2.1));
  float width = 0.6 * pow(max(1.0 - y, 0.0), 0.8) * (0.55 + 0.45 * smoothstep(0.0, 0.22, y)) + 0.02;
  float heat = 1.0 - abs(x) / width - y * 0.25 + (lick - 0.52) * (1.2 + 2.6 * y);
  heat *= smoothstep(1.0, 0.72, y);
  float a = smoothstep(0.0, 0.34, heat);
  vec3 c = mix(vec3(0.78, 0.13, 0.03), vec3(1.0, 0.42, 0.06), smoothstep(0.05, 0.4, heat));
  c = mix(c, vec3(1.0, 0.74, 0.22), smoothstep(0.32, 0.75, heat));
  c = mix(c, vec3(1.0, 0.95, 0.72), smoothstep(0.7, 1.15, heat));
  a *= smoothstep(0.0, 0.1, y);
  // light rather than paint: thin where it is red, nearly solid at the core
  gl_FragColor = vec4(c * a, a * mix(0.55, 0.95, smoothstep(0.1, 0.6, heat)));
}`

const SMOKE = /* glsl */ `
uniform float time; varying vec2 vUv; varying float vSeed;
${NOISE}
void main() {
  float y = vUv.y, x = (vUv.x - 0.5) * 2.0;
  x += (fbm(vec2(3.0, y * 1.6 - time * 0.22)) - 0.5) * 1.3 * y;
  float n = fbm(vec2(x * 1.7, y * 2.6 - time * 0.42));
  float a = smoothstep(0.18 + 0.6 * y, 0.0, abs(x)) * smoothstep(0.3, 0.8, n) * smoothstep(0.0, 0.25, y) * smoothstep(1.0, 0.35, y) * 0.24;
  gl_FragColor = vec4(vec3(0.62, 0.58, 0.6) * a, a);
}`

const SPARK = /* glsl */ `
uniform float time; uniform float px; attribute float seed; varying float vGlow;
void main() {
  float life = fract(time * (0.28 + 0.3 * fract(seed * 7.7)) + seed);
  float turn = seed * 40.0 + time * (1.0 + fract(seed * 3.1));
  vec3 p = vec3(cos(seed * 91.0) * 0.22, 0.35, sin(seed * 57.0) * 0.22);
  p += vec3(sin(turn) * 0.42 * life + (fract(seed * 13.7) - 0.5) * 1.1 * life, 2.7 * pow(life, 0.8), cos(turn * 0.8) * 0.35 * life);
  vGlow = smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.55, 1.0, life)) * (0.65 + 0.35 * sin(time * 17.0 + seed * 60.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = px * (0.022 + 0.022 * fract(seed * 5.3)) / -mv.z;
}`
const SPARK_COLOUR = /* glsl */ `
varying float vGlow;
void main() {
  float a = smoothstep(0.5, 0.08, length(gl_PointCoord - 0.5)) * vGlow;
  gl_FragColor = vec4(mix(vec3(1.0, 0.36, 0.06), vec3(1.0, 0.85, 0.45), vGlow) * a, a * 0.8);
}`

const EMBERS = /* glsl */ `
uniform float time; varying vec2 vAt;
${NOISE}
void main() {
  float r = length(vAt) / 0.6;
  float lump = noise(vAt * 17.0) * 0.65 + noise(vAt * 39.0) * 0.35;
  float crack = smoothstep(0.62, 0.3, lump);
  float breath = 0.55 + 0.45 * noise(vAt * 4.0 + time * vec2(0.5, 0.7));
  float hot = crack * breath * smoothstep(1.0, 0.25, r) * 1.35;
  vec3 c = mix(vec3(0.11, 0.09, 0.09), vec3(0.36, 0.33, 0.32), smoothstep(0.45, 0.95, r) * lump); // coal, then ash
  c += vec3(1.0, 0.26, 0.04) * hot + vec3(0.5, 0.42, 0.14) * smoothstep(0.7, 1.2, hot);
  gl_FragColor = vec4(c, 1.0);
}`

/** Upright sheets in one geometry: [x, y, z, width, height] each. */
function sheets(list: number[][]) {
  const g = new THREE.InstancedBufferGeometry()
  const plane = new THREE.PlaneGeometry(1, 1)
  g.index = plane.index
  g.setAttribute('position', plane.attributes.position)
  g.setAttribute('uv', plane.attributes.uv)
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(s => s.slice(0, 3))), 3))
  g.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(s => s.slice(3))), 2))
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(list.map((_, i) => 0.13 + i * 0.37)), 1))
  g.instanceCount = list.length
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 3)
  return g
}

/** A split log: knobbly, dark and burnt towards `burnt` (its inner end). */
function log(length: number, r: number, seed: number) {
  const g = new THREE.CylinderGeometry(r * 0.88, r, length, 14, 12)
  const rand = seeded(seed)
  const [a, b] = [rand() * 6, rand() * 6]
  const p = g.attributes.position
  const colour = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const w = Math.atan2(z, x)
    const k = 1 + 0.07 * Math.sin(w * 3 + a + y * 5) + 0.05 * Math.sin(w * 5 + b - y * 9)
    p.setXYZ(i, x * k + 0.018 * Math.sin(y * 4 + a), y, z * k + 0.018 * Math.sin(y * 5 + b))
    const char = THREE.MathUtils.smoothstep(y / length + 0.06 * Math.sin(w * 2 + a), -0.28, 0.12)
    const end = Math.abs(y) > length * 0.499 && Math.hypot(x, z) < r * 0.5 ? 1.5 : 1 // the cut face is paler
    colour.set([THREE.MathUtils.lerp(0.95 * end, 0.1, char), THREE.MathUtils.lerp(0.74 * end, 0.085, char), THREE.MathUtils.lerp(0.58 * end, 0.08, char)], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3))
  g.computeVertexNormals()
  return g
}

/** A stone worn round by a river. */
export function stone(seed: number) {
  const g = new THREE.SphereGeometry(1, 18, 12)
  const rand = seeded(seed)
  const waves = Array.from({ length: 4 }, () => [rand() * 3 - 1.5, rand() * 3 - 1.5, rand() * 3 - 1.5, rand() * 6])
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const k = 1 + waves.reduce((s, [a, b, c, d]) => s + Math.sin(x * a + y * b + z * c + d) * 0.09, 0)
    p.setXYZ(i, x * k, y * k, z * k)
  }
  g.computeVertexNormals()
  return g
}

const GREYS = ['#8d8a88', '#a39c94', '#77777c', '#968b80', '#b0aaa3']

export function Campfire({ calm }: { calm: boolean }) {
  const light = useRef<THREE.PointLight>(null)
  const made = useMemo(() => {
    const time = { value: 0 }
    const px = { value: 900 }
    // drawn as light over a see-through canvas, so colours come multiplied already
    const glow = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const
    const rand = seeded(12)
    const sparks = new THREE.BufferGeometry()
    sparks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(42 * 3), 3))
    sparks.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: 42 }, () => rand()), 1))
    sparks.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 3)
    const bark = barkTexture()
    return {
      time, px,
      flames: sheets([[0, 0.06, -0.16, 1.05, 1.35], [-0.2, 0.05, -0.02, 0.72, 1], [0.21, 0.05, 0.02, 0.7, 0.92], [0.02, 0.05, 0.16, 0.8, 1.08], [-0.1, 0.04, 0.3, 0.42, 0.5], [0.2, 0.04, 0.28, 0.36, 0.42]]),
      flame: new THREE.ShaderMaterial({ vertexShader: SHEET, fragmentShader: FLAME, uniforms: { time }, ...glow }),
      smokes: sheets([[0, 0.9, -0.1, 1.5, 2.7]]),
      smoke: new THREE.ShaderMaterial({ vertexShader: SHEET, fragmentShader: SMOKE, uniforms: { time }, ...glow }),
      sparks,
      spark: new THREE.ShaderMaterial({ vertexShader: SPARK, fragmentShader: SPARK_COLOUR, uniforms: { time, px }, ...glow }),
      bed: new THREE.SphereGeometry(0.6, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.17, 1),
      embers: new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: EMBERS, uniforms: { time } }),
      logs: [0, 1, 2, 3, 4].map(i => log(0.92 - (i % 2) * 0.12, 0.075 + (i % 3) * 0.012, 40 + i)),
      wood: new THREE.MeshStandardMaterial({ map: bark, vertexColors: true, roughness: 0.95 }),
      stones: Array.from({ length: 5 }, (_, i) => stone(70 + i)),
      rocks: GREYS.map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })),
      ring: Array.from({ length: 12 }, (_, i) => {
        const w = (i / 12) * Math.PI * 2 + rand() * 0.16
        const s = 0.115 + rand() * 0.05
        return { at: [Math.cos(w) * (0.76 + rand() * 0.07), 0.05, Math.sin(w) * (0.76 + rand() * 0.07)] as const, turn: rand() * 6, size: [s * 1.2, s * 0.8, s] as const, i }
      }),
    }
  }, [])
  useEffect(() => () => Object.values(made).flat().forEach(x => { if (x instanceof THREE.BufferGeometry || x instanceof THREE.Material) x.dispose() }), [made])

  useFrame(({ clock, camera, gl }) => {
    const t = clock.elapsedTime * (calm ? 0.3 : 1)
    made.time.value = t
    made.px.value = gl.domElement.height / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360))
    if (light.current) {
      // never quite the same twice: slow swells with quick dips
      const f = Math.sin(t * 2.3) * 0.35 + Math.sin(t * 5.9 + 1) * 0.3 + Math.sin(t * 13.7) * 0.2 + Math.sin(t * 27.1 + 2) * 0.15
      light.current.intensity = 34 + f * 7
      light.current.position.set(Math.sin(t * 3.1) * 0.08, 1.05 + f * 0.06, Math.cos(t * 2.7) * 0.08)
    }
  })

  return (
    <group>
      <mesh geometry={made.bed} material={made.embers} />
      {/* leaning in on each other, burnt ends in the middle */}
      {made.logs.map((g, i) => {
        const w = i * 1.257 + 0.5
        return (
          <group key={i} rotation={[0, -w, 0]}>
            <mesh geometry={g} material={made.wood} position={[0.34, 0.2, 0]} rotation={[0, i, 1.12 + (i % 2) * 0.12]} />
          </group>
        )
      })}
      {made.ring.map(({ at, turn, size, i }) => <mesh key={i} geometry={made.stones[i % 5]} material={made.rocks[(i * 2) % 5]} position={at} rotation={[0, turn, 0]} scale={size} />)}
      <mesh geometry={made.smokes} material={made.smoke} userData={{ noShadow: true }} renderOrder={1} />
      <mesh geometry={made.flames} material={made.flame} userData={{ noShadow: true }} renderOrder={2} />
      <points geometry={made.sparks} material={made.spark} renderOrder={3} />
      <pointLight ref={light} position={[0, 1.05, 0]} color="#ff9a4a" distance={16} decay={1.7} />
    </group>
  )
}
