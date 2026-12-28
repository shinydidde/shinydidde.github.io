'use client'

// Me, modelled from photos: true proportions with a slightly larger head so the
// face still reads from a distance. Built 1 unit tall, standing on y = 0, facing +z
// (so +x is my left), then scaled to the size the scene expects.

import type { Body } from './play'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded, smooth, softDot } from './creatures'
import type { Cut, Outfit, Pattern } from './wardrobe'

const SIZE = 0.56
const SKIN = '#dea378'
const HAIR_DARK = '#24120e'
const GOLD = '#dba531'
const bump = (v: number, at: number, width: number) => Math.exp(-(((v - at) / width) ** 2))
const { clamp, smoothstep, lerp } = THREE.MathUtils

/** Smooth interpolation through rows of numbers keyed by their first column (ascending). */
function profile(rows: number[][]) {
  return (key: number) => {
    let i = 0
    while (i < rows.length - 2 && rows[i + 1][0] < key) i++
    const [a, b] = [rows[i], rows[i + 1]]
    const p = rows[i - 1] ?? a
    const n = rows[i + 2] ?? b
    const h = b[0] - a[0]
    const t = clamp((key - a[0]) / h, 0, 1)
    return a.slice(1).map((v, k) => {
      const c = k + 1
      const m0 = a === p ? (b[c] - v) / h : (b[c] - p[c]) / (b[0] - p[0])
      const m1 = b === n ? (b[c] - v) / h : (n[c] - v) / (n[0] - a[0])
      const t2 = t * t, t3 = t2 * t
      return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * h * m1
    })
  }
}

/** x, y, z, then half-width across and half-depth. */
type Section = [number, number, number, number, number]

/** A limb: ellipses along a smooth path. */
function tube(sections: Section[], rows = 36, around = 18) {
  const path = new THREE.CatmullRomCurve3(sections.map(s => new THREE.Vector3(s[0], s[1], s[2])))
  const radii = new THREE.CatmullRomCurve3(sections.map(s => new THREE.Vector3(s[3], s[4], 0)))
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= rows; i++) {
    const c = path.getPoint(i / rows)
    const r = radii.getPoint(i / rows)
    const tan = path.getTangent(i / rows)
    const side = new THREE.Vector3(1, 0, 0).addScaledVector(tan, -tan.x).normalize()
    const front = new THREE.Vector3().crossVectors(tan, side)
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2
      const v = c.clone().addScaledVector(side, Math.cos(a) * Math.max(0, r.x)).addScaledVector(front, Math.sin(a) * Math.max(0, r.y))
      pos.push(v.x, v.y, v.z)
      if (i < rows) {
        const q = i * around + k
        const n = i * around + ((k + 1) % around)
        idx.push(q, n, q + around, n, n + around, q + around)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/* ---------- head ---------- */

// height, half-width, depth in front, depth behind
const headAt = profile([
  [-0.0461, 0, 0.026, 0], [-0.0458, 0.0046, 0.0268, 0.001], [-0.0452, 0.008, 0.0277, 0.002], [-0.0432, 0.0131, 0.0308, 0.004], [-0.0395, 0.0183, 0.0329, 0.006], [-0.034, 0.0227, 0.0344, 0.011],
  [-0.025, 0.027, 0.0354, 0.02], [-0.013, 0.0297, 0.0362, 0.031], [0.001, 0.0305, 0.0367, 0.0385], [0.018, 0.0312, 0.0368, 0.0415],
  [0.032, 0.0298, 0.0335, 0.0385], [0.042, 0.0245, 0.0265, 0.031], [0.049, 0.0155, 0.016, 0.019], [0.053, 0, 0, 0],
])
const FACE = { x: 0.042, y0: -0.053, y1: 0.056 } // the drawn face covers this patch, seen from the front

function headGeometry() {
  const g = new THREE.SphereGeometry(1, 120, 110)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i), ny = clamp(pos.getY(i), -1, 1), nz = pos.getZ(i)
    const y = 0.0035 + ny * 0.0495
    const [w, f, b] = headAt(y)
    const flat = Math.hypot(nx, nz) || 1
    const sx = nx / flat, sz = nz / flat
    const x = Math.sign(sx) * Math.pow(Math.abs(sx), 0.97) * w
    let z = sz > 0 ? Math.pow(sz, 0.95) * f : sz * b
    if (sz > 0) {
      const ax = Math.abs(x)
      // nose: a low bridge widening to a round tip, a soft wing on each side, curving under at the bottom
      const down = smoothstep(-y, -0.006, 0.0125)
      const low = 0.0024 * Math.exp(-((x / 0.0036) ** 2)) // the tip dips below the nostrils
      const under = 1 - smoothstep(-y, 0.0144 + low, 0.0172 + low)
      z += 0.0052 * down * Math.exp(-((x / lerp(0.0036, 0.0056, down)) ** 2)) * under
      z += 0.0016 * Math.exp(-((x / 0.005) ** 2)) * bump(y, -0.0138, 0.0044) * under
      z += 0.0036 * bump(ax, 0.0066, 0.0027) * bump(y, -0.0138, 0.003)
      // eye sockets, cheeks, lips, chin
      z -= 0.0024 * bump(ax, 0.0145, 0.0075) * bump(y, 0.0035, 0.0055)
      z += 0.0026 * bump(ax, 0.0205, 0.0085) * bump(y, -0.0125, 0.0085)
      z += 0.0017 * Math.exp(-((x / 0.0095) ** 2)) * bump(y, -0.0246, 0.0021)
      z += 0.0021 * Math.exp(-((x / 0.0085) ** 2)) * bump(y, -0.0291, 0.0025)
      z -= 0.0008 * Math.exp(-((x / 0.008) ** 2)) * bump(y, -0.0338, 0.002)
      z += 0.0014 * Math.exp(-((x / 0.0095) ** 2)) * bump(y, -0.0402, 0.0046) // chin
    }
    pos.setXYZ(i, x, y, z)
    uv.setXY(i, nz > -0.1 ? 0.5 + x / (2 * FACE.x) : 0, clamp((y - FACE.y0) / (FACE.y1 - FACE.y0), 0, 1))
  }
  g.computeVertexNormals()
  return g
}

