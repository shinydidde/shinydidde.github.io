// Trees, grass, flowers and earth. Leaves and needles are painted once on small
// textures and set on cards round real branches; everything is tinted per tree.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from './creatures'

const { lerp } = THREE.MathUtils

/** Two-sided leaves keep the lighting they were given instead of going dark on the back. */
export function evenLight(sh: { fragmentShader: string }) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
}

const CUT = 0.42 // foliage texture is cut out where it is more see-through than this

/** Foliage material: painted card, tinted by vertex and instance colour. */
export const foliage = (map: THREE.Texture, color: THREE.ColorRepresentation = '#ffffff') => {
  const m = new THREE.MeshStandardMaterial({ map, color, alphaTest: CUT, side: THREE.DoubleSide, vertexColors: true, roughness: 0.9 })
  m.onBeforeCompile = evenLight
  return m
}

/** Smaller and smaller copies that keep as much leaf as the original, so far-off trees neither thin out nor sparkle. */
function shrink(base: Uint8Array, size: number) {
  const cover = (d: Uint8Array, k: number) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] * k > CUT * 255) n++; return n / (d.length / 4) }
  const want = cover(base, 1)
  const levels = [{ data: base, width: size, height: size }]
  for (let from = base, n = size / 2; n >= 1; n /= 2) {
    const d = new Uint8Array(n * n * 4)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) {
      const at = (y * 2 * n * 2 + x * 2) * 4 + c
      d[(y * n + x) * 4 + c] = (from[at] + from[at + 4] + from[at + n * 8] + from[at + n * 8 + 4]) / 4
    }
    let [lo, hi] = [0.5, 6]
    for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2; if (cover(d, mid) < want) lo = mid; else hi = mid }
    const out = d.slice()
    for (let i = 3; i < out.length; i += 4) out[i] = Math.min(255, out[i] * hi)
    levels.push({ data: out, width: n, height: n })
    from = d
  }
  return levels
}

/** Canvas to texture, filling see-through pixels with a mid tone so leaf edges never go dark. `mask` goes into the green channel. */
function cutout(size: number, paint: (ctx: CanvasRenderingContext2D) => void, mask?: (ctx: CanvasRenderingContext2D) => void) {
  const draw = (how: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const ctx = c.getContext('2d')!
    how(ctx)
    return ctx.getImageData(0, 0, size, size).data
  }
  const data = draw(paint)
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 40) data[i] = data[i + 1] = data[i + 2] = 150
  if (mask) { const m = draw(mask); for (let i = 0; i < data.length; i += 4) data[i + 1] = m[i + 3] }
  // canvases run top down, data textures bottom up
  const flipped = new Uint8Array(data.length)
  for (let y = 0; y < size; y++) flipped.set(data.subarray(y * size * 4, (y + 1) * size * 4), (size - 1 - y) * size * 4)
  const t = new THREE.DataTexture(flipped, size, size)
  t.mipmaps = shrink(flipped, size)
  t.colorSpace = THREE.SRGBColorSpace
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

const grey = (v: number) => `rgb(${v},${v},${Math.round(v * 0.93)})`

/** A twig full of pointed leaves. */
export const leafTexture = () => cutout(256, ctx => {
  const rand = seeded(8)
  ctx.translate(128, 128)
  ctx.strokeStyle = grey(70)
  ctx.lineWidth = 2.5
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28 + rand()
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a) * 50, Math.sin(a) * 50, Math.cos(a + 0.3) * 92, Math.sin(a + 0.3) * 92); ctx.stroke()
  }
  for (let i = 0; i < 300; i++) {
    const r = Math.sqrt(rand()) * 104
    const a = rand() * 6.28
    const v = 92 + (i / 300) * 110 + rand() * 50 // later leaves lie on top and catch more light
    ctx.save()
    ctx.translate(Math.cos(a) * r, Math.sin(a) * r)
    ctx.rotate(a + (rand() - 0.5) * 2)
    const L = 8 + rand() * 6
    ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(-2, -L * 0.62, L, 0); ctx.quadraticCurveTo(-2, L * 0.62, -L, 0)
    ctx.fillStyle = grey(v); ctx.fill()
    ctx.strokeStyle = grey(v * 0.72); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L * 0.8, 0); ctx.stroke()
    ctx.restore()
  }
})

