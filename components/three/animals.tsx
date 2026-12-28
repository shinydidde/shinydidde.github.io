'use client'

// Every animal on the trail. Each stands on y = 0 and faces +z; scenes scale them.

import { useEffect, useState, type ReactNode } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Collar, mat, seeded } from './creatures'
import type { Body } from './play'
import { Sculpture, blob, build, ears, eye, horn, inTurn, muzzle, whiskers, type Animal, type V3 } from './sculpt'

const { smoothstep } = THREE.MathUtils
type Move = (bones: Animal['bones'], t: number) => void

const at = new THREE.Vector3()
const size = new THREE.Vector3()

const useAnimal = (make: () => Animal, move: Move) => useLiving(make, move)?.group ?? null
function useLiving(make: () => Animal, move: Move) {
  const [animal, setAnimal] = useState<Animal | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => inTurn(() => setAnimal(make())), [])
  useFrame(({ clock, camera, size: view }) => {
    if (!animal) return
    // about one layer of strands for every pixel the coat is deep on screen
    const away = at.setFromMatrixPosition(animal.group.matrixWorld).distanceTo(camera.position) / animal.group.getWorldScale(size).x
    const n = animal.coat.length - 1
    const deep = (animal.pile / Math.max(away, 0.01)) * view.height * 1.2
    const keep = Math.max(1, Math.round(n / (1 + deep * 1.2)))
    animal.coat.forEach((m, i) => { m.visible = i === 0 || (deep > 0.35 && (n - i) % keep === 0) })
    move(animal.bones, clock.elapsedTime)
  })
  return animal
}
const Stand = ({ object, children }: { object: THREE.Group | null; children?: ReactNode }) => object && <group><primitive object={object} />{children}</group>

const tint = (hex: string) => new THREE.Color(hex)
const wobble = (x: number, y: number, z: number, f: number) => Math.sin(x * f + 1.3) * Math.sin(y * f * 0.8) + Math.sin(z * f * 0.7 + y * f * 0.5)

type Build = { h: number; L: number; chest: number; waist: number; rump: number; leg: number; paw: number; x: number; c: string; lower?: string; foot?: string; sx?: number; hoof?: boolean; fur?: number; column?: boolean }

/** Trunk and four jointed legs shared by everything that walks on them. */
function quad(s: Sculpture, { h, L, chest, waist, rump, leg, paw, x, c, lower = c, foot = lower, sx = 0.86, hoof, fur = 1, column }: Build) {
  s.joint('body', null, [0, h, 0])
  s.add('body', [0, h, L * 0.5], [0, h + (chest - waist) * 0.5, -L * 0.05], chest, waist, c, { sx, fur })
  s.add('body', [0, h + (chest - waist) * 0.5, -L * 0.05], [0, h, -L * 0.6], waist, rump, c, { sx, fur })
  for (const k of ['L', 'R']) {
    const X = k === 'L' ? x : -x
    s.joint(`F${k}`, 'body', [X, h - chest * 0.2, L * 0.5])
    s.joint(`f${k}`, `F${k}`, [X, h * 0.5, L * 0.44])
    s.joint(`H${k}`, 'body', [X, h, -L * 0.6])
    s.joint(`h${k}`, `H${k}`, [X, h * 0.52, -L * (column ? 0.6 : 0.46)])
  }
  const slim = { fur: fur * 0.35 }
  const toe = hoof ? paw * 0.35 : paw * 1.15
  s.pair('F', [x * 0.82, h - chest * 0.1, L * 0.5], [x, h * 0.5, L * 0.44], Math.max(leg * 1.45, chest * 0.45), leg * 1.05, c, { fur: fur * 0.7 })
  s.pair('f', [x, h * 0.5, L * 0.44], [x, h * 0.17, L * 0.49], leg, leg * 0.76, lower, slim)
  s.pair('f', [x, h * 0.17, L * 0.49], [x, paw, L * 0.5], leg * 0.76, leg * 0.8, foot, slim)
  s.pair('f', [x, paw * 0.85, L * 0.5], [x, paw * 0.78, L * 0.5 + toe], paw, paw * 0.88, foot, { sy: 0.85, fur: 0.12 })
  const [kz, hz, fz] = column ? [0.6, 0.62, 0.6] : [0.42, 0.84, 0.76]
  s.pair('H', [x * 0.8, h - rump * 0.05, -L * 0.6], [x * 1.04, h * 0.52, -L * kz], Math.max(leg * 1.6, rump * 0.62), leg * 1.2, c, { fur: fur * 0.7 })
  s.pair('h', [x * 1.04, h * 0.52, -L * kz], [x, h * 0.27, -L * hz], leg * 1.12, leg * 0.74, lower, slim)
  s.pair('h', [x, h * 0.27, -L * hz], [x, paw, -L * fz], leg * 0.74, leg * 0.76, foot, slim)
  s.pair('h', [x, paw * 0.85, -L * fz], [x, paw * 0.78, -L * fz + toe], paw, paw * 0.88, foot, { sy: 0.85, fur: 0.12 })
}

/** Walking, running and every other way my own three hold themselves. `h`, `L`, `rump`: as in `quad`. */
function hold(b: Animal['bones'], p: Body, now: number, { h, L, rump }: { h: number; L: number; rump: number }) {
  const { phase: t, run, sit, bow, crouch, fly } = p
  const roll = smoothstep(p.roll, 0, 1)
  // running, the front legs reach out almost together, then the hind legs
  for (const [name, walk, gallop] of [['FL', 0, 0], ['FR', Math.PI, 0.7], ['HL', Math.PI, 2.5], ['HR', Math.PI * 2, 3.2]] as const) {
    const front = name[0] === 'F'
    const a = t + walk + (gallop - walk) * run
    const reach = (0.43 + 0.37 * run) * p.amp
    const up = Math.max(0, Math.cos(a)) * reach
    let top = Math.sin(a) * reach
    let low = up * (front ? 1.3 : 0.9)
    // sitting: front legs straight down, hind legs folded under
    top += sit * (front ? SIT : -0.55)
    low += sit * (front ? 0 : 1.5)
    // bowing: front legs flat out ahead, hind legs upright
    top += bow * (front ? -1.55 : -BOW)
    low += bow * (front ? -0.35 : 0)
    top += crouch * (front ? 0.75 : -0.6)
    low += crouch * (front ? -1.35 : 1.1)
    top += fly * (front ? -1 : 1)
    // on the back: paws tucked in and paddling
    const paddle = Math.sin(now * 5 + walk * 1.3 + (front ? 0 : 1)) * 0.22
    top += roll * (front ? -0.35 + paddle : 0.2 + paddle)
    low += roll * (front ? -1.3 : 1)
    b[name].rotation.x = top
    b[(front ? 'f' : 'h') + name[1]].rotation.x = low
  }
  const down = sit * (h - rump * 1.05 - L * 0.6 * Math.sin(SIT)) + bow * L * 0.6 * Math.sin(BOW) + crouch * h * 0.3
  const stand = h - down + Math.abs(Math.sin(t)) * h * (0.03 + run * 0.09) * p.amp
  b.body.position.y = stand + (rump * 1.1 - stand) * roll
  b.body.rotation.x = -sit * SIT + bow * BOW + Math.sin(t + 0.6) * 0.13 * run * p.amp - fly * 0.18
  b.body.rotation.z = roll * Math.PI + Math.sin(now * 2.6) * 0.22 * roll
  b.body.rotation.y = Math.sin(now * 17) * 0.09 * crouch // the wiggle before a leap
  b.neck.rotation.x = sit * SIT * 0.75 - bow * BOW * 1.2 + p.sniff * 0.95 - crouch * 0.1
}
const SIT = 0.82
const BOW = 0.5

/* ---------- my own three ---------- */