/** The face, drawn: dark almond eyes, soft full brows, berry lips, beauty mark. */
function faceTexture(blink: boolean) {
  const W = 1024
  const H = Math.round((W * (FACE.y1 - FACE.y0)) / (2 * FACE.x))
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  ctx.fillStyle = SKIN
  ctx.fillRect(0, 0, W, H)
  // draw in thousandths of head units, y up
  const k = W / (2 * FACE.x * 1000)
  ctx.setTransform(k, 0, 0, -k, W / 2, H + FACE.y0 * 1000 * k)
  ctx.lineCap = ctx.lineJoin = 'round'
  const path = (d: string, fill?: string, stroke?: string, width = 1) => {
    const p = new Path2D(d)
    if (fill) { ctx.fillStyle = fill; ctx.fill(p) }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(p) }
  }
  const glow = (x: number, y: number, r: number, rgb: string, a: number, sx = 1, sy = 1) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(sx, sy)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, `rgba(${rgb},${a})`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = g
    ctx.fillRect(-r, -r, 2 * r, 2 * r)
    ctx.restore()
  }

  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(s, 1)
    glow(21, -10, 10, '206,92,76', 0.26, 1.1, 0.8) // cheeks
    glow(31, -20, 14, '140,72,44', 0.2, 0.7, 1.5) // under the cheekbone
    glow(5.4, -1, 5, '140,72,44', 0.24, 0.6, 2) // beside the nose
    glow(14.6, 6, 9, '120,58,44', 0.34, 1.05, 0.55) // lid

    // brow: thick, almost straight, its peak far out
    path('M5.8,11.1 C8,11.9 12,12.8 16,13.2 C19,13.3 21.4,13 23.2,11.6 C24.8,10.2 26,8.6 26.8,7 C24.6,8.9 22.6,10.3 20.4,10.6 C15.6,10.7 10.6,9.9 7,9.4 C6,9.5 5.6,10.2 5.8,11.1 Z', '#2a1813')

    if (blink) {
      path('M8,0 C11.6,-1.6 17.6,-1.4 21,0.8 L25,1.8', undefined, '#1c0f0d', 1.1)
    } else {
      // long and narrow, a little larger than life so they read from across the path
      ctx.save()
      ctx.translate(14.9, 1.4)
      ctx.scale(1.12, 1.3)
      ctx.translate(-14.9, -1.4)
      const almond = 'M7.8,-0.1 C10.6,2.6 13,4.5 15.4,4.5 C18,4.4 19.8,2.8 21.4,1 C18.4,-0.5 11.6,-0.7 7.8,-0.1 Z'
      path(almond, '#f7ece6')
      ctx.save()
      ctx.clip(new Path2D(almond))
      ctx.fillStyle = '#211614'
      ctx.beginPath(); ctx.arc(14.7, 2, 3.3, 0, 7); ctx.fill()
      ctx.fillStyle = '#5a4238'
      ctx.beginPath(); ctx.arc(14.7, 1.6, 2.5, 0, 7); ctx.fill()
      ctx.fillStyle = '#0c0706'
      ctx.beginPath(); ctx.arc(14.7, 2, 1.55, 0, 7); ctx.fill()
      ctx.fillStyle = 'rgba(40,16,12,0.3)'
      ctx.fillRect(6, 3.3, 18, 3)
      ctx.restore()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath(); ctx.arc(14.7 + s * 0.9, 2.9, 0.65, 0, 7); ctx.fill()
      // eyeliner drawn out into a short wing, a crease above, fine shadow below
      path('M7.2,-0.5 C10.2,3.2 12.8,5.5 15.4,5.5 C18.2,5.4 20.2,3.8 21.6,2.2 C22.8,1.6 24,1.7 25.4,2.4 C23.8,1 22.4,0.7 21.2,0.7 C19.6,2.6 17.8,4 15.4,4 C13,4 10.4,2.2 7.2,-0.5 Z', '#170b0a')
      path('M9.8,4.6 C13,7.2 18.4,7.2 22.2,4.2', undefined, 'rgba(96,46,34,0.55)', 0.4)
      path('M8,-0.4 C12,-1.2 18,-1 21.4,0.8', undefined, 'rgba(50,20,16,0.7)', 0.4)
      path('M9.4,-3 C12.4,-4.6 17,-4.4 20,-2.6', undefined, 'rgba(150,78,48,0.1)', 0.45)
      ctx.restore()
    }
    // nostril
    path('M2.7,-17.3 C3.2,-16.1 5.2,-15.1 7,-16.1 C5.9,-16.7 4.3,-17.4 2.7,-17.3 Z', 'rgba(52,20,15,0.9)')
    path('M7.4,-10.6 C9.2,-11.6 9.9,-14.4 8.7,-16.2 C8.2,-16.9 7.4,-17.1 6.6,-16.9', undefined, 'rgba(110,52,34,0.5)', 0.45)
    ctx.restore()
  }
  glow(0, -12.6, 5, '255,226,200', 0.35)
  path('M-2.6,-17.4 C-1.4,-18.9 1.4,-18.9 2.6,-17.4', undefined, 'rgba(120,58,38,0.35)', 0.45) // light on the tip of the nose
  glow(0, -33.6, 6, '130,64,42', 0.22, 1.3, 0.4) // under the lip
  // mouth: wide and full, closed in a small smile
  path('M-13.4,-25 C-9.8,-23.4 -5.4,-22.6 -2.6,-22.5 C-1.4,-22.5 -0.8,-22.8 0,-22.8 C0.8,-22.8 1.4,-22.5 2.6,-22.5 C5.4,-22.6 9.8,-23.4 13.4,-25 C11.2,-29.2 6.6,-32 0,-32 C-6.6,-32 -11.2,-29.2 -13.4,-25 Z', '#bb2f5c')
  path('M-13.4,-25 C-9.8,-23.4 -5.4,-22.6 -2.6,-22.5 C-1.4,-22.5 -0.8,-22.8 0,-22.8 C0.8,-22.8 1.4,-22.5 2.6,-22.5 C5.4,-22.6 9.8,-23.4 13.4,-25 C9.6,-26 5,-26.4 2,-26.6 C1,-26.7 -1,-26.7 -2,-26.6 C-5,-26.4 -9.6,-26 -13.4,-25 Z', '#9c2350')
  path('M-13.7,-24.8 C-9.8,-26 -5,-26.4 -2,-26.6 C-1,-26.7 1,-26.7 2,-26.6 C5,-26.4 9.8,-26 13.7,-24.8', undefined, '#4f0f28', 0.55)
  glow(0, -29.4, 5, '255,170,190', 0.34, 1.5, 0.35)
  for (const s of [-1, 1]) path(`M${s * 13.6},-18.4 C${s * 16.4},-20.6 ${s * 17.2},-23.4 ${s * 16.4},-26.4`, undefined, 'rgba(150,80,50,0.12)', 0.5) // smile line
  glow(0, -43, 16, '255,196,146', 0.5, 1.2, 0.5) // light from below on the chin
  // beauty marks, by the lips and under the brow
  ctx.fillStyle = '#3a1a14'
  ctx.beginPath(); ctx.arc(11.5, -32.3, 0.8, 0, 7); ctx.fill()
  ctx.beginPath(); ctx.arc(-25.2, 5, 0.5, 0, 7); ctx.fill()
  // hairline: a soft edge, then roots
  const line = 'M-45,60 L45,60 L45,0 L29,-2 C27.5,10 23,20 18,28 C14,33 8,37 0,37 C-9,36.5 -17,32 -20.5,26 C-23.5,18 -27,8 -29.5,-2 L-45,0 Z'
  for (const [w, a] of [[3.2, 0.14], [2, 0.22], [1, 0.4]]) path(line, undefined, `rgba(36,18,14,${a})`, w)
  path(line, HAIR_DARK)

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/* ---------- hair: long and straight, parted on my right and swept over to my left ---------- */

/** A streak in a layer: its middle at the roots and at the ends, half-width, and where along the hair it starts and stops. */
type Streak = { root: number; end: number; width: number; start: number; stop: number }

/** Strips of the hair texture, one per layer, and where the coloured ends begin. */
const STRIPS: { from: number; to: number; colour: number; wisp: number; streaks: Streak[] }[] = [
  { from: 0, to: 0.3, colour: 0.7, wisp: 0.05, streaks: [{ root: 0.06, end: 0.06, width: 0.05, start: 0.45, stop: 1 }, { root: 0.94, end: 0.94, width: 0.04, start: 0.5, stop: 1 }] }, // down my back
  { from: 0.3, to: 0.46, colour: 0.7, wisp: 0.05, streaks: [] }, // shorter layer over it
  { from: 0.46, to: 0.64, colour: 0.7, wisp: 0.05, streaks: [{ root: 0.42, end: 0.3, width: 0.035, start: 0.52, stop: 1 }, { root: 0.1, end: 0.08, width: 0.04, start: 0.68, stop: 1 }] }, // over my right shoulder
  { from: 0.64, to: 0.86, colour: 0.7, wisp: 0.05, streaks: [{ root: 0.3, end: 0.5, width: 0.07, start: 0.66, stop: 1 }] }, // swept over to my left
  { from: 0.86, to: 1, colour: 0.7, wisp: 0.05, streaks: [{ root: 0.4, end: 0.5, width: 0.06, start: 0.6, stop: 1 }] }, // shorter layer in front
]

/** Strands: near-black brown, this month's colour in streaks and at the ends, thinning to wisps. */
function hairTexture(ends: [string, string]) {
  const W = 1536
  const H = 1024
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(W, H)
  const rand = seeded(21)
  const rgb = (hex: string) => new THREE.Color(hex).convertLinearToSRGB().toArray().map(v => v * 255)
  const [root, warm, mid, tip] = [rgb('#2b1712'), rgb('#95552a'), rgb(ends[0]), rgb(ends[1])]
  // noise across the strands: fine, and in clumps
  const noise = (step: number) => {
    const k = Array.from({ length: Math.ceil(W / step) + 2 }, () => rand())
    return (x: number) => { const i = Math.floor(x / step); const f = x / step - i; return lerp(k[i], k[i + 1], f * f * (3 - 2 * f)) }
  }
  const [fine, small, clump, wide] = [noise(1.6), noise(5), noise(17), noise(46)]
  for (const strip of STRIPS) {
    const [x0, x1] = [Math.round(strip.from * W), Math.round(strip.to * W)]
    for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0)
      const shade = 0.62 + 0.5 * fine(x) + 0.34 * small(x) - 0.12 * clump(x)
      const own = fine(x) * 0.55 + small(x) * 0.45 // which strands take colour, and how early
      const start = strip.colour + (clump(x) - 0.5) * 0.3 + (own - 0.5) * 0.22
      const takes = own > 0.36 ? 1 : 0.22
      const edge = Math.min(u, 1 - u)
      const reach = 1 - strip.wisp * Math.pow(clump(x) * 0.65 + wide(x) * 0.35, 1.4) - 0.035 * small(x) - (edge < 0.05 ? (0.05 - edge) * 5 * small(x) : 0)
      for (let y = 0; y < H; y++) {
        const t = (y + 0.5) / H
        // single strands first, then all of it
        let k = Math.max(smoothstep(t, start, start + 0.1) * takes, smoothstep(t, strip.colour + 0.04 + (own - 0.5) * 0.12, strip.colour + 0.2) * 0.94)
        for (const w of strip.streaks) {
          if (t < w.start || t > w.stop + 0.1) continue
          const off = Math.abs(u - lerp(w.root, w.end, smoothstep(t, 0.15, 0.75))) / w.width
          if (off > 1.6) continue
          // solid in the middle, single strands at its edges
          const here = smoothstep(1.35 - off - own * 0.75, 0, 0.45) * smoothstep(t, w.start + own * 0.1, w.start + 0.12 + own * 0.12) * (w.stop < 1 ? 1 - smoothstep(t, w.stop - 0.14 + own * 0.1, w.stop + own * 0.08) : 1)
          k = Math.max(k, here)
        }
        const brown = smoothstep(t, 0.3 + (own - 0.5) * 0.3, 0.75 + (own - 0.5) * 0.2) * (0.35 + 0.65 * own) // dark at the roots, copper brown further down
        const toTip = smoothstep(t, 0.8 + (clump(x) - 0.5) * 0.12, 0.95)
        const shine = 1 + 0.55 * bump(t, 0.17 + clump(x) * 0.03, 0.055) * (0.4 + fine(x))
        const q = (y * W + x) * 4
        for (let i = 0; i < 3; i++) img.data[q + i] = Math.min(255, lerp(lerp(root[i], warm[i], brown), lerp(mid[i], tip[i], toTip), k) * lerp(shade, 0.78 + shade * 0.24, k) * shine)
        img.data[q + 3] = t < reach ? 255 : 0
      }
    }
  }
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** The point `lift` above my scalp in a direction from the middle of my head. */
function onScalp(dir: THREE.Vector3, lift: number) {
  let [lo, hi] = [0, 0.09]
  for (let i = 0; i < 18; i++) {
    const r = (lo + hi) / 2
    const [x, y, z] = [dir.x * r, 0.01 + dir.y * r, dir.z * r]
    const [w, f, b] = headAt(clamp(y, -0.045, 0.0529))
    const d = z > 0 ? f : b
    if (y < 0.053 && w > 1e-5 && (x / w) ** 2 + (z / d) ** 2 < 1) lo = r
    else hi = r
  }
  return dir.clone().multiplyScalar(lo + lift).add(new THREE.Vector3(0, 0.01, 0))
}