/** Lays out a fir bough, stem at the bottom: side shoots getting shorter toward the tip, each a little out of line. */
function bough(ctx: CanvasRenderingContext2D, along: (x: number, y: number, a: number, len: number, rand: () => number) => void) {
  const rand = seeded(3)
  ctx.scale(ctx.canvas.width / 256, ctx.canvas.width / 256)
  ctx.lineCap = 'round'
  for (let i = 0; i < 11; i++) {
    const t = i / 11
    for (const s of [-1, 1]) {
      const [x, y] = [128, 244 - (t + rand() * 0.05) * 200]
      const a = -Math.PI / 2 + s * (1.0 - t * 0.3 + (rand() - 0.5) * 0.22)
      const len = ((1 - t) * 88 + 18) * (0.72 + rand() * 0.34)
      along(x, y, a, len, rand)
      // twigs off the longer shoots
      if (len > 42) for (const k of [0.42, 0.68]) along(x + Math.cos(a) * len * k, y + Math.sin(a) * len * k, a + (rand() < 0.5 ? -0.75 : 0.75), len * 0.32, rand)
    }
  }
  along(128, 252, -Math.PI / 2, 238, rand)
}
/** Red: how light each needle is. Green: where snow would settle. */
export const needleTexture = () => cutout(512, ctx => bough(ctx, (x, y, a, len, rand) => {
  ctx.strokeStyle = grey(70); ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke()
  for (let t = 0; t < len; t += 1.25) for (const s of [-1, 1]) {
    const L = (6.5 + rand() * 4) * (t > len - 6 ? 0.7 : 1)
    const b = a + s * (0.62 + rand() * 0.4)
    const [px, py] = [x + Math.cos(a) * t, y + Math.sin(a) * t]
    ctx.strokeStyle = grey(118 + rand() * 92 + (t / len) * 45); ctx.lineWidth = 1.15
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(b) * L, py + Math.sin(b) * L); ctx.stroke()
  }
}), ctx => bough(ctx, (x, y, a, len) => {
  const r = seeded(Math.round(x * 7 + y * 13))
  for (let t = len * 0.12; t < len; t += 3) {
    if (r() < 0.22) continue
    const [px, py] = [x + Math.cos(a) * t, y + Math.sin(a) * t]
    const R = 4 + r() * 5
    const g = ctx.createRadialGradient(px, py, 0, px, py, R)
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.55, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(px, py, R, 0, 7); ctx.fill()
  }
}))

/** Fir needles; `userData.snow` (0 to 1) whitens the upper side of the boughs and only dusts the underside. */
export function firMaterial(color = '#ffffff') {
  const m = foliage(needleTexture(), color)
  const snow = m.userData.snow = { value: 0 }
  m.onBeforeCompile = sh => {
    evenLight(sh)
    sh.uniforms.uSnow = snow
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnow;')
      .replace('#include <map_fragment>', `
        vec4 needle = texture2D(map, vMapUv);
        diffuseColor *= vec4(needle.r * vec3(1.0, 1.0, 0.88), needle.a);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (uSnow > 0.0) {
          vec3 facing = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
          float upper = mix(0.4, 1.0, smoothstep(-0.15, 0.4, dot(facing, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0) * (0.72 + 0.4 * needle.r), uSnow * upper * smoothstep(0.3, 0.8, needle.g));
        }`)
  }
  return m
}

function tiled(size: number, repeat: boolean, paint: (ctx: CanvasRenderingContext2D, rand: () => number) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  paint(c.getContext('2d')!, seeded(17))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** Turf seen from above and trodden earth, side by side in one tile: near-white, it only adds grain. */
export const groundTexture = () => tiled(512, true, (ctx, rand) => {
  ctx.fillStyle = grey(222)
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 9000; i++) {
    const x = rand() * 512, y = rand() * 512, a = rand() * 6.28, L = 4 + rand() * 9
    ctx.strokeStyle = `rgba(${rand() < 0.55 ? '70,70,60' : '255,255,250'},${0.1 + rand() * 0.22})`
    ctx.lineWidth = 1 + rand()
    // drawn again across the edges so the tile repeats cleanly
    for (const ox of [0, x < 14 ? 512 : -512]) for (const oy of [0, y < 14 ? 512 : -512]) {
      ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L); ctx.stroke()
    }
  }
})