const makeDog = () => {
  // an Alsatian's frame, all in white: deep chest, sloping back, long muzzle, tall ears, and a plumed tail curled over his back
  const white = '#f8f6f3', cream = '#f6f1e8' // white hair in the sun: any lighter and it burns out
  const s = new Sculpture(0.0095, 0.0057)
  quad(s, { h: 0.24, L: 0.19, chest: 0.07, waist: 0.057, rump: 0.06, leg: 0.0188, paw: 0.0198, x: 0.043, c: white, fur: 0.75 })
  s.joint('neck', 'body', [0, 0.275, 0.115])
  s.joint('head', 'neck', [0, 0.368, 0.19])
  s.joint('tail', 'body', [0, 0.25, -0.155])
  s.joint('tip', 'tail', [0, 0.352, -0.205])
  // withers, brisket, tucked belly, feathered thighs
  s.add('body', [0, 0.268, 0.095], [0, 0.255, -0.01], 0.053, 0.045, white, { fur: 0.9 })
  s.add('body', [0, 0.205, 0.1], [0, 0.215, 0.01], 0.048, 0.038, white, { fur: 1 })
  s.pair('body', [0.03, 0.225, -0.115], [0.034, 0.18, -0.115], 0.038, 0.028, white, { fur: 1.3 })
  // neck, and a ruff that runs straight up into the cheeks
  s.add('neck', [0, 0.27, 0.112], [0, 0.372, 0.18], 0.07, 0.056, white, { fur: 1.3 })
  s.add('body', [0, 0.235, 0.135], [0, 0.275, 0.15], 0.054, 0.054, white, { fur: 1.7 })
  s.pair('body', [0.036, 0.275, 0.098], [0.036, 0.235, 0.11], 0.046, 0.044, white, { fur: 1.6 }) // the ruff spreads over the shoulders
  s.pair('head', [0.031, 0.388, 0.196], [0.047, 0.357, 0.186], 0.034, 0.03, white, { fur: 1.7 })
  s.add('head', [0, 0.352, 0.208], [0, 0.338, 0.192], 0.034, 0.034, white, { fur: 0.9 })
  // broad, softly domed head; a neat muzzle tapering out of it
  s.add('head', [0, 0.41, 0.2], [0, 0.405, 0.217], 0.047, 0.0415, white, { fur: 0.55, sx: 1.22 })
  s.pair('head', [0.025, 0.386, 0.219], [0.015, 0.38, 0.236], 0.0245, 0.019, white, { fur: 0.4 })
  s.add('head', [0, 0.388, 0.24], [0, 0.381, 0.289], 0.0245, 0.0162, white, { fur: 0.1 })
  s.add('head', [0, 0.369, 0.236], [0, 0.368, 0.277], 0.0195, 0.0132, white, { fur: 0.1 })
  // ears: furry outside and round the rim
  for (const k of [1, -1]) {
    const tip: V3 = [0.067 * k, 0.488, 0.19]
    s.add('head', [0.032 * k, 0.436, 0.19], tip, 0.0115, 0.0062, white, { fur: 0.16 })
    s.add('head', [0.07 * k, 0.418, 0.187], tip, 0.0115, 0.0062, white, { fur: 0.24 })
    s.add('head', [0.05 * k, 0.43, 0.18], [0.0625 * k, 0.466, 0.183], 0.0155, 0.0105, white, { fur: 0.25 })
    for (const [x, y] of [[0.052, 0.437], [0.057, 0.452], [0.062, 0.467]]) s.bare.push({ at: new THREE.Vector3(x * k, y, 0.202), r: 0.012 })
  }
  // tail: up from the rump and curled over the back in a plume
  s.chain(['tail', 'tail', 'tip', 'tip', 'tip'], [[0, 0.25, -0.15], [0, 0.297, -0.196], [0, 0.352, -0.205], [0, 0.39, -0.168], [0, 0.383, -0.118], [0, 0.35, -0.098]], [0.021, 0.025, 0.031, 0.033, 0.028, 0.013], [white, white, cream, cream, white], { fur: 1.9 })
  s.paint = (x, y, z, c, bone) => {
    if (y < 0.04) c.lerp(tint('#eadcc4'), 0.3)
    if (bone !== 'head') return
    // white on white needs a little shadow: round the eyes, beside the muzzle and under the jaw
    const shade = tint('#b3a7a3')
    const [ax, side] = [Math.abs(x), Math.abs(x) / 0.024]
    c.lerp(shade, 0.34 * Math.exp(-(((ax - 0.024) / 0.0085) ** 2) - ((y - 0.403) / 0.0065) ** 2 - ((z - 0.243) / 0.02) ** 2))
    c.lerp(shade, 0.2 * Math.exp(-((side - 1.05) ** 2) * 9 - ((z - 0.247) / 0.011) ** 2 - ((y - 0.383) / 0.016) ** 2))
    // pink inside the ears, fading into the white rim
    const up = (y - 0.43) / 0.048
    const across = Math.abs(ax - 0.0505 - up * 0.0145) / (0.0155 * (1.08 - up * 0.85))
    if (up > 0 && up < 1 && z > 0.186) c.lerp(tint('#e6b9ad'), 0.85 * (1 - smoothstep(across, 0.55, 1.05)) * smoothstep(up, 0, 0.18))
    if (z > 0.225) c.lerp(shade, 0.26 * (1 - smoothstep(y, 0.352, 0.368)))
  }
  eye(s, 'head', [0, 0.402, 0.215], [0.0225, 0.007, 0.03], 0.0066, '#3b2112', 'round', 0.2)
  muzzle(s, 'head', [0, 0.379, 0.284], [0.0122, 0.0094, 0.0078], '#141113', { mouth: 0 })
  // black lips, running back along the muzzle to an upturned corner
  const lip = (z: number, side: number, y: number): V3 => {
    const q = s.skin([0, 0.374, z], [side, y, side ? 0 : 1])
    return q.at.addScaledVector(q.dir, 0.0004).toArray() as V3
  }
  const under = s.skin([0, 0.376, 0.284], [0, -0.42, 1]).at.toArray() as V3
  horn(s, 'head', [s.skin([0, 0.379, 0.284], [0, -0.05, 1]).at.toArray() as V3, under], 0.0007, 0.0007, '#1c1618')
  for (const k of [1, -1]) {
    const line: V3[] = [under, s.skin([0, 0.374, 0.281], [0.75 * k, -0.42, 0.75]).at.toArray() as V3, lip(0.28, k, -0.55), lip(0.27, k, -0.5), lip(0.26, k, -0.4), lip(0.254, k, -0.22)]
    horn(s, 'head', line, 0.0007, 0.0012, '#1c1618')
    for (const q of line.slice(2)) s.bare.push({ at: new THREE.Vector3(...q), r: 0.0105 })
  }
  // the coat lies flat under the collar
  const [up, out] = [new THREE.Vector3(0, -0.6, 0.8), new THREE.Vector3(1, 0, 0)]
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    s.bare.push({ at: new THREE.Vector3(...COLLAR_AT).addScaledVector(up, Math.sin(a) * 0.058).addScaledVector(out, Math.cos(a) * 0.058), r: 0.018 })
  }
  s.bare.push({ at: new THREE.Vector3(0, 0.285, 0.2), r: 0.03 })
  return build('dog', s, { strand: 0.003, length: 0.021, layers: 16, legs: 0.15, soft: 1 })
}
const COLLAR_AT: V3 = [0, 0.33, 0.156]

/** Cherry: built like an Alsatian, white all over. */
export function Dog({ body }: { body: Body }) {
  const dog = useLiving(makeDog, (b, now) => {
    hold(b, body, now, { h: 0.24, L: 0.19, rump: 0.06 })
    const { amp } = body
    const happy = Math.max(body.bow, body.run, body.carry ? 1 : 0) // wags harder when there is something going on
    b.tail.rotation.z = Math.sin(now * (6 + (happy > 0.5 ? 9 : 0))) * (0.2 + 0.12 * happy)
    b.tip.rotation.z = Math.sin(now * (6 + (happy > 0.5 ? 9 : 0)) - 0.8) * 0.16
    b.head.rotation.x = body.sniff * 0.35
    b.head.rotation.y = Math.sin(now * 0.6) * 0.28 * (1 - amp * 0.7) * (1 - body.sniff)
    b.head.rotation.z = Math.sin(now * 0.37) * 0.09 * (1 - amp) + body.sit * Math.sin(now * 1.1) * 0.14
    b.head.localToWorld(body.mouth.set(0, -0.004, 0.118))
  })
  return dog && <><primitive object={dog.group} />{createPortal(<group position={[0, COLLAR_AT[1] - 0.275, COLLAR_AT[2] - 0.115]}><Collar /></group>, dog.bones.neck)}</>
}

export type Coat = { fur: string; stripe: string; cream: string; eye: string; ringed?: boolean; collar?: boolean }
export const PALE_CAT: Coat = { fur: '#e9b777', stripe: '#cf8f45', cream: '#fbeed8', eye: '#a9b84c' }
export const GINGER_CAT: Coat = { fur: '#d98a3d', stripe: '#a4541c', cream: '#f6dcb8', eye: '#e8a92c', ringed: true, collar: true }

