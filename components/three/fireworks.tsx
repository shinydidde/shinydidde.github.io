'use client'

// Fireworks as they look in the sky: a rocket climbs, the shell bursts white-hot, and hundreds of
// fine burning streaks shoot out, slow down in the air, droop, flicker and go out, leaving smoke.

import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { trail } from './trail'

const { smoothstep } = THREE.MathUtils
const RISE = 1.25 // seconds the rocket climbs
const JOINTS = 14 // along each streak

const VERTEX = `
  attribute vec4 ray;   // direction, speed
  attribute vec4 own;   // place along the tail, side, chance, 1 = the rocket
  uniform float t, life, reach, tail, fall, px; uniform vec2 screen;
  varying vec2 vAt; varying float vWhen, vChance, vLeft, vRocket;
  vec3 at(float s) {
    if (own.w > 0.5) { float k = clamp(-s / ${RISE.toFixed(2)}, 0.0, 1.0); return vec3(sin(s * 9.0) * 0.12 + k * 1.6, -24.0 * pow(k, 1.8), 0.0); }
    s = max(s, 0.0);
    float slow = (1.0 - exp(-2.3 * s)) / 2.3; // the air brakes them hard
    return ray.xyz * ray.w * reach * 2.3 * slow - vec3(-0.35 * s, fall * (s - slow), 0.0);
  }
  void main() {
    float rocket = own.w;
    float len = rocket > 0.5 ? 0.3 : tail * (0.75 + 0.5 * own.z);
    float s = t - own.x * len;
    vec4 a = projectionMatrix * modelViewMatrix * vec4(at(s), 1.0);
    vec4 b = projectionMatrix * modelViewMatrix * vec4(at(s - 0.03), 1.0);
    vec2 way = (a.xy / a.w - b.xy / b.w) * screen;
    way = length(way) > 0.0001 ? normalize(way) : vec2(0.0, 1.0);
    a.xy += vec2(-way.y, way.x) * own.y * px * mix(1.0, 0.45, own.x) / screen * 2.0 * a.w;
    float end = life * (0.62 + 0.38 * own.z);
    vAt = own.xy; vWhen = s; vChance = own.z; vRocket = rocket; vLeft = t / end;
    bool gone = rocket > 0.5 ? (t > 0.12 || t < -${RISE.toFixed(2)}) : (t < 0.0 || t > end);
    gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : a;
  }`
const FRAGMENT = `
  uniform float t, on, solid, glitter; uniform vec3 one, two;
  varying vec2 vAt; varying float vWhen, vChance, vLeft, vRocket;
  float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  void main() {
    float r = abs(vAt.y);
    float core = exp(-r * r * 26.0);
    float glow = exp(-r * 4.2) * (1.0 - r) * 0.42;
    float along = pow(1.0 - vAt.x, 1.7) * smoothstep(0.0, 0.03, vAt.x + 0.012);
    // the tail is burning dust, not a drawn line
    along *= mix(1.0, 0.45 + 0.9 * h(floor(vWhen * 150.0) + vChance * 91.0), smoothstep(0.05, 0.5, vAt.x));
    float fade = 1.0 - smoothstep(0.5, 1.0, vLeft);
    float blink = h(floor(t * 22.0 + vChance * 40.0) + vChance * 517.0);
    fade *= mix(1.0, blink * blink * 2.2, glitter * smoothstep(0.42, 0.7, vLeft));
    vec3 c = mix(one, two, smoothstep(0.3, 0.55, vLeft + (vChance - 0.5) * 0.08));
    c = mix(c, vec3(1.0, 0.42, 0.12), 0.55 * smoothstep(0.15, 0.9, vAt.x)); // cooling embers behind
    if (vRocket > 0.5) { c = vec3(1.0, 0.72, 0.38); fade = 0.75; }
    float hot = (1.0 - smoothstep(0.02, 0.24, vLeft)) * 0.85 + 0.45 * (1.0 - smoothstep(0.0, 0.12, vAt.x));
    // while they are still packed together each is dimmer, or the burst is one white blot
    float a = (core + glow) * along * fade * on * mix(mix(0.26, 1.0, smoothstep(0.05, 0.9, t)), 1.0, max(solid, vRocket));
    vec3 night = mix(c, vec3(1.0, 0.95, 0.86), clamp(hot, 0.0, 1.0) * core) * a * 1.55;
    float d = min(1.0, a * 1.5);
    gl_FragColor = vec4(mix(night, c * d, solid), mix(min(1.0, a * 0.55), d, solid));
    #include <colorspace_fragment>
  }`
