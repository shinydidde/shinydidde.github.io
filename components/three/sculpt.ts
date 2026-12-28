// Sculpts animals out of soft shapes: capsules melted into one skin (surface nets
// over a distance field), coloured, weighted to bones and covered with fur strands.

import * as THREE from 'three'
import { seeded } from './creatures'

export type V3 = [number, number, number]
type Prim = { a: V3; b: V3; ra: number; rb: number; bone: number; color: THREE.Color; sx: number; sy: number; fur: number; wool: number; at: Flat }
/** The same capsule worked out ahead: `near` is asked millions of times. */
type Flat = { x: number; y: number; z: number; ix: number; iy: number; bx: number; by: number; bz: number; il: number; r: number; dr: number; k: number; wool: number }
export type Look = { sx?: number; sy?: number; fur?: number; wool?: number }
type Joint = { name: string; parent: number; at: V3 }
export type Paint = (x: number, y: number, z: number, c: THREE.Color, bone: string, ny: number) => void

export type Animal = { group: THREE.Group; bones: Record<string, THREE.Bone>; coat: THREE.SkinnedMesh[]; pile: number }

const gaps = new Float32Array(512)

export class Sculpture {
  prims: Prim[] = []
  joints: Joint[] = []
  extras: { bone: string; object: THREE.Object3D }[] = []
  bare: { at: THREE.Vector3; r: number }[] = [] // short-haired spots: round the nose and eyes
  paint?: Paint

  constructor(public melt: number, public cell: number) {}

  joint(name: string, parent: string | null, at: V3) {
    this.joints.push({ name, parent: parent ? this.id(parent) : -1, at })
  }
  id(name: string) {
    const i = this.joints.findIndex(j => j.name === name)
    if (i < 0) throw new Error(`no joint ${name}`)
    return i
  }
  add(bone: string, a: V3, b: V3, ra: number, rb: number, color: string, { sx = 1, sy = 1, fur = 1, wool = 0 }: Look = {}) {
    const bx = (b[0] - a[0]) / sx, by = (b[1] - a[1]) / sy, bz = b[2] - a[2]
    const len = bx * bx + by * by + bz * bz
    const at = { x: a[0], y: a[1], z: a[2], ix: 1 / sx, iy: 1 / sy, bx, by, bz, il: len ? 1 / len : 0, r: ra, dr: rb - ra, k: Math.min(1, sx, sy), wool }
    this.prims.push({ a, b, ra, rb, bone: this.id(bone), color: new THREE.Color(color), sx, sy, fur, wool, at })
  }
  /** The same on both sides; `L`/`R` is added to the joint name if such joints exist. */
  pair(bone: string, a: V3, b: V3, ra: number, rb: number, color: string, look?: Look) {
    for (const s of [1, -1]) {
      const own = bone + (s > 0 ? 'L' : 'R')
      this.add(this.joints.some(j => j.name === own) ? own : bone, [a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], ra, rb, color, look)
    }
  }
  chain(bones: string[], points: V3[], radii: number[], color: string | string[], look?: Look) {
    for (let i = 0; i < points.length - 1; i++) {
      this.add(bones[Math.min(i, bones.length - 1)], points[i], points[i + 1], radii[i], radii[i + 1], typeof color === 'string' ? color : color[i], look)
    }
  }
  attach(bone: string, object: THREE.Object3D) {
    this.extras.push({ bone, object })
  }