const makeCat = (coat: Coat) => () => {
  const s = new Sculpture(0.0058, 0.0036)
  quad(s, { h: 0.148, L: 0.108, chest: 0.034, waist: 0.0325, rump: 0.034, leg: 0.0112, paw: 0.0112, x: 0.0215, c: coat.fur, foot: coat.cream, sx: 0.88 })
  s.joint('neck', 'body', [0, 0.165, 0.075])
  s.joint('head', 'neck', [0, 0.21, 0.125])
  const T: V3[] = [[0, 0.158, -0.088], [0, 0.19, -0.142], [0, 0.255, -0.162], [0, 0.32, -0.15], [0, 0.362, -0.12]]
  T.slice(0, 4).forEach((p, i) => s.joint(`t${i}`, i ? `t${i - 1}` : 'body', p))
  s.add('neck', [0, 0.16, 0.07], [0, 0.207, 0.12], 0.031, 0.024, coat.fur)
  s.add('neck', [0, 0.15, 0.085], [0, 0.185, 0.118], 0.02, 0.017, coat.cream)
  s.add('head', [0, 0.229, 0.135], [0, 0.226, 0.146], 0.034, 0.0295, coat.fur, { sx: 1.12, fur: 0.5 })
  s.pair('head', [0.0205, 0.217, 0.144], [0.015, 0.215, 0.156], 0.0175, 0.0135, coat.fur, { fur: 0.5 })
  s.pair('head', [0.0072, 0.2145, 0.166], [0.0062, 0.213, 0.1735], 0.0105, 0.0085, coat.cream, { fur: 0.2 })
  s.add('head', [0, 0.206, 0.158], [0, 0.2045, 0.167], 0.0105, 0.007, coat.cream, { fur: 0.2 })
  s.add('head', [0, 0.225, 0.158], [0, 0.219, 0.176], 0.01, 0.0055, coat.fur, { fur: 0.15 })
  s.chain(['t0', 't1', 't2', 't3'], T, [0.012, 0.0125, 0.0125, 0.012, 0.0095], coat.fur, { fur: 1.1 })
  const stripe = tint(coat.stripe), pale = tint(coat.cream)
  s.paint = (x, y, z, c, bone) => {
    const n = wobble(x, y, z, 70) * 0.35
    if (bone[0] === 't') {
      const k = Math.sin((y - z * 0.6) * (coat.ringed ? 230 : 190) + n)
      c.lerp(stripe, smoothstep(k, -0.1, 0.5) * 0.85)
      if (coat.ringed && y > 0.24) c.lerp(pale, smoothstep(-k, 0.1, 0.6) * 0.8)
      if (!coat.ringed && y > 0.33) c.lerp(pale, 0.8)
    } else if (bone === 'head') {
      if (y > 0.236 && z > 0.125) c.lerp(stripe, smoothstep(Math.cos(x * 430), 0.15, 0.75) * 0.85) // the M
      if (Math.abs(x) > 0.02 && y < 0.232) c.lerp(stripe, smoothstep(Math.sin(y * 480 + z * 160), 0.35, 0.8) * 0.65)
    } else {
      const back = smoothstep(y, 0.115, 0.15)
      c.lerp(stripe, smoothstep(Math.sin(z * 205 + Math.abs(x) * 60 + n * 2.2), 0.12, 0.72) * 0.85 * back)
      if (/^[fFhH]/.test(bone)) c.lerp(stripe, smoothstep(Math.sin(y * 260 + n), 0.3, 0.8) * 0.6 * smoothstep(y, 0.03, 0.05))
      c.lerp(stripe, 0.75 * Math.exp(-((x / 0.0065) ** 2)) * smoothstep(y, 0.168, 0.18))
      if (y < 0.13 && y > 0.1 && Math.abs(x) < 0.016) c.lerp(pale, 0.7)
    }
  }
  eye(s, 'head', [0, 0.225, 0.14], [0.0162, 0.0062, 0.026], 0.0082, coat.eye, 'slit')
  ears(s, 'head', [0.0225, 0.25, 0.135], 0.031, 0.037, coat.fur, '#e5a594', [-0.05, 0.38, 0.3])
  muzzle(s, 'head', [0, 0.214, 0.168], [0.0042, 0.0029, 0.003], '#d9807c', { dir: [0, 0.42, 1] })
  whiskers(s, 'head', [0.011, 0.2135, 0.178], 0.04)
  return build(`cat-${coat.fur}`, s, { strand: 0.0019, length: 0.0055, layers: 7 })
}

/** One of my cats, tail up. */
export function WalkingCat({ body, coat, seed = 0 }: { body: Body; coat: Coat; seed?: number }) {
  const cat = useLiving(makeCat(coat), (b, clock) => {
    const now = clock + seed
    const { amp } = body
    hold(b, body, now, { h: 0.148, L: 0.108, rump: 0.034 })
    // the tail streams out behind when running, and lies back when sitting
    b.t0.rotation.x = -0.75 * Math.max(body.run * amp, body.crouch, body.fly) + 0.3 * body.sit
    for (let i = 0; i < 4; i++) b[`t${i}`].rotation.z = Math.sin(now * 1.7 - i * 0.7) * 0.13
    b.t3.rotation.x = Math.sin(now * 1.1) * 0.3
    b.head.rotation.y = Math.sin(now * 0.55) * 0.45 * (1 - amp * 0.6)
    b.head.rotation.x = Math.sin(body.phase * 2) * 0.05 * amp
  })
  return (
    cat && <>
      <primitive object={cat.group} />
      {coat.collar && createPortal(
        <group position={[0, 0.022, 0.026]} rotation={[-0.85, 0, 0]}>
          <mesh material={mat('#555b66')}><torusGeometry args={[0.0315, 0.0036, 8, 28]} /></mesh>
          {/* bone-shaped tag */}
          <group position={[0, -0.039, 0.006]} rotation={[0.85, 0, 0]}>
            <mesh material={mat('#f6f7f9')}><boxGeometry args={[0.014, 0.006, 0.003]} /></mesh>
            {[[-0.008, 0.003], [-0.008, -0.003], [0.008, 0.003], [0.008, -0.003]].map(([x, y], i) => (
              <mesh key={i} material={mat('#f6f7f9')} position={[x, y, 0]}><sphereGeometry args={[0.004, 8, 6]} /></mesh>
            ))}
          </group>
        </group>,
        cat.bones.neck,
      )}
    </>
  )
}

/* ---------- woods ---------- */

const makeFox = () => {
  const red = '#c8622a', white = '#f7efe4', black = '#2a1c18'
  const s = new Sculpture(0.008, 0.0054)
  quad(s, { h: 0.185, L: 0.135, chest: 0.05, waist: 0.043, rump: 0.045, leg: 0.0135, paw: 0.0135, x: 0.031, c: red, lower: black })
  s.joint('head', 'body', [0, 0.235, 0.125])
  s.joint('tail', 'body', [0, 0.195, -0.12])
  s.joint('tip', 'tail', [0, 0.15, -0.21])
  s.add('body', [0, 0.195, 0.08], [0, 0.245, 0.135], 0.046, 0.034, red)
  s.add('body', [0, 0.17, 0.1], [0, 0.215, 0.135], 0.034, 0.028, white, { fur: 1.3 })
  s.add('head', [0, 0.268, 0.145], [0, 0.264, 0.158], 0.036, 0.031, red, { sx: 1.1, fur: 0.5 })
  s.pair('head', [0.024, 0.25, 0.152], [0.03, 0.246, 0.14], 0.019, 0.013, white, { fur: 0.9 })
  s.add('head', [0, 0.258, 0.17], [0, 0.247, 0.225], 0.0185, 0.0075, red, { fur: 0.15 })
  s.add('head', [0, 0.2475, 0.17], [0, 0.2405, 0.217], 0.0145, 0.006, white, { fur: 0.15 })
  s.chain(['tail', 'tail', 'tip', 'tip'], [[0, 0.19, -0.115], [0, 0.172, -0.17], [0, 0.14, -0.23], [0, 0.115, -0.285], [0, 0.11, -0.325]], [0.018, 0.032, 0.041, 0.034, 0.012], [red, red, red, white], { fur: 1.7 })
  s.paint = (x, y, z, c, bone, ny) => {
    if (bone === 'body' && ny < -0.5) c.lerp(tint(white), 0.8)
    if (bone === 'body' && y > 0.21) c.lerp(tint('#a34a1e'), 0.4)
  }
  eye(s, 'head', [0, 0.262, 0.155], [0.0165, 0.0075, 0.027], 0.0066, '#c98a2a')
  ears(s, 'head', [0.0225, 0.29, 0.142], 0.036, 0.055, '#35211b', '#e9d9c6', [0, 0.35, 0.24])
  muzzle(s, 'head', [0, 0.246, 0.218], [0.0058, 0.0048, 0.0048], '#17100e')
  whiskers(s, 'head', [0.009, 0.243, 0.21], 0.035, '#3a2a24')
  return build('fox', s, { strand: 0.0025, length: 0.0105, layers: 8 })
}
export function Fox() {
  return <Stand object={useAnimal(makeFox, (b, t) => {
    b.tail.rotation.y = Math.sin(t * 2.2) * 0.28
    b.tip.rotation.y = Math.sin(t * 2.2 - 0.8) * 0.3
    b.head.rotation.y = Math.sin(t * 0.7) * 0.4
  })} />
}

