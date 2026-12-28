'use client'

// The city: a promenade under trees, house fronts on both sides, shops named
// after what I work with, and lamps that come on at dusk. Everything that stands
// still is put into a few big meshes per stretch of the way, so it stays cheap.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { seeded, softDot } from './creatures'
import type { Sky } from './nature'

const { lerp, smoothstep } = THREE.MathUtils

/** From the middle of the way: the promenade, the green strip with the trees, the street, the houses. */
export const CITY = { walk: 1.35, green: 4.5, front: 7.7 }

export type Lie = {
  pathX: (d: number) => number
  heading: (d: number) => number
  groundY: (x: number, z: number) => number
  end: number // where the houses stop and the park begins
  pond: { d: number; r: number }
  /** How high something may be at x, d without covering my name in the sky. */
  room: (x: number, d: number) => number
}

/* ---------- a workshop for shapes ---------- */

type Bin = { pos: number[]; nor: number[]; uv: number[]; col: number[]; glow: number[]; idx: number[] }
const bin = (): Bin => ({ pos: [], nor: [], uv: [], col: [], glow: [], idx: [] })
const KINDS = ['plaster', 'brick', 'trim', 'glass', 'sign'] as const
type Kind = (typeof KINDS)[number]
type Bins = Record<Kind, Bin>
const BOX = new THREE.BoxGeometry(1, 1, 1)
const [v, n, c, m, m2, one, q, e] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Color(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3(1, 1, 1), new THREE.Quaternion(), new THREE.Euler()]

export class Yard {
  at = new THREE.Matrix4()
  constructor(public bins: Bins) {}
  stand(x: number, y: number, z: number, turn: number) { this.at.makeRotationY(turn).setPosition(x, y, z); return this }
  put(kind: Kind, geo: THREE.BufferGeometry, color: string, [x, y, z]: number[], size: number[] = [1, 1, 1], turn: number[] = [0, 0, 0], glow = 0, shade?: (y: number) => number) {
    const b = this.bins[kind]
    m2.compose(v.set(x, y, z), q.setFromEuler(e.set(turn[0], turn[1], turn[2])), one.set(size[0], size[1], size[2]))
    m.multiplyMatrices(this.at, m2)
    const nm = new THREE.Matrix3().getNormalMatrix(m)
    const { position: p, normal: pn, uv } = geo.attributes
    const first = b.pos.length / 3
    c.set(color)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const local = v.clone().applyMatrix4(m2)
      v.applyMatrix4(m)
      n.fromBufferAttribute(pn, i)
      const wall = kind === 'plaster' || kind === 'brick'
      const side = Math.abs(n.x) > 0.5
      n.applyMatrix3(nm).normalize()
      b.pos.push(v.x, v.y, v.z)
      b.nor.push(n.x, n.y, n.z)
      // walls count in metres, so bricks are the same size on every house
      if (wall) b.uv.push(side ? local.z : local.x, local.y)
      else b.uv.push(uv.getX(i), uv.getY(i))
      const k = shade ? shade(local.y) : 1
      b.col.push(c.r * k, c.g * k, c.b * k)
      b.glow.push(glow)
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) b.idx.push(first + geo.index.getX(i))
    else for (let i = 0; i < p.count; i++) b.idx.push(first + i)
    return this
  }
  box(kind: Kind, color: string, x: number, y: number, z: number, w: number, h: number, d: number, turn?: number[]) { return this.put(kind, BOX, color, [x, y, z], [w, h, d], turn) }
}
const made = ({ pos, nor, uv, col, glow, idx }: Bin) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

/* ---------- houses ---------- */

export const PANE = new THREE.PlaneGeometry(1, 1)
export const LEAF = new THREE.IcosahedronGeometry(1, 1)
export const POT = new THREE.CylinderGeometry(1, 0.78, 1, 14)
export const ROD = new THREE.CylinderGeometry(1, 1, 1, 8)
const RING = new THREE.TorusGeometry(1, 0.05, 6, 24)
const GABLE = (() => { // a roof one unit wide, high and deep, sloping to the front and the back
  const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.22, 1), new THREE.Vector2(-0.22, 1)])
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2)
})()
const PLASTER = ['#e9c9b4', '#d9e0cf', '#f0e4cc', '#c9d8e2', '#e6b7a9', '#ecdcc0', '#cfc3dc', '#bfd3c6']
const BRICK = ['#b0654a', '#9a5644', '#c08360', '#8f5a4c']
const SHOP = ['#1f5c55', '#7a2f45', '#27406b', '#4d3b69', '#2f5d3a', '#83405e']
const CLOTH = ['#d91f3c', '#2a8f86', '#3b6fd0', '#8a5fd0', '#d8588f', '#3f9a56']
const BLOOM = ['#e8486f', '#f7a8c8', '#ffffff', '#b58be8', '#f4d35e']
export const WORDS = ['React', 'Next.js', 'TypeScript', 'Vue', 'GraphQL', 'Three.js']
const pick = <T,>(list: T[], r: number) => list[Math.floor(r * list.length) % list.length]

export function flowers(y: Yard, rand: () => number, x: number, h: number, z: number, w: number) {
  y.box('trim', '#7b4a34', x, h, z, w, 0.17, 0.2)
  const k = Math.round(w * 9)
  const col = pick(BLOOM, rand())
  for (let i = 0; i < k; i++) {
    const [fx, r] = [x + ((i + 0.5) / k - 0.5) * w, rand()]
    y.put('trim', LEAF, r < 0.5 ? '#4d7f36' : col, [fx, h + 0.11 + rand() * 0.09, z + (rand() - 0.3) * 0.12], [0.075, 0.07, 0.07])
  }
}