export const barkTexture = () => tiled(128, true, (ctx, rand) => {
  ctx.fillStyle = grey(190)
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 260; i++) {
    ctx.strokeStyle = `rgba(${rand() < 0.6 ? '40,30,24' : '255,246,232'},${0.15 + rand() * 0.35})`
    ctx.lineWidth = 1 + rand() * 2.5
    const x = rand() * 128, y = rand() * 128
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (rand() - 0.5) * 8, y + 10, x + (rand() - 0.5) * 6, y + 14 + rand() * 26); ctx.stroke()
  }
})

/** Gives a geometry one grey per vertex, multiplied into its colour. */
function shade(g: THREE.BufferGeometry, tone: (x: number, y: number, z: number) => number) {
  const p = g.attributes.position
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) col.fill(tone(p.getX(i), p.getY(i), p.getZ(i)), i * 3, i * 3 + 3)
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}

function join(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts)
  parts.forEach(p => p.dispose())
  return g
}

function limb(points: [number, number, number][], r0: number, r1: number, sides = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  const g = new THREE.TubeGeometry(curve, 8, 1, sides)
  const p = g.attributes.position
  const n = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / 8
    const r = lerp(r0, r1, Math.pow(t, 0.8)) * (t === 0 ? 1.45 : 1) // flared foot
    const c = curve.getPointAt(t)
    p.setXYZ(i, c.x + n.getX(i) * r, c.y + n.getY(i) * r, c.z + n.getZ(i) * r)
  }
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 2, uv.getX(i) * 3)
  return g
}

type Clump = [x: number, y: number, z: number, r: number]

/** Leaves on cards, gathered in flattened clumps: bright on top, dark underneath and inside. */
function crown(clumps: Clump[], cards: number, rand: () => number, size: number) {
  const total = clumps.reduce((n, c) => n + c[3] ** 2, 0)
  const centre = clumps.reduce((v, [x, y, z, r]) => v.addScaledVector(new THREE.Vector3(x, y, z), r * r / total), new THREE.Vector3())
  const leaves: THREE.BufferGeometry[] = []
  for (const [cx, cy, cz, r] of clumps) {
    const n = Math.round((cards * r * r) / total)
    const own = 0.86 + rand() * 0.28
    for (let i = 0; i < n; i++) {
      const u = 1 - (2 * (i + 0.5)) / n
      const a = i * 2.39996
      const flat = Math.sqrt(1 - u * u)
      const dir = new THREE.Vector3(Math.cos(a) * flat, u, Math.sin(a) * flat)
      const far = r * (0.45 + rand() * 0.62) // ragged edge
      const at = new THREE.Vector3(cx + dir.x * far, cy + dir.y * far * 0.66, cz + dir.z * far)
      const s = size * (0.7 + rand() * 0.6)
      const g = new THREE.PlaneGeometry(s, s)
      g.rotateZ(rand() * 6.28)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().add(new THREE.Vector3(rand() - 0.5, rand() - 0.3, rand() - 0.5).multiplyScalar(1.6)).normalize()))
      g.translate(at.x, at.y, at.z)
      const nrm = g.attributes.normal
      const p = g.attributes.position
      for (let k = 0; k < 4; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, k)
        const out = v.clone().sub(centre).normalize().lerp(v.sub(new THREE.Vector3(cx, cy, cz)).normalize(), 0.68).normalize()
        nrm.setXYZ(k, out.x, out.y, out.z)
      }
      const lit = own * lerp(0.42, 1.12, THREE.MathUtils.smoothstep(dir.y * far / r, -0.65, 0.6)) * (0.88 + rand() * 0.24)
      leaves.push(shade(g, () => lit))
    }
  }
  return join(leaves)
}