const PUFF = `
  uniform float t, life, on, solid; uniform vec3 one; varying vec2 vUv;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
  void main() {
    if (t < 0.0) discard;
    vec2 p = vUv * 2.0 - 1.0; float r = length(p);
    float edge = smoothstep(1.0, 0.0, r);
    float flash = (exp(-r * 9.0) * 1.5 * exp(-t * 7.0) + edge * edge * 0.2 * exp(-t * 1.9)) * edge;
    vec2 q = p * 2.6 + vec2(-t * 0.16, t * 0.1);
    float cloud = n(q) * 0.55 + n(q * 2.3 + 4.0) * 0.3 + n(q * 5.1) * 0.15;
    float smoke = smoothstep(0.36, 0.78, cloud) * smoothstep(0.75, 0.1, r) * smoothstep(0.1, 0.9, t) * (1.0 - smoothstep(life * 0.5, life, t)) * 0.2;
    vec3 lit = mix(vec3(0.2, 0.21, 0.29), one, 0.55 * exp(-t * 1.1));
    gl_FragColor = vec4((mix(one, vec3(1.0, 0.95, 0.85), 0.5) * flash + lit * smoke) * on, (smoke + flash * 0.3) * on);
    #include <colorspace_fragment>
  }`

type Kind = { tail: number; life: number; fall: number; reach: number; glitter: number; colors: [string, string][] }
/** The shells: short round peonies, long-tailed chrysanthemums, golden willows that hang in the sky. */
const KINDS: Kind[] = [
  { tail: 0.3, life: 2.5, fall: 2.6, reach: 1, glitter: 0.3, colors: [['#ff2f4f', '#ff2f4f'], ['#2f7bff', '#9ccbff'], ['#b13cff', '#ff5fa8'], ['#18d878', '#d8ffb0'], ['#ff4d8d', '#ffd27a']] },
  { tail: 0.75, life: 3, fall: 2.6, reach: 1.1, glitter: 0.8, colors: [['#ffb648', '#ff3b3b'], ['#ffc566', '#49a4ff'], ['#ffd9a0', '#3fe08a'], ['#ffb04a', '#c65cff']] },
  { tail: 1.5, life: 4.4, fall: 4, reach: 1.08, glitter: 1, colors: [['#ffb545', '#ff9a2e'], ['#ffd08a', '#ffb545']] },
]
const DEEP = ['#d4104f', '#e08a00', '#0a74c4', '#7a2fe0', '#d63a12'] // these show on a pale sky

