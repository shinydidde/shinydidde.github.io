// The land of the map: floating islands with hills, a path, and streams that are cut into the ground
// and pour over the edge. All sizes in metres; an island's lawn is about 9 wide, its middle at 0, 0, 0.

import * as THREE from 'three'
import { seeded } from '../three/creatures'
import { lerp, smoothstep } from './parts'
import { STAGES, type StageId } from './stages'

export const [W, DEEP] = [9.6, 4.6] // how wide an island is, and half as deep
export const FRONT = 2.1 // where the way runs, in front of the trees

/* ---------- noise ---------- */

const TABLE = (() => { const r = seeded(5); return Float32Array.from({ length: 4096 }, r) })()
const hash = (x: number, y: number, z: number) => TABLE[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 7 & 4095]
function noise(x: number, y: number, z = 0) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const f = (t: number) => t * t * (3 - 2 * t)
  const [u, v, w] = [f(x - i), f(y - j), f(z - k)]
  const row = (b: number, c: number) => lerp(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u)
  return lerp(lerp(row(0, 0), row(1, 0), v), lerp(row(0, 1), row(1, 1), v), w)
}
/** From 0 to 1, finer and finer. */
export const fbm = (x: number, y: number, z = 0, n = 4) => { let [sum, a, f, all] = [0, 0.5, 1, 0]; for (let i = 0; i < n; i++) { sum += a * noise(x * f + i * 17, y * f - i * 9, z * f); all += a; a *= 0.5; f *= 2.05 } return sum / all }
const ridge = (x: number, y: number) => { let [sum, a, f] = [0, 0.55, 1]; for (let i = 0; i < 4; i++) { sum += a * (1 - Math.abs(2 * noise(x * f + i * 13, y * f + 5) - 1)) ** 2; a *= 0.48; f *= 2.1 } return sum }

/* ---------- what each one is like ---------- */