function pane(y: Yard, rand: () => number, x: number, h: number, w: number, t: number, frame: string, lit = 0.5, z = 0.015) {
  y.put('glass', PANE, '#ffffff', [x, h, z], [w, t, 1], [0, 0, 0], rand() < lit ? 0.45 + rand() * 0.55 : 0)
  y.box('trim', frame, x, h, z + 0.02, 0.045, t, 0.04)
  y.box('trim', frame, x, h + t * 0.2, z + 0.02, w, 0.045, 0.04)
}

/** `bare`: the side wall that can be seen from the way (-1 left, 1 right), if no other house stands against it. */
type House = { w: number; floors: number; plain?: boolean; flat?: boolean; bare?: number | number[]; deck?: boolean; word: number; snow: boolean }
export const [GROUND, FLOOR] = [3.05, 2.65]

export function house(y: Yard, rand: () => number, { w, floors, plain, flat, bare, deck, word, snow }: House) {
  const brick = rand() < 0.4
  const wall = pick(brick ? BRICK : PLASTER, rand())
  const kind = brick ? 'brick' : 'plaster'
  const stone = brick ? '#e7dcc8' : pick(['#f7f1e6', '#efe6d6', '#ffffff'], rand())
  const [deep, h] = [7, GROUND + floors * FLOOR]
  // walls, a little darker toward the street and under the eaves
  const shade = (at: number) => lerp(0.7, 1, smoothstep(at, -0.2, 1.6)) * lerp(1, 0.8, smoothstep(at, h - 0.7, h))
  const face = new THREE.PlaneGeometry(1, 1, 1, 10)
  y.put(kind, face, wall, [0, (h - 2) / 2, 0], [w, h + 2, 1], [0, 0, 0], 0, shade)
  for (const s of [-1, 1]) y.put(kind, BOX, wall, [s * (w / 2 - 0.02), (h - 2) / 2, -deep / 2], [0.04, h + 2, deep], [0, 0, 0], 0, a => shade(a) * 0.94)
  face.dispose()
  // roof
  const tile = snow ? '#eef3f8' : pick(['#8a4a38', '#4b5058', '#5b4a4a', '#9a5a42'], rand())
  if (deck) { /* something else is built on top */ }
  else if (!flat && rand() < 0.68) {
    const up = 1.1 + rand() * 0.6
    y.put('trim', GABLE, tile, [0, h + 0.28, -deep / 2], [deep + 0.3, up, w])
    if (!plain && rand() < 0.75) for (const x of w > 5.4 ? [-w / 4, w / 4] : [0]) { // dormers
      y.box('trim', stone, x, h + 0.75, -0.75, 1.05, 1, 1.3)
      y.box('trim', tile, x, h + 1.3, -0.7, 1.25, 0.1, 1.5)
      pane(y, rand, x, h + 0.75, 0.72, 0.72, stone, 0.6, -0.08)
    }
    y.box('trim', '#8d5a48', w * (rand() - 0.5) * 0.6, h + up + 0.45, -deep / 2, 0.6, 1, 0.5)
  } else {
    y.box('trim', stone, 0, h + 0.5, -0.12, w, 0.5, 0.22)
    y.box('trim', tile, 0, h + 0.28, -deep / 2, w, 0.1, deep)
  }
  for (const bareSide of bare ? [bare].flat() : []) { // windows round the corner, and ivy
    const front = y.at.clone()
    y.at.multiply(new THREE.Matrix4().makeRotationY((bareSide * Math.PI) / 2).setPosition(bareSide * (w / 2), 0, -deep / 2))
    for (let f = 0; f <= floors; f++) for (const x of [-1.9, 0.1, 2.1]) {
      if (rand() < 0.2) continue
      const my = f ? GROUND + (f - 1) * FLOOR + 1.42 : 1.75
      pane(y, rand, x, my, 0.8, 1.4, '#f6f2ea', 0.5, 0.02)
      y.box('trim', stone, x, my - 0.77, 0.08, 1.12, 0.1, 0.2)
      y.box('trim', stone, x, my + 0.79, 0.05, 1.1, 0.16, 0.13)
      for (const s of [-1, 1]) y.box('trim', stone, x + s * 0.46, my, 0.03, 0.12, 1.44, 0.1)
    }
    const tall = 2 + rand() * (h - 2.6)
    for (let i = 0; i < 150; i++) { // thick below, thinner higher up
      const up = rand() ** 1.5
      y.put('trim', LEAF, pick(['#3f6d34', '#4f8340', '#2f5a30', '#668f45'], rand()), [-2.9 + (rand() - 0.5) * 1.5 * (1 - up * 0.75), up * tall, 0.05 + rand() * 0.08], [0.15 + rand() * 0.08, 0.13 + rand() * 0.07, 0.07], [rand(), rand() * 6, rand() * 6])
    }
    y.at.copy(front)
  }
  y.box('trim', stone, 0, h + 0.18, 0.1, w + 0.06, 0.2, 0.5)
  y.box('trim', stone, 0, h - 0.02, 0.05, w, 0.2, 0.26)
  // upper floors
  const bays = Math.max(2, Math.round(w / 1.65))
  const balcony = !plain && rand() < 0.4 ? Math.floor(rand() * bays) : -1
  const boxes = !plain && rand() < 0.65
  const shutters = !plain && !brick && rand() < 0.35 ? pick(['#5f8a86', '#6d7f9c', '#7f9a6a', '#8a5f6c'], rand()) : null
  for (let f = 0; f < floors; f++) {
    const mid = GROUND + f * FLOOR + 1.42
    for (let b = 0; b < bays; b++) {
      const x = ((b + 0.5) / bays - 0.5) * (w - 0.35)
      const tall = b === balcony ? 2.0 : 1.55
      const my = b === balcony ? mid - 0.22 : mid
      pane(y, rand, x, my, 0.86, tall, '#f6f2ea')
      if (plain) { y.box('trim', stone, x, my - tall / 2 - 0.05, 0.05, 1.1, 0.1, 0.14); continue }
      for (const s of [-1, 1]) y.box('trim', stone, x + s * 0.5, my, 0.04, 0.14, tall + 0.1, 0.12)
      y.box('trim', stone, x, my + tall / 2 + 0.12, 0.06, 1.26, 0.2, 0.18)
      if (shutters && b !== balcony) for (const s of [-1, 1]) y.box('trim', shutters, x + s * 0.76, my, 0.03, 0.36, tall, 0.06)
      if (b === balcony) {
        const at = my - tall / 2 - 0.06
        y.box('trim', stone, x, at, 0.42, 1.5, 0.12, 0.9)
        y.box('trim', '#26282e', x, at + 0.86, 0.84, 1.5, 0.05, 0.05)
        for (const s of [-1, 1]) y.box('trim', '#26282e', x + s * 0.73, at + 0.86, 0.42, 0.05, 0.05, 0.86)
        for (let i = 0; i <= 10; i++) y.box('trim', '#26282e', x - 0.73 + i * 0.146, at + 0.45, 0.84, 0.022, 0.8, 0.022)
        flowers(y, rand, x, at + 0.8, 0.94, 1.3)
      } else {
        y.box('trim', stone, x, my - tall / 2 - 0.05, 0.09, 1.2, 0.1, 0.24)
        if (boxes && (f + b) % 2 === 0) flowers(y, rand, x, my - tall / 2 + 0.08, 0.2, 0.86)
      }
    }
  }
  if (plain) return
  // the shop
  const paint = pick(SHOP, rand())
  y.box('trim', paint, 0, 1.36, 0.06, w - 0.24, 2.9, 0.14)
  y.box('trim', paint, 0, 2.62, 0.16, w - 0.2, 0.44, 0.16)
  y.box('trim', stone, 0, 2.92, 0.14, w, 0.14, 0.34)
  y.box('trim', '#8d857b', 0, -0.4, 0.12, w, 1, 0.24)
  const door = rand() < 0.5 ? -1 : 1
  const dx = door * (w / 2 - 0.85)
  y.put('glass', PANE, '#ffffff', [dx, 1.32, 0.14], [0.78, 1.95, 1], [0, 0, 0], 0.7)
  y.box('trim', pick(CLOTH, rand()), dx, 0.52, 0.16, 0.8, 0.62, 0.05)
  y.box('trim', '#d9b45a', dx - door * 0.3, 1.15, 0.2, 0.04, 0.26, 0.05)
  const [sw, sx] = [w - 2.0, -door * 0.68]
  y.put('glass', PANE, '#ffffff', [sx, 1.42, 0.145], [sw, 1.62, 1], [0, 0, 0], 0.95)
  for (let i = 1; i < Math.round(sw / 1.1); i++) y.box('trim', paint, sx - sw / 2 + (i * sw) / Math.round(sw / 1.1), 1.42, 0.17, 0.06, 1.62, 0.05)
  // an awning in stripes
  if (rand() < 0.72) {
    const [cloth, stripes] = [pick(CLOTH, rand()), Math.round(sw / 0.3)]
    for (let i = 0; i < stripes; i++) {
      const x = sx - sw / 2 + ((i + 0.5) * sw) / stripes
      y.box('trim', i % 2 ? '#fbf6ec' : cloth, x, 2.2, 0.72, sw / stripes, 0.035, 1.22, [0.42, 0, 0])
      y.box('trim', i % 2 ? '#fbf6ec' : cloth, x, 1.88, 1.275, sw / stripes, 0.2, 0.025)
    }
  }
  // the name of the shop hangs out over the street, so it faces whoever walks by
  if (word >= 0) {
    const [k, sx2] = [(word % WORDS.length) / WORDS.length, -door * (w / 2 - 0.3)]
    y.box('trim', '#26282e', sx2, 3.6, 0.75, 0.04, 0.04, 1.5)
    y.box('trim', '#26282e', sx2, 3.24, 0.86, 0.07, 0.6, 1.36)
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(1.3, 0.54)
      const uv = g.attributes.uv
      for (let i = 0; i < 4; i++) uv.setY(i, 1 - k - (1 - uv.getY(i)) / WORDS.length)
      y.put('sign', g, '#ffffff', [sx2 + s * 0.04, 3.24, 0.86], [1, 1, 1], [0, (s * Math.PI) / 2, 0])
      g.dispose()
    }
  }
  // pots by the door
  for (const s of [-1, 1]) {
    y.put('trim', POT, '#a8684a', [dx + s * 0.62, 0.2, 0.42], [0.19, 0.42, 0.19])
    y.put('trim', LEAF, '#3f7038', [dx + s * 0.62, 0.62, 0.42], [0.25, 0.3, 0.25])
    y.put('trim', LEAF, '#558a42', [dx + s * 0.6, 0.8, 0.45], [0.17, 0.2, 0.17])
  }
}