const makeDeer = () => {
  const coat = '#a5693c', pale = '#ead9bf'
  const s = new Sculpture(0.007, 0.0054)
  quad(s, { h: 0.262, L: 0.135, chest: 0.05, waist: 0.045, rump: 0.047, leg: 0.0098, paw: 0.0088, x: 0.028, c: coat, foot: '#8a5630', hoof: true, fur: 0.6 })
  s.joint('neck', 'body', [0, 0.275, 0.085])
  s.joint('head', 'neck', [0, 0.378, 0.142])
  s.add('neck', [0, 0.268, 0.08], [0, 0.322, 0.118], 0.041, 0.028, coat, { fur: 0.6 })
  s.add('neck', [0, 0.322, 0.118], [0, 0.378, 0.142], 0.028, 0.021, coat, { fur: 0.6 })
  s.add('head', [0, 0.394, 0.15], [0, 0.386, 0.175], 0.0235, 0.019, coat, { fur: 0.25 })
  s.add('head', [0, 0.383, 0.178], [0, 0.366, 0.222], 0.0165, 0.0115, coat, { fur: 0.1 })
  s.add('body', [0, 0.285, -0.12], [0, 0.262, -0.143], 0.013, 0.009, pale, { fur: 1.2 })
  const r = seeded(4)
  const spots = Array.from({ length: 46 }, () => [0.19 * (r() - 0.55), 0.245 + r() * 0.055] as const)
  s.paint = (x, y, z, c, bone, ny) => {
    if (ny < -0.45 && bone === 'body') c.lerp(tint(pale), 0.85)
    if (bone === 'body' && spots.some(([sz, sy]) => Math.hypot(z - sz, y - sy) < 0.0056) && Math.abs(x) > 0.012) c.lerp(tint('#fbf3e4'), 0.9)
    if (bone === 'neck' && z > 0.125 && y < 0.35) c.lerp(tint(pale), 0.5)
    if (bone === 'head' && z > 0.207) c.lerp(tint(y < 0.363 ? pale : '#5b3a28'), 0.7)
    if (y < 0.016) c.set('#2a1d17')
  }
  eye(s, 'head', [0, 0.389, 0.165], [0.022, 0.007, 0.0135], 0.0068)
  ears(s, 'head', [0.019, 0.402, 0.14], 0.023, 0.05, coat, '#e8c9b0', [-0.2, 0.5, 1.15])
  muzzle(s, 'head', [0, 0.367, 0.216], [0.0074, 0.0056, 0.0046], '#1b1210', { mouth: 0.9 })
  for (const k of [1, -1]) {
    const beam: V3[] = [[0.0105 * k, 0.413, 0.147], [0.03 * k, 0.45, 0.125], [0.053 * k, 0.485, 0.127], [0.052 * k, 0.525, 0.15]]
    horn(s, 'head', beam, 0.0052, 0.0016, '#b79a72', 0.8)
    horn(s, 'head', [[0.019 * k, 0.43, 0.137], [0.021 * k, 0.447, 0.158], [0.019 * k, 0.468, 0.169]], 0.0036, 0.0012, '#b79a72', 0.8)
    horn(s, 'head', [[0.044 * k, 0.472, 0.124], [0.062 * k, 0.5, 0.114], [0.073 * k, 0.528, 0.12]], 0.0036, 0.0012, '#b79a72', 0.8)
  }
  return build('deer', s, { strand: 0.0032, length: 0.005, layers: 3 })
}
export function Deer() {
  return <Stand object={useAnimal(makeDeer, (b, t) => {
    const graze = smoothstep(Math.sin(t * 0.5), -0.1, 0.8)
    b.neck.rotation.x = graze * 1.55
    b.head.rotation.x = graze * 0.35
    b.head.rotation.y = Math.sin(t * 0.8) * 0.3 * (1 - graze)
  })} />
}

const makeBunny = () => {
  const c = '#b99b7a', pale = '#f4eadb'
  const s = new Sculpture(0.008, 0.0052)
  s.joint('body', null, [0, 0.08, 0])
  s.joint('head', 'body', [0, 0.15, 0.06])
  s.joint('earL', 'head', [0.014, 0.21, 0.058])
  s.joint('earR', 'head', [-0.014, 0.21, 0.058])
  s.add('body', [0, 0.078, -0.045], [0, 0.1, 0.03], 0.068, 0.046, c)
  s.pair('body', [0.04, 0.055, -0.045], [0.046, 0.04, -0.01], 0.043, 0.03, c)
  s.pair('body', [0.044, 0.014, -0.03], [0.044, 0.012, 0.04], 0.014, 0.0125, pale, { sy: 0.85, fur: 0.4 })
  s.pair('body', [0.02, 0.07, 0.058], [0.018, 0.013, 0.078], 0.018, 0.011, c, { fur: 0.4 })
  s.add('body', [0, 0.066, -0.115], [0, 0.074, -0.122], 0.022, 0.022, '#fffaf2', { fur: 1.7 })
  s.add('body', [0, 0.1, 0.05], [0, 0.145, 0.068], 0.036, 0.03, pale)
  s.add('head', [0, 0.175, 0.07], [0, 0.17, 0.09], 0.037, 0.031, c, { fur: 0.6 })
  s.pair('head', [0.0095, 0.158, 0.107], [0.0075, 0.157, 0.114], 0.0135, 0.0115, pale, { fur: 0.35 })
  s.pair('ear', [0.015, 0.205, 0.06], [0.022, 0.262, 0.045], 0.0095, 0.0155, c, { fur: 0.3 })
  s.pair('ear', [0.022, 0.262, 0.045], [0.026, 0.318, 0.037], 0.0155, 0.0065, c, { fur: 0.3 })
  s.paint = (x, y, z, col, bone) => {
    if (bone.startsWith('ear') && z > 0.054 - (y - 0.205) * 0.17) col.lerp(tint('#e2ab9c'), 0.75 * smoothstep(y, 0.212, 0.23) * (1 - smoothstep(y, 0.3, 0.318)))
  }
  eye(s, 'head', [0, 0.177, 0.083], [0.026, 0.0065, 0.017], 0.0082)
  muzzle(s, 'head', [0, 0.16, 0.108], [0.0048, 0.0033, 0.003], '#c97f7a', { dir: [0, 0.5, 1] })
  whiskers(s, 'head', [0.013, 0.16, 0.121], 0.045)
  return build('bunny', s, { strand: 0.0025, length: 0.009, layers: 7 })
}
export function Bunny() {
  return <Stand object={useAnimal(makeBunny, (b, t) => {
    const hop = Math.max(0, Math.sin(t * 3))
    b.body.position.y = 0.08 + hop * 0.035
    b.head.rotation.x = Math.sin(t * 9) * 0.02
    b.earL.rotation.x = -hop * 0.35 + Math.sin(t * 1.3) * 0.08
    b.earR.rotation.x = -hop * 0.35 + Math.sin(t * 1.3 + 1) * 0.12
  })} />
}

const makeSquirrel = () => {
  const c = '#a8562c', pale = '#f3e2c8'
  const s = new Sculpture(0.0055, 0.0038)
  s.joint('body', null, [0, 0.05, 0])
  s.joint('head', 'body', [0, 0.13, 0.02])
  s.joint('tail', 'body', [0, 0.035, -0.035])
  s.joint('tip', 'tail', [0, 0.13, -0.08])
  s.add('body', [0, 0.046, -0.008], [0, 0.105, 0.012], 0.0385, 0.026, c)
  s.add('body', [0, 0.05, 0.016], [0, 0.103, 0.027], 0.028, 0.0165, pale)
  s.pair('body', [0.026, 0.036, 0.0], [0.031, 0.026, 0.024], 0.0225, 0.0135, c)
  s.pair('body', [0.03, 0.0085, 0.012], [0.03, 0.0075, 0.046], 0.0085, 0.0075, c, { fur: 0.2 })
  s.pair('body', [0.022, 0.1, 0.02], [0.022, 0.08, 0.044], 0.0098, 0.0072, c, { fur: 0.3 })
  s.pair('body', [0.022, 0.08, 0.044], [0.0095, 0.088, 0.058], 0.007, 0.0058, c, { fur: 0.2 })
  s.add('head', [0, 0.151, 0.024], [0, 0.148, 0.036], 0.0245, 0.0205, c, { fur: 0.4 })
  s.add('head', [0, 0.142, 0.045], [0, 0.139, 0.056], 0.0125, 0.0075, pale, { fur: 0.2 })
  s.chain(['tail', 'tail', 'tip', 'tip'], [[0, 0.022, -0.036], [0, 0.072, -0.075], [0, 0.14, -0.08], [0, 0.198, -0.062], [0, 0.198, -0.028]], [0.014, 0.026, 0.031, 0.029, 0.014], c, { fur: 2 })
  eye(s, 'head', [0, 0.149, 0.033], [0.0155, 0.0045, 0.0125], 0.0056)
  ears(s, 'head', [0.0135, 0.168, 0.022], 0.015, 0.025, c, '#d99d7d', [0, 0.4, 0.2])
  muzzle(s, 'head', [0, 0.139, 0.054], [0.0031, 0.0025, 0.0025], '#241410')
  whiskers(s, 'head', [0.006, 0.139, 0.058], 0.024, '#3a2a24')
  // acorn
  blob(s, 'body', [0, 0.087, 0.0645], [0.0085, 0.0115, 0.0085], '#c98d45', 0.4)
  blob(s, 'body', [0, 0.0955, 0.0645], [0.0098, 0.0055, 0.0098], '#6b4526', 0.9)
  return build('squirrel', s, { strand: 0.0019, length: 0.0085, layers: 7 })
}
export function Squirrel() {
  return <Stand object={useAnimal(makeSquirrel, (b, t) => {
    b.tail.rotation.x = Math.sin(t * 4) * 0.07
    b.tip.rotation.x = Math.sin(t * 4 - 1) * 0.12
    b.head.rotation.y = Math.sin(Math.floor(t * 1.2) * 2.4) * 0.35
  })} />
}