function shell(rays: number) {
  const [ray, own, index]: number[][] = [[], [], []]
  for (let i = 0; i <= rays; i++) {
    const rocket = i === rays
    // no two streaks alike: loosely round, a few slower ones filling the heart
    const y = 1 - (2 * (i + Math.random())) / rays
    const a = i * 2.39996 + (Math.random() - 0.5) * 0.5
    const flat = Math.sqrt(Math.max(0, 1 - y * y))
    const speed = i % 6 === 0 ? 0.35 + Math.random() * 0.4 : 0.86 + Math.random() * 0.2
    const chance = Math.random()
    for (let j = 0; j <= JOINTS; j++) for (const side of [-1, 1]) {
      ray.push(Math.cos(a) * flat, y, Math.sin(a) * flat, speed)
      own.push((j / JOINTS) ** 1.3, side, chance, rocket ? 1 : 0)
      if (j < JOINTS && side < 0) { const n = ray.length / 4 - 1; index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((ray.length / 4) * 3), 3))
  g.setAttribute('ray', new THREE.Float32BufferAttribute(ray, 4))
  g.setAttribute('own', new THREE.Float32BufferAttribute(own, 4))
  return g.setIndex(index)
}

/** Over the camp at night, or in daylight (`day`) over the trailhead, in deeper colours that show on a pale sky. */
export function Fireworks({ at, night, day = false }: { at: [number, number, number]; night: { current: number }; day?: boolean }) {
  const small = useThree(s => s.size.width < 768)
  const bursts = useMemo(() => {
    // light adds to the sky at night; `solid` colour covers it by day
    const look = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const
    const sheet = new THREE.PlaneGeometry(1, 1)
    return Array.from({ length: small ? 3 : 5 }, (_, k) => {
      const u = {
        t: { value: 99 }, life: { value: 1 }, reach: { value: 1 }, tail: { value: 0 }, fall: { value: 0 }, glitter: { value: 0 }, px: { value: 5 }, on: { value: 0 }, solid: { value: day ? 1 : 0 },
        screen: { value: new THREE.Vector2(1, 1) }, one: { value: new THREE.Color() }, two: { value: new THREE.Color() },
      }
      const group = new THREE.Group()
      const sparks = new THREE.Mesh(shell(small ? 130 : 260), new THREE.ShaderMaterial({ ...look, uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT }))
      const puff = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ ...look, uniforms: u, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PUFF }))
      sparks.renderOrder = -4; puff.renderOrder = -5
      sparks.frustumCulled = puff.frustumCulled = false
      if (!day) group.add(puff) // by day the smoke would only veil my name
      group.add(sparks)
      return { u, group, sparks, puff, k, wait: k * 0.95 }
    })
  }, [small, day])
  useEffect(() => () => bursts.forEach(b => { b.sparks.geometry.dispose(); b.puff.geometry.dispose(); b.sparks.material.dispose(); b.puff.material.dispose() }), [bursts])
  useFrame(({ size, viewport }, dt) => {
    const on = day ? 1 - smoothstep(trail.target, 5, 12) : smoothstep(night.current, 0.3, 0.9)
    for (const b of bursts) {
      const { u } = b
      b.group.visible = on > 0.01
      if (!b.group.visible) continue
      u.on.value = on
      u.screen.value.set(size.width, size.height).multiplyScalar(viewport.dpr)
      u.px.value = Math.max(3, size.height * 0.0046) * viewport.dpr
      if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) launch(b, day, small) }
      else { u.t.value += Math.min(dt, 0.1); if (u.t.value > u.life.value) { u.t.value = 99; b.wait = 0.2 + Math.random() * 1.6 } }
    }
  })
  return <group position={at}>{bursts.map(b => <primitive key={b.k} object={b.group} />)}</group>
}

type Burst = { u: Record<'t' | 'life' | 'reach' | 'tail' | 'fall' | 'glitter', { value: number }> & Record<'one' | 'two', { value: THREE.Color }>; group: THREE.Group; puff: THREE.Mesh; k: number }
function launch({ u, group, puff, k }: Burst, day: boolean, small: boolean) {
  const kind = KINDS[Math.random() < 0.42 ? 0 : Math.random() < 0.62 ? 1 : 2]
  const [one, two] = day ? [DEEP[Math.floor(Math.random() * 5)], DEEP[Math.floor(Math.random() * 5)]] : kind.colors[Math.floor(Math.random() * kind.colors.length)]
  const reach = kind.reach * (0.75 + Math.random() * 0.5) * (small ? 8 : 12.5)
  u.t.value = -RISE; u.life.value = kind.life; u.tail.value = kind.tail; u.fall.value = kind.fall; u.glitter.value = day ? 0 : kind.glitter; u.reach.value = reach
  u.one.value.set(one); u.two.value.set(two)
  puff.scale.setScalar(reach * 3.2)
  // far behind the trees, mostly to the left and right of the words
  const side = k % 2 ? 1 : -1
  group.position.set(side * (small ? 11 + Math.random() * 6 : day ? 40 + Math.random() * 16 : 38 + Math.random() * 20), 23 + Math.random() * 12, -72 - Math.random() * 14)
}