  private near({ at: q }: Prim, x: number, y: number, z: number) {
    const px = (x - q.x) * q.ix, py = (y - q.y) * q.iy, pz = z - q.z
    let h = (px * q.bx + py * q.by + pz * q.bz) * q.il
    h = h < 0 ? 0 : h > 1 ? 1 : h
    const dx = px - q.bx * h, dy = py - q.by * h, dz = pz - q.bz * h
    const d = (Math.sqrt(dx * dx + dy * dy + dz * dz) - q.r - q.dr * h) * q.k
    return q.wool ? d - q.wool * (Math.sin(x * 105) * Math.sin(y * 105 + 1) * Math.sin(z * 105)) : d
  }
  /** Of `prims`, those that can matter within `r` of a point. The rest add less than a thousandth to the melted sum. */
  private close(prims: Prim[], x: number, y: number, z: number, r: number) {
    let least = Infinity
    const n = prims.length
    for (let i = 0; i < n; i++) least = Math.min(least, gaps[i] = this.near(prims[i], x, y, z))
    const most = least + r * 2.2 + this.melt * 8
    const few: Prim[] = []
    for (let i = 0; i < n; i++) if (gaps[i] < most) few.push(prims[i])
    return few
  }
  distance(x: number, y: number, z: number, prims = this.prims) {
    let sum = 0
    for (const p of prims) sum += Math.exp(-this.near(p, x, y, z) / this.melt)
    return this.melt * (0.5 - Math.log(sum + 1e-30)) // the 0.5 takes back what melting adds
  }
  /** Walks out from `from` along `dir` to the skin. */
  skin(from: V3, dir: V3): { at: THREE.Vector3; dir: THREE.Vector3 } {
    const d = new THREE.Vector3(...dir).normalize()
    const p = new THREE.Vector3(...from)
    for (let i = 0; i < 40; i++) {
      const s = this.distance(p.x, p.y, p.z)
      if (Math.abs(s) < 2e-4) break
      p.addScaledVector(d, -s * 0.8)
    }
    return { at: p, dir: d }
  }