/** Broadleaf tree 4.6 tall: a leaning trunk, limbs that fork, and a crown with gaps in it. No two seeds alike. `full`: leaves from low down, as in thick forest. */
export function leafTree(cards: number, seed: number, spread = 1, full = false) {
  const rand = seeded(seed)
  const [lx, lz] = [(rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5]
  const wood = [limb([[0, -0.12, 0], [lx * 0.3, 0.8, lz * 0.1], [lx * 0.5, 1.7, lz * 0.8], [lx, 3.5, lz]], 0.16, 0.035, 9)]
  const clumps: Clump[] = [[lx, 4.0, lz, 0.62], [lx + 0.3, 3.55, lz - 0.25, 0.5]]
  const limbs = full ? 12 : 7
  for (let i = 0; i < limbs; i++) {
    const t = (i + rand() * 0.7) / limbs
    const a = i * 2.39996 + rand() * 0.9
    const reach = spread * (full ? 1.25 * Math.sin(Math.PI * lerp(0.22, 0.86, t)) : lerp(1.5, 0.75, t)) * (0.72 + rand() * 0.5)
    const from: [number, number, number] = [lx * (0.25 + t * 0.5), full ? 0.95 + t * 2.1 : 1.25 + t * 1.5, lz * (0.3 + t * 0.6)]
    const y = full ? 1.35 + t * 2.5 + rand() * 0.3 : 2.05 + t * 1.6 + rand() * 0.35
    const end: [number, number, number] = [from[0] + Math.cos(a) * reach, y, from[2] + Math.sin(a) * reach]
    const mid: [number, number, number] = [lerp(from[0], end[0], 0.5), lerp(from[1], y, 0.36), lerp(from[2], end[2], 0.5)]
    wood.push(limb([from, mid, end], 0.06, 0.014, 5))
    clumps.push([...end, 0.42 + rand() * 0.24])
    // a side branch with leaves of its own
    const b = a + (rand() < 0.5 ? -1 : 1) * (0.6 + rand() * 0.5)
    const side: [number, number, number] = [mid[0] + Math.cos(b) * reach * 0.5, y + 0.12 + rand() * 0.4, mid[2] + Math.sin(b) * reach * 0.5]
    wood.push(limb([mid, [lerp(mid[0], side[0], 0.55), lerp(mid[1], side[1], 0.4), lerp(mid[2], side[2], 0.55)], side], 0.032, 0.01, 4))
    clumps.push([...side, 0.34 + rand() * 0.22])
  }
  return { wood: join(wood), leaves: crown(clumps, cards, rand, 0.56) }
}

/** Undergrowth, knee to waist high. */
export function bush(cards: number) {
  const rand = seeded(63)
  return crown(Array.from({ length: 6 }, (_, i): Clump => [Math.cos(i * 1.2) * 0.34 * rand(), 0.16 + rand() * 0.26, Math.sin(i * 1.2) * 0.4 * rand(), 0.24 + rand() * 0.14]), cards, rand, 0.3)
}

/** A spray of long narrow leaves, hanging. */
export const bambooTexture = () => cutout(256, ctx => {
  const rand = seeded(19)
  for (let i = 0; i < 74; i++) {
    const [x, y] = [128 + (rand() - 0.5) * 150, 20 + rand() * 120]
    const a = Math.PI / 2 + (x - 128) / 130 + (rand() - 0.5) * 0.9
    const L = 46 + rand() * 42
    const v = 105 + (i / 74) * 95 + rand() * 45
    ctx.save(); ctx.translate(x, y); ctx.rotate(a)
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.35, -L * 0.13, L, 0); ctx.quadraticCurveTo(L * 0.35, L * 0.13, 0, 0)
    ctx.fillStyle = grey(v); ctx.fill()
    ctx.restore()
  }
})

