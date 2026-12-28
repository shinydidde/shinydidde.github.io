// A piece of land hanging in the air, the green over its edge and the water falling off it.
// The game's islands and the fantasy world are made of these.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from './creatures'
import { natural } from './flora'

const { lerp, smoothstep } = THREE.MathUtils
const noise = (a: number, b: number) => Math.sin(a * 5 + b * 7) * 0.5 + Math.sin(a * 11 - b * 13 + 1) * 0.3 + Math.sin(a * 23 + b * 29 + 2) * 0.2

/** Rock hanging in the air under a lawn: `w` across. */
export function island(w: number, seed: number, earth: string, grass: string, deep = w * 0.44, mid = 0) {
  const rand = seeded(seed)
  const [k1, k2] = [rand() * 6, rand() * 6]
  const g = new THREE.CylinderGeometry(1, 0.03, 1, 72, 30, false)
  const p = g.attributes.position
  const uv = g.attributes.uv
  const col = new Float32Array(p.count * 3)
  const [rock, pale, moss, lawn, c] = [new THREE.Color(earth), new THREE.Color('#c3ae92'), new THREE.Color('#5b7f3a'), new THREE.Color(natural(grass, 0.35)).multiplyScalar(0.72), new THREE.Color()]
  const hang = 1.8 + w * 0.3
  for (let i = 0; i < p.count; i++) {
    const down = 0.5 - p.getY(i) // 0 on top
    const ang = Math.atan2(p.getZ(i), p.getX(i))
    const r = Math.hypot(p.getX(i), p.getZ(i))
    const rough = noise(ang + k1, down * 2.2 + k2)
    const ledge = 0.05 * Math.sin(down * 34 + Math.sin(ang * 3 + k1) * 2) // layers in the stone
    const full = down < 0.001 ? r : Math.pow(1 - down, 0.72) * (1 + (0.2 * rough + ledge) * Math.min(1, down * 5))
    const y = -down * hang * (1 + 0.32 * Math.sin(ang * 3 + k2) * down + 0.2 * rough * down)
    p.setXYZ(i, Math.cos(ang) * full * (w / 2), y, mid + Math.sin(ang) * full * deep)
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
export function ivy() {
  const s = new THREE.Shape()
  s.moveTo(0, 0); s.bezierCurveTo(0.5, -0.05, 0.5, -0.6, 0, -1.15); s.bezierCurveTo(-0.5, -0.6, -0.5, -0.05, 0, 0)
  const leaves = Array.from({ length: 7 }, (_, i) => new THREE.ShapeGeometry(s, 2).scale(0.85, 0.85, 1).rotateX(-0.5 - (i % 3) * 0.2).translate(0, 0, 0.25).rotateY(i * 2.4).translate(0, 0.9 - i * 0.3, 0))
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

export const fallWater = (time: { value: number }) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FALL })
/** The sheet of water, one wide and one high: over the edge, then straight down. */
export function fallSheet() {
  const g = new THREE.PlaneGeometry(1, 1, 6, 30).translate(0, -0.5, 0)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const y = -p.getY(i); p.setX(i, p.getX(i) * (1 + y * 0.5)); p.setZ(i, 0.42 * (1 - Math.exp(-y * 14)) - 0.3 * Math.exp(-y * 60)) }
  return g
}