  mesh() {
    const cell = this.cell * (window.innerWidth < 768 ? 1.3 : 1)
    const lo = new THREE.Vector3(Infinity, Infinity, Infinity)
    const hi = lo.clone().negate()
    for (const p of this.prims) for (const [q, r] of [[p.a, p.ra], [p.b, p.rb]] as [V3, number][]) {
      lo.min(new THREE.Vector3(q[0] - r * p.sx, q[1] - r * p.sy, q[2] - r))
      hi.max(new THREE.Vector3(q[0] + r * p.sx, q[1] + r * p.sy, q[2] + r))
    }
    lo.subScalar(cell * 3 + this.melt * 2)
    hi.addScalar(cell * 3 + this.melt * 2)
    const B = 6 // whole blocks far from the skin are skipped
    const n = hi.clone().sub(lo).divideScalar(cell).toArray().map(v => (Math.ceil(v / B) + 1) * B) as V3
    const [nx, ny, nz] = n
    const field = new Float32Array(nx * ny * nz).fill(1)
    const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
    const reach = B * cell * 0.9 + this.melt * 2
    // Each block, and each half block in it, only looks at the shapes near it.
    const H = B / 2
    const across = H * cell * Math.sqrt(3)
    const reachHalf = H * cell * 0.9 + this.melt * 2
    const wide = nx / H, tall = ny / H
    const local: Prim[][] = new Array(wide * tall * (nz / H))
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const mx = lo.x + (i + H) * cell, my = lo.y + (j + H) * cell, mz = lo.z + (k + H) * cell
      const c = this.distance(mx, my, mz)
      const far = Math.abs(c) > reach
      const some = far ? this.prims : this.close(this.prims, mx, my, mz, across)
      for (let kb = k; kb < k + B; kb += H) for (let jb = j; jb < j + B; jb += H) for (let ib = i; ib < i + B; ib += H) {
        const hx = lo.x + (ib + H / 2) * cell, hy = lo.y + (jb + H / 2) * cell, hz = lo.z + (kb + H / 2) * cell
        const cc = far ? c : this.distance(hx, hy, hz, some)
        const off = far || Math.abs(cc) > reachHalf
        const few = off ? some : this.close(some, hx, hy, hz, across / 2 + cell)
        local[ib / H + wide * (jb / H + tall * (kb / H))] = few
        for (let kk = kb; kk < kb + H; kk++) for (let jj = jb; jj < jb + H; jj++) for (let ii = ib; ii < ib + H; ii++) {
          field[at(ii, jj, kk)] = off ? cc : this.distance(lo.x + ii * cell, lo.y + jj * cell, lo.z + kk * cell, few)
        }
      }
    }
    // surface nets: one vertex per crossed cell, one quad per crossed edge
    const pos: number[] = []
    const idx: number[] = []
    const home: Prim[][] = [] // the shapes near each vertex
    const c = new Float32Array(8)
    const vert = new Int32Array(field.length).fill(-1)
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0
      for (let e = 0; e < 8; e++) {
        const v = field[at(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2))]
        c[e] = v
        if (v < 0) mask |= 1 << e
      }
      if (mask === 0 || mask === 255) continue
      let x = 0, y = 0, z = 0, m = 0
      for (let e = 0; e < 8; e++) for (const bit of [1, 2, 4]) {
        if (e & bit) continue
        const f = e | bit
        if (c[e] < 0 === c[f] < 0) continue
        const t = c[e] / (c[e] - c[f])
        x += (e & 1) + (bit === 1 ? t : 0)
        y += ((e >> 1) & 1) + (bit === 2 ? t : 0)
        z += (e >> 2) + (bit === 4 ? t : 0)
        m++
      }
      vert[at(i, j, k)] = pos.length / 3
      home.push(local[Math.floor(i / H) + wide * (Math.floor(j / H) + tall * Math.floor(k / H))])
      pos.push(lo.x + (i + x / m) * cell, lo.y + (j + y / m) * cell, lo.z + (k + z / m) * cell)
      const inside = c[0] < 0
      const quad = (a: number, b: number, d: number, e: number) => {
        if (a < 0 || b < 0 || d < 0 || e < 0) return
        if (inside) idx.push(a, b, d, a, d, e)
        else idx.push(a, d, b, a, e, d)
      }
      const here = vert[at(i, j, k)]
      if (j && k && inside !== c[1] < 0) quad(here, vert[at(i, j - 1, k)], vert[at(i, j - 1, k - 1)], vert[at(i, j, k - 1)])
      if (i && k && inside !== c[2] < 0) quad(here, vert[at(i, j, k - 1)], vert[at(i - 1, j, k - 1)], vert[at(i - 1, j, k)])
      if (i && j && inside !== c[4] < 0) quad(here, vert[at(i - 1, j, k)], vert[at(i - 1, j - 1, k)], vert[at(i, j - 1, k)])
    }

    const count = pos.length / 3
    const nrm = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const fur = new Float32Array(count)
    const skinIndex = new Uint16Array(count * 4)
    const skinWeight = new Float32Array(count * 4)
    const color = new THREE.Color()
    const g = new THREE.Vector3()
    const E = cell * 0.6
    const joint = new Float32Array(this.joints.length)
    for (let v = 0; v < count; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]
      const few = home[v]