export const LAKE = { x: 0.3, z: 0.35, w: 2.1, d: 1 } // frozen, between the peaks
type Course = [x: number, z: number, wide: number][]
type Land = {
  size?: number; hill: (x: number, z: number, back: number) => number // `back`: 0 in front, 1 at the far edge
  streams?: Course[]; soil: string; rock: [string, string]; grass: string[]; path?: string; bare?: string // bare: all of it, no grass
}
const EARTH: [string, string] = ['#7d6552', '#b79c80']
export const LANDS: Record<StageId, Land> = {
  forest: { hill: (x, z, b) => 1.5 * b * (0.35 + fbm(x * 0.35, z * 0.4, 3)), streams: [], soil: '#5a4030', rock: EARTH, grass: ['#5f9a3a', '#7db24a', '#4c8534', '#98bd58'], path: '#c69e6c' },
  river: { hill: (x, z, b) => 0.7 * b * fbm(x * 0.3, z * 0.4, 8), streams: [[[-4.7, -1.6, 1.8], [-2.6, -1.1, 2.6], [-0.2, -0.5, 2.9], [1.2, 0.4, 2.2], [1.5, 1.7, 1.7], [1.8, 3.1, 1.6], [2.5, 5, 1.6]]], soil: '#6a4c34', rock: ['#8a6c50', '#c4a47c'], grass: ['#7db24a', '#93bd55', '#5f9a3a', '#b5c46a'], path: '#d4af7a' },
  maredumilli: { hill: (x, z, b) => 3 * b * (0.4 + 0.75 * fbm(x * 0.42 + 2, z * 0.4, 5)), streams: [[[0.9, -3.5, 0.5], [1.3, -2.6, 0.65], [0.8, -1.7, 0.8], [1.6, -0.6, 0.95], [2.3, 0.5, 1.1], [1.7, 1.7, 1.2], [1.8, 3.1, 1.25], [2.5, 5, 1.25]]], soil: '#6a3d2a', rock: ['#7a5a48', '#a98a70'], grass: ['#4f8f34', '#6aa53c', '#3f7a30', '#84b548'], path: '#b06a44' },
  autumn: { hill: (x, z, b) => 1.9 * b * (0.35 + fbm(x * 0.38 + 6, z * 0.4, 2)), soil: '#5f3f2a', rock: ['#7d5f48', '#b8946c'], grass: ['#b59a3f', '#c9ab4c', '#9c8a36', '#cf8f3a'], path: '#a87a4c' },
  city: { hill: () => 0, soil: '#5a5048', rock: ['#85776c', '#b8aa9a'], grass: ['#6aa03e', '#83b04a'], bare: '#b4a698' },
  snow: { hill: (x, z, b) => 5.4 * b ** 1.25 * ridge(x * 0.27 + 1.4, z * 0.3 + 3) * smoothstep(Math.hypot((x - LAKE.x) / LAKE.w, (z - LAKE.z) / LAKE.d), 0.95, 1.7), soil: '#8d99a8', rock: ['#6f7886', '#a9b6c4'], grass: [], bare: '#f2f7fc' },
  fireflies: { hill: (x, z, b) => 1.7 * b * (0.35 + fbm(x * 0.4 + 9, z * 0.4, 7)), streams: [], soil: '#352c34', rock: ['#4a4656', '#7a7488'], grass: ['#2f6f58', '#3f8560', '#28604f', '#4a9a68'], path: '#7a7280' },
  sky: { size: 0.72, hill: (x, z, b) => 0.7 * b * fbm(x * 0.4, z * 0.4, 1), streams: [[[-0.9, -1.5, 1], [-0.7, -0.4, 1.7], [0.6, 0.35, 1.5], [1.1, 1, 1], [1, 2.1, 0.9], [1.4, 3.7, 0.9]]], soil: '#6f5240', rock: ['#a08a74', '#d6c2a4'], grass: ['#6fb04a', '#8fc45a', '#5a9a40', '#aad06a'], path: '#d8bc8c' },
  carpet: { hill: (x, z, b) => 0.5 * b + 0.22 * Math.sin(x * 0.9 + z * 1.5 + fbm(x * 0.4, z * 0.4) * 5) * smoothstep(b, 0, 0.3), soil: '#c08a54', rock: ['#b07a4e', '#e0b07c'], grass: [], bare: '#ecc48c' },
  castle: { hill: (x, z, b) => 1.5 * smoothstep(b, 0.02, 0.42) * smoothstep(3.6 - Math.abs(x), 0, 1.5) + 0.3 * b * fbm(x, z), streams: [[[3.3, -1.6, 0.5], [3, -0.6, 0.6], [3.1, 0.6, 0.7], [2.3, 1.8, 0.85], [2.2, 3.1, 0.9], [2.9, 5, 0.9]]], soil: '#5f4f58', rock: ['#857886', '#b8a8b4'], grass: ['#6fa060', '#86b46c', '#5c8f58', '#a2c47c'], path: '#d2c4c0' },
}

/* ---------- one island ---------- */