/* ---------- on the pavement ---------- */

const IRON = '#23302e'
function lamp(y: Yard) {
  y.put('trim', POT, IRON, [0, 0.18, 0], [0.14, 0.4, 0.14], [Math.PI, 0, 0])
  y.put('trim', ROD, IRON, [0, 1.6, 0], [0.045, 2.9, 0.045])
  y.put('trim', RING, IRON, [0, 0.8, 0], [0.07, 0.07, 0.5], [Math.PI / 2, 0, 0])
  y.box('trim', IRON, 0, 2.78, 0, 0.5, 0.04, 0.04)
  y.put('trim', POT, IRON, [0, 3.1, 0], [0.13, 0.1, 0.13], [Math.PI, 0, 0])
  y.put('glass', POT, '#ffffff', [0, 3.36, 0], [0.2, 0.42, 0.2], [0, 0, 0], 1.6)
  for (let i = 0; i < 4; i++) y.box('trim', IRON, Math.cos(i * 1.571) * 0.17, 3.36, Math.sin(i * 1.571) * 0.17, 0.025, 0.44, 0.025)
  y.put('trim', new THREE.ConeGeometry(0.27, 0.22, 14), IRON, [0, 3.68, 0])
  y.put('trim', LEAF, IRON, [0, 3.82, 0], [0.04, 0.06, 0.04])
}
function bench(y: Yard) {
  for (const s of [-1, 1]) {
    y.box('trim', IRON, s * 0.62, 0.22, 0, 0.06, 0.44, 0.42)
    y.box('trim', IRON, s * 0.62, 0.66, -0.2, 0.05, 0.5, 0.05, [-0.16, 0, 0])
  }
  for (let i = 0; i < 4; i++) y.box('trim', '#a9743f', 0, 0.46, -0.16 + i * 0.12, 1.6, 0.04, 0.095)
  for (let i = 0; i < 3; i++) y.box('trim', '#a9743f', 0, 0.62 + i * 0.13, -0.2 - i * 0.022, 1.6, 0.1, 0.035, [-0.16, 0, 0])
}
export const tube = (y: Yard, color: string, a: number[], b: number[], r: number) => {
  const [p, t] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const way = t.clone().sub(p)
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
  const mid = p.add(t).multiplyScalar(0.5)
  y.put('trim', ROD, color, [mid.x, mid.y, mid.z], [r, way.length(), r], [turn.x, turn.y, turn.z])
}
function bicycle(y: Yard, color: string) {
  for (const x of [-0.53, 0.53]) {
    y.put('trim', RING, '#1c1c1e', [x, 0.34, 0], [0.33, 0.33, 0.5])
    for (let i = 0; i < 6; i++) y.box('trim', '#b9bdc2', x, 0.34, 0, 0.008, 0.64, 0.008, [0, 0, (i * Math.PI) / 6])
  }
  const [crank, seat, head] = [[-0.08, 0.32, 0], [-0.22, 0.8, 0], [0.38, 0.78, 0]]
  tube(y, color, crank, seat, 0.018); tube(y, color, crank, head, 0.02); tube(y, color, seat, head, 0.018)
  tube(y, color, [-0.53, 0.34, 0], crank, 0.013); tube(y, color, [-0.53, 0.34, 0], seat, 0.012); tube(y, color, [0.53, 0.34, 0], [0.34, 0.95, 0], 0.017)
  y.box('trim', '#1c1c1e', 0.33, 0.96, 0, 0.04, 0.03, 0.5)
  y.box('trim', '#6b4128', -0.24, 0.86, 0, 0.26, 0.06, 0.13)
  y.box('trim', '#b08250', 0.56, 0.84, 0, 0.26, 0.2, 0.32) // a basket, with flowers
  for (let i = 0; i < 7; i++) y.put('trim', LEAF, i % 3 ? BLOOM[i % 5] : '#4d7f36', [0.48 + (i % 3) * 0.08, 0.98, -0.1 + (i % 4) * 0.07], [0.06, 0.055, 0.06])
}
export function cafe(y: Yard, cloth: string) {
  y.put('trim', ROD, '#f2ede2', [0, 0.72, 0], [0.38, 0.03, 0.38])
  y.put('trim', ROD, IRON, [0, 1.15, 0], [0.025, 2.3, 0.025])
  y.put('trim', ROD, IRON, [0, 0.03, 0], [0.24, 0.05, 0.24])
  y.put('trim', new THREE.ConeGeometry(1.15, 0.42, 8), cloth, [0, 2.36, 0])
  for (const x of [-0.13, 0.15]) y.put('trim', POT, '#ffffff', [x, 0.78, 0.12], [0.045, 0.08, 0.045])
  for (const a of [0.5, 2.6]) {
    const [x, z] = [Math.cos(a) * 0.68, Math.sin(a) * 0.68]
    y.put('trim', ROD, '#c79a5e', [x, 0.45, z], [0.2, 0.035, 0.2])
    for (let i = 0; i < 4; i++) y.box('trim', IRON, x + Math.cos(i * 1.57 + 0.8) * 0.15, 0.22, z + Math.sin(i * 1.57 + 0.8) * 0.15, 0.022, 0.44, 0.022)
    y.box('trim', '#c79a5e', x + Math.cos(a) * 0.19, 0.75, z + Math.sin(a) * 0.19, 0.34, 0.2, 0.025, [0, Math.PI / 2 - a, 0])
  }
}