// the slope, from four corners of a tetrahedron
      const d0 = this.distance(x + E, y - E, z - E, few), d1 = this.distance(x - E, y - E, z + E, few), d2 = this.distance(x - E, y + E, z - E, few), d3 = this.distance(x + E, y + E, z + E, few)
      g.set(d0 - d1 - d2 + d3, d2 - d0 - d1 + d3, d1 - d0 - d2 + d3).normalize()
      g.toArray(nrm, v * 3)
      joint.fill(0)
      let sum = 0, r = 0, gg = 0, b = 0, f = 0, best = 0, main = 0
      for (const p of few) {
        const d = this.near(p, x, y, z)
        joint[p.bone] += Math.exp(-d / (this.melt * 1.6))
        const w = Math.exp(-d / (this.melt * 0.45))
        sum += w; r += w * p.color.r; gg += w * p.color.g; b += w * p.color.b; f += w * p.fur
        if (w > best) { best = w; main = p.bone }
      }
      color.setRGB(r / sum, gg / sum, b / sum)
      this.paint?.(x, y, z, color, this.joints[main].name, g.y)
      color.toArray(col, v * 3)
      fur[v] = f / sum
      for (const q of this.bare) fur[v] *= 0.06 + 0.94 * THREE.MathUtils.smoothstep(Math.hypot(x - q.at.x, y - q.at.y, z - q.at.z), q.r * 0.6, q.r * 1.7)
      // the four bones that pull hardest
      let total = 0
      for (let i = 0; i < 4; i++) {
        let q = 0
        for (let n = 1; n < joint.length; n++) if (joint[n] > joint[q]) q = n
        skinIndex[v * 4 + i] = q
        skinWeight[v * 4 + i] = joint[q]
        total += joint[q]
        joint[q] = 0
      }
      for (let i = 0; i < 4; i++) skinWeight[v * 4 + i] /= total
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    geo.setAttribute('aFur', new THREE.BufferAttribute(fur, 1))
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4))
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4))
    geo.setIndex(idx)
    geo.computeBoundingSphere()
    return geo
  }
}

/** Random values in a small cube that repeats: looked up, not worked out, as fur asks for them on every layer. */
let grain: THREE.Data3DTexture | null = null
function grainTexture() {
  if (grain) return grain
  const rand = seeded(5)
  grain = new THREE.Data3DTexture(Uint8Array.from({ length: 32 ** 3 }, () => rand() * 256), 32, 32, 32)
  grain.format = THREE.RedFormat
  grain.minFilter = grain.magFilter = THREE.LinearFilter
  grain.wrapS = grain.wrapT = grain.wrapR = THREE.RepeatWrapping
  grain.unpackAlignment = 1
  grain.needsUpdate = true
  return grain
}

const NOISE = `
  varying vec3 vRest; varying float vFur;
  uniform highp sampler3D uGrain;
  float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return texture(uGrain, (i + f + 0.5) / 32.0).r; }`

/** Skin with a combed coat; `layer` 0 is the body, higher layers are hair standing off it.
 * Hair lies in locks: down the body toward the tail, and straight down on chest, rump and legs (below `legs`). `soft` 1: long silky hair without visible clumps, hanging down from the neck. */