const makeHedgehog = () => {
  const s = new Sculpture(0.006, 0.0042)
  s.joint('body', null, [0, 0.045, 0])
  s.joint('head', 'body', [0, 0.045, 0.04])
  s.add('body', [0, 0.05, -0.028], [0, 0.05, 0.016], 0.045, 0.041, '#5d4632', { fur: 0 })
  s.add('head', [0, 0.043, 0.036], [0, 0.038, 0.054], 0.029, 0.021, '#c5a57e', { fur: 0.8 })
  s.add('head', [0, 0.036, 0.058], [0, 0.033, 0.083], 0.0125, 0.005, '#a98360', { fur: 0.2 })
  s.pair('body', [0.024, 0.014, 0.024], [0.025, 0.006, 0.034], 0.0085, 0.0065, '#8f6f52', { fur: 0 })
  s.pair('body', [0.025, 0.014, -0.036], [0.027, 0.006, -0.026], 0.0095, 0.007, '#8f6f52', { fur: 0 })
  // spines, combed back
  const spike = new THREE.ConeGeometry(0.0011, 0.024, 4).translate(0, 0.009, 0)
  const N = 620
  const spines = new THREE.InstancedMesh(spike, new THREE.MeshStandardMaterial({ roughness: 0.7 }), N)
  const o = new THREE.Object3D()
  const r = seeded(9)
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < N; i++) {
    const v = (i + 0.5) / N
    const a = i * 2.39996
    const dir = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - (v * 1.12 - 0.12) ** 2), v * 1.12 - 0.12, Math.sin(a) * Math.sqrt(1 - (v * 1.12 - 0.12) ** 2))
    const { at } = s.skin([0, 0.05, -0.008], dir.toArray() as V3)
    o.position.copy(at.z > 0.042 ? new THREE.Vector3(0, 0.05, -0.02) : at)
    o.quaternion.setFromUnitVectors(up, dir.add(new THREE.Vector3((r() - 0.5) * 0.45, (r() - 0.5) * 0.45, -0.5 + (r() - 0.5) * 0.45)).normalize())
    o.scale.setScalar(0.8 + r() * 0.4)
    o.updateMatrix()
    spines.setMatrixAt(i, o.matrix)
    spines.setColorAt(i, tint(r() < 0.4 ? '#e2cfae' : r() < 0.6 ? '#8c6d4c' : '#4a3524'))
  }
  s.attach('body', spines)
  eye(s, 'head', [0, 0.041, 0.05], [0.0145, 0.0075, 0.0135], 0.0046)
  ears(s, 'head', [0.0205, 0.058, 0.041], 0.0145, 0.013, '#8f6a4c', '#c79a80', [0, 0.4, 0.5], true)
  muzzle(s, 'head', [0, 0.033, 0.08], [0.0042, 0.0037, 0.0037], '#120c0a', { mouth: 0 })
  return build('hedgehog', s, { strand: 0.0026, length: 0.004, layers: 3 })
}
export function Hedgehog() {
  return <Stand object={useAnimal(makeHedgehog, (b, t) => {
    b.head.rotation.x = Math.sin(t * 5) * 0.06
    b.head.rotation.y = Math.sin(t * 0.9) * 0.3
  })} />
}

const makeOwl = () => {
  const c = '#7a5636', pale = '#e6d3b1'
  const s = new Sculpture(0.007, 0.0046)
  s.joint('body', null, [0, 0.03, 0])
  s.joint('head', 'body', [0, 0.17, 0])
  s.add('body', [0, 0.066, 0], [0, 0.145, 0], 0.052, 0.049, c)
  s.add('body', [0, 0.068, 0.02], [0, 0.135, 0.02], 0.037, 0.034, pale)
  s.pair('body', [0.047, 0.15, -0.004], [0.043, 0.05, -0.024], 0.021, 0.012, '#5e4129', { fur: 0.6 })
  s.add('body', [0, 0.05, -0.036], [0, 0.012, -0.058], 0.022, 0.012, '#5e4129', { fur: 0.4 })
  s.pair('body', [0.02, 0.016, 0.018], [0.02, 0.009, 0.034], 0.0105, 0.006, '#c9a35a', { fur: 0 })
  s.add('head', [0, 0.2, 0], [0, 0.202, 0.008], 0.049, 0.046, c, { fur: 0.7, sx: 1.06 })
  s.pair('head', [0.0195, 0.203, 0.034], [0.0195, 0.199, 0.036], 0.0215, 0.0215, pale, { fur: 0.35 })
  s.paint = (x, y, z, col, bone) => {
    const row = Math.floor(y / 0.0135)
    const cell = Math.sin(Math.atan2(x, z) * 13 + (row % 2) * Math.PI)
    if (bone === 'body') col.multiplyScalar(z > 0.022 ? 1 - 0.55 * smoothstep(cell, 0.5, 0.9) * smoothstep(((y / 0.0135) % 1), 0.2, 0.5) : 0.8 + 0.42 * smoothstep(((y / 0.0135) % 1), 0.1, 0.9))
    else {
      const d = Math.hypot(Math.abs(x) - 0.0195, y - 0.201)
      if (z > 0.02 && d > 0.019 && d < 0.0255) col.lerp(tint('#3b2718'), 0.7)
    }
  }
  eye(s, 'head', [0.0195, 0.202, 0.03], [0.004, 0.0005, 0.03], 0.0125, '#f0a51f')
  ears(s, 'head', [0.031, 0.236, 0.008], 0.02, 0.034, '#4f3622', '#8a6644', [0.1, 0.2, 0.35])
  horn(s, 'head', [[0, 0.197, 0.058], [0, 0.19, 0.068], [0, 0.178, 0.066]], 0.0065, 0.0012, '#d9a441', 0.4)
  return build('owl', s, { strand: 0.004, length: 0.0065, layers: 4 })
}
export function Owl() {
  return <Stand object={useAnimal(makeOwl, (b, t) => {
    // looks round in slow, sudden turns
    const step = Math.floor(t / 2.4)
    const target = Math.sin(step * 2.1) * 1.1
    b.head.rotation.y += (target - b.head.rotation.y) * 0.12
  })} />
}

/* ---------- meadow and water ---------- */

const makeSheep = () => {
  const wool = '#f1e9da', face = '#3a312e'
  const s = new Sculpture(0.0075, 0.0054)
  quad(s, { h: 0.145, L: 0.11, chest: 0.05, waist: 0.05, rump: 0.05, leg: 0.012, paw: 0.0115, x: 0.036, c: wool, lower: face, hoof: true, fur: 0.4 })
  s.joint('head', 'body', [0, 0.182, 0.09])
  s.add('body', [0, 0.158, 0.05], [0, 0.162, -0.058], 0.076, 0.078, wool, { wool: 0.0075, fur: 1 })
  s.add('head', [0, 0.177, 0.085], [0, 0.198, 0.115], 0.047, 0.035, wool, { wool: 0.005, fur: 1 })
  s.add('head', [0, 0.202, 0.128], [0, 0.17, 0.178], 0.0235, 0.0155, face, { fur: 0.1 })
  s.add('head', [0, 0.226, 0.12], [0, 0.224, 0.13], 0.021, 0.017, wool, { wool: 0.004, fur: 1 })
  s.add('body', [0, 0.17, -0.132], [0, 0.125, -0.142], 0.0155, 0.011, wool, { wool: 0.003 })
  s.paint = (x, y, z, c) => { if (c.r > 0.5) c.multiplyScalar(1 - 0.16 * smoothstep(-Math.sin(x * 105) * Math.sin(y * 105 + 1) * Math.sin(z * 105), 0.1, 0.7)) }
  muzzle(s, 'head', [0, 0.172, 0.17], [0.007, 0.0045, 0.0035], '#1d1614', { mouth: 0.8, lip: '#1d1614' })
  eye(s, 'head', [0, 0.196, 0.142], [0.021, 0.009, 0.01], 0.0062, '#c79a45')
  ears(s, 'head', [0.021, 0.21, 0.122], 0.017, 0.036, face, '#8a6a60', [0, 0.5, 1.75])
  return build('sheep', s, { strand: 0.0048, length: 0.009, layers: 5, rough: 1 })
}
export function Sheep() {
  return <Stand object={useAnimal(makeSheep, (b, t) => {
    b.head.rotation.x = Math.max(0, Math.sin(t * 0.7)) * 0.75
    b.head.rotation.y = Math.sin(t * 0.43) * 0.2
  })} />
}