/** A stand of bamboo about 6 tall: jointed canes that lean apart and bow at the top under their leaves. */
export function bamboo(canes: number) {
  const rand = seeded(27)
  const wood: THREE.BufferGeometry[] = []
  const leaves: THREE.BufferGeometry[] = []
  for (let i = 0; i < canes; i++) {
    const a = i * 2.39996 + rand() * 0.6
    const out = 0.1 + 0.5 * Math.sqrt(i / canes)
    const tall = 4.2 + rand() * 1.9
    const lean = 0.35 + out * 1.5 + rand() * 0.5
    const [cx, cz] = [Math.cos(a), Math.sin(a)]
    const at = (t: number) => new THREE.Vector3(cx * (out + lean * (0.3 * t + 0.9 * t ** 3)), tall * (t - 0.13 * t ** 4), cz * (out + lean * (0.3 * t + 0.9 * t ** 3)))
    const g = limb([0, 0.25, 0.5, 0.75, 1].map(t => at(t).toArray() as [number, number, number]), 0.036, 0.009, 6)
    const own = 0.8 + rand() * 0.4
    wood.push(shade(g, (_x, y) => own * (((y * 2.6) % 1 + 1) % 1 < 0.1 ? 0.55 : 1) * lerp(0.6, 1.1, Math.min(1, y / 2.5))))
    const sprays = 9
    for (let k = 0; k < sprays; k++) {
      const t = lerp(0.36, 1, (k + rand() * 0.8) / sprays)
      const p = at(Math.min(1, t))
      const s = lerp(0.95, 0.62, t) * (0.8 + rand() * 0.4)
      const spray = new THREE.PlaneGeometry(s, s).translate(0, -s * 0.36, 0).rotateX((rand() - 0.5) * 0.9).rotateY(rand() * 6.28).translate(p.x, p.y, p.z)
      const n = spray.attributes.normal
      const dir = new THREE.Vector3(p.x, 0, p.z).normalize().multiplyScalar(0.7).add(new THREE.Vector3(0, 0.6 + t * 0.4, 0)).normalize()
      for (let q = 0; q < 4; q++) n.setXYZ(q, dir.x, dir.y, dir.z)
      const lit = lerp(0.6, 1.15, t) * (0.85 + rand() * 0.3)
      leaves.push(shade(spray, () => lit))
    }
  }
  return { wood: join(wood), leaves: join(leaves) }
}

/** A pebble. */
export function pebble() {
  const g = new THREE.IcosahedronGeometry(0.05, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(p.getX(i) * 60 + p.getZ(i) * 45); p.setXYZ(i, p.getX(i) * 1.25 * k, p.getY(i) * 0.6, p.getZ(i) * k) }
  g.computeVertexNormals()
  return g
}

/**
 * Fir about 4.4 tall. Boughs wind up the trunk one by one: they droop, turn up
 * at the tip and get shorter toward the top. Each is two sprays leaning to
 * either side of its stem, so it has body from every direction.
 */
export function firTree(boughs: number) {
  const rand = seeded(12)
  const parts: THREE.BufferGeometry[] = []
  const v = new THREE.Vector3()
  for (let i = 0; i < boughs; i++) {
    const t = Math.pow((i + 0.5) / boughs, 0.86) // closer together toward the top
    const y = lerp(0.55, 4.12, t) + (rand() - 0.5) * 0.1
    const len = lerp(1.42, 0.24, Math.pow(t, 0.92)) * (0.78 + rand() * 0.36)
    const turn = i * 2.39996 + (rand() - 0.5) * 0.5
    const rise = lerp(-0.3, 0.75, Math.pow(t, 1.5)) + (rand() - 0.5) * 0.2 // low boughs hang, high ones reach up
    const tone = 0.86 + rand() * 0.5 // every bough its own shade, so they stand apart
    for (const side of [-1, 1]) {
      const g = new THREE.PlaneGeometry(len * 0.8, len, 1, 3)
      g.translate(0, len / 2, 0)
      const lean = side * (0.42 + rand() * 0.3)
      const p = g.attributes.position
      const n = g.attributes.normal
      for (let k = 0; k < p.count; k++) {
        const along = p.getY(k) / len
        const across = p.getX(k)
        const drop = len * (-0.3 * Math.sin(along * 2.3) + 0.2 * along * along) // sags, then the tip lifts
        v.set(across * Math.cos(lean), Math.sin(rise) * along * len + drop - Math.abs(across) * 0.12 + across * Math.sin(lean), Math.cos(rise) * along * len)
        v.applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn)
        p.setXYZ(k, v.x, v.y + y, v.z)
        // lit as part of one round, full tree
        v.setY(0).normalize().multiplyScalar(0.8).add(THREE.Object3D.DEFAULT_UP.clone().multiplyScalar(0.5 + along * 0.3)).normalize()
        n.setXYZ(k, v.x, v.y, v.z)
      }
      parts.push(shade(g, (x, _y, z) => tone * lerp(0.36, 1.45, Math.pow(Math.min(1, Math.hypot(x, z) / len), 1.4)))) // dark in the heart of the tree
    }
  }
  // leading shoot
  for (const a of [0, 1.57]) parts.push(shade(new THREE.PlaneGeometry(0.2, 0.52, 1, 1).translate(0, 4.3, 0).rotateY(a), () => 1))
  return join(parts)
}
export const firTrunk = () => limb([[0, -0.1, 0], [0.02, 1.2, 0], [0, 2.6, 0.02], [0, 4, 0]], 0.13, 0.02, 7)