function coat(strand: number, length: number, layer: number, rough: number, legs: number, soft: number) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough })
  if (layer > 0 && soft) {
    // hair ends blend softly into what is behind them, without making the canvas see-through
    m.alphaToCoverage = true
    m.blending = THREE.CustomBlending
    m.blendSrc = THREE.OneFactor
    m.blendDst = THREE.ZeroFactor
    m.blendSrcAlpha = THREE.OneFactor
    m.blendDstAlpha = THREE.OneFactor
  }
  m.onBeforeCompile = sh => {
    sh.uniforms.uLayer = { value: layer }
    sh.uniforms.uLength = { value: length }
    sh.uniforms.uStrand = { value: 1 / strand }
    sh.uniforms.uLegs = { value: legs }
    sh.uniforms.uSoft = { value: soft }
    sh.uniforms.uGrain = { value: grainTexture() }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFur; varying vec3 vRest; varying float vFur, vDown; uniform float uLayer, uLength, uLegs, uSoft;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest = position; vFur = aFur;
        vDown = max(smoothstep(0.45, 0.85, abs(normal.z)), 1.0 - smoothstep(uLegs - 0.04, uLegs, position.y));
        vDown = max(vDown, uSoft * smoothstep(0.05, 0.13, position.z));
        vec3 comb = normalize(mix(vec3(0.0, -0.45, -0.9), vec3(0.0, -1.0, -0.2), vDown));
        comb -= normal * dot(comb, normal);
        transformed += (normal * uLayer * (1.0 - 0.25 * uLayer) + comb * uLayer * uLayer * 1.15) * uLength * aFur;`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nvarying float vDown; uniform float uLayer, uStrand, uSoft;
        float combed(vec3 p) { // only where the two ways of lying meet are both needed
          if (vDown < 0.02) return noise3(p * vec3(1.0, 0.8, 0.2));
          if (vDown > 0.98) return noise3(p * vec3(1.0, 0.2, 0.8));
          return mix(noise3(p * vec3(1.0, 0.8, 0.2)), noise3(p * vec3(1.0, 0.2, 0.8)), vDown); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (uLayer > 0.0 && vFur < 0.05) discard;
        vec3 q = vRest * uStrand;
        float seen = 1.0 - smoothstep(0.7, 2.6, length(fwidth(vRest)) * uStrand); // single hairs blur away with distance, locks stay
        if (uSoft > 0.0) q.xy += (vec2(noise3(q * 0.11), noise3(q * 0.11 + 7.0)) - 0.5) * (1.2 + 3.0 * uLayer); // locks lean together at their ends
        float lock = combed(q * 0.52 + 3.0);
        if (uSoft > 0.0) lock = lock * 0.7 + combed(q * 0.25) * 0.3;
        float hair = mix(0.5, combed(q * 1.15), seen);
        float thick = smoothstep(0.08, 0.7, vFur);
        float tall = smoothstep(0.16, 0.8, mix(lock, hair, 0.5 + 0.2 * uSoft));
        if (uLayer > 0.0) {
          float edge = tall - uLayer * 0.93;
          diffuseColor.a = smoothstep(-0.05 - 0.09 * uSoft, 0.05 + 0.09 * uSoft + fwidth(tall) * 0.5, edge) * (1.0 - 0.55 * uSoft * uLayer * uLayer);
          if (diffuseColor.a < mix(0.5, 0.06, uSoft)) discard;
        }
        // deep between the locks it is dark and warm, at the ends light
        float lit = mix(0.95, mix(mix(0.62, 0.8, uSoft), mix(1.1, 1.04, uSoft), pow(uLayer, 0.6)), thick);
        diffuseColor.rgb *= lit * mix(1.0, mix(1.0, mix(0.84, 1.14, lock), 1.0 - 0.6 * uSoft) * mix(1.0, mix(0.76, 1.24, hair), 1.0 - 0.45 * uSoft), 0.25 + 0.75 * thick);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.965, 0.91), thick * (1.0 - uLayer) * (0.8 - 0.5 * uSoft));`)
  }
  m.customProgramCacheKey = () => `coat ${layer > 0} ${soft}`
  return m
}

type Built = { geo: THREE.BufferGeometry; mats: THREE.Material[] }
const cache = new Map<string, Built>()

/** Skin, bones, fur and fittings, ready to stand in the scene. Shapes are worked out once per kind. */
export function build(key: string, s: Sculpture, fur: { strand: number; length: number; layers: number; rough?: number; legs?: number; soft?: number }): Animal {
  const layers = window.innerWidth < 768 ? Math.ceil(fur.layers / 2) : fur.layers
  let made = cache.get(key)
  if (!made) {
    made = { geo: s.mesh(), mats: Array.from({ length: layers + 1 }, (_, i) => coat(fur.strand, fur.length, i / Math.max(1, layers), fur.rough ?? 0.85, fur.legs ?? -1, fur.soft ?? 0)) }
    cache.set(key, made)
  }
  const group = new THREE.Group()
  const list = s.joints.map(() => new THREE.Bone())
  s.joints.forEach((j, i) => {
    const from = j.parent < 0 ? [0, 0, 0] : s.joints[j.parent].at
    list[i].position.set(j.at[0] - from[0], j.at[1] - from[1], j.at[2] - from[2])
    ;(j.parent < 0 ? group : list[j.parent]).add(list[i])
  })
  group.updateMatrixWorld(true)
  const skeleton = new THREE.Skeleton(list)
  const reach = made.geo.boundingSphere!.clone()
  reach.radius *= 1.35 // room for swinging tails and grazing necks
  const meshes = made.mats.map((m, i) => {
    const mesh = new THREE.SkinnedMesh(made.geo, m)
    mesh.boundingSphere = reach
    mesh.castShadow = i === 0
    mesh.userData.noShadow = i > 0
    mesh.receiveShadow = true
    group.add(mesh)
    mesh.bind(skeleton, new THREE.Matrix4())
    return mesh
  })
  for (const { bone, object } of s.extras) {
    const at = s.joints[s.id(bone)].at
    object.position.sub(new THREE.Vector3(...at))
    list[s.id(bone)].add(object)
  }
  return { group, bones: Object.fromEntries(s.joints.map((j, i) => [j.name, list[i]])), coat: meshes, pile: fur.length }
}