/* ---------- laying it all out ---------- */

const STRETCH = 14
type Taken = { d: number; off: number; r: number }

function build({ pathX, heading, groundY, end, pond, room }: Lie, clear: Taken[], snow: boolean) {
  const rand = seeded(64)
  const parts = new Map<number, Bins>()
  const halos: number[] = []
  const bulbs: number[] = []
  const pools: number[] = []
  const yard = (d: number) => {
    const k = Math.floor(d / STRETCH)
    if (!parts.has(k)) parts.set(k, Object.fromEntries(KINDS.map(x => [x, bin()])) as Bins)
    return new Yard(parts.get(k)!)
  }
  /** Something `off` metres from the way, its front to the way (or turned by `turn`). */
  const place = (d: number, off: number, turn = 0) => {
    const h = heading(d)
    const [x, z] = [pathX(d) + Math.cos(h) * off, -d + Math.sin(h) * off]
    const s = Math.sign(off)
    return { x, z, y: yard(d).stand(x, groundY(x, z), z, Math.atan2(-s * Math.cos(h), -s * Math.sin(h)) + turn) }
  }

  // houses, side by side, a lane between every few
  let word = 0
  for (const s of [-1, 1]) {
    let d = 19 + (s > 0 ? 1.5 : 0)
    let alone = true // nothing stands against its near side
    let back = false
    for (let i = 0; d < end + 3; i++) {
      const w = 4.7 + rand() * 2.1
      const mid = d + w / 2
      const square = s > 0 && Math.abs(mid - pond.d) < pond.r + 5.5 // the houses step back round the pond
      const off = s * (CITY.front + (square ? 5.6 : 0))
      const x = pathX(mid) + off
      const space = Math.min(room(x, d), room(x - s * 0.6, d + w)) - GROUND
      const flat = space < FLOOR * 2 + 2.6
      const floors = Math.max(0, Math.min(1 + Math.floor(rand() * 3), Math.floor((space - (flat ? 0.8 : 2.6)) / FLOOR)))
      const at = place(mid, off)
      house(at.y, rand, { w, floors, flat, bare: alone || (square && !back) ? s : undefined, word: i % 2 ? word++ : -1, snow })
      if (i % 2 === 0 && !square) { const t = place(mid + 0.6, s * (CITY.front - 1.75)); cafe(t.y, pick(CLOTH, rand())) }
      else if (!square && rand() < 0.7) { const t = place(mid - 1, s * (CITY.front - 0.75), 0); bicycle(t.y, pick(CLOTH, rand())) }
      alone = i % 4 === 3 || (back && !square)
      back = square
      d += w + (i % 4 === 3 ? 2.6 : 0.02)
    }
    // taller ones behind
    for (let d2 = 34; d2 < end + 6; d2 += 8 + rand() * 5) {
      const off = s * (19 + rand() * 6)
      const floors = Math.min(3 + Math.floor(rand() * 3), Math.floor((room(pathX(d2) + off, d2 - 5) - GROUND - 2.8) / FLOOR))
      if (floors > 1) house(place(d2, off).y, rand, { w: 7 + rand() * 2, floors, plain: true, word: -1, snow })
    }
  }

  // and a row across the far side of the park, so the evening ends among lit windows
  for (let x = -34; x < 34;) {
    const w = 5 + rand() * 2.4
    const mid = pathX(end + 36) + x + w / 2
    if (Math.abs(x + w / 2) > 3.4) {
      const d = end + 36 - Math.abs(x) * 0.22
      house(yard(d).stand(mid, groundY(mid, -d) - 0.1, -d, -Math.sign(x) * 0.12), rand, { w, floors: Math.abs(x + w / 2) < 12 ? 1 : 2 + Math.floor(rand() * 2), word: -1, snow })
    }
    x += w + 0.05
  }

  // lamps on the edge of the green, benches between them
  const free = (d: number, off: number, r: number) => !clear.some(k => Math.hypot(d - k.d, off - k.off) < r + k.r * 0.35) && Math.hypot(d - pond.d, off - 4.6) > pond.r + r
  const posts: { x: number; y: number; z: number }[] = []
  for (let i = 0, d = 8.2; d < end + 7; d += 3.4, i++) { // each across from a tree
    const off = (i % 2 ? -1 : 1) * 4.2
    if (!free(d, off, 0.3)) continue
    const t = place(d, off)
    lamp(t.y)
    const top = groundY(t.x, t.z)
    halos.push(t.x, top + 3.36, t.z)
    pools.push(t.x, t.z)
    posts.push({ x: t.x, y: top + 2.8, z: t.z })
    if (i % 3 === 1 && free(d + 1.5, Math.sign(off) * 2.3, 1)) bench(place(d + 1.5, Math.sign(off) * 2.3).y)
  }
  // strings of bulbs over the last part of the way
  posts.filter(p => -p.z > end - 40).forEach((a, i, all) => {
    const b = all[i + 1]
    if (!b) return
    const y = yard(-a.z).stand(0, 0, 0, 0)
    const on = (t: number) => [lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 0.4 + 0.7, lerp(a.z, b.z, t)]
    for (let k = 0; k < 14; k++) {
      tube(y, '#2a2a2e', on(k / 14), on((k + 1) / 14), 0.007)
      const p = on((k + 0.5) / 14)
      y.put('glass', LEAF, '#ffffff', [p[0], p[1] - 0.06, p[2]], [0.032, 0.044, 0.032], [0, 0, 0], 1.8)
      bulbs.push(p[0], p[1] - 0.06, p[2])
    }
  })
  return { parts: [...parts].map(([k, b]) => ({ from: k * STRETCH, geos: KINDS.map(x => made(b[x])) })), halos, bulbs, pools }
}