/** A clump of arching blades, dark at the root and bright at the tip. */
export function grassClump(blades: number) {
  const rand = seeded(44)
  const pos: number[] = []
  const nrm: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (let i = 0; i < blades; i++) {
    const a = rand() * 6.283
    const out = Math.sqrt(rand()) * 0.27
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out]
    const face = rand() * 6.283
    const lean = a + (rand() - 0.5) * 1.6
    const h = 0.1 + Math.pow(rand(), 1.6) * 0.3
    const bend = h * (0.25 + rand() * 0.6)
    const w = 0.0048 + rand() * 0.0045
    const tint = 0.7 + rand() * 0.5
    const first = pos.length / 3
    for (let k = 0; k < 3; k++) {
      const t = k / 3
      const cx = x + Math.cos(lean) * bend * t * t, cz = z + Math.sin(lean) * bend * t * t
      const ww = w * (1 - t * 0.55)
      for (const s of [-1, 1]) {
        pos.push(cx + Math.cos(face) * ww * s, h * t, cz + Math.sin(face) * ww * s)
        nrm.push(Math.cos(lean) * 0.25, 0.95, Math.sin(lean) * 0.25)
        col.push(...Array(3).fill(lerp(0.36, 1.15, t) * tint))
      }
      if (k < 2) idx.push(first + k * 2, first + k * 2 + 1, first + k * 2 + 2, first + k * 2 + 1, first + k * 2 + 3, first + k * 2 + 2)
    }
    pos.push(x + Math.cos(lean) * bend, h * 0.94, z + Math.sin(lean) * bend)
    nrm.push(0, 1, 0)
    col.push(...Array(3).fill(1.2 * tint))
    idx.push(first + 4, first + 5, first + 6)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

/** Wild flower: cupped petals, a golden centre, and a stem with two leaves. */
export function flower() {
  const petals = Array.from({ length: 7 }, (_, i) => {
    const g = new THREE.CircleGeometry(0.036, 7).scale(0.62, 1, 1).translate(0, 0.04, 0)
    const p = g.attributes.position
    for (let k = 0; k < p.count; k++) p.setZ(k, p.getY(k) ** 2 * 3.2)
    g.rotateX(-Math.PI / 2).rotateY((i / 7) * 6.283)
    g.computeVertexNormals()
    return shade(g, (x, _y, z) => lerp(0.72, 1.08, Math.min(1, Math.hypot(x, z) / 0.07))).translate(0, 0.33, 0)
  })
  const tilt = (g: THREE.BufferGeometry) => g.translate(0, -0.33, 0).rotateX(0.5).translate(0, 0.33, 0)
  const leaf = (a: number, y: number) => new THREE.CircleGeometry(0.05, 6).scale(0.28, 1, 1).translate(0, 0.05, 0).rotateX(0.9).rotateY(a).translate(0, y, 0)
  return {
    petals: tilt(join(petals)),
    heart: tilt(new THREE.SphereGeometry(0.016, 8, 5).scale(1, 0.6, 1).translate(0, 0.338, 0)),
    stem: join([new THREE.CylinderGeometry(0.005, 0.007, 0.33, 5).translate(0, 0.165, 0), leaf(0.4, 0.08), leaf(3.3, 0.13)]),
  }
}

/** Pulls a theme colour toward what leaves and turf really look like. */
export function natural(hex: string, amount: number) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl, THREE.SRGBColorSpace)
  const green = hsl.h > 0.2 && hsl.h < 0.48 && hsl.s > 0.12
  if (green) hsl.h = lerp(hsl.h, 0.265, amount) // blue-greens and limes both settle near moss
  return `#${c.setHSL(hsl.h, hsl.s * (1 - amount * (green ? 0.48 : 0.3)), hsl.l * (1 - amount * (green ? 0.2 : 0.08)), THREE.SRGBColorSpace).getHexString()}`
}