/* ---------- fittings ---------- */

const shiny = new Map<string, THREE.MeshStandardMaterial>()
export function gloss(color: string, roughness = 0.12) {
  const key = color + roughness
  if (!shiny.has(key)) shiny.set(key, new THREE.MeshStandardMaterial({ color, roughness }))
  return shiny.get(key)!
}
const ball = new THREE.SphereGeometry(1, 16, 12)

/** A wet, rimmed eye set into the skin, looking out along `dir`. */
export function eye(s: Sculpture, bone: string, from: V3, dir: V3, r: number, iris?: string, pupil: 'round' | 'slit' = 'round', almond = 0) {
  for (const side of [1, -1]) {
    const { at, dir: d } = s.skin([from[0] * side, from[1], from[2]], [dir[0] * side, dir[1], dir[2]])
    const g = new THREE.Group()
    g.position.copy(at).addScaledVector(d, -r * 0.3)
    s.bare.push({ at, r: r * 1.7 })
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)
    const put = (m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const o = new THREE.Mesh(ball, m)
      o.position.set(x * r, y * r, z * r)
      o.scale.set(sx * r, sy * r, sz * r)
      g.add(o)
    }
    put(gloss('#1c120d', 0.6), 0, 0.12, -0.2, 1.26 + almond * 1.6, 1.1 - almond * 0.4, 0.9) // lids
    if (almond) g.rotateZ(side * almond) // outer corners lifted
    put(gloss(iris ?? '#1d110b'), 0, 0, 0, 1, 0.94, 0.85)
    if (iris) put(gloss('#0c0806'), 0, 0, 0.42, pupil === 'slit' ? 0.26 : 0.52, pupil === 'slit' ? 0.74 : 0.52, 0.5)
    put(new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.28, 0.36, 0.72, 0.19, 0.19, 0.19)
    s.attach(bone, g)
  }
}

/** Cupped ears, furred outside and bare inside. */
export function ears(s: Sculpture, bone: string, at: V3, w: number, h: number, outer: string, inner: string, tilt: V3 = [0, 0.35, 0.28], round = false) {
  const U = 10, V = 9
  const pos: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const v = j / V, u = (i / U) * 2 - 1
    const half = w * 0.5 * (round ? Math.sqrt(Math.max(0, 1 - Math.max(0, v * 1.25 - 0.25) ** 2.2)) : Math.pow(1 - v, 0.72) * (1 + v * 0.55))
    pos.push(u * half, v * h, -(1 - u * u) * w * 0.3 * (1 - v * 0.75))
    if (i < U && j < V) { const q = j * (U + 1) + i; idx.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  for (const side of [1, -1]) {
    const o = new THREE.Group()
    o.position.set(at[0] * side, at[1], at[2])
    o.rotation.set(tilt[0], tilt[1] * side, -tilt[2] * side)
    const back = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: outer, roughness: 0.9, side: THREE.BackSide }))
    back.scale.set(1.1, 1.05, 1.1)
    back.position.z = -h * 0.03
    const edge = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: outer, roughness: 0.9 }))
    edge.scale.copy(back.scale)
    edge.position.copy(back.position)
    const front = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: inner, roughness: 0.85 }))
    front.scale.set(0.82, 0.86, 1)
    o.add(back, edge, front)
    s.attach(bone, o)
  }
}