export type Isle = ReturnType<typeof makeIsle> & { front: number }
/** `size` 1 is a whole stage; the small ones float beside the floating islands. */
export function makeIsle(id: StageId, seed: number, size = LANDS[id].size ?? 1, alone = false, small = false) {
  const land = LANDS[id]
  const rand = seeded(seed)
  const k = rand() * 40
  const [half, deep] = [(W / 2) * size, DEEP * size]
  /** How far out the edge is, in this direction, compared to a plain oval. */
  const rim = (a: number) => 0.97 + 0.07 * Math.sin(a * 2 + k) + 0.055 * Math.sin(a * 3 + k * 2) + 0.04 * Math.sin(a * 5 - k) + 0.022 * Math.sin(a * 9 + k * 3) + 0.013 * Math.sin(a * 17 + k)
  const out = (x: number, z: number) => Math.hypot(x / half, z / deep) / rim(Math.atan2(z / deep, x / half)) // 1 at the edge
  const bare = (x: number, z: number) => {
    const b = alone ? 0 : smoothstep(-z, -1.1, deep * 0.72)
    return land.hill(x, z, b) * (1 - smoothstep(out(x, z), 0.72, 1) * 0.85) + 0.07 * (fbm(x * 1.3 + k, z * 1.3) - 0.5) - 0.2 * smoothstep(out(x, z), 0.86, 1) ** 2
  }
  // streams: points along the middle, the water falling a little from each to the next
  const streams = (alone ? [] : land.streams ?? []).map(course => {
    const curve = new THREE.CatmullRomCurve3(course.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const pts: { x: number; z: number; wide: number; y: number; dx: number; dz: number }[] = []
    let level = Infinity
    for (let i = 0; i <= 90; i++) {
      const t = i / 90
      const p = curve.getPoint(t), d = curve.getTangent(t)
      if (out(p.x, p.z) > 0.985 && t > 0.4) break
      const j = Math.min(course.length - 2, Math.floor(t * (course.length - 1)))
      level = Math.min(level, bare(p.x, p.z) - 0.07)
      pts.push({ x: p.x, z: p.z, wide: lerp(course[j][2], course[j + 1][2], t * (course.length - 1) - j), y: level, dx: d.x, dz: d.z })
    }
    const all = pts.filter(q => out(q.x, q.z) < 0.985)
    return { pts: all, box: [Math.min(...all.map(q => q.x - q.wide)), Math.max(...all.map(q => q.x + q.wide))] }
  })
  const near = (x: number, z: number) => { // how far the water is, counted in half its width, and its height there
    let best = { far: 9, y: 0 }
    for (const s of streams) if (x > s.box[0] && x < s.box[1]) for (const q of s.pts) { const far = Math.hypot(x - q.x, z - q.z) / (q.wide / 2); if (far < best.far) best = { far, y: q.y } }
    return best
  }
  const up = (x: number, z: number) => { const h = bare(x, z), w = near(x, z); return w.far < 1.9 ? lerp(Math.min(h, w.y - 0.3 * (1 - Math.min(1, w.far) ** 2) + 0.05 * w.far), h, smoothstep(w.far, 1, 1.9)) : h }
  const wander = (x: number) => FRONT * (size < 1 ? 0.62 : 1) + 0.22 * Math.sin(x * 0.9 + k)
  const onPath = (x: number, z: number) => (land.path && !alone ? 1 - smoothstep(Math.abs(z - wander(x)) + 0.16 * (fbm(x * 2, z * 2, 4) - 0.5), 0.34, 0.6) : 0)

  // the mesh: rings from the middle of the lawn out to the edge, then down and in underneath
  const [ROUND, TOP, UNDER] = small ? [170, 36, 26] : [230, 46, 34]
  const lip: number[] = [] // the height all along the edge
  const pos: number[] = [], col: number[] = [], uv: number[] = [], index: number[] = []
  const c = new THREE.Color(), other = new THREE.Color()
  const greens = (land.bare ? [land.bare] : land.grass).map(g => new THREE.Color(g))
  const [soil, dark, pale, path, moss] = [land.soil, ...land.rock, land.path ?? '#ffffff', land.bare ?? land.grass[0]].map(x => new THREE.Color(x))
  const hang = (1.9 + W * 0.2) * Math.sqrt(size)
  for (let r = 0; r <= TOP + UNDER; r++) for (let a = 0; a < ROUND; a++) {
    const ang = (a / ROUND) * Math.PI * 2
    const edge = rim(ang)
    if (r <= TOP) {
      const q = Math.sin(((r / TOP) * Math.PI) / 2) ** 0.92 * edge // closer together toward the edge
      const [x, z] = [Math.cos(ang) * q * half, Math.sin(ang) * q * deep]
      const y = up(x, z)
      if (r === TOP) lip.push(y)
      const g = fbm(x * 0.8 + k, z * 0.8, 2), fine = fbm(x * 5, z * 5, k)
      c.copy(greens[0])
      if (greens.length > 1) c.lerp(greens[1], smoothstep(g, 0.42, 0.6)).lerp(greens[2], smoothstep(fbm(x * 0.6, z * 0.6, 9), 0.52, 0.66) * 0.8).lerp(greens[3 % greens.length], smoothstep(fine, 0.6, 0.78) * 0.5)
      const steep = r > 2 && !(land.bare && id !== 'snow') ? Math.hypot(bare(x + 0.12, z) - bare(x, z), bare(x, z + 0.12) - bare(x, z)) / 0.12 : 0
      if (id === 'snow') c.lerp(other.copy(dark).lerp(pale, fine), smoothstep(steep + (fine - 0.5) * 0.8, 1.15, 1.6))
      else if (!land.bare) c.lerp(other.copy(dark).lerp(pale, fine), smoothstep(steep + (fine - 0.5) * 0.7, 1.0, 1.7) * 0.8)
      if (id === 'carpet') c.multiplyScalar(0.93 + 0.1 * Math.sin((z * 2.2 + x * 0.5 + fbm(x * 0.6, z * 0.6) * 5) * 4)) // wind has drawn in the sand
      c.lerp(other.copy(path).multiplyScalar(0.86 + 0.3 * fine), onPath(x, z))
      const w = near(x, z)
      if (w.far < 1.7) c.lerp(other.copy(w.far < 1.02 ? dark : pale).multiplyScalar(0.7 + 0.5 * fine), 1 - smoothstep(w.far + (fine - 0.5) * 0.4, 1.02, 1.45))
      c.multiplyScalar(0.92 + 0.22 * fine)
      if (id === 'snow') { c.multiplyScalar(1.2); c.b *= 1.12 }
      pos.push(x, y, z)
      uv.push(x / 1.5, z / 1.5)
    } else {
      const t = (r - TOP) / UNDER // 0 at the edge, 1 at the lowest tip
      const [ux, uz] = [Math.cos(ang), Math.sin(ang)]
      const long = hang * (0.62 + 0.75 * fbm(ux * 1.6 + k, uz * 1.6, 3)) // some parts hang lower
      const down = long * t ** 0.92
      const rough = fbm(ux * 3.4 + k, uz * 3.4, down * 1.5), cut = fbm(ux * 8, uz * 8 + k, down * 2.6, 3)
      const ledge = Math.abs(((down * 1.7 + rough * 1.3) % 1) - 0.5) * 2 // beds of stone, one standing out over the next
      const q = edge * (1 - t) ** 0.62 * (1 + (rough - 0.5) * 0.42 * Math.min(1, t * 6) + (cut - 0.5) * 0.2 * Math.min(1, t * 6) + (ledge - 0.5) * 0.085 * Math.min(1, t * 8)) + 0.02 * Math.min(1, t * 14)
      const x = ux * q * half, z = uz * q * deep
      const y = lip[a] - 0.03 - down
      c.copy(dark).lerp(pale, smoothstep(ledge * 0.6 + cut * 0.75, 0.35, 0.95))
      c.lerp(soil, 1 - smoothstep(down + (cut - 0.5) * 0.5, 0.22, 0.62))
      c.lerp(moss, (1 - smoothstep(down + (rough - 0.5) * 0.9, 0.03, 0.3)) * 0.95) // the lawn comes a little way over
      if (!land.bare) c.lerp(moss, smoothstep(rough * ledge, 0.38, 0.55) * 0.35 * (1 - t))
      c.multiplyScalar((0.72 + 0.5 * cut) * lerp(1.02, 0.62, t))
      pos.push(x, y, z)
      uv.push((ang * half) / 1.7, y / 1.5)
    }
    c.toArray(col, col.length)
    if (r) { const [i, j] = [(r - 1) * ROUND, r * ROUND], n = (a + 1) % ROUND; index.push(i + a, i + n, j + a, i + n, j + n, j + a) }
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.addGroup(0, TOP * ROUND * 6, 0) // the lawn, then the rock: the city has paving on top
  geo.addGroup(TOP * ROUND * 6, UNDER * ROUND * 6, 1)
  geo.computeVertexNormals()
  return { id, geo, up, out, near, onPath, rim, half, deep, streams: streams.map(s => s.pts), water: streams.map(s => ribbon(s.pts, 4.4 * Math.sqrt(size))), rand }
}

/* ---------- water ---------- */

type Point = { x: number; z: number; wide: number; y: number; dx: number; dz: number }
/** One sheet of water: along the stream, round the lip and down. */
export function ribbon(pts: Point[], drop: number) {
  const last = pts[pts.length - 1]
  const rows: (Point & { fall: number; along: number })[] = []
  let along = 0
  pts.forEach((p, i) => { if (i) along += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z, p.y - pts[i - 1].y); rows.push({ ...p, fall: 0, along }) })
  const n = 46
  for (let i = 1; i <= n; i++) { // thrown forward a little, then faster and faster down
    const t = (i / n) ** 1.15, y = drop * t * t * 0.55 + drop * t * 0.45, go = 0.62 * (1 - Math.exp(-t * 4.2))
    rows.push({ ...last, x: last.x + last.dx * go, z: last.z + last.dz * go, y: last.y - y, wide: last.wide * (1 + 0.25 * t), fall: y, along: along + y })
  }
  const COLS = 14
  const pos: number[] = [], course: number[] = [], fall: number[] = [], steep: number[] = [], index: number[] = []
  rows.forEach((p, i) => {
    const q = rows[Math.min(rows.length - 1, i + 1)], o = rows[Math.max(0, i - 1)]
    const slope = p.fall ? 1 : Math.min(1, Math.max(0, (o.y - q.y) / Math.max(0.01, Math.hypot(q.x - o.x, q.z - o.z))))
    for (let j = 0; j <= COLS; j++) {
      const a = (j / COLS) * 2 - 1
      const bulge = p.fall ? 0.16 * (1 - a * a) * Math.min(1, p.fall * 3) + 0.05 * Math.sin(a * 9 + 1) * Math.min(1, p.fall) : 0
      const w = p.wide * (p.fall ? 0.5 : 0.56)
      pos.push(p.x - p.dz * a * w + p.dx * bulge, p.y, p.z + p.dx * a * w + p.dz * bulge)
      course.push(a * p.wide * 0.5, p.along)
      fall.push(p.fall, a)
      steep.push(slope)
      if (i && j) { const m = COLS + 1, t = i * m + j; index.push(t - m - 1, t - 1, t - m, t - m, t - 1, t) }
    }
  })
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('course', new THREE.Float32BufferAttribute(course, 2)).setAttribute('fall', new THREE.Float32BufferAttribute(fall, 2)).setAttribute('steep', new THREE.Float32BufferAttribute(steep, 1))
  g.setIndex(index)
  return { geo: g, lip: last, foot: rows[rows.length - 1], drop }
}
export const waterMaterial = (time: { value: number }, drop: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time, drop: { value: drop } },
  vertexShader: 'attribute vec2 course, fall; attribute float steep; varying vec2 vC, vF; varying float vS; varying vec3 vW; void main() { vC = course; vF = fall; vS = steep; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    uniform float time, drop; varying vec2 vC, vF; varying float vS; varying vec3 vW;
    float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
    void main() {
      float across = abs(vF.y), t = time;
      // the stream: green-blue in the middle, clear at the banks, light running over it
      float run = vC.y * 1.5 - t * (0.9 + vS * 1.6);
      float a = n(vec2(vC.x * 7.0 + sin(vC.y * 1.7) * 0.4, run * 1.5)), b = n(vec2(vC.x * 17.0 + 4.0, run * 3.6 + 7.0));
      float wave = a * 0.62 + b * 0.38;
      vec3 deep = mix(vec3(0.035, 0.25, 0.30), vec3(0.10, 0.42, 0.44), wave);
      vec3 c = mix(deep, vec3(0.36, 0.56, 0.48), smoothstep(0.55, 1.0, across) * 0.6);
      c = mix(c, vec3(0.62, 0.84, 0.97), smoothstep(0.5, 0.85, wave) * 0.42);            // sky
      c += vec3(1.0, 0.96, 0.85) * smoothstep(0.76, 0.9, wave) * 0.35;                    // sun
      float bank = smoothstep(0.72, 0.98, across + (b - 0.5) * 0.3);
      float foam = clamp(bank * smoothstep(0.35, 0.7, b) * 0.75 + smoothstep(0.25, 1.0, vS) * smoothstep(0.3, 0.6, wave + vS * 0.25), 0.0, 1.0);
      c = mix(c, vec3(0.95, 0.985, 1.0), foam);
      float alpha = smoothstep(1.0, 0.86, across) * 0.95;

      // over the edge it is drawn out into strands, and further down torn into spray
      if (vF.x > 0.0) {
        float y = vF.x / drop;
        float down = sqrt(y + 0.03) * 6.2 - t * 1.55;
        float side = vF.y + 0.10 * (n(vec2(vF.y * 3.0, down * 0.8)) - 0.5);
        float s1 = n(vec2(side * 5.0, down * 0.75)), s2 = n(vec2(side * 13.0 + 3.0, down * 1.7)), s3 = n(vec2(side * 30.0 + 9.0, down * 3.0));
        float strand = s1 * 0.42 + s2 * 0.36 + s3 * 0.22;
        float body = smoothstep(0.24, 0.62, strand);
        vec3 f = mix(vec3(0.36, 0.64, 0.74), vec3(0.98, 1.0, 1.0), body);
        f *= 0.90 + 0.14 * s2;
        f = mix(f, vec3(0.93, 0.97, 1.0), smoothstep(0.25, 1.0, y) * 0.6);
        float torn = smoothstep(y * 0.72 - 0.12, y * 0.72 + 0.26, strand);
        float edge = smoothstep(1.0, 0.72, abs(vF.y) + (s2 - 0.5) * (0.25 + y * 0.5));
        c = mix(c, f, smoothstep(0.0, 0.22, vF.x));
        alpha = mix(alpha, edge * torn * (1.0 - smoothstep(0.62, 1.0, y)), smoothstep(0.0, 0.12, vF.x));
      }
      gl_FragColor = vec4(c, alpha);
      #include <colorspace_fragment>
    }`,
})
/** Drops thrown off the falling water. */
export function spray(falls: { lip: Point; drop: number }[], time: { value: number }, tall: { value: number }) {
  const r = seeded(91)
  const from: number[] = [], way: number[] = []
  for (const { lip, drop } of falls) for (let i = 0; i < 90 * lip.wide; i++) {
    const a = r() - 0.5
    from.push(lip.x - lip.dz * a * lip.wide * 1.1 + lip.dx * 0.35, lip.y - 0.1, lip.z + lip.dx * a * lip.wide * 1.1 + lip.dz * 0.35)
    way.push((r() - 0.5) * 0.9 + lip.dx * r() * 0.8, drop * (0.7 + r() * 0.45), r(), (r() - 0.3) * 0.9)
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(from, 3)).setAttribute('way', new THREE.Float32BufferAttribute(way, 4))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time, tall },
    vertexShader: 'attribute vec4 way; uniform float time, tall; varying float vA; void main() { float k = fract(time * (0.42 + way.z * 0.2) + way.z * 9.0); vec3 p = position + vec3(way.x * k, -way.y * (k * 0.45 + k * k * 0.55), way.w * k); vec4 v = modelViewMatrix * vec4(p, 1.0); vA = smoothstep(0.0, 0.2, k) * (1.0 - smoothstep(0.65, 1.0, k)); gl_Position = projectionMatrix * v; gl_PointSize = max(1.5, (0.035 + way.z * 0.05) * tall * 2.35 / -v.z); }',
    fragmentShader: 'varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(1.0, 1.0, 1.0, vA * 0.8 * smoothstep(1.0, 0.3, r)); }',
  })
  return { g, m }
}

/* ---------- clouds ---------- */

/** A tuft of cloud: billowing at the edge, bright where the sun meets it, blue in its folds. Clouds are heaps of these. */
export function puffTexture(seed: number) {
  const N = 128
  const high = new Float32Array(N * N)
  const at = (x: number, y: number) => high[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const [u, v] = [(x / N) * 2 - 1, (y / N) * 2 - 1]
    const lumps = fbm(u * 2.6 + seed, v * 2.6, seed, 5)
    high[y * N + x] = Math.sqrt(Math.max(0, 1 - (u * u + v * v) / (0.5 + (lumps - 0.5) * 1.1))) * (0.75 + 0.6 * lumps)
  }
  const data = new Uint8Array(N * N * 4)
  const [lit, fold] = [[255, 253, 248], [172, 196, 226]]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const [dx, dy] = [at(x + 2, y) - at(x - 2, y), at(x, y + 2) - at(x, y - 2)]
    const sun = smoothstep(0.62 + dx * 1.1 - dy * 1.7 + ((y / N) - 0.5) * 0.5, 0.1, 0.95) // the first row is the lowest
    const i = (y * N + x) * 4
    for (let k = 0; k < 3; k++) data[i + k] = lerp(fold[k], lit[k], sun)
    data[i + 3] = 255 * smoothstep(at(x, y), 0.02, 0.62)
  }
  const map = new THREE.DataTexture(data, N, N)
  map.colorSpace = THREE.SRGBColorSpace
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

/** Worn cobbles, laid in rows. */
export function cobbles() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  const r = seeded(17)
  ctx.fillStyle = '#8d8378'
  ctx.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) {
    const v = 205 + r() * 50
    ctx.fillStyle = `rgb(${v}, ${v - 5}, ${v - 13})`
    for (const wrap of [0, -256]) { ctx.beginPath(); ctx.roundRect(((x + (y % 2) * 0.5) * 256) / 6 + 2 + wrap, y * 32 + 2, 256 / 6 - 4, 28, 7); ctx.fill() }
  }
  const map = new THREE.CanvasTexture(c)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 8
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

/** A frozen lake from above: clear dark ice, cracks, snow blown in from the shore. */
export function frozen() {
  const N = 256, r = seeded(23)
  const c = document.createElement('canvas')
  c.width = c.height = N
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#7db4cf'
  ctx.fillRect(0, 0, N, N)
  for (let i = 0; i < 70; i++) { const [x, y, a] = [r() * N, r() * N, 14 + r() * 44]; const g = ctx.createRadialGradient(x, y, 0, x, y, a); const tone = i % 2 ? '214,236,246' : '78,140,170'; g.addColorStop(0, `rgba(${tone},0.3)`); g.addColorStop(1, `rgba(${tone},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, N, N) }
  for (let i = 0; i < 15; i++) {
    let [x, y, a] = [N * (0.2 + r() * 0.6), N * (0.2 + r() * 0.6), r() * 6.28]
    ctx.strokeStyle = `rgba(240,250,255,${0.35 + r() * 0.45})`
    ctx.lineWidth = 0.7 + r() * 1.5
    ctx.beginPath(); ctx.moveTo(x, y)
    for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 15; y += Math.sin(a) * 9; ctx.lineTo(x, y) }
    ctx.stroke()
  }
  const img = ctx.getImageData(0, 0, N, N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [u, v] = [(x / N) * 2 - 1, (y / N) * 2 - 1]; const n = fbm(u * 3 + 5, v * 3, 2); const i = (y * N + x) * 4; const snow = smoothstep(Math.hypot(u, v) + (n - 0.5) * 0.55, 0.62, 0.86); for (let k = 0; k < 3; k++) img.data[i + k] = lerp(img.data[i + k], 250, snow); img.data[i + 3] = 255 * (1 - smoothstep(Math.hypot(u, v) + (n - 0.5) * 0.3, 0.82, 0.96)) }
  ctx.putImageData(img, 0, 0)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

let kept: { small: boolean; isles: Isle[]; islets: Isle[] } | null = null
/** All the islands. Made once: we come back to the map after every stage. */
export function allIsles(small: boolean) {
  if (kept?.small !== small) kept = {
    small,
    isles: STAGES.map((s, i) => Object.assign(makeIsle(s.id, 80 + i, undefined, false, small), { front: FRONT * (LANDS[s.id].size ? 0.62 : 1) })),
    islets: [[91, 0.3], [95, 0.24], [99, 0.17]].map(([seed, size]) => Object.assign(makeIsle('sky', seed, size, true, true), { front: 0 })),
  }
  return kept
}