const makeDuck = () => {
  const s = new Sculpture(0.0034, 0.0022)
  s.joint('body', null, [0, 0.012, 0])
  s.joint('head', 'body', [0, 0.034, 0.02])
  s.add('body', [0, 0.0165, -0.014], [0, 0.0175, 0.014], 0.0195, 0.0195, '#b9b2a8', { sx: 0.95, sy: 0.85 })
  s.add('body', [0, 0.022, 0.021], [0, 0.026, 0.024], 0.0165, 0.0135, '#6b3a24')
  s.add('body', [0, 0.024, -0.03], [0, 0.034, -0.047], 0.011, 0.004, '#1f2421', { fur: 0.3 })
  s.pair('body', [0.0165, 0.024, 0.006], [0.0115, 0.026, -0.027], 0.0095, 0.005, '#8d8377', { fur: 0.4 })
  s.add('head', [0, 0.031, 0.025], [0, 0.056, 0.028], 0.0098, 0.0085, '#17603f')
  s.add('head', [0, 0.063, 0.029], [0, 0.0625, 0.034], 0.0128, 0.0108, '#1a7048')
  s.add('head', [0, 0.0595, 0.043], [0, 0.057, 0.0585], 0.0056, 0.005, '#e0a92e', { sy: 0.55, sx: 1.15, fur: 0 })
  s.paint = (x, y, z, c, bone) => {
    if (bone === 'head' && y > 0.037 && y < 0.0415) c.set('#f6f3ea') // collar
    if (bone === 'body' && Math.abs(x) > 0.014 && z < -0.008 && z > -0.02 && y > 0.021) c.set('#3a57a8')
  }
  eye(s, 'head', [0, 0.0645, 0.034], [0.0105, 0.0025, 0.005], 0.0024)
  return build('duck', s, { strand: 0.0018, length: 0.0012, layers: 2, rough: 0.6 })
}
export function Duck() {
  const object = useAnimal(makeDuck, (b, t) => {
    b.body.position.y = 0.012 + Math.sin(t * 1.8) * 0.0025
    b.body.rotation.z = Math.sin(t * 1.3) * 0.05
    b.head.rotation.y = Math.sin(t * 0.6) * 0.5
    b.body.rotation.y = Math.sin(t * 0.3) * 0.6
  })
  return <Stand object={object} />
}

const makeFrog = () => {
  const c = '#5f9a35', belly = '#e5e3b0'
  const s = new Sculpture(0.0034, 0.0023)
  s.joint('body', null, [0, 0.006, 0])
  s.add('body', [0, 0.0185, -0.013], [0, 0.0285, 0.0115], 0.0165, 0.0155, c, { sx: 1.12, sy: 0.85, fur: 0 })
  s.add('body', [0, 0.0145, 0.004], [0, 0.0215, 0.02], 0.0125, 0.0105, belly, { sx: 1.1, fur: 0 })
  s.pair('body', [0.0095, 0.0415, 0.0105], [0.0095, 0.041, 0.0125], 0.0066, 0.0062, c, { fur: 0 })
  s.pair('body', [0.0165, 0.0165, -0.014], [0.0275, 0.0195, 0.002], 0.009, 0.0062, c, { fur: 0 })
  s.pair('body', [0.0275, 0.0195, 0.002], [0.026, 0.0065, -0.0175], 0.0055, 0.0038, c, { fur: 0 })
  s.pair('body', [0.026, 0.0055, -0.0175], [0.0355, 0.0045, 0.006], 0.0035, 0.0024, c, { fur: 0 })
  s.pair('body', [0.0145, 0.0195, 0.0155], [0.0205, 0.0055, 0.022], 0.0048, 0.0032, c, { fur: 0 })
  s.pair('body', [0.0205, 0.005, 0.022], [0.0235, 0.0045, 0.0295], 0.003, 0.0022, c, { fur: 0 })
  s.paint = (x, y, z, col, _b, ny) => {
    if (ny > 0.1 && Math.sin(x * 300 + 1) * Math.sin(z * 260) > 0.35) col.lerp(tint('#33601f'), 0.75)
  }
  eye(s, 'body', [0.0095, 0.0415, 0.0115], [0.006, 0.002, 0.0065], 0.0043, '#d9a72c')
  horn(s, 'body', [[-0.0145, 0.0265, 0.017], [0, 0.0255, 0.0278], [0.0145, 0.0265, 0.017]], 0.0005, 0.0005, '#33501f')
  return build('frog', s, { strand: 0.004, length: 0, layers: 0, rough: 0.35 })
}
export function Frog() {
  const object = useAnimal(makeFrog, (b, t) => {
    b.body.position.y = 0.006 + Math.max(0, Math.sin(t * 1.6) - 0.9) * 0.12
    b.body.scale.setScalar(1 + Math.sin(t * 5) * 0.012)
  })
  return (
    <Stand object={object}>
      <mesh rotation={[-Math.PI / 2, 0, 0.6]} position={[0, 0.002, 0]}>
        <circleGeometry args={[0.055, 30, 0.2, Math.PI * 2 - 0.45]} />
        <meshStandardMaterial color="#4f8f3c" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 1.1 + i * 0.66]} position={[0, 0.0026, 0]}>
          <planeGeometry args={[0.094, 0.0007]} /><meshStandardMaterial color="#86b85e" roughness={0.7} />
        </mesh>
      )).slice(0, 5)}
    </Stand>
  )
}

const makeTurtle = () => {
  const skin = '#7d8a4b', shell = '#5a4a2a'
  const s = new Sculpture(0.0042, 0.0031)
  s.joint('body', null, [0, 0.03, 0])
  s.joint('head', 'body', [0, 0.034, 0.05])
  s.add('body', [0, 0.03, -0.012], [0, 0.032, 0.01], 0.05, 0.048, shell, { sy: 0.88, sx: 0.92, fur: 0 })
  s.add('body', [0, 0.0265, -0.012], [0, 0.0265, 0.01], 0.0555, 0.0535, '#8a7440', { sy: 0.2, sx: 0.92, fur: 0 })
  s.add('head', [0, 0.031, 0.045], [0, 0.0385, 0.076], 0.0125, 0.011, skin, { fur: 0 })
  s.add('head', [0, 0.0415, 0.082], [0, 0.039, 0.093], 0.0142, 0.0098, skin, { fur: 0 })
  s.pair('body', [0.036, 0.021, 0.033], [0.049, 0.0085, 0.046], 0.0118, 0.0095, skin, { fur: 0 })
  s.pair('body', [0.036, 0.021, -0.036], [0.047, 0.0085, -0.048], 0.0112, 0.0095, skin, { fur: 0 })
  s.add('body', [0, 0.021, -0.06], [0, 0.015, -0.077], 0.006, 0.0022, skin, { fur: 0 })
  s.paint = (x, y, z, c, bone, ny) => {
    if (bone === 'body' && y > 0.034 && Math.hypot(x / 0.92, z) < 0.062) {
      // scutes: cells of a hex grid, pale at the seams
      const u = x / 0.027, v = z / 0.0235
      let d1 = 9, d2 = 9
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const d = Math.hypot(u - i - (j % 2 ? 0.5 : 0), v - j)
        if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d
      }
      c.lerp(tint('#d4b45c'), 1 - smoothstep(d2 - d1, 0.04, 0.2))
      c.lerp(tint('#93803f'), 0.55 * (1 - smoothstep(d1, 0.05, 0.42)))
    } else if (c.g > c.r * 1.02) c.lerp(tint(Math.sin(y * 700 + x * 500) > 0.3 ? '#d8c566' : skin), ny > -0.2 ? 0.5 : 0)
  }
  eye(s, 'head', [0, 0.0425, 0.086], [0.0105, 0.0045, 0.006], 0.0032, '#b98a2c')
  return build('turtle', s, { strand: 0.006, length: 0, layers: 0, rough: 0.55 })
}
export function Turtle() {
  return <Stand object={useAnimal(makeTurtle, (b, t) => {
    b.head.position.z = 0.05 + Math.sin(t * 0.8) * 0.008 - 0.004
    b.head.rotation.y = Math.sin(t * 0.5) * 0.4
  })} />
}

/* ---------- big ones ---------- */