export function blob(s: Sculpture, bone: string, at: V3, size: V3, color: string, roughness = 0.3) {
  const o = new THREE.Mesh(ball, gloss(color, roughness))
  o.position.set(...at)
  o.scale.set(...size)
  s.attach(bone, o)
  return o
}

/** Nose leather on the end of the muzzle, and the mouth under it. `from` is a point inside the muzzle. */
export function muzzle(s: Sculpture, bone: string, from: V3, size: V3, color: string, { dir = [0, 0.28, 1], mouth = 1, lip = '#4a2c26' }: { dir?: V3; mouth?: number; lip?: string } = {}) {
  const { at, dir: d } = s.skin(from, dir)
  blob(s, bone, at.clone().addScaledVector(d, size[2] * 0.15).toArray() as V3, size, color, 0.28)
  s.bare.push({ at, r: size[0] * 3.2 })
  if (!mouth) return
  const w = size[0] * 0.09
  const on = (x: number, y: number, z: number): V3 => {
    const p = s.skin(from, [x, y, z])
    return p.at.addScaledVector(p.dir, w * 0.5).toArray() as V3
  }
  horn(s, bone, [on(0, 0.05, 1), on(0, -0.18, 1), on(0, -0.42, 1)], w, w, lip)
  for (const k of [1, -1]) horn(s, bone, [on(0, -0.42, 1), on(0.35 * k * mouth, -0.62, 0.95), on(0.8 * k * mouth, -0.5, 0.75)], w, w * 0.5, lip)
}

/** A tapering tube: antlers, tusks, whiskers, claws. */
export function horn(s: Sculpture, bone: string, points: V3[], r0: number, r1: number, color: string, roughness = 0.5) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  const N = 14, K = 7
  const g = new THREE.TubeGeometry(curve, N, 1, K)
  const p = g.attributes.position
  const n = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (K + 1)) / N
    const c = curve.getPointAt(t)
    const r = r0 + (r1 - r0) * t
    p.setXYZ(i, c.x + n.getX(i) * r, c.y + n.getY(i) * r, c.z + n.getZ(i) * r)
  }
  const o = new THREE.Mesh(g, gloss(color, roughness))
  s.attach(bone, o)
}

export function whiskers(s: Sculpture, bone: string, at: V3, len: number, color = '#ffffff') {
  for (const side of [1, -1]) for (const k of [-1, 0, 1]) {
    horn(s, bone, [[at[0] * side, at[1] + k * len * 0.05, at[2]], [(at[0] + len * 0.5) * side, at[1] + k * len * 0.13, at[2] - len * 0.02], [(at[0] + len) * side, at[1] + k * len * 0.2 - len * 0.08, at[2] - len * 0.18]], len * 0.012, len * 0.004, color)
  }
}

/* ---------- one at a time ---------- */

// Sculpting takes a moment per animal, so they queue: first come (us, then the trailhead), first made,
// with a breath between them for the page to stay responsive.
const queue: (() => void)[] = []
let working = false
let made = 0
const work = () => {
  const job = queue.shift()
  if (!job) { working = false; return }
  job()
  made++
  setTimeout(work, made < FIRST ? 0 : 24)
}
const FIRST = 3 // everyone in view at the trailhead

export const trailheadReady = () => made >= FIRST || (made > 0 && !working)

/** Every animal along the whole trail is made. */
export const allReady = () => made > 0 && !working

export function inTurn(job: () => void) {
  let off = false
  queue.push(() => { if (!off) job() })
  if (!working) { working = true; setTimeout(work, 0) }
  return () => { off = true }
}