/* ---------- surfaces ---------- */

function texture(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = el.height = size
  draw(el.getContext('2d')!)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}
/** 1.6 m of wall: bricks, or plaster that has seen some rain. */
const wallTexture = (brick: boolean) => {
  const t = texture(512, ctx => {
    const rand = seeded(brick ? 8 : 9)
    ctx.fillStyle = brick ? '#cfc4b8' : '#f2f2f2'
    ctx.fillRect(0, 0, 512, 512)
    if (brick) for (let r = 0; r < 20; r++) for (let k = -1; k < 7; k++) {
      const l = 74 + rand() * 24
      ctx.fillStyle = `hsl(${8 + rand() * 14} ${10 + rand() * 16}% ${l}%)`
      ctx.fillRect(k * 73.14 + (r % 2 ? 36.5 : 0) + 2, r * 25.6 + 2, 69, 21.6)
    }
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rand() < 0.5 ? `rgba(60,45,35,${rand() * 0.07})` : `rgba(255,255,255,${rand() * 0.12})`
      const r = 0.6 + rand() ** 3 * 5
      ctx.beginPath(); ctx.arc(rand() * 512, rand() * 512, r, 0, 7); ctx.fill()
    }
  })
  t.repeat.setScalar(1 / 1.6)
  return t
}