/**
 * One combed layer on one side of the parting (`s`: -1 my right, 1 my left). It leaves the head
 * between the angles `a0` and `a1` (0 = nose, PI = back of the head) and falls straight from there.
 */
function hairLayer(s: number, a0: number, a1: number, short: number, lift: number, strip: number, u0 = 0, u1 = 1) {
  const cols = 44
  const rows = 60
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const { from, to } = STRIPS[strip]
  for (let i = 0; i <= cols; i++) {
    const f = i / cols
    const a = lerp(a0, a1, f)
    const back = clamp((a - 0.9) / (Math.PI - 0.9), 0, 1)
    const wave = lift + 0.0009 * Math.sin(i * 1.9 + strip * 2 + s) + 0.0006 * Math.sin(i * 3.7)
    const root = new THREE.Vector3(-0.006, 0.043, lerp(-0.024, -0.03, back)).normalize()
    const side = new THREE.Vector3(s * Math.sin(a), lerp(0.02, -0.28, back), Math.cos(a)).normalize()
    const pts: THREE.Vector3[] = []
    for (let k = 0; k <= 5; k++) {
      const t = k / 5
      const dir = root.clone().lerp(side, t).normalize()
      // lifted at the roots, most of all where it is swept over from the parting
      const crown = 0.0042 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.94))
      // follows the shape of my head at the top and only opens out from the ears down
      const sides = 0.0066 * smoothstep(t, 0.4, 1.1) * Math.sin(a)
      const volume = 0.0016 + 0.002 * smoothstep(t, 0, 0.3) + crown + sides
      pts.push(onScalp(dir, volume + wave))
    }
    // past the fullest part of my head it hangs straight down instead of following the head back in: no dent
    const full = pts.reduce((most, p) => Math.min(most, p.z), 0)
    const fullAt = pts.findIndex(p => p.z === full)
    pts.forEach((p, k) => { if (k > fullAt) p.z = full })
    const sin = Math.sin(a)
    // cut straight across, all of it as long as it gets
    const end = -0.195 * short
    const w = (t: number) => (t < 0.45 ? lerp(0.0485, 0.052, smoothstep(t, 0.1, 0.45)) : lerp(0.052, 0.0505, smoothstep(t, 0.45, 1)))
    for (const t of [0.2, 0.36, 0.52, 0.68, 0.84, 1]) {
      const y = end * t
      pts.push(new THREE.Vector3(s * Math.pow(sin, 0.85) * w(t * short), y, lerp(full, -0.041 + 0.0085 * sin * sin * (1 - t * 0.4) - wave, smoothstep(-y, 0, 0.17))))
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    for (let j = 0; j <= rows; j++) {
      const v = curve.getPointAt(j / rows)
      pos.push(v.x, v.y, v.z)
      uv.push(lerp(from, to, 0.004 + 0.992 * lerp(u0, u1, f)), 1 - j / rows)
      if (i < cols && j < rows) {
        const q = i * (rows + 1) + j
        idx.push(q, q + 1, q + rows + 1, q + 1, q + rows + 2, q + rows + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(s > 0 ? idx : idx.reverse())
  g.computeVertexNormals()
  return g
}

/**
 * The hair round my face, traced from the portrait: each line is one lock from root to tip (thousandths
 * of a head unit), from the edge of the face outward, with the hair in between combed across them.
 */
const PARTING = [[-15, 36.5, 27.2], [-14.6, 43, 21], [-14, 49.2, 11.5], [-13, 52.8, 1], [-11, 53.8, -11], [-7, 52.6, -24]] // from the forehead back to the crown
const SWEPT = [ // up from the parting, over the top and down my left side
  [[-10.5, 40, 31.5], [0, 41, 33.8], [10, 37.5, 33.2], [18.5, 28.5, 31], [24.5, 14, 26.5], [28, 0, 20], [28.5, -15, 19], [27, -30, 20.5], [24, -46, 24], [24, -62, 30], [23, -82, 41], [21, -105, 52], [21, -152, 52]],
  [[-10, 47.5, 25], [1, 49.5, 28], [13, 45.5, 27.5], [24, 35.5, 25], [31.5, 20, 20.5], [35.5, 0, 16], [37, -20, 15], [38, -42, 18], [39, -62, 26], [40, -85, 38], [40, -108, 48], [39, -160, 48]],
  [[-9, 53.5, 14], [3, 55.8, 17], [16, 51.5, 17], [28.5, 39, 14], [38, 18, 9.5], [43, -5, 7], [47, -28, 7], [51, -50, 12], [54, -72, 24], [55, -98, 36], [53, -156, 40]],
  [[-8, 57, 2], [4, 58.5, 2], [17, 53.5, 1], [30, 42, -1], [40, 24, -4], [46.5, 6, -6], [51, -12, -7], [56, -32, -5], [61, -55, -1], [64, -80, 12], [65, -105, 22], [60, -176, 20]],
  [[-6, 57, -12], [6, 57.5, -15], [18, 51.5, -18], [30, 40, -21], [39, 24, -24], [45, 6, -25], [48, -12, -26], [51, -34, -26], [54, -56, -20], [56, -80, -4], [56, -105, 6], [54, -193, 0]],
  [[-2, 54.5, -27], [8, 53, -31], [20, 45, -35], [31, 33, -38], [39, 18, -40], [44, 2, -41], [46, -16, -42], [47, -40, -42], [47, -62, -40], [46, -86, -36], [46, -110, -34], [45, -195, -33]],
].map((lock, i) => [[PARTING[i][0] + 0.15, PARTING[i][1], PARTING[i][2]], ...lock])
const TUCKED = [ // from the parting straight down my right side
  [[-18.5, 34.5, 30], [-22, 28, 29.5], [-25.2, 17, 27], [-28.5, 5, 22], [-31, -8, 18], [-31, -22, 18], [-28, -34, 19.5], [-23, -47, 23], [-21, -62, 29], [-21, -85, 41], [-19, -107, 51], [-19, -150, 52]],
  [[-21, 43, 23.8], [-28, 35.5, 23], [-33, 23, 20], [-36, 8, 15.5], [-38, -6, 13], [-39, -22, 12], [-40, -40, 15], [-40, -60, 24], [-41, -85, 37], [-41, -110, 47], [-39, -156, 48]],
  [[-22, 49, 12.5], [-31, 41, 10], [-38, 25, 5], [-42.5, 5, 0], [-46, -15, -3], [-49.5, -35, 0], [-53, -55, 8], [-56, -78, 22], [-59, -98, 30], [-56, -176, 26]],
  [[-21, 52.5, -1], [-32, 42.5, -6], [-39, 25, -13], [-43, 5, -20], [-46, -15, -24], [-48, -35, -24], [-51, -55, -18], [-53, -78, -2], [-54, -98, 6], [-52, -190, 2]],
  [[-19, 53.4, -15], [-30, 43, -21], [-38, 25, -28], [-43, 4, -33], [-46, -15, -36], [-47, -38, -36], [-48, -60, -32], [-48, -82, -20], [-49, -102, -14], [-47, -194, -14]],
  [[-14, 51.5, -28], [-25, 43, -33], [-35, 27, -37], [-41, 6, -40], [-44, -16, -42], [-46, -40, -42], [-46, -62, -40], [-45, -86, -36], [-46, -106, -34], [-45, -195, -33]],
].map((lock, i) => [[PARTING[i][0] - 0.15, PARTING[i][1], PARTING[i][2]], ...lock])

/** Dark roots under the parting: no skin shows, a pale line there looked like a scar. */
function partingGeometry() {
  const line = new THREE.CatmullRomCurve3(PARTING.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const pos: number[] = [], idx: number[] = []
  const N = 40
  for (let i = 0; i <= N; i++) {
    const p = line.getPoint(i / N)
    const w = 0.9 * (1 - 0.6 * (i / N) ** 3)
    pos.push((p.x - w) / 1000, (p.y - 0.25) / 1000, p.z / 1000, (p.x + w) / 1000, (p.y - 0.25) / 1000, p.z / 1000)
    if (i < N) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function combed(locks: number[][][], strip: number, seed: number) {
  const cols = 72
  const rows = 80
  const rand = seeded(seed)
  const lines = locks.map(l => new THREE.CatmullRomCurve3(l.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal'))
  const across = Array.from({ length: rows + 1 }, (_, j) => new THREE.CatmullRomCurve3(lines.map(l => l.getPointAt(j / rows))))
  const tuft = Array.from({ length: cols + 1 }, () => rand())
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const { from, to } = STRIPS[strip]
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
    const v = across[j].getPoint(i / cols)
    // locks stand a little apart, more so toward the ends
    const out = Math.hypot(v.x, v.z) || 1
    const lift = (0.55 * Math.sin(i * 0.9 + seed) + 0.9 * (tuft[i] - 0.5)) * Math.min(1, i / 4) * Math.min(1, j / 9)
    v.x += (v.x / out) * lift
    v.z += (v.z / out) * lift
    // never inside my head
    if (v.y < 52) {
      const [w, f, b] = headAt(clamp(v.y / 1000, -0.0456, 0.0529))
      const e = Math.hypot(v.x / 1000 / (w + 0.0012), v.z / 1000 / ((v.z > 0 ? f : b) + 0.0012))
      if (e < 1 && e > 0.2 && v.y > -34) { v.x /= e; v.z /= e }
    }
    pos.push(v.x / 1000, v.y / 1000, v.z / 1000)
    uv.push(lerp(from, to, 0.004 + (0.992 * i) / cols), 1 - j / rows)
    if (i < cols && j < rows) { const q = i * (rows + 1) + j; idx.push(q, q + 1, q + rows + 1, q + 1, q + rows + 2, q + rows + 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(locks[1][8][0] > 0 ? idx : idx.reverse())
  g.computeVertexNormals()
  return g
}

function hairGeometry() {
  const layers = [
    // the back runs from ear to ear, each half using its half of the strip
    hairLayer(-1, 1.85, Math.PI, 1, 0, 0, 0, 0.5), hairLayer(1, 1.85, Math.PI, 1, 0, 0, 1, 0.5),
    hairLayer(-1, 2.05, Math.PI, 0.97, 0.0022, 1, 0, 0.5), hairLayer(1, 2.05, Math.PI, 0.97, 0.0022, 1, 1, 0.5),
    combed(TUCKED, 2, 3), combed(SWEPT, 3, 7),
  ]
  const g = mergeGeometries(layers)
  layers.forEach(l => l.dispose())
  return g
}

/** Hair in the wind: the ends fly back and up, the roots stay. */
function flying(blow: { value: THREE.Vector2 }) {
  return (sh: { uniforms: Record<string, { value: unknown }>; vertexShader: string }) => {
    sh.uniforms.blow = blow
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 blow;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float down = max(0.0, 0.02 - position.y); float k = down * down * blow.x * 9.0;
        transformed.z -= k * (1.0 + 0.22 * sin(blow.y * 9.0 - position.y * 40.0 + position.x * 30.0));
        transformed.y += k * 0.55; transformed.x += k * 0.16 * sin(blow.y * 7.0 + position.y * 50.0); }`)
  }
}

function Head({ ends, wind }: { ends: [string, string]; wind: () => number }) {
  const [blow] = useState(() => ({ value: new THREE.Vector2() }))
  const [fly] = useState(() => flying(blow))
  const g = useMemo(() => {
    const face = headGeometry()
    const scalp = face.clone().scale(1.045, 1.03, 1.045)
    const p = scalp.attributes.position
    const ix = scalp.index!
    const keep: number[] = []
    for (let i = 0; i < ix.count; i += 3) {
      const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]
      if ((p.getZ(v[0]) + p.getZ(v[1]) + p.getZ(v[2])) / 3 < 0.006 && p.getY(v[0]) > -0.022) keep.push(...v)
    }
    scalp.setIndex(keep)
    return { face, scalp, hair: hairGeometry(), strands: hairTexture(ends), parting: partingGeometry(), open: faceTexture(false), shut: faceTexture(true) }
  }, [ends])
  useEffect(() => () => Object.values(g).forEach(x => x.dispose()), [g])
  const skin = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    blow.value.set(wind(), clock.elapsedTime)
    if (skin.current) skin.current.map = clock.elapsedTime % 4.3 < 0.13 ? g.shut : g.open
  })
  return (
    <group>
      <mesh geometry={g.face}><meshStandardMaterial ref={skin} map={g.open} roughness={0.72} /></mesh>
      <mesh geometry={g.scalp}><meshStandardMaterial color={HAIR_DARK} roughness={0.7} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.parting}><meshStandardMaterial color={HAIR_DARK} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.hair}><meshStandardMaterial onBeforeCompile={fly} map={g.strands} alphaTest={0.45} roughness={0.64} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

/* ---------- dress ---------- */

// height, half-width, depth in front, depth behind; hem to neck
const TOP = [
  [0.59, 0.083, 0.055, 0.054], [0.635, 0.0755, 0.051, 0.047], [0.675, 0.079, 0.054, 0.048], [0.715, 0.086, 0.059, 0.051],
  [0.75, 0.0905, 0.056, 0.053], [0.773, 0.091, 0.047, 0.05], [0.789, 0.082, 0.038, 0.044], [0.8, 0.064, 0.031, 0.038],
  [0.81, 0.043, 0.0275, 0.033], [0.822, 0.0295, 0.0255, 0.028], [0.875, 0.0255, 0.025, 0.027],
]
const FITTED = profile([[0.255, 0.067, 0.053, 0.052], [0.285, 0.071, 0.057, 0.055], [0.36, 0.083, 0.063, 0.062], [0.44, 0.094, 0.066, 0.07], [0.5, 0.0985, 0.065, 0.074], [0.545, 0.0955, 0.061, 0.067], ...TOP])
type Shape = { hem: number; two: boolean } // two: a skirt with a top tucked in
const SHAPES: Record<Cut, Shape> = {
  bodycon: { hem: 0.3, two: false },
  minidress: { hem: 0.36, two: false },
  pencil: { hem: 0.3, two: true },
  mini: { hem: 0.365, two: true },
}
const GIRTH = 0.07 // for the size of the pattern
const WAIST = 0.644 // where a skirt begins
const NECK = 0.875
const HIP = 0.5
const KNEE = 0.285

function bodyPoint(shape: (y: number) => number[], y: number, phi: number, cut?: Shape) {
  const [w, f, b] = shape(y)
  const sx = Math.sin(phi), cz = Math.cos(phi)
  const fold = !cut?.two ? 1 : y > WAIST ? 1 + 0.045 * bump(y, 0.663, 0.013) : 1 + 0.02 * smoothstep(y, 0.6, 0.625) // the top blouses a little over the waistband
  const x = Math.sign(sx) * Math.pow(Math.abs(sx), 0.92) * w * fold
  let z = Math.sign(cz) * Math.pow(Math.abs(cz), 0.92) * (cz > 0 ? f : b) * fold
  if (cz > 0) z += 0.0135 * bump(y, 0.713, 0.03) * (0.72 * Math.exp(-((x / 0.05) ** 4)) + 0.28 * bump(Math.abs(x), 0.034, 0.022)) // fabric drapes across the bust
  return [x, y, z]
}

function dressGeometry(cut: Cut) {
  const shape = SHAPES[cut]
  const HEM = shape.hem
  const rows = 120
  const around = 72
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= rows; i++) {
    const y = HEM + ((NECK - HEM) * i) / rows
    for (let k = 0; k <= around; k++) {
      pos.push(...bodyPoint(FITTED, y, (k / around - 0.5) * Math.PI * 2, shape))
      uv.push(k / around, i / rows)
      if (i < rows && k < around) {
        const q = i * (around + 1) + k
        idx.push(q, q + 1, q + around + 1, q + 1, q + around + 2, q + around + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // no visible seam down the back
  const n = g.attributes.normal
  for (let i = 0; i <= rows; i++) {
    const a = i * (around + 1)
    const v = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, a + around)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(a + around, v.x, v.y, v.z)
  }
  return g
}

/** How much of the accent colour shows at a point: `phi` round the body, `y` up it. */
function patternAt(kind: Pattern, phi: number, y: number, girth: number) {
  // a brick-laid grid of `n` motifs round the body; a, b run -1..1 inside each cell
  const cell = (n: number) => {
    const size = (Math.PI * 2 * girth) / n
    const row = Math.floor(y / size)
    const u = (phi / (Math.PI * 2)) * n + (row % 2 ? 0.5 : 0)
    return { a: (u - Math.floor(u)) * 2 - 1, b: (y / size - row) * 2 - 1, id: (((Math.floor(u) % n) + n) % n) * 31 + row * 17 }
  }
  switch (kind) {
    case 'stripes': return Math.floor(y / 0.0155) % 2
    case 'pinstripe': return Math.cos(phi * 26) > 0.72 ? 1 : 0
    case 'diagonal': return (((phi / (Math.PI * 2)) * 16 + y / 0.03) % 1 + 1) % 1 < 0.42 ? 1 : 0
    case 'waves': return Math.sin(((y + Math.sin(phi * 9) * 0.0065) / 0.026) * Math.PI * 2) > 0.45 ? 1 : 0
    case 'block': return y < 0.632 ? 1 : 0
    case 'ombre': return 1 - smoothstep(y, 0.3, 0.74)
    case 'embroidery': {
      // stitched sprigs: a curved stem, paired leaves, a blossom on top
      const { a, b } = cell(8)
      const x = a * 1.05 - 0.14 * Math.sin(b * 2.6)
      const d = Math.hypot(x, b - 0.5)
      if (d < 0.09) return 2
      if (d < 0.25 + 0.11 * Math.cos(5 * Math.atan2(b - 0.5, x))) return 1
      if (b > 0.4 || b < -0.9) return 0
      if (Math.abs(x) < 0.035) return 0.8
      const v = (((b + 0.9) / 0.32) % 1) - 0.35 - Math.abs(x) * 0.9
      return Math.abs(x) < 0.42 - (b + 0.9) * 0.16 && Math.abs(v) < 0.2 * Math.sin((Math.abs(x) / 0.44) * Math.PI) ? 0.9 : 0
    }
    case 'dots': { const { a, b } = cell(16); return Math.hypot(a, b) < 0.46 ? 1 : 0 }
    case 'sparkle': {
      // scattered four-point glints
      const { a, b, id } = cell(18)
      const k = (n: number) => { const v = Math.sin(id * n) * 43758.5; return v - Math.floor(v) }
      return Math.sqrt(Math.abs(a - k(12.9) + 0.5)) + Math.sqrt(Math.abs(b - k(78.2) + 0.5)) < Math.sqrt(0.2 + 0.4 * k(37.7)) ? 1 : 0
    }
    case 'hearts': { const { a, b } = cell(13); const x = a * 1.75, v = b * 1.75 + 0.1; return (x * x + v * v - 1) ** 3 - x * x * v ** 3 < 0 ? 1 : 0 }
    case 'leaves': { const { a, b, id } = cell(12); const t = id % 2 ? 0.7 : -0.7; const x = a * Math.cos(t) - b * Math.sin(t), v = a * Math.sin(t) + b * Math.cos(t); return Math.abs(x) < 0.36 * (1 - (v / 0.85) ** 2) && Math.abs(x) > 0.035 ? 1 : 0 }
    case 'flowers': { const { a, b } = cell(11); const d = Math.hypot(a, b); return d < 0.17 ? 2 : d < 0.42 + 0.26 * Math.cos(5 * Math.atan2(b, a)) ? 1 : 0 }
    default: return 0
  }
}

/** The day's dress, or skirt and top, painted on: fabric, neckline and armholes. */
function dressTexture({ pattern, base, accent, neck, cut, patterned }: Outfit) {
  const W = 1024
  const H = 1536
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(W, H)
  const rgb = (hex: string) => new THREE.Color(hex).convertLinearToSRGB().toArray().map(v => v * 255)
  const skin = rgb(SKIN)
  const main = rgb(base)
  const second = rgb(accent)
  const centre = rgb('#ffc21a') // middle of each flower
  const { hem: HEM, two } = SHAPES[cut]
  for (let py = 0; py < H; py++) {
    const y = NECK - ((NECK - HEM) * (py + 0.5)) / H
    const w = FITTED(y)[0]
    for (let px = 0; px < W; px++) {
      const phi = ((px + 0.5) / W - 0.5) * Math.PI * 2
      const x = Math.pow(Math.abs(Math.sin(phi)), 0.92) * w
      const front = Math.cos(phi) > 0
      const top = !front || neck === 'crew' ? 0.814 : neck === 'v' ? 0.742 + x * 1.5 : 0.757 + Math.pow(x / 0.046, 9) * 0.05
      const arm = y < 0.73 ? 1 : 0.0665 + 0.026 * ((0.8 - y) / 0.07) ** 2 // half-width of the bodice at the armhole
      const cloth = y < Math.min(top, 0.814) && x < arm
      const trim = cloth && (y < HEM + 0.006 || top - y < 0.0035 || 0.814 - y < 0.0035 || arm - x < 0.0028)
      const rib = pattern === 'plain' ? 0.91 + 0.09 * Math.cos(phi * 72) : 1
      const skirt = y < WAIST
      const band = two && skirt && y > WAIST - 0.02 // the waistband
      let m = cloth && !(trim && y > 0.6) ? patternAt(pattern, phi, y, GIRTH) : 0
      if (two && cloth) {
        // these two are laid out for a whole dress
        if (pattern === 'block') m = skirt ? +(y < HEM + 0.055) : +(y > 0.722)
        if (pattern === 'ombre') m = skirt ? 1 - smoothstep(y, HEM, 0.56) : 1 - smoothstep(y, 0.66, 0.79)
        if (skirt !== (patterned === 'skirt')) m = 1 // the plain piece
        else if (band) m = 0
      }
      const shade = band ? (y < WAIST - 0.0175 ? 0.7 : 0.88) : 1
      const col = !cloth ? skin : m > 1 ? centre : [0, 1, 2].map(i => (main[i] + (second[i] - main[i]) * m) * (trim ? 0.86 : rib) * shade)
      const k = (py * W + px) * 4
      img.data[k] = col[0]
      img.data[k + 1] = col[1]
      img.data[k + 2] = col[2]
      img.data[k + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Two gold strands twisted round the waist. */
function beltGeometry() {
  const strands = [0, Math.PI].map(offset => {
    const pts = Array.from({ length: 160 }, (_, i) => {
      const phi = (i / 160) * Math.PI * 2
      const [x, , z] = bodyPoint(FITTED, 0.632, phi)
      const twist = phi * 22 + offset
      const k = 1.025 + 0.018 * Math.cos(twist)
      return new THREE.Vector3(x * k, 0.632 - 0.007 * Math.cos(phi) + 0.0022 * Math.sin(twist), z * k)
    })
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 320, 0.0021, 6, true)
  })
  const g = mergeGeometries(strands)
  strands.forEach(s => s.dispose())
  return g
}

/* ---------- necklace ---------- */

const shinyGold = new THREE.MeshStandardMaterial({ color: '#ffcf5a', roughness: 0.2, metalness: 0.35, emissive: '#a86a10', emissiveIntensity: 0.45 })

/** A point just off the chest, `x` across and `y` up. */
function onChest(x: number, y: number, lift: number) {
  const [, , z] = bodyPoint(FITTED, y, Math.asin(Math.min(1, Math.pow(Math.abs(x) / FITTED(y)[0], 1 / 0.92))))
  return new THREE.Vector3(x, y, z + lift)
}

/** Fine chain: round the back of the neck, over the collarbones and down to the name in a soft U. */
function chainGeometry(r: number) {
  const drape = [[0.0172, 0.7752], [0.0227, 0.781], [0.0277, 0.7885], [0.0312, 0.797], [0.0333, 0.806], [0.0338, 0.8145]] // one side, from the name up
  const side = drape.map(([x, y]) => onChest(x, y, 0.0014))
  const nape = Array.from({ length: 9 }, (_, i) => {
    const t = (i + 1) / 9
    const y = lerp(0.8175, 0.832, smoothstep(t, 0, 0.8))
    const [x, , z] = bodyPoint(FITTED, y, lerp(1.62, Math.PI, t))
    const k = 1 + 0.0014 / Math.hypot(x, z)
    return new THREE.Vector3(x * k, y, z * k)
  })
  const half = [...side, ...nape]
  const other = half.slice(0, -1).reverse().map(p => new THREE.Vector3(-p.x, p.y, p.z))
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...half, ...other], false, 'centripetal'), 260, r, 6)
}

const NAME_AT = 0.7715

/** "Shiny" in gold script with a swash underneath. */
function nameTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!
  const gold = ctx.createLinearGradient(0, 40, 0, 220)
  ;([[0, '#fff3b8'], [0.35, '#ffd257'], [0.6, '#e9a522'], [0.8, '#ffe58c'], [1, '#d08f1c']] as const).forEach(([t, h]) => gold.addColorStop(t, h))
  ctx.fillStyle = ctx.strokeStyle = gold
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'italic 700 178px "Snell Roundhand", "Brush Script MT", "Segoe Script", "Dancing Script", cursive'
  ctx.lineWidth = 9
  ctx.strokeText('Shiny', 256, 112, 420)
  ctx.fillText('Shiny', 256, 112, 420)
  ctx.lineWidth = 15
  ctx.beginPath()
  ctx.moveTo(60, 168)
  ctx.bezierCurveTo(130, 236, 330, 196, 452, 176)
  ctx.stroke()
  ctx.lineWidth = 9
  for (const x of [30, 482]) { ctx.beginPath(); ctx.arc(x, 92, 17, 0, 7); ctx.stroke() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

/** My gold chain with the little "Shiny" locket. */
function Necklace() {
  const glint = useRef<THREE.Sprite>(null)
  const g = useMemo(() => {
    const name = new THREE.PlaneGeometry(0.04, 0.02, 16, 8)
    const p = name.attributes.position
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...onChest(p.getX(i), p.getY(i) + NAME_AT, 0.0034).toArray())
    name.computeVertexNormals()
    return { name, chain: chainGeometry(0.0008) }
  }, [])
  const tex = useMemo(nameTexture, [])
  useEffect(() => () => { Object.values(g).forEach(x => x.dispose()); tex.dispose() }, [g, tex])
  // it catches the light now and then
  useFrame(({ clock }) => {
    if (!glint.current) return
    const t = (clock.elapsedTime % 3.4) / 3.4
    glint.current.position.copy(onChest(lerp(-0.016, 0.017, Math.min(1, t * 3)), NAME_AT + 0.004, 0.008))
    glint.current.scale.setScalar(0.011 * Math.max(0, Math.sin(Math.min(1, t * 3) * Math.PI)))
  })
  return (
    <group>
      <mesh geometry={g.chain} material={shinyGold} />
      <mesh geometry={g.name}><meshStandardMaterial map={tex} alphaTest={0.35} roughness={0.2} metalness={0.2} emissive="#ffb52e" emissiveMap={tex} emissiveIntensity={0.3} side={THREE.DoubleSide} /></mesh>
      <sprite ref={glint}><spriteMaterial map={softDot()} color="#fff6d0" transparent depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}

/* ---------- arms and hands ---------- */

const SHOULDER: [number, number, number] = [0.094, 0.782, -0.002]
type Pose = 'relaxed' | 'bent' | 'umbrella'

/** Shoulder to wrist, for my left arm; the right one is mirrored. */
const UPPER: Section[] = [[-0.03, 0.0145, 0, 0.003, 0.012], [-0.017, 0.0075, 0, 0.0125, 0.021], [-0.0055, -0.009, 0, 0.0195, 0.0255], [0.0015, -0.032, 0, 0.0218, 0.0268]]
const ARMS: Record<Pose, Section[]> = {
  relaxed: [...UPPER, [0.0085, -0.075, -0.002, 0.0205, 0.0235], [0.0125, -0.125, -0.004, 0.0172, 0.0188], [0.0155, -0.158, -0.001, 0.0162, 0.0172], [0.0185, -0.188, 0.006, 0.0168, 0.0172], [0.0195, -0.232, 0.017, 0.0138, 0.0138], [0.0185, -0.275, 0.028, 0.0102, 0.0095], [0.018, -0.298, 0.034, 0.0096, 0.0088]],
  bent: [...UPPER, [0.009, -0.075, -0.006, 0.0205, 0.0235], [0.013, -0.125, -0.012, 0.0172, 0.0188], [0.0145, -0.153, -0.002, 0.0162, 0.0178], [0.0125, -0.164, 0.03, 0.0165, 0.0168], [0.006, -0.166, 0.072, 0.0138, 0.0138], [-0.002, -0.166, 0.114, 0.0102, 0.0092], [-0.005, -0.166, 0.135, 0.0096, 0.0086]],
  umbrella: [...UPPER, [0.009, -0.075, 0, 0.0205, 0.0235], [0.013, -0.125, 0.002, 0.0172, 0.0188], [0.0145, -0.15, 0.014, 0.0162, 0.0178], [0.0125, -0.146, 0.046, 0.0165, 0.0168], [0.006, -0.124, 0.08, 0.0138, 0.0138], [-0.002, -0.1, 0.113, 0.0102, 0.0092], [-0.005, -0.09, 0.128, 0.0096, 0.0086]],
}

/** A left hand hanging from the wrist: palm toward the body, thumb in front, fingers curled by `curl`, or held `open` and a little apart. */
function handGeometry(curl: number, open = false) {
  const skin: THREE.BufferGeometry[] = [
    tube([[0, 0.008, 0, 0.0092, 0.0088], [0, -0.008, 0.0005, 0.0088, 0.0125], [0, -0.024, 0.001, 0.0082, 0.0172], [0, -0.037, 0, 0.0074, 0.0172], [0, -0.0435, 0, 0.0052, 0.0145], [0, -0.0455, 0, 0.001, 0.008]], 20, 16),
  ]
  const nails: THREE.BufferGeometry[] = []
  const rings: THREE.BufferGeometry[] = []
  const finger = (start: THREE.Vector3, bones: number[], bends: number[], r: number, splay: number, inward = -1) => {
    let angle = 0
    const p = start.clone()
    const pts: Section[] = [[p.x, p.y + 0.005, p.z, r * 0.9, r * 0.9]]
    bones.forEach((len, i) => {
      angle += bends[i]
      const dir = new THREE.Vector3(inward * Math.sin(angle), -Math.cos(angle), splay).normalize()
      p.addScaledVector(dir, len * 0.5)
      const k = 1 - i * 0.1
      pts.push([p.x, p.y, p.z, r * k, r * k])
      if (i === 0 && (start.z === 0.0042 || start.z === -0.0046)) {
        const ring = new THREE.TorusGeometry(r * 1.05, 0.0006, 6, 18)
        ring.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir)).translate(p.x, p.y, p.z)
        rings.push(ring)
      }
      p.addScaledVector(dir, len * 0.5)
      pts.push([p.x, p.y, p.z, r * (k - 0.06), r * (k - 0.06)])
      if (i === bones.length - 1) {
        // almond nail on the back of the fingertip
        const back = new THREE.Vector3(-inward * Math.cos(angle), -Math.sin(angle), 0)
        const nail = new THREE.SphereGeometry(1, 10, 8)
        nail.scale(r * 0.72, len * 0.42, r * 0.3)
        nail.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir.clone().negate(), back).normalize(), dir.clone().negate(), back))
        const at = p.clone().addScaledVector(back, r * 0.62).addScaledVector(dir, len * 0.06)
        nails.push(nail.translate(at.x, at.y, at.z))
        const tip = p.clone().addScaledVector(dir, r * 0.75)
        pts.push([tip.x, tip.y, tip.z, r * 0.12, r * 0.12])
      }
    })
    skin.push(tube(pts, 26, 10))
  }
  const bends = open ? [0.03, 0.07, 0.05] : [0.22, 0.4, 0.28].map((b, i) => lerp(b, [1.15, 1.45, 0.9][i], curl))
  const apart = open ? 2.6 : 1
  finger(new THREE.Vector3(0, -0.0385, 0.0128), [0.0155, 0.0105, 0.0085], bends, 0.0041, 0.05 * apart)
  finger(new THREE.Vector3(0, -0.041, 0.0042), [0.0175, 0.0118, 0.009], bends.map(b => b * 1.05), 0.0042, 0.01 * apart)
  finger(new THREE.Vector3(0, -0.04, -0.0046), [0.0162, 0.011, 0.0088], bends.map(b => b * 1.12), 0.004, -0.03 * apart)
  finger(new THREE.Vector3(0, -0.0365, -0.0126), [0.0125, 0.0084, 0.0076], bends.map(b => b * 1.2), 0.0035, -0.08 * apart)
  finger(new THREE.Vector3(-0.002, -0.0125, 0.0105), [0.0165, 0.0135, 0.0105], [0.35, 0.12 + curl * 0.5, 0.1 + curl * 0.7], 0.0049, lerp(0.7, 0.25, curl))
  const out = { skin: mergeGeometries(skin), nails: mergeGeometries(nails), rings: mergeGeometries(rings) }
  ;[...skin, ...nails, ...rings].forEach(g => g.dispose())
  return out
}

const silver = new THREE.MeshStandardMaterial({ color: '#cdd2d8', roughness: 0.25, metalness: 0.55 })
const goldMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.28, metalness: 0.45 })
const nailMat = new THREE.MeshStandardMaterial({ color: '#efe4e6', roughness: 0.2, metalness: 0.15 })

const inkMat = new THREE.MeshStandardMaterial({ color: '#3d3432', roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })

/** The little whale-like tattoo above the watch, wrapped round the forearm. */
function inkGeometry() {
  const s = new THREE.Shape()
  s.moveTo(-0.011, 0)
  s.bezierCurveTo(-0.006, 0.006, 0.006, 0.007, 0.011, 0.001)
  s.bezierCurveTo(0.007, 0.0035, 0.002, 0.001, -0.001, -0.002)
  s.bezierCurveTo(-0.004, -0.0045, -0.008, -0.003, -0.011, 0)
  const g = new THREE.ShapeGeometry(s, 10)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = p.getY(i) / 0.0145 - 0.15
    p.setXYZ(i, 0.0145 * Math.cos(a), 0.052 + p.getX(i), 0.0145 * Math.sin(a))
  }
  g.computeVertexNormals()
  return g
}

/** My wolf-and-flowers tattoo, from a photo of it, wrapped round the outside of my right upper arm. */
function tattooGeometry(sections: Section[]) {
  const path = new THREE.CatmullRomCurve3(sections.map(s => new THREE.Vector3(s[0], s[1], s[2])))
  const radii = new THREE.CatmullRomCurve3(sections.map(s => new THREE.Vector3(s[3], s[4], 0)))
  const g = new THREE.PlaneGeometry(1, 1, 16, 20)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = lerp(2.75, 4.75, 0.5 - p.getY(i)) / (sections.length - 1)
    const c = path.getPoint(t)
    const r = radii.getPoint(t)
    const a = p.getX(i) * 2.15 + 0.22 // the wolf looks forward, the flowers trail behind
    p.setXYZ(i, c.x + Math.cos(a) * (r.x + 0.0004), c.y, c.z + Math.sin(a) * (r.y + 0.0004))
  }
  g.computeVertexNormals()
  return g
}

function Tattoo({ pose }: { pose: Pose }) {
  const geo = useMemo(() => pose === 'relaxed' ? bendable(tattooGeometry(ARMS.relaxed), tattooGeometry(ARMS.bent)) : tattooGeometry(ARMS[pose]), [pose])
  const map = useMemo(() => {
    const t = new THREE.TextureLoader().load('/images/site/tattoo.webp')
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  useEffect(() => () => map.dispose(), [map])
  return <mesh ref={learn} geometry={geo}><meshStandardMaterial map={map} transparent depthWrite={false} side={THREE.DoubleSide} roughness={0.75} polygonOffset polygonOffsetFactor={-2} /></mesh>
}

/** Gives a geometry a second shape to blend into. */
function bendable(g: THREE.BufferGeometry, bent: THREE.BufferGeometry) {
  g.morphAttributes.position = [bent.attributes.position]
  g.morphAttributes.normal = [bent.attributes.normal]
  return g
}

/** A relaxed hand that can open flat. */
function openHand() {
  const [hand, flat] = [handGeometry(0), handGeometry(0, true)]
  bendable(hand.skin, flat.skin); bendable(hand.nails, flat.nails); bendable(hand.rings, flat.rings)
  return hand
}

/** The mesh is made before it gets its geometry, so it has to be told about the second shape. */
const learn = (m: THREE.Mesh | null) => { m?.updateMorphTargets() }

// Waving folds the forearm up at the elbow. The fold is short: a joint, not a curve.
const ELBOW = new THREE.Vector3(0.0155, -0.153, -0.001)
const FOLD = 0.024 // length of arm that does the bending
const FOLD_AXIS = new THREE.Vector3()
const spin = new THREE.Quaternion()
const from = new THREE.Vector3()
const [fingers, palmOut, thumb] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const axes = new THREE.Matrix4()

/** Moves a point of the relaxed arm to where it is with the elbow folded by `angle`; `spin` is left as the turn at that point. */
function fold(p: THREE.Vector3, angle: number) {
  const along = clamp((ELBOW.y + FOLD / 2 - p.y) / FOLD, 0, 1)
  const past = Math.min(0, p.y - (ELBOW.y - FOLD / 2)) // beyond the bend, the forearm is straight
  const turn = angle * along
  spin.setFromAxisAngle(FOLD_AXIS, turn)
  if (!along || angle < 1e-4) return p
  p.set(p.x - ELBOW.x, past, p.z - ELBOW.z).applyQuaternion(spin)
  // the bend itself is part of a circle
  const round = FOLD / angle
  p.x += ELBOW.x + FOLD_AXIS.z * round * (1 - Math.cos(turn))
  p.z += ELBOW.z - FOLD_AXIS.x * round * (1 - Math.cos(turn))
  p.y += ELBOW.y + FOLD / 2 - round * Math.sin(turn)
  return p
}
/** Which way the forearm comes up: 0 straight ahead, 1 out to the side. */
const foldToward = (side: number) => FOLD_AXIS.set(-1, 0, 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, side * 1.16)

/** A relaxed arm bends at the elbow by `bend` (0 to 1), read every frame. */
function Arm({ pose, left = false, bend, hand, wave, run }: { pose: Pose; left?: boolean; bend?: () => number; hand?: THREE.Vector3; wave?: () => number; run?: () => number }) {
  const g = useMemo(() => {
    const path = ARMS[pose]
    const move = pose === 'relaxed'
    return { arm: move ? bendable(tube(path, 60, 20), tube(ARMS.bent, 60, 20)) : tube(path, 60, 20), ink: inkGeometry(), ...(move ? openHand() : handGeometry(1)) }
  }, [pose])
  useEffect(() => () => Object.values(g).forEach(x => x.dispose()), [g])
  const wrist = ARMS[pose][ARMS[pose].length - 1]
  const turn = pose === 'relaxed' ? -0.2 : -Math.PI / 2 - 0.45
  const all = useRef<THREE.Group>(null)
  const palm = useRef<THREE.Group>(null)
  const still = useMemo(() => ({ p: Float32Array.from(g.arm.attributes.position.array), n: Float32Array.from(g.arm.attributes.normal.array), folded: false }), [g])
  useFrame(({ clock }) => {
    if (!palm.current || !all.current) return
    if (pose === 'relaxed' && bend) {
      const k = bend()
      all.current.traverse(o => { const m = o as THREE.Mesh; if (m.morphTargetInfluences?.length) m.morphTargetInfluences[0] = k })
      const to = ARMS.bent[ARMS.bent.length - 1]
      palm.current.position.set(wrist[0] + (to[0] - wrist[0]) * k, wrist[1] + (to[1] - wrist[1]) * k, wrist[2] + (to[2] - wrist[2]) * k)
      palm.current.rotation.set(turn + (-Math.PI / 2 - turn) * k, 0, 0)
    }
    const up = wave?.() ?? 0
    palm.current.traverse(o => { const m = o as THREE.Mesh; if (m.morphTargetInfluences?.length) m.morphTargetInfluences[0] = up })
    const jog = (run?.() ?? 0) * (1 - up) // elbows bent for running
    if (up > 0.002 || jog > 0.002 || still.folded) {
      // the upper arm keeps still; forearm and hand rock together from the elbow, as one straight piece
      const rock = Math.sin(clock.elapsedTime * 7.5)
      const angle = up * (2.42 + rock * 0.2) + jog * 1.45
      foldToward(up) // comes up in front, then opens to the side
      const { position: p, normal: n } = g.arm.attributes
      for (let i = 0; i < p.count; i++) {
        fold(from.fromArray(still.p, i * 3), angle)
        p.setXYZ(i, from.x, from.y, from.z)
        from.fromArray(still.n, i * 3).applyQuaternion(spin)
        n.setXYZ(i, from.x, from.y, from.z)
      }
      p.needsUpdate = n.needsUpdate = true
      still.folded = up > 0.002 || jog > 0.002
      if (still.folded) fold(palm.current.position, angle)
      if (still.folded && up <= 0.002) palm.current.quaternion.premultiply(spin)
      else if (still.folded) {
        // turn the palm from my side to whoever is being waved at
        fingers.set(0, -Math.cos(turn), -Math.sin(turn)).applyQuaternion(spin)
        palmOut.set(up - 1, 0, up)
        palmOut.addScaledVector(fingers, -palmOut.dot(fingers)).normalize()
        thumb.crossVectors(palmOut, fingers)
        axes.makeBasis(palmOut.clone().negate(), fingers.clone().negate(), thumb)
        palm.current.quaternion.setFromRotationMatrix(axes).premultiply(spin.setFromAxisAngle(palmOut, -rock * 0.08 * up))
      }
    }
    if (hand) palm.current.localToWorld(hand.set(-0.012, -0.05, 0.004))
  })
  const skin = smooth(SKIN, 0.72)
  return (
    <group ref={all} scale={[left ? 1 : -1, 1, 1]}>
      <mesh ref={learn} geometry={g.arm} material={skin} frustumCulled={false} />
      {!left && <Tattoo pose={pose} />}
      <group ref={palm} position={[wrist[0], wrist[1], wrist[2]]} rotation={[turn, 0, 0]}>
        <mesh ref={learn} geometry={g.skin} material={skin} />
        <mesh ref={learn} geometry={g.nails} material={nailMat} />
        <mesh ref={learn} geometry={g.rings} material={goldMat} />
        {left ? (
          <group position={[0, 0.016, 0]}>
            <mesh geometry={g.ink} material={inkMat} />
            {/* steel watch, small dark face on the outside of the wrist */}
            <mesh material={silver}><cylinderGeometry args={[0.0118, 0.0116, 0.0085, 24, 1]} /></mesh>
            <mesh material={silver} position={[0.0112, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0075, 0.0078, 0.004, 24]} /></mesh>
            <mesh material={smooth('#1a1518', 0.25)} position={[0.0134, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0058, 0.0058, 0.0006, 24]} /></mesh>
          </group>
        ) : (
          [0.012, 0.0155, 0.019].map((y, i) => (
            <mesh key={y} material={goldMat} position={[0, y, 0]} rotation={[Math.PI / 2 + (i - 1) * 0.12, 0, 0]}><torusGeometry args={[0.0112, 0.0014, 6, 26]} /></mesh>
          ))
        )}
      </group>
    </group>
  )
}

/** Red umbrella in my right hand. */
function Umbrella() {
  return (
    <group position={[-(SHOULDER[0] - 0.014), SHOULDER[1] - 0.075, 0.162]} rotation={[-0.06, 0, 0.02]}>
      <mesh material={smooth('#4a3326', 0.6)} position={[0, 0.19, 0]}><cylinderGeometry args={[0.0036, 0.0036, 0.52, 8]} /></mesh>
      <mesh material={smooth('#4a3326', 0.6)} position={[0.012, -0.07, 0]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.012, 0.0045, 6, 12, Math.PI]} /></mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[0, 0.25, 0]} scale={[1, 0.62, 1]}>
          <sphereGeometry args={[0.32, 5, 10, (i * Math.PI) / 4, Math.PI / 4, 0, Math.PI * 0.42]} />
          <meshStandardMaterial color={i % 2 ? '#e5233f' : '#f24a5f'} roughness={0.55} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh material={smooth('#4a3326', 0.6)} position={[0, 0.46, 0]}><coneGeometry args={[0.008, 0.035, 8]} /></mesh>
    </group>
  )
}

/* ---------- legs and shoes ---------- */

const clearMat = new THREE.MeshStandardMaterial({ color: '#eef8ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })

/** Knee to toes, measured from the knee. */
function shinGeometry() {
  const parts = [
    tube([[0, 0.05, 0, 0.026, 0.028], [0, 0.012, 0.003, 0.0245, 0.0265], [0, -0.02, 0, 0.0235, 0.025], [0, -0.06, -0.005, 0.0255, 0.0285], [0, -0.1, -0.005, 0.0232, 0.0258], [0, -0.145, -0.001, 0.0168, 0.0186], [0, -0.182, 0.001, 0.0128, 0.0152], [0, -0.2, 0.002, 0.0132, 0.0168], [0, -0.216, 0.004, 0.011, 0.015], [0, -0.225, 0.006, 0.002, 0.004]], 50, 20),
    // heel, instep and ball of the foot
    tube([[0, -0.211, -0.0245, 0.002, 0.002], [0, -0.2125, -0.0205, 0.0085, 0.0095], [0, -0.215, -0.011, 0.0118, 0.0135], [0, -0.22, 0.004, 0.0132, 0.0165], [0, -0.234, 0.023, 0.0148, 0.0138], [0, -0.252, 0.042, 0.0182, 0.0102], [0, -0.262, 0.056, 0.0195, 0.0078], [0, -0.2665, 0.065, 0.016, 0.0055], [0, -0.267, 0.068, 0.006, 0.002]], 40, 18),
  ]
  return parts
}

const TOES = [[-0.0125, 0.0052, 0.021], [-0.0045, 0.0038, 0.0205], [0.0022, 0.0036, 0.0185], [0.0085, 0.0034, 0.0155], [0.0142, 0.0032, 0.012]]

function legGeometry(s: number) {
  const parts = shinGeometry()
  const nails: THREE.BufferGeometry[] = []
  for (const [x, r, len] of TOES) {
    const px = x * s // big toe on the inside
    parts.push(tube([[px, -0.2645, 0.058, r * 0.8, r * 0.8], [px, -0.267, 0.064, r, r], [px, -0.2705, 0.064 + len * 0.7, r * 0.95, r * 0.9], [px, -0.2715, 0.064 + len, r * 0.75, r * 0.7], [px, -0.272, 0.066 + len, r * 0.1, r * 0.1]], 14, 10))
    nails.push(new THREE.SphereGeometry(1, 8, 6).scale(r * 0.66, r * 0.25, r * 0.7).translate(px, -0.2715 + r * 0.72, 0.062 + len))
  }
  const out = { skin: mergeGeometries(parts), nails: mergeGeometries(nails) }
  ;[...parts, ...nails].forEach(g => g.dispose())
  return out
}

/** Clear mules: nude insole, see-through strap across the toes, clear block heel. */
function Shoe({ sole }: { sole: THREE.BufferGeometry }) {
  return (
    <group>
      <mesh geometry={sole} material={smooth('#dfae88', 0.5)} />
      <mesh material={clearMat} position={[0, -0.257, -0.0145]}><cylinderGeometry args={[0.0128, 0.0098, 0.056, 20]} /></mesh>
      <mesh material={clearMat} position={[0, -0.27, 0.053]} rotation={[Math.PI / 2 + 0.3, 0, 0]} scale={[1.22, 1, 1.02]}>
        <cylinderGeometry args={[0.0185, 0.021, 0.027, 24, 1, true, Math.PI / 2, Math.PI]} />
      </mesh>
    </group>
  )
}

/** Me: the day's dress, gold belt, watch, bracelets, rings and clear heels. */
export function Me({ body: held, outfit, ends, umbrella = false }: { body: Body; outfit: Outfit; ends: [string, string]; umbrella?: boolean }) {
  const thighs = useRef<(THREE.Group | null)[]>([])
  const shins = useRef<(THREE.Group | null)[]>([])
  const rightArm = useRef<THREE.Group>(null)
  const leftArm = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const g = useMemo(() => {
    const [r, l] = [legGeometry(-1), legGeometry(1)]
    return {
      dress: dressGeometry(outfit.cut),
      belt: beltGeometry(),
      thigh: tube([[0, 0.01, 0, 0.01, 0.01], [0, -0.02, 0, 0.034, 0.036], [0, -0.12, 0, 0.032, 0.035], [0, -0.215, 0.002, 0.025, 0.027], [0, -0.235, 0.002, 0.005, 0.005]], 20, 16),
      right: r.skin, rightNails: r.nails, left: l.skin, leftNails: l.nails,
      sole: tube([[0, -0.2285, -0.0275, 0.002, 0.001], [0, -0.2292, -0.0235, 0.0105, 0.0022], [0, -0.2335, 0.001, 0.0122, 0.0024], [0, -0.252, 0.0235, 0.015, 0.003], [0, -0.2715, 0.044, 0.0195, 0.0045], [0, -0.2795, 0.062, 0.0222, 0.0052], [0, -0.28, 0.08, 0.0198, 0.005], [0, -0.28, 0.0895, 0.002, 0.0005]], 50, 18),
    }
  }, [outfit.cut])
  const rest = useMemo(() => Float32Array.from(g.dress.attributes.position.array), [g])
  const tex = useMemo(() => dressTexture(outfit), [outfit])
  useEffect(() => () => Object.values(g).forEach(x => x.dispose()), [g])
  useEffect(() => () => tex.dispose(), [tex])

  useFrame(({ clock }) => {
    const { phase: t, amp, run, wave, arms, toss, rise, drop, bend } = held
    const knees = [0, 0]
    const lifts = [0, 0] // running, the knee also comes up in front
    const stride = lerp(0.26, 0.5, run) * amp
    for (let i = 0; i < 2; i++) {
      const p = t + i * Math.PI
      knees[i] = Math.max(0, Math.cos(p)) * lerp(0.55, 1.35, run) * amp // the knee bends as the leg swings through
      lifts[i] = Math.max(0, Math.cos(p)) * 0.22 * run * amp
      // in the air: my left knee comes up, the right leg trails; then both reach down
      lifts[i] += rise * (i ? 0.5 : -0.24) + drop * (i ? 0.3 : 0.05) + bend * (i ? 0.62 : 0.35)
      knees[i] += rise * (i ? 1.05 : 0.6) + drop * (i ? 0.4 : 0.25) + bend * (i ? 0.95 : 0.85)
      const thigh = thighs.current[i]
      const shin = shins.current[i]
      if (thigh) thigh.rotation.x = -Math.sin(p) * stride - lifts[i]
      if (shin) shin.rotation.x = knees[i]
    }
    // the skirt follows whichever leg is moving
    const p = g.dress.attributes.position as THREE.BufferAttribute
    const swing = Math.sin(t) * stride
    for (let i = 0; i < p.count; i++) {
      const y = rest[i * 3 + 1]
      if (y > HIP + 0.02) break // rows run from the hem up
      const side = clamp(rest[i * 3] / 0.04, -1, 1) // -1 right leg .. 1 left leg
      const z = rest[i * 3 + 2]
      const kick = z < 0 ? Math.max(0, KNEE + 0.02 - y) * Math.min(side < 0 ? knees[0] : knees[1], 0.55) * Math.abs(side) : 0
      const up = lerp(lifts[0], lifts[1], (side + 1) / 2)
      p.setZ(i, z + (up - side * swing) * (HIP + 0.02 - y) - kick)
    }
    p.needsUpdate = true
    const swinging = Math.sin(t) * lerp(0.36, 0.62, run) * amp
    if (rightArm.current) rightArm.current.rotation.set(swinging - rise * 1.05 - drop * 0.35, 0, -arms * 1.15 - drop * 0.95 - rise * 0.12)
    // the left arm also throws, and waves from the elbow (see Arm)
    if (leftArm.current) {
      const still = 1 - Math.max(wave, Math.abs(toss))
      leftArm.current.rotation.set(-swinging * still + (toss < 0 ? -toss * 0.75 : -toss * 1.75) + rise * 0.7 - drop * 0.35, 0, arms * 1.15 + wave * 0.5 + drop * 0.95 + rise * 0.25)
    }
    if (body.current) {
      body.current.position.y = Math.abs(Math.cos(t)) * lerp(0.004, 0.022, run) * amp - bend * 0.045
      body.current.rotation.x = 0.1 * run * amp + bend * 0.12 + rise * 0.05 // leaning into it
      body.current.rotation.z = Math.sin(t) * 0.012 * amp
    }
    if (head.current) {
      const idle = clock.elapsedTime
      head.current.rotation.z = Math.sin(idle * 0.7) * 0.03 * (1 - amp) - wave * 0.09
      head.current.rotation.y = Math.sin(idle * 0.5) * 0.08 * (1 - amp)
    }
  })

  const skin = smooth(SKIN, 0.72)
  return (
    <group ref={body} scale={SIZE}>
      {[-1, 1].map((s, i) => (
        <group key={s} ref={el => { thighs.current[i] = el }} position={[s * 0.034, HIP, 0]}>
          <mesh geometry={g.thigh} material={skin} />
          <group ref={el => { shins.current[i] = el }} position={[0, KNEE - HIP, 0]}>
            <mesh geometry={i ? g.left : g.right} material={skin} />
            <mesh geometry={i ? g.leftNails : g.rightNails} material={nailMat} />
            <Shoe sole={g.sole} />
          </group>
        </group>
      ))}
      <mesh geometry={g.dress}><meshStandardMaterial map={tex} roughness={0.88} side={THREE.DoubleSide} /></mesh>
      {!SHAPES[outfit.cut].two && <mesh geometry={g.belt} material={goldMat} />}
      <Necklace />
      <group ref={umbrella ? undefined : rightArm} position={[-SHOULDER[0], SHOULDER[1], SHOULDER[2]]}>
        <Arm pose={umbrella ? 'umbrella' : 'relaxed'} bend={() => held.arms * 0.15} run={() => held.run} />
      </group>
      {umbrella && <Umbrella />}
      <group ref={leftArm} position={SHOULDER}><Arm pose="relaxed" left hand={held.hand} bend={() => held.arms * 0.15} wave={() => held.wave} run={() => held.run} /></group>
      <group ref={head} position={[0, 0.912, 0.006]} scale={1.62}><Head ends={ends} wind={() => held.wind} /></group>
    </group>
  )
}