const makeElephant = () => {
  const c = '#8b8583'
  const s = new Sculpture(0.011, 0.0066)
  quad(s, { h: 0.205, L: 0.115, chest: 0.083, waist: 0.088, rump: 0.077, leg: 0.031, paw: 0.031, x: 0.049, c, fur: 0, column: true, sx: 0.92 })
  s.joint('head', 'body', [0, 0.25, 0.12])
  s.joint('trunk', 'head', [0, 0.235, 0.2])
  s.joint('nose', 'trunk', [0, 0.135, 0.222])
  s.joint('tail', 'body', [0, 0.235, -0.14])
  s.add('head', [0, 0.283, 0.135], [0, 0.262, 0.165], 0.057, 0.053, c, { fur: 0 })
  s.pair('head', [0.022, 0.306, 0.142], [0.02, 0.29, 0.165], 0.031, 0.027, c, { fur: 0 })
  s.pair('head', [0.026, 0.225, 0.172], [0.022, 0.212, 0.185], 0.022, 0.017, c, { fur: 0 })
  s.chain(['trunk', 'trunk', 'nose', 'nose'], [[0, 0.246, 0.205], [0, 0.185, 0.226], [0, 0.125, 0.223], [0, 0.072, 0.228], [0, 0.043, 0.25]], [0.033, 0.0245, 0.0195, 0.0155, 0.0125], c, { fur: 0 })
  s.chain(['tail'], [[0, 0.245, -0.133], [0, 0.175, -0.152], [0, 0.115, -0.148]], [0.0085, 0.005, 0.0045], c, { fur: 0 })
  s.add('tail', [0, 0.115, -0.148], [0, 0.093, -0.146], 0.0065, 0.0035, '#3a3331', { fur: 1 })
  s.paint = (x, y, z, col, bone, ny) => {
    const crease = bone === 'trunk' || bone === 'nose' ? Math.sin(y * 620) : Math.sin(y * 330 + wobble(x, y, z, 45) * 2.4) * 0.6 + Math.sin(z * 300 + wobble(y, z, x, 40) * 2.2) * 0.5
    col.multiplyScalar(1 - 0.17 * smoothstep(crease, 0.45, 0.95) - 0.08 * smoothstep(-ny, 0, 1))
    if (bone === 'trunk' || bone === 'head') col.lerp(tint('#b08e84'), 0.13)
  }
  eye(s, 'head', [0, 0.268, 0.165], [0.045, 0.0035, 0.028], 0.0066, '#6b4a2a')
  // ears: broad, thin, and always moving
  const sheet = (k: number) => {
    const U = 14, V = 14
    const pos: number[] = [], idx: number[] = []
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const u = i / U, v = j / V
      const reach = 0.098 * Math.pow(Math.sin(Math.PI * (0.12 + v * 0.74)), 0.7) * (0.82 + 0.28 * v)
      pos.push(u * reach * k, (v - 0.55) * 0.155 - u * 0.014 * (1 - v), -u * u * 0.034 + 0.007 * Math.sin(v * 9 + u * 3) * u)
      if (i < U && j < V) { const q = j * (U + 1) + i; idx.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#918582', roughness: 0.95, side: THREE.DoubleSide }))
    m.position.set(k * 0.046, 0.272, 0.133)
    m.rotation.y = k * 0.35
    m.name = 'ear'
    return m
  }
  s.attach('head', sheet(1))
  s.attach('head', sheet(-1))
  for (const k of [1, -1]) horn(s, 'head', [[0.026 * k, 0.218, 0.192], [0.034 * k, 0.178, 0.222], [0.034 * k, 0.162, 0.262]], 0.0085, 0.0022, '#f3ead6', 0.35)
  for (const [z, n] of [[0.5 * 0.115 + 0.034, 'f'], [-0.6 * 0.115 + 0.034, 'h']] as const) for (const k of [1, -1]) for (const t of [-1, 0, 1]) {
    blob(s, n + (k > 0 ? 'L' : 'R'), [0.049 * k + t * 0.0145, 0.009, z + 0.025 - Math.abs(t) * 0.005], [0.0068, 0.0068, 0.005], '#d8cdbd', 0.6)
  }
  return build('elephant', s, { strand: 0.005, length: 0.004, layers: 1, rough: 0.95 })
}
export function Elephant() {
  const object = useAnimal(makeElephant, (b, t) => {
    b.trunk.rotation.x = Math.sin(t * 0.9) * 0.14
    b.nose.rotation.x = Math.sin(t * 0.9 - 0.9) * 0.4 - 0.1
    b.trunk.rotation.z = Math.sin(t * 0.6) * 0.09
    b.tail.rotation.z = Math.sin(t * 1.6) * 0.3
    b.head.children.forEach(e => { if (e.name === 'ear') e.rotation.y = Math.sign(e.position.x) * (0.38 + Math.sin(t * 1.4) * 0.22) })
  })
  return <Stand object={object} />
}

function bigCat(s: Sculpture, c: string, pale: string) {
  quad(s, { h: 0.172, L: 0.145, chest: 0.052, waist: 0.046, rump: 0.049, leg: 0.0195, paw: 0.0205, x: 0.034, c, fur: 0.6 })
  s.joint('head', 'body', [0, 0.205, 0.13])
  const T: V3[] = [[0, 0.188, -0.125], [0, 0.15, -0.185], [0, 0.105, -0.215], [0, 0.092, -0.262], [0, 0.118, -0.29]]
  T.slice(0, 3).forEach((p, i) => s.joint(`t${i}`, i ? `t${i - 1}` : 'body', p))
  s.add('body', [0, 0.185, 0.085], [0, 0.212, 0.135], 0.048, 0.038, c, { fur: 0.7 })
  s.add('head', [0, 0.227, 0.158], [0, 0.223, 0.176], 0.041, 0.034, c, { sx: 1.08, fur: 0.4 })
  s.pair('head', [0.025, 0.213, 0.168], [0.021, 0.209, 0.182], 0.02, 0.016, c, { fur: 0.6 })
  s.add('head', [0, 0.223, 0.19], [0, 0.214, 0.219], 0.0165, 0.0115, c, { fur: 0.15 })
  s.pair('head', [0.0095, 0.2055, 0.207], [0.0085, 0.2035, 0.2165], 0.0142, 0.0118, pale, { fur: 0.15 })
  s.add('head', [0, 0.192, 0.196], [0, 0.189, 0.208], 0.0125, 0.0085, pale, { fur: 0.3 })
  s.chain(['t0', 't1', 't2', 't2'], T, [0.0115, 0.0105, 0.0098, 0.0092, 0.0085], c, { fur: 0.5 })
  muzzle(s, 'head', [0, 0.207, 0.211], [0.0085, 0.0054, 0.0048], '#b8706a', { dir: [0, 0.4, 1] })
  whiskers(s, 'head', [0.016, 0.203, 0.219], 0.042)
}
const makeTiger = () => {
  const s = new Sculpture(0.0078, 0.0052)
  bigCat(s, '#d9812b', '#fbf3e6')
  const black = tint('#1d1410'), white = tint('#fbf3e6')
  s.paint = (x, y, z, c, bone, ny) => {
    const n = wobble(x, y, z, 48)
    if (bone === 'head') {
      if (Math.abs(x) > 0.028 && y < 0.222) c.lerp(white, 0.75)
      if (z > 0.17 && y > 0.234 && y < 0.243) c.lerp(white, 0.7 * smoothstep(Math.abs(x), 0.007, 0.012))
      if (y > 0.24) c.lerp(black, smoothstep(Math.sin(y * 480 + Math.abs(x) * 160), 0.35, 0.7) * smoothstep(0.03 - Math.abs(x), 0, 0.008))
      if (Math.abs(x) > 0.024) c.lerp(black, smoothstep(Math.sin(y * 330 + z * 330 + n), 0.5, 0.8))
      return
    }
    if (bone[0] === 't') { c.lerp(black, smoothstep(Math.sin((z - y * 0.4) * 230), 0.1, 0.5)); if (z < -0.275) c.copy(black); return }
    if (ny < -0.35 || (y < 0.145 && bone === 'body')) c.lerp(white, 0.75)
    const edge = Math.sin(z * 175 + n * 0.7 + Math.sin(y * 60) * 0.7)
    const w = bone === 'body' ? 0.42 + 0.35 * smoothstep(-y, -0.2, -0.13) : 0.62
    if (bone === 'body' || bone[0] === 'H' || bone[0] === 'F') c.lerp(black, smoothstep(edge, w, w + 0.16))
    else if (y > 0.035) c.lerp(black, smoothstep(Math.sin(y * 260 + n), 0.6, 0.8) * 0.9)
  }
  eye(s, 'head', [0, 0.224, 0.175], [0.018, 0.0085, 0.028], 0.0076, '#d3a52e')
  ears(s, 'head', [0.027, 0.253, 0.157], 0.026, 0.021, '#1d1410', '#f0dcc4', [0, 0.35, 0.4], true)
  return build('tiger', s, { strand: 0.0022, length: 0.0055, layers: 5 })
}
const makeLion = () => {
  const s = new Sculpture(0.0078, 0.0056)
  bigCat(s, '#c99a5b', '#f0dfc2')
  const mane = ['#7a4720', '#8f5727', '#5f3518']
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const low = Math.max(0, -Math.sin(a))
    s.add(Math.sin(a) > -0.3 ? 'head' : 'body', [Math.cos(a) * 0.036, 0.223 + Math.sin(a) * 0.034, 0.148], [Math.cos(a) * 0.052, 0.218 + Math.sin(a) * (0.05 + low * 0.022), 0.125 - low * 0.004], 0.022, 0.024, mane[i % 3], { fur: 1.9 })
  }
  s.add('body', [0, 0.205, 0.11], [0, 0.155, 0.115], 0.054, 0.034, mane[0], { fur: 1.8 })
  s.add('t2', [0, 0.098, -0.272], [0, 0.128, -0.298], 0.014, 0.009, mane[2], { fur: 2 })
  s.paint = (x, y, z, c, bone, ny) => { if (bone === 'body' && ny < -0.4 && c.r > 0.35) c.lerp(tint('#ecd8b4'), 0.6) }
  eye(s, 'head', [0, 0.224, 0.175], [0.018, 0.0085, 0.028], 0.0074, '#b87f22')
  ears(s, 'head', [0.034, 0.255, 0.16], 0.024, 0.02, '#b5824a', '#ecd3b2', [0, 0.35, 0.5], true)
  return build('lion', s, { strand: 0.0026, length: 0.0095, layers: 8 })
}
const prowl: Move = (b, t) => {
  b.head.rotation.y = Math.sin(t * 0.6) * 0.3
  b.head.rotation.x = Math.sin(t * 0.9) * 0.05
  for (let i = 0; i < 3; i++) b[`t${i}`].rotation.y = Math.sin(t * 1.5 - i * 0.8) * 0.28
}
export const Tiger = () => <Stand object={useAnimal(makeTiger, prowl)} />
export const Lion = () => <Stand object={useAnimal(makeLion, prowl)} />