const lanterns = 'vec3(1.0, 0.62, 0.26)'

function townMaterials(sky: Sky) {
  const dusk = { value: 0 }
  const wall = (brick: boolean) => {
    const w = new THREE.MeshStandardMaterial({ map: wallTexture(brick), vertexColors: true, roughness: 0.95 })
    w.onBeforeCompile = sh => { // the lamps warm the lower floors
      sh.uniforms.dusk = dusk
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = uv.y;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dusk; varying float vUp;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${lanterns} * dusk * 0.6 * exp(-max(0.0, vUp - 1.0) * 0.42);`)
    }
    return w
  }
  const glass = new THREE.MeshBasicMaterial({ vertexColors: true })
  glass.onBeforeCompile = sh => { // by day the sky in the panes, in the evening the light behind them
    Object.assign(sh.uniforms, { dusk, skyTop: { value: sky.top }, skyLow: { value: sky.low } })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying vec2 vAt; varying vec3 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vAt = uv; vLand = position;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dusk; uniform vec3 skyTop; uniform vec3 skyLow; varying float vGlow; varying vec2 vAt; varying vec3 vLand;')
      .replace('#include <color_fragment>', `
        float tilt = smoothstep(0.35, 0.65, fract(vLand.y * 0.21 + (vLand.x + vLand.z) * 0.13));
        vec3 day = mix(vec3(0.03, 0.045, 0.06), mix(skyLow, skyTop, vAt.y), 0.3 + 0.28 * tilt);
        float drape = smoothstep(0.24, 0.1, vAt.x) + smoothstep(0.76, 0.9, vAt.x); // curtains
        day = mix(day, vec3(0.6, 0.56, 0.5), 0.3 * drape * step(vGlow, 1.0));
        vec3 lit = mix(vec3(1.0, 0.66, 0.3), vec3(1.0, 0.86, 0.6), vAt.y) * min(1.25, vGlow) * (1.0 - 0.35 * drape * step(vGlow, 1.0));
        vec3 dark = mix(vec3(0.02, 0.03, 0.07), skyTop, 0.35);
        if (vGlow > 1.5) day = vec3(0.95, 0.9, 0.78);
        diffuseColor.rgb = mix(day, vGlow > 0.01 ? lit : dark, dusk);`)
  }
  const sign = texture(1024, () => {})
  const draw = (family: string) => {
    const ctx = (sign.image as HTMLCanvasElement).getContext('2d')!
    const row = 1024 / WORDS.length
    WORDS.forEach((w, i) => {
      ctx.fillStyle = ['#14302b', '#3a1830', '#16264d', '#1d3a2a', '#3b1d52', '#12333f'][i]
      ctx.fillRect(0, i * row, 1024, row + 1)
      ctx.fillStyle = ['#7be0ff', '#ffffff', '#9cc8ff', '#8df0b4', '#ff9ad5', '#ffd23f'][i]
      ctx.font = `800 ${row * 0.72}px ${family}`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      // the board is 1.3 by 0.54, the row 1024 by 171: squeeze so letters keep their shape
      ctx.save(); ctx.translate(512, (i + 0.54) * row); ctx.scale((1024 / row) * (0.54 / 1.3), 1)
      ctx.fillText(w, 0, 0, 940 / ((1024 / row) * (0.54 / 1.3))); ctx.restore()
    })
    sign.needsUpdate = true
  }
  const family = getComputedStyle(document.body).getPropertyValue('--font-display') || 'sans-serif'
  draw(family)
  document.fonts.load(`800 90px ${family}`, WORDS.join('')).then(() => draw(family), () => {})
  const list = {
    plaster: wall(false), brick: wall(true), trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), glass,
    sign: new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: '#ffffff', emissiveIntensity: 0.15, roughness: 0.6 }),
  }
  return { dusk, list }
}

/** Anything built in a Yard, in pieces of 14 m along the way. `dusk`: how far the lights are on, or the night to follow. */
export function Town({ build, sky, dusk }: { build: (yard: (x: number) => Yard) => void; sky: Sky; dusk: number | { current: number } }) {
  const made2 = useMemo(() => {
    const parts = new Map<number, Bins>()
    build(x => {
      const k = Math.floor(x / STRETCH)
      if (!parts.has(k)) parts.set(k, Object.fromEntries(KINDS.map(n => [n, bin()])) as Bins)
      return new Yard(parts.get(k)!)
    })
    const mats = townMaterials(sky)
    return { mats, parts: [...parts].map(([k, b]) => ({ k, geos: KINDS.map(n => made(b[n])) })) }
  }, [build, sky])
  useEffect(() => () => {
    made2.parts.forEach(p => p.geos.forEach(g => g.dispose()))
    Object.values(made2.mats.list).forEach(x => { x.map?.dispose(); x.dispose() })
  }, [made2])
  useFrame(() => { const k = typeof dusk === 'number' ? dusk : smoothstep(dusk.current, 0.06, 0.45); made2.mats.dusk.value = k; made2.mats.list.sign.emissiveIntensity = 0.12 + k * 0.85 })
  return <>{made2.parts.map(p => KINDS.map((n, j) => p.geos[j].index!.count > 0 && <mesh key={`${p.k}${n}`} geometry={p.geos[j]} material={made2.mats.list[n]} castShadow={n !== 'glass'} receiveShadow={n !== 'glass'} />))}</>
}

export function City({ lie, clear, snow, night, sky }: { lie: Lie; clear: Taken[]; snow: boolean; night: { current: number }; sky: Sky }) {
  const town = useMemo(() => build(lie, clear, snow), [lie, clear, snow])
  const groups = useRef<(THREE.Group | null)[]>([])
  const mats = useMemo(() => townMaterials(sky), [sky])

  const glows = useMemo(() => {
    const halo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(town.halos, 3))
    const bulb = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(town.bulbs, 3))
    // light on the ground under each lamp
    const [pos, uv, idx]: number[][] = [[], [], []]
    for (let i = 0; i < town.pools.length; i += 2) {
      const [x, z, first] = [town.pools[i], town.pools[i + 1], pos.length / 3]
      const N = 6
      for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) {
        const [px, pz] = [x + (a / N - 0.5) * 6.4, z + (b / N - 0.5) * 6.4]
        pos.push(px, lie.groundY(px, pz) + 0.05, pz)
        uv.push(a / N, b / N)
        if (a < N && b < N) { const p = first + a * (N + 1) + b; idx.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1) }
      }
    }
    const pool = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(idx)
    const shared = { map: softDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: '#ffb35c' }
    return { halo, bulb, pool, bulbMat: new THREE.PointsMaterial({ ...shared, size: 0.34 }), haloMat: new THREE.PointsMaterial({ ...shared, size: 1.25 }), poolMat: new THREE.MeshBasicMaterial({ ...shared, side: THREE.DoubleSide }) }
  }, [town, lie])

  useEffect(() => () => town.parts.forEach(p => p.geos.forEach(g => g.dispose())), [town])
  useEffect(() => () => { Object.values(mats.list).forEach(x => { x.map?.dispose(); x.dispose() }) }, [mats])
  useEffect(() => () => { glows.halo.dispose(); glows.bulb.dispose(); glows.bulbMat.dispose(); glows.pool.dispose(); glows.haloMat.dispose(); glows.poolMat.dispose() }, [glows])

  useFrame(({ camera }) => {
    const on = smoothstep(night.current, 0.02, 0.6)
    mats.dusk.value = on
    mats.list.sign.emissiveIntensity = 0.12 + on * 0.85
    glows.haloMat.opacity = on * 0.75
    glows.bulbMat.opacity = on * 0.8
    glows.poolMat.opacity = on * 0.42
    const at = -camera.position.z
    town.parts.forEach((p, i) => { const g = groups.current[i]; if (g) g.visible = p.from + STRETCH > at - 6 && p.from < at + 92 })
  })
  return (
    <>
      {town.parts.map((p, i) => (
        <group key={p.from} ref={g => { groups.current[i] = g }}>
          {KINDS.map((k, j) => p.geos[j].index!.count > 0 && <mesh key={k} geometry={p.geos[j]} material={mats.list[k]} castShadow={k !== 'glass' && k !== 'sign'} receiveShadow={k !== 'glass'} userData={{ noShadow: true }} />)}
        </group>
      ))}
      <points geometry={glows.halo} material={glows.haloMat} renderOrder={3} />
      <points geometry={glows.bulb} material={glows.bulbMat} renderOrder={3} />
      <mesh geometry={glows.pool} material={glows.poolMat} renderOrder={2} />
    </>
  )
}

/* ---------- the skyline ---------- */

const SKYLINE = [ // as the mountains of the forest: distance, height, how much of its own colour shows through the haze
  { z: -92, tall: 15, own: 0.4 },
  { z: -118, tall: 25, own: 0.28 },
  { z: -150, tall: 38, own: 0.18 },
  { z: -185, tall: 54, own: 0.1 },
]
export function Skyline({ night }: { night: { current: number } }) {
  const g = useRef<THREE.Group>(null)
  const { scene } = useThree()
  const town = useMemo(() => {
    const map = texture(128, ctx => { // four windows
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 128, 128)
      ctx.fillStyle = 'rgba(30,40,70,0.3)'
      for (const x of [14, 78]) for (const y of [12, 76]) ctx.fillRect(x, y, 34, 40)
    })
    const lights: number[] = []
    const rows = SKYLINE.map(({ tall, z }, k) => {
      const rand = seeded(90 + k)
      const [pos, col, uv, idx]: number[][] = [[], [], [], []]
      const block = (x0: number, x1: number, top: number, from: number) => {
        const [first, tone] = [pos.length / 3, 0.86 + rand() * 0.14]
        for (const [x, y] of [[x0, top], [x1, top], [x0, from], [x1, from]]) {
          pos.push(x, y, 0)
          col.push(tone, tone, tone, smoothstep(y, -6, tall * 0.42))
          uv.push(x / 5, y / 6)
        }
        idx.push(first, first + 2, first + 1, first + 1, first + 2, first + 3)
        if (k < 3) for (let i = 0; i < (x1 - x0) * (top - from) * 0.1; i++) if (rand() < 0.75) lights.push(lerp(x0, x1, 0.08 + rand() * 0.84), lerp(Math.max(from, 0), top, 0.05 + rand() * 0.9), z + 0.4)
      }
      for (let x = -190; x < 190;) {
        const w = 4 + rand() * 7
        // lower in the middle, where the way leads and my name stands
        const top = tall * (0.32 + rand() ** 1.6 * 0.68) * lerp(window.innerWidth < 768 ? 0.08 : 0.42, 1, smoothstep(Math.abs(x + w / 2), 6, 80)) // the name sits lower on a phone
        block(x, x + w, top, -8)
        const r = rand()
        if (r < 0.3) block(x + w * 0.2, x + w * 0.8, top * 1.13, top)
        if (r < 0.12) block(x + w * 0.47, x + w * 0.53, top * 1.42, top * 1.13)
        x += w * (0.86 + rand() * 0.24)
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 4)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(idx)
      return { geo, mat: new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }) }
    })
    const lit = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lights, 3))
    return { map, rows, lit, spark: new THREE.PointsMaterial({ color: '#ffd38a', size: 2, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }) }
  }, [])
  useEffect(() => () => { town.map.dispose(); town.lit.dispose(); town.spark.dispose(); town.rows.forEach(r => { r.geo.dispose(); r.mat.dispose() }) }, [town])
  const tint = useMemo(() => new THREE.Color('#3a4a72'), [])
  useFrame(({ camera }) => {
    g.current?.position.set(camera.position.x * 0.8, camera.position.y - 4.5, camera.position.z)
    town.rows.forEach((r, k) => { if (scene.fog) r.mat.color.copy(scene.fog.color).lerp(tint, SKYLINE[k].own) })
    town.spark.opacity = smoothstep(night.current, 0.05, 0.7) * 0.8
  })
  return (
    <group ref={g}>
      {town.rows.map((r, k) => <mesh key={k} geometry={r.geo} material={r.mat} position={[0, 0, SKYLINE[k].z]} renderOrder={-5 - k} />)}
      <points geometry={town.lit} material={town.spark} renderOrder={-4} />
    </group>
  )
}

/** Paving for the ground shader: slabs on the way, a kerb, turf under the trees, then cobbles up to the houses. */
export const paving = (end: number, pond: { x: number; d: number; r: number }, snow: boolean) => `
  {
    float d = -q.y;
    float o = q.x - (2.4 * sin(d * 0.085) + 1.1 * sin(d * 0.19 + 1.0) - 0.93);
    float a = abs(o);
    float grain = 0.86 + 0.28 * soft(q * 0.7) * soft(q * 3.1) + (fine - 0.5) * 0.22 * near;
    // slabs, in courses across the way
    vec2 s = vec2(d / 0.62, o / 0.9);
    s.y += 0.5 * mod(floor(s.x), 2.0);
    vec2 w = fwidth(s), f = fract(s), e = min(f, 1.0 - f);
    float joint = 1.0 - smoothstep(0.018, 0.018 + max(w.x, 0.012), e.x) * smoothstep(0.013, 0.013 + max(w.y, 0.012), e.y);
    vec3 slab = vec3(0.47, 0.405, 0.32) * (0.86 + 0.24 * grit(floor(s) + 3.7)) * (1.0 - 0.55 * joint * (1.0 - smoothstep(0.25, 0.9, w.x)));
    // cobbles
    vec2 k = vec2(d / 0.17, o / 0.21);
    k.y += 0.5 * mod(floor(k.x), 2.0);
    vec2 kw = fwidth(k), kf = fract(k) - 0.5;
    float far = smoothstep(0.25, 0.8, max(kw.x, kw.y));
    float dome = 1.0 - smoothstep(0.28, 0.52, length(kf * vec2(1.0, 0.92)) + 0.06 * grit(floor(k)));
    vec3 cobble = vec3(0.27, 0.25, 0.235) * mix((0.72 + 0.5 * grit(floor(k))) * (0.42 + 0.72 * dome), 0.84, far);
    vec3 kerb = vec3(0.55, 0.52, 0.46);
    float px = fwidth(o);
    vec3 stones = mix(slab, cobble, smoothstep(${CITY.green.toFixed(2)}, ${CITY.green.toFixed(2)} + px + 0.02, a));
    float line = max(smoothstep(${CITY.walk.toFixed(2)} - px, ${CITY.walk.toFixed(2)}, a) * (1.0 - smoothstep(${(CITY.walk + 0.14).toFixed(2)}, ${(CITY.walk + 0.14).toFixed(2)} + px, a)),
      smoothstep(${CITY.green.toFixed(2)} - px, ${CITY.green.toFixed(2)}, a) * (1.0 - smoothstep(${(CITY.green + 0.18).toFixed(2)}, ${(CITY.green + 0.18).toFixed(2)} + px, a)));
    float basin = length(q - vec2(${pond.x.toFixed(2)}, ${(-pond.d).toFixed(2)})) - ${(pond.r + 1.5).toFixed(2)};
    float park = max(smoothstep(${(end - 1).toFixed(1)}, ${(end + 2).toFixed(1)}, d + soft(q * 1.3) * 2.0), 1.0 - smoothstep(0.0, 0.05, basin)); // no stones here but the way
    float green = smoothstep(${CITY.walk.toFixed(2)}, ${CITY.walk.toFixed(2)} + 0.02, a) * max(1.0 - step(${CITY.green.toFixed(2)}, a), park);
    float ring = smoothstep(-0.02, 0.02, basin) * (1.0 - smoothstep(0.16, 0.2, basin)) * step(${CITY.walk.toFixed(2)}, a);
    vec3 stone = mix(stones, kerb, line) * grain;
    ${snow ? 'stone = mix(stone, vec3(0.86, 0.89, 0.94), 0.72);' : ''}
    diffuseColor.rgb = mix(stone, turf, green * (1.0 - line * (1.0 - park)));
    diffuseColor.rgb = mix(diffuseColor.rgb, kerb * grain, ring * (1.0 - smoothstep(${(end - 3).toFixed(1)}, ${end.toFixed(1)}, d)));
  }`