const makeBear = () => {
  const c = '#5e3d25', tan = '#a67b52'
  const s = new Sculpture(0.0105, 0.0062)
  quad(s, { h: 0.172, L: 0.128, chest: 0.069, waist: 0.071, rump: 0.071, leg: 0.029, paw: 0.029, x: 0.044, c, sx: 0.94 })
  s.joint('head', 'body', [0, 0.208, 0.125])
  s.add('body', [0, 0.212, 0.055], [0, 0.206, 0.02], 0.052, 0.05, c, { fur: 1.2 })
  s.add('body', [0, 0.187, 0.085], [0, 0.215, 0.14], 0.06, 0.047, c, { fur: 1.2 })
  s.add('head', [0, 0.232, 0.162], [0, 0.227, 0.18], 0.046, 0.039, c, { sx: 1.08, fur: 0.7 })
  s.add('head', [0, 0.215, 0.198], [0, 0.206, 0.24], 0.0235, 0.0165, tan, { fur: 0.2 })
  s.pair('head', [0.034, 0.268, 0.152], [0.036, 0.274, 0.152], 0.0165, 0.0145, c, { fur: 0.7 })
  s.add('body', [0, 0.19, -0.14], [0, 0.185, -0.15], 0.017, 0.014, c)
  s.paint = (x, y, z, col, bone) => { if (bone === 'head' && z > 0.158 && y > 0.262 && Math.abs(x) > 0.026) col.lerp(tint('#2e1c10'), 0.6) }
  eye(s, 'head', [0, 0.231, 0.182], [0.018, 0.0075, 0.026], 0.0062)
  muzzle(s, 'head', [0, 0.207, 0.232], [0.0105, 0.0074, 0.0064], '#17100e')
  for (const [z, n] of [[0.5 * 0.128 + 0.055, 'f'], [-0.76 * 0.128 + 0.055, 'h']] as const) for (const k of [1, -1]) for (const t of [-1.5, -0.5, 0.5, 1.5]) {
    const x = 0.044 * k + t * 0.0118
    horn(s, n + (k > 0 ? 'L' : 'R'), [[x, 0.0165, z], [x, 0.014, z + 0.009], [x, 0.006, z + 0.014]], 0.0026, 0.0007, '#d9c7a4')
  }
  return build('bear', s, { strand: 0.003, length: 0.0115, layers: 8 })
}
export function Bear() {
  return <Stand object={useAnimal(makeBear, (b, t) => {
    b.head.rotation.y = Math.sin(t * 0.5) * 0.35
    b.head.rotation.x = Math.sin(t * 1.1) * 0.06
    b.body.scale.setScalar(1 + Math.sin(t * 1.4) * 0.007)
  })} />
}

/* ---------- small and scaly, small and feathered ---------- */

const SEGMENTS = 11
const makeSnake = () => {
  const s = new Sculpture(0.0032, 0.0026)
  const at = (i: number): V3 => [0, 0.0095, 0.075 - i * 0.0185]
  s.joint('root', null, [0, 0, 0])
  for (let i = 0; i < SEGMENTS; i++) s.joint(`s${i}`, 'root', at(i))
  for (let i = 0; i < SEGMENTS - 1; i++) s.add(`s${i}`, at(i), at(i + 1), 0.0098 * Math.sin(Math.PI * Math.min(0.92, 0.32 + i * 0.062)) + 0.0004, 0.0098 * Math.sin(Math.PI * Math.min(0.92, 0.32 + (i + 1) * 0.062)) + 0.0004, '#6f8a34', { fur: 0 })
  s.add('s0', [0, 0.0135, 0.079], [0, 0.013, 0.094], 0.0106, 0.0072, '#6f8a34', { sx: 1.1, sy: 0.8, fur: 0 })
  s.paint = (x, y, z, c, _b, ny) => {
    if (ny < -0.3) { c.set('#dcd29a'); return }
    const k = Math.sin(z * 330)
    c.lerp(tint('#3d4d1c'), smoothstep(k * 0.022 - Math.abs(x) * 1.6, -0.002, 0.004) * 0.9)
    c.multiplyScalar(0.92 + 0.12 * Math.sin(z * 1900) * Math.sin(x * 1900 + y * 1900))
  }
  eye(s, 's0', [0, 0.0145, 0.088], [0.0085, 0.0035, 0.0045], 0.0026, '#e8b52c', 'slit')
  for (const k of [1, -1]) horn(s, 's0', [[0, 0.0115, 0.1], [0, 0.0115, 0.108], [0.002 * k, 0.0125, 0.1135]], 0.0006, 0.0003, '#c2263b')
  return build('snake', s, { strand: 0.003, length: 0, layers: 0, rough: 0.4 })
}
export function Snake() {
  return <Stand object={useAnimal(makeSnake, (b, clock) => {
    const t = clock * 2.2
    const X = (i: number) => Math.sin(t - i * 0.62) * 0.021 * (0.35 + i / SEGMENTS)
    for (let i = 0; i < SEGMENTS; i++) {
      b[`s${i}`].position.x = X(i)
      b[`s${i}`].rotation.y = Math.atan2(X(i) - X(i + 1), 0.0185)
    }
    b.s0.position.y = 0.0135 + Math.sin(t * 0.5) * 0.003
  })} />
}

const makeBird = (color: string, belly: string) => () => {
  const s = new Sculpture(0.0022, 0.00165)
  s.joint('body', null, [0, 0.006, 0])
  s.joint('head', 'body', [0, 0.036, 0.007])
  s.add('body', [0, 0.0215, -0.006], [0, 0.0265, 0.006], 0.0118, 0.0112, color, { fur: 0.8 })
  s.add('body', [0, 0.0195, 0.0025], [0, 0.0265, 0.0105], 0.0102, 0.0092, belly, { fur: 0.8 })
  s.add('head', [0, 0.042, 0.008], [0, 0.0415, 0.0105], 0.0098, 0.0086, color, { fur: 0.5 })
  s.pair('body', [0.0098, 0.0265, 0.002], [0.0062, 0.0215, -0.0205], 0.0062, 0.0024, color, { fur: 0.3 })
  s.add('body', [0, 0.019, -0.015], [0, 0.0165, -0.036], 0.0046, 0.0036, color, { sy: 0.45, sx: 1.2, fur: 0.2 })
  const dark = tint(color).multiplyScalar(0.42)
  s.paint = (x, y, z, c, bone) => {
    if (bone === 'body' && z < -0.008 && (Math.abs(x) > 0.0045 || z < -0.02)) c.lerp(dark, 0.45 + 0.4 * smoothstep(Math.sin(y * 1500 + z * 500), 0, 0.6))
    if (bone === 'head' && z > 0.011 && y < 0.0385) c.lerp(tint(belly), 0.85)
  }
  eye(s, 'head', [0, 0.043, 0.0105], [0.0075, 0.0017, 0.0045], 0.0019)
  horn(s, 'head', [[0, 0.0418, 0.0178], [0, 0.0412, 0.0215], [0, 0.0402, 0.0252]], 0.0023, 0.0003, '#3a2f28', 0.4)
  for (const k of [1, -1]) horn(s, 'body', [[0.0042 * k, 0.012, 0.0005], [0.0045 * k, 0.005, -0.0005], [0.0045 * k, 0.0008, 0.0035]], 0.0008, 0.0006, '#5b4636', 0.7)
  return build(`bird-${color}-${belly}`, s, { strand: 0.0012, length: 0.0016, layers: 3, rough: 0.7 })
}
export function Songbird({ color, belly, seed = 0 }: { color: string; belly: string; seed?: number }) {
  return <Stand object={useAnimal(makeBird(color, belly), (b, clock) => {
    const t = clock + seed
    const hop = (t % 2.6) / 2.6
    b.body.position.y = 0.006 + (hop > 0.88 ? Math.sin(((hop - 0.88) / 0.12) * Math.PI) * 0.025 : 0)
    b.body.rotation.y = Math.floor(t / 2.6) * 1.3
    b.head.rotation.x = Math.sin(t * 5) > 0.7 ? 0.6 : 0
    b.head.rotation.y = Math.sin(Math.floor(t * 1.7) * 2.2) * 0.6
  })} />
}
