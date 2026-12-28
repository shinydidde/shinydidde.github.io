'use client'

// What the game looks like. The land comes from stages.ts, the rules from run.ts,
// and the plants, water, Cherry and I are the same models as on the trail.

import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Dog, GINGER_CAT, Hedgehog, PALE_CAT, Turtle, WalkingCat } from '../three/animals'
import { stone } from '../three/Campfire'
import { seeded } from '../three/creatures'
import { bamboo, bambooTexture, barkTexture, bush, evenLight, firMaterial, firTree, firTrunk, flower, foliage, grassClump, groundTexture, leafTexture, leafTree, natural } from '../three/flora'
import { Me } from '../three/me'
import { Channel, cloudTexture, type Sky } from '../three/nature'
import { newBody } from '../three/play'
import type { Outfit } from '../three/wardrobe'
import { LOOKS, type Look } from './looks'
import { POLE, type Happened, type Keys, type Run } from './run'
import type { Layout, Solid, Stage } from './stages'

const { lerp, clamp, smoothstep } = THREE.MathUtils
const FRONT = 1.7 // the strip we run on, from here back to BACK
const BACK = -2.6

/* ---------- many of one thing ---------- */

type Spot = { x: number; y: number; z: number; s: number; turn?: number; c?: string; flat?: number }
function Many({ geo, mat, spots, shadow = false }: { geo: THREE.BufferGeometry; mat: THREE.Material; spots: Spot[]; shadow?: boolean }) {
  const parts = useMemo(() => {
    const by = new Map<number, Spot[]>()
    for (const s of spots) { const k = Math.floor(s.x / 14); by.set(k, [...(by.get(k) ?? []), s]) }
    const [o, c] = [new THREE.Object3D(), new THREE.Color()]
    return [...by.values()].map(list => {
      const m = new THREE.InstancedMesh(geo, mat, list.length)
      list.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z)
        o.rotation.set(0, p.turn ?? 0, 0)
        o.scale.set(p.s, p.s * (p.flat ?? 1), p.s)
        o.updateMatrix()
        m.setMatrixAt(i, o.matrix)
        m.setColorAt(i, c.set(p.c ?? '#ffffff'))
      })
      m.castShadow = shadow
      m.receiveShadow = true
      m.computeBoundingSphere()
      return m
    })
  }, [geo, mat, spots, shadow])
  useEffect(() => () => parts.forEach(m => m.dispose()), [parts])
  return <>{parts.map((m, i) => <primitive key={i} object={m} />)}</>
}
const lit = (m: THREE.MeshStandardMaterial) => { m.onBeforeCompile = evenLight; return m }
const pick = <T,>(list: T[], r: number) => list[Math.floor(r * list.length) % list.length]

/** How high the land is at x, and whether there is any. */
const landAt = (stage: Layout, x: number) => stage.solids.find(s => s.kind === 'land' && x >= s.x && x <= s.x + s.w)

/* ---------- what we stand on ---------- */

/** Earth with a worn way along the top: a box whose top edge is uneven at the front. */
function turf(s: Solid, look: Look) {
  const n = Math.max(2, Math.round(s.w / 0.4))
  const deep = 9
  const top = new THREE.PlaneGeometry(s.w, FRONT - BACK, n, 14).rotateX(-Math.PI / 2).translate(s.x + s.w / 2, s.y, (FRONT + BACK) / 2)
  const front = new THREE.PlaneGeometry(s.w, deep, n, 10).translate(s.x + s.w / 2, s.y - deep / 2, FRONT)
  const sides = [-1, 1].map(k => new THREE.PlaneGeometry(FRONT - BACK, deep, 8, 10).rotateY((k * Math.PI) / 2).translate(k < 0 ? s.x : s.x + s.w, s.y - deep / 2, (FRONT + BACK) / 2))
  const [grass, path, earth, c] = [new THREE.Color(natural(look.grass[1], 0.4)).multiplyScalar(0.72), new THREE.Color(look.path), new THREE.Color(look.earth), new THREE.Color()]
  const paint = (g: THREE.BufferGeometry, wall: boolean) => {
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      if (wall) {
        const down = s.y - y
        c.copy(earth).multiplyScalar(lerp(1.05, 0.5, Math.min(1, down / 6)) * (0.86 + 0.2 * Math.sin(x * 2.3 + down * 4) * Math.sin(down * 2.1 + z)))
        // the wall is rough, except where it meets the top
        const out = Math.min(1, down * 2) * 0.12 * (Math.sin(x * 3.1 + y * 2.3) + Math.sin(y * 5.7 + z * 4 + x))
        if (g === front) p.setZ(i, z + out * smoothstep(Math.min(x - s.x, s.x + s.w - x), 0, 0.6)) // corners stay closed
      } else c.copy(grass).lerp(path, 1 - smoothstep(Math.abs(z + 0.1 + 0.12 * Math.sin(x * 1.3)), 0.5, 0.95))
      c.toArray(col, i * 3)
    }
    const uv = g.attributes.uv // in metres, so the grain is as fine everywhere
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + (wall && g !== front ? p.getZ(i) : 0)) / 1.6, (wall ? p.getY(i) : p.getZ(i)) / 1.6)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g
  }
  return [paint(top, false), paint(front, true), ...sides.map(g => paint(g, true))]
}

function Ground({ stage, look }: { stage: Stage; look: Look }) {
  const made = useMemo(() => {
    const map = groundTexture()
    const mat = lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95 }))
    return { map, mat, geos: stage.solids.filter(s => s.kind === 'land').flatMap(s => turf(s, look)) }
  }, [stage, look])
  useEffect(() => () => { made.map.dispose(); made.mat.dispose(); made.geos.forEach(g => g.dispose()) }, [made])
  return <>{made.geos.map((g, i) => <mesh key={i} geometry={g} material={made.mat} receiveShadow />)}</>
}

/** Country behind the way: rolling, rising, with an inlet wherever there is a gap to jump. */
function Country({ stage, look, sky }: { stage: Stage; look: Look; sky: Sky }) {
  const { gaps, height } = useMemo(() => {
    const land = stage.solids.filter(s => s.kind === 'land')
    const smooth = (x: number) => { // the lie of the land, without its steps
      let sum = 0, w = 0
      for (const s of land) { const d = Math.max(0, s.x - x, x - s.x - s.w); const k = Math.exp(-d * 0.9); sum += s.y * k; w += k }
      return sum / w
    }
    const gaps = land.slice(1).map((s, i) => ({ x: land[i].x + land[i].w, w: s.x - land[i].x - land[i].w, y: Math.min(s.y, land[i].y) - 1.7 })).filter(g => g.w > 0.5)
    const height = (x: number, z: number) => {
      const back = BACK - z
      const y = smooth(x) - 0.12 + smoothstep(back, 2, 30) * (3 + 2.2 * Math.sin(x * 0.13 + z * 0.05) + 1.3 * Math.sin(x * 0.31 - z * 0.12)) + smoothstep(back, 26, 60) * 8
      const near = land.find(s => x >= s.x && x <= s.x + s.w)
      let h = near ? Math.min(y, lerp(near.y - 0.12, y, smoothstep(back, 0, 4))) : y
      for (const g of gaps) h = lerp(g.y - 0.6, h, Math.min(1, smoothstep(Math.abs(x + Math.sin(z * 0.35) * smoothstep(back, 1, 8) * 1.6 - g.x - g.w / 2), g.w / 2 - 0.1, g.w / 2 + 0.9) + smoothstep(back, 12, 20)))
      return h
    }
    return { gaps, height }
  }, [stage])

  const small = useSmall()
  const made = useMemo(() => {
    const from = -40, to = stage.end + 50
    const g = new THREE.PlaneGeometry(to - from, 62, Math.round((to - from) / 0.6), 54).rotateX(-Math.PI / 2).translate((from + to) / 2, 0, BACK - 31)
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    const [grass, hill, bed, c] = [new THREE.Color(natural(look.grass[1], 0.4)).multiplyScalar(0.62), new THREE.Color(look.hills), new THREE.Color('#6a5844'), new THREE.Color()]
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)]
      const y = height(x, z)
      p.setY(i, y)
      const wet = gaps.some(q => Math.abs(x - q.x - q.w / 2) < q.w && y < q.y + 0.35)
      c.copy(wet ? bed : grass).lerp(hill, wet ? 0 : smoothstep(BACK - z, 5, 40)).multiplyScalar(0.88 + 0.16 * Math.sin(x * 0.9 + z) * Math.sin(z * 0.7 - x * 0.3))
      c.toArray(col, i * 3)
    }
    const uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.2, p.getZ(i) / 2.2)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    const ghats = stage.id === 'maredumilli'
    const [oak, birch] = [leafTree(small ? 170 : 340, 31, 1.12, true), leafTree(small ? 140 : 280, 58, 0.78, true)]
    const cane = ghats ? bamboo(small ? 8 : 13) : { wood: firTrunk(), leaves: firTree(small ? 70 : 110) }
    const bark = new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#8a6a50', roughness: 1 })
    const mats = {
      ground: lit(new THREE.MeshStandardMaterial({ map: groundTexture(), vertexColors: true, roughness: 1 })), bark, leaves: foliage(leafTexture()),
      tall: ghats ? foliage(bambooTexture()) : firMaterial(), cane: ghats ? new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8c9a4a', roughness: 0.6 }) : bark,
    }
    const rand = seeded(7)
    const trees: Spot[] = [], talls: Spot[] = [], bushes: Spot[] = []
    const dry = (x: number, r: number) => !gaps.some(q => x > q.x - r && x < q.x + q.w + r)
    for (let i = 0; i < (small ? 260 : 460); i++) {
      const x = from + rand() * (to - from), z = BACK - 1.6 - rand() ** 1.6 * 38, r = rand()
      if (!dry(x, z > -12 ? 1.6 : 0) || (z > -8 && Math.abs(x - stage.end - 3) < 3.6)) continue // the sign at the end stays in view
      const spot = { x, y: height(x, z) - 0.05, z, s: (0.8 + rand() * 0.75) * (z > -7 ? 0.8 : 1), turn: rand() * 6.28 }
      if (r < (ghats ? 0.62 : 0.4)) trees.push({ ...spot, c: natural(pick(look.leaves, rand()), 0.25) })
      else if (r < 0.75) talls.push({ ...spot, c: natural(ghats ? '#76a845' : '#4a8a4c', 0.3) })
      else bushes.push({ ...spot, z: Math.max(z, -14), y: height(x, Math.max(z, -14)), c: natural(pick(look.grass, rand()), 0.3) })
    }
    return { g, oak, birch, cane, bush: bush(small ? 40 : 70), mats, trees, talls, bushes }
  }, [stage, look, height, gaps, small])
  useEffect(() => () => {
    ;[made.g, made.oak.leaves, made.oak.wood, made.birch.leaves, made.birch.wood, made.cane.leaves, made.cane.wood, made.bush].forEach(g => g.dispose())
    Object.values(made.mats).forEach(m => { m.map?.dispose(); m.dispose() })
  }, [made])
  const [a, b] = useMemo(() => [made.trees.filter((_, i) => i % 2), made.trees.filter((_, i) => !(i % 2))], [made])
  return (
    <>
      <mesh geometry={made.g} material={made.mats.ground} receiveShadow />
      <Many geo={made.oak.leaves} mat={made.mats.leaves} spots={a} shadow /><Many geo={made.oak.wood} mat={made.mats.bark} spots={a} shadow />
      <Many geo={made.birch.leaves} mat={made.mats.leaves} spots={b} shadow /><Many geo={made.birch.wood} mat={made.mats.bark} spots={b} shadow />
      <Many geo={made.cane.leaves} mat={made.mats.tall} spots={made.talls} shadow /><Many geo={made.cane.wood} mat={made.mats.cane} spots={made.talls} shadow />
      <Many geo={made.bush} mat={made.mats.leaves} spots={made.bushes} shadow />
      {gaps.map(q => <Channel key={q.x} x={q.x - 0.9} w={q.w + 1.8} y={q.y} back={-18} front={FRONT + 3} sky={sky} />)}
    </>
  )
}

/** Grass and flowers along the strip, leaving the way itself clear. */
function Verge({ stage, look, round = false }: { stage: Stage; look: Look; round?: boolean }) {
  const small = useSmall()
  const made = useMemo(() => {
    const rand = seeded(12)
    const grass: Spot[] = [], flowers: Spot[] = []
    for (const s of stage.solids) {
      if (s.kind !== 'land') continue
      for (let i = 0; i < s.w * (small ? 16 : 34); i++) {
        const x = s.x + 0.05 + rand() * (s.w - 0.1)
        const r = rand()
        const z = r < 0.42 ? FRONT - 0.02 - rand() ** 2 * 0.75 : r < 0.5 ? BACK + rand() * 4 : -1.05 - rand() * 1.6
        if (Math.abs(z + 0.1) < 0.62 || (round && ((x - s.x - s.w / 2) / (s.w / 2)) ** 2 + ((z - MID) / DEEP) ** 2 > 0.93)) continue
        const spot = { x, y: s.y - 0.02, z, s: (z > 0 ? 0.6 : 0.95) * (0.7 + rand() * 0.6), turn: rand() * 6.28 }
        if (rand() < 0.05) flowers.push({ ...spot, s: spot.s * 0.9, c: pick(['#ffffff', '#c9a5e8', '#f7a8c8', '#ffe08a'], rand()) })
        else grass.push({ ...spot, c: natural(pick(look.grass, rand()), 0.45) })
      }
    }
    const f = flower()
    const plain = (color: string) => lit(new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.85 }))
    return { grass, flowers, clump: grassClump(small ? 14 : 22), f, blade: lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 })), petal: lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 })), stem: plain('#567d36'), heart: plain('#e8a91c') }
  }, [stage, look, small, round])
  useEffect(() => () => { [made.clump, made.f.petals, made.f.heart, made.f.stem, made.blade, made.petal, made.stem, made.heart].forEach(x => x.dispose()) }, [made])
  return (
    <>
      <Many geo={made.clump} mat={made.blade} spots={made.grass} />
      <Many geo={made.f.petals} mat={made.petal} spots={made.flowers} /><Many geo={made.f.stem} mat={made.stem} spots={made.flowers} /><Many geo={made.f.heart} mat={made.heart} spots={made.flowers} />
    </>
  )
}

/* ---------- the city ---------- */

/** A wall of windows, some with the light on. */
function windows(seed: number, wall: string, share: number) {
  const make = (glow: boolean) => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const [ctx, rand] = [c.getContext('2d')!, seeded(seed)]
    ctx.fillStyle = glow ? '#000' : wall
    ctx.fillRect(0, 0, 256, 256)
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const [on, warm, dim] = [rand() < share, rand(), 0.45 + rand() * 0.55]
      const [px, py] = [x * 64 + 14, y * 64 + 12]
      ctx.fillStyle = on ? pick(['#ffd58a', '#ffc36b', '#fff0c9', '#a9d8ff'], warm) : glow ? '#000' : '#1b2140'
      ctx.globalAlpha = on ? dim : 1
      ctx.fillRect(px, py, 36, 40)
      ctx.globalAlpha = 1
      ctx.fillStyle = glow ? '#000' : 'rgba(10,10,30,0.55)'
      ctx.fillRect(px + 17, py, 2, 40)
      if (on && rand() < 0.4) ctx.fillRect(px, py, 36, 8 + rand() * 18) // a blind half down
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 4
    return t
  }
  return new THREE.MeshStandardMaterial({ map: make(false), emissiveMap: make(true), emissive: '#ffffff', emissiveIntensity: 0.95, roughness: 0.85 })
}
/** A block with windows about 3 m apart, whatever its size. */
function tower(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d).translate(w / 2, -h / 2, -d / 2)
  const [uv, n] = [g.attributes.uv, g.attributes.normal]
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.abs(n.getY(i)) > 0.5 ? 0.01 : (uv.getX(i) * Math.max(1, Math.round((Math.abs(n.getX(i)) > 0.5 ? d : w) / 2.6))) / 4, (uv.getY(i) * Math.round(h / 2.8)) / 4)
  return g
}
const WORDS = ['React', 'Next.js', 'TypeScript', 'Vue', 'GraphQL', 'Three.js']
function neon(text: string, color: string) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 160
  const ctx = c.getContext('2d')!
  const face = getComputedStyle(document.body).getPropertyValue('--font-display') || 'system-ui'
  ctx.font = `800 84px ${face}, system-ui, sans-serif`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.shadowColor = color; ctx.shadowBlur = 26
  ctx.fillStyle = color
  for (let i = 0; i < 2; i++) ctx.fillText(text, 256, 84, 470)
  ctx.shadowBlur = 0; ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.72
  ctx.fillText(text, 256, 84, 470)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
function City({ stage, look }: { stage: Stage; look: Look }) {
  const made = useMemo(() => {
    const land = stage.solids.filter(s => s.kind === 'land')
    const walls = ['#5b4a66', '#4a5476', '#6b5058'].map((c, i) => windows(20 + i, c, 0.42))
    const far = ['#2b2f58', '#333061'].map((c, i) => windows(40 + i, c, 0.34))
    const roof = new THREE.MeshStandardMaterial({ map: groundTexture(), color: look.path, roughness: 0.9 })
    const rim = new THREE.MeshStandardMaterial({ color: '#77718c', roughness: 0.8 })
    const rand = seeded(5)
    const back: { g: THREE.BufferGeometry; x: number; y: number; z: number; m: THREE.Material }[] = []
    for (const [z, step, base, tall] of [[-13, 7, 1, 9], [-26, 8, 5, 14], [-48, 11, 9, 24]]) {
      for (let x = -34; x < stage.end + 50; x += step + rand() * 3) {
        const [w, h] = [step * (0.6 + rand() * 0.35), base + rand() * tall]
        const under = land.reduce((a, s) => (Math.abs(s.x + s.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? s : a)).y
        back.push({ g: tower(w, 60, 7), x, y: under - 4 + h, z, m: pick(z > -20 ? walls : far, rand()) })
      }
    }
    const signs = back.filter(b => b.z === -13).filter((_, i) => i % 3 === 1).map((b, i) => ({ ...b, map: neon(WORDS[i % WORDS.length], pick(['#ff5fa2', '#4fd8ff', '#b48cff', '#7dffb0'], i / 4 + 0.01)) }))
    return { land: land.map((s, i) => ({ s, g: tower(s.w, 40, FRONT - BACK), m: walls[i % 3] })), roof, rim, walls, far, back, signs }
  }, [stage, look])
  useEffect(() => () => {
    ;[...made.land, ...made.back].forEach(b => b.g.dispose())
    ;[...made.walls, ...made.far].forEach(m => { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose() })
    made.signs.forEach(s => s.map.dispose()); made.roof.map?.dispose(); made.roof.dispose(); made.rim.dispose()
  }, [made])
  return (
    <>
      {made.land.map(({ s, g, m }) => (
        <group key={s.x} position={[s.x, s.y, 0]}>
          <mesh geometry={g} material={m} position={[0, -0.16, FRONT]} />
          <mesh material={made.roof} position={[s.w / 2, -0.08, (FRONT + BACK) / 2]} receiveShadow><boxGeometry args={[s.w, 0.16, FRONT - BACK]} /></mesh>
          <mesh material={made.rim} position={[s.w / 2, 0.02, FRONT + 0.02]} receiveShadow><boxGeometry args={[s.w + 0.14, 0.2, 0.16]} /></mesh>
          <mesh material={made.rim} position={[s.w / 2, 0.2, BACK]} castShadow receiveShadow><boxGeometry args={[s.w + 0.14, 0.56, 0.18]} /></mesh>
          {s.w > 7 && <Tank x={s.w * 0.72} />}
          {s.w > 4 && <Lamps w={s.w} />}
        </group>
      ))}
      {made.back.map((b, i) => <mesh key={i} geometry={b.g} material={b.m} position={[b.x, b.y, b.z]} />)}
      {made.signs.map((b, i) => <mesh key={i} position={[b.x + 2.2, b.y + 0.9, b.z + 0.2]}><planeGeometry args={[5.4, 1.7]} /><meshBasicMaterial map={b.map} transparent depthWrite={false} fog={false} /></mesh>)}
    </>
  )
}
/** A water tank, as on every roof in India. */
function Tank({ x }: { x: number }) {
  return (
    <group position={[x, 0, -1.75]}>
      <mesh position={[0, 0.95, 0]} castShadow><cylinderGeometry args={[0.55, 0.55, 1.1, 20]} /><meshStandardMaterial color="#1d2130" roughness={0.6} /></mesh>
      <mesh position={[0, 1.56, 0]}><cylinderGeometry args={[0.2, 0.5, 0.14, 20]} /><meshStandardMaterial color="#1d2130" roughness={0.6} /></mesh>
      <mesh position={[0, 0.2, 0]}><boxGeometry args={[1.2, 0.4, 1]} /><meshStandardMaterial color="#77718c" roughness={0.9} /></mesh>
    </group>
  )
}
/** A string of warm bulbs along the back wall. */
function Lamps({ w }: { w: number }) {
  const spots = useMemo(() => Array.from({ length: Math.floor(w / 0.55) }, (_, i) => { const t = (i + 0.5) / Math.floor(w / 0.55); return { x: t * w, y: 1.65 - 0.38 * Math.sin(((t * w) % 3.2) / 3.2 * Math.PI) } }), [w])
  const posts = Math.floor(w / 3.2) + 1
  return (
    <group position={[0, 0, BACK + 0.05]}>
      {Array.from({ length: posts }, (_, i) => <mesh key={i} position={[i * 3.2, 0.85, 0]}><cylinderGeometry args={[0.025, 0.025, 1.7, 6]} /><meshStandardMaterial color="#3a3850" /></mesh>)}
      {spots.map(s => <mesh key={s.x} position={[s.x, s.y, 0.02]}><sphereGeometry args={[0.055, 8, 6]} /><meshBasicMaterial color="#ffd98a" /></mesh>)}
    </group>
  )
}

/* ---------- floating islands ---------- */

const MID = (FRONT + BACK) / 2
const DEEP = 2.3
/** Rock hanging in the air under a round lawn: `w` across. */
function island(w: number, seed: number, look: Look) {
  const rand = seeded(seed)
  const g = new THREE.CylinderGeometry(1, 0.05, 1, 40, 14, false)
  const p = g.attributes.position
  const col = new Float32Array(p.count * 3)
  const [a, b, lawn, c] = [new THREE.Color(look.earth), new THREE.Color('#b79ad8'), new THREE.Color(natural(look.grass[1], 0.2)).multiplyScalar(0.75), new THREE.Color()]
  const hang = 1.6 + w * 0.28
  const [k1, k2] = [rand() * 6, rand() * 6]
  for (let i = 0; i < p.count; i++) {
    const down = 0.5 - p.getY(i) // 0 on top
    const ang = Math.atan2(p.getZ(i), p.getX(i))
    const r = Math.hypot(p.getX(i), p.getZ(i))
    const full = down < 0.001 ? r : Math.pow(1 - down, 0.62) * (1 + 0.14 * Math.sin(ang * 5 + k1 + down * 6) * down * 2 + 0.1 * Math.sin(ang * 11 + k2 - down * 9) * Math.min(1, down * 4))
    p.setXYZ(i, Math.cos(ang) * full * (w / 2), -down * hang * (1 + 0.16 * Math.sin(ang * 3 + k2)), MID + Math.sin(ang) * full * DEEP)
    if (down < 0.001) c.copy(lawn)
    else c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(down * 26 + ang * 2)).multiplyScalar(lerp(0.95, 0.5, down))
    c.toArray(col, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}
function Islands({ stage, look }: { stage: Stage; look: Look }) {
  const small = useSmall()
  const made = useMemo(() => {
    const rand = seeded(9)
    const land = stage.solids.filter(s => s.kind === 'land')
    const mat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }))
    const trees: Spot[] = [], glow: Spot[] = [], gems: Spot[] = []
    const add = (x: number, y: number, z: number, w: number, k: number) => {
      for (let i = 0; i < k; i++) trees.push({ x: x + (0.2 + rand() * 0.6) * w, y: y - 0.04, z: z - 1.2 - rand() * 0.6, s: 0.5 + rand() * 0.35, turn: rand() * 6, c: pick(look.leaves, rand()) })
      for (let i = 0; i < w * 0.7; i++) glow.push({ x: x + (0.14 + rand() * 0.72) * w, y: y - 0.02, z: z - 0.95 - rand() * 0.8, s: 0.5 + rand() * 0.9, turn: rand() * 6, c: pick(['#5ff0e0', '#ff9ae0', '#b9a2ff'], rand()) })
      for (let i = 0; i < w * 0.22; i++) gems.push({ x: x + (0.2 + rand() * 0.6) * w, y: y - 0.05, z: z - 1.3 - rand() * 0.5, s: 0.35 + rand() * 0.5, turn: rand() * 6, c: pick(['#8ff3ff', '#ffb3f0', '#c6b4ff'], rand()) })
    }
    land.forEach(s => add(s.x, s.y, 0, s.w, s.w > 5 ? Math.round(s.w / 4) : 0))
    const far: { x: number; y: number; z: number; w: number; g: THREE.BufferGeometry }[] = []
    for (let x = -30, i = 0; x < stage.end + 50; x += 9 + rand() * 9, i++) {
      const near = land.reduce((a, s) => (Math.abs(s.x + s.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? s : a))
      const [w, y, z] = [5 + rand() * 9, near.y - 5 + rand() * 11, -14 - rand() * 34]
      far.push({ x, y, z, w, g: island(w, 60 + i, look) })
      add(x, y, z + MID, w, 1 + Math.floor(w / 5))
    }
    const oak = leafTree(small ? 150 : 300, 31, 1.12, true)
    const cap = new THREE.SphereGeometry(0.16, 14, 8, 0, 6.29, 0, 1.6).scale(1, 0.8, 1).translate(0, 0.42, 0)
    const stalk = new THREE.CylinderGeometry(0.02, 0.034, 0.44, 7).translate(0, 0.22, 0)
    const gem = new THREE.OctahedronGeometry(0.3).scale(0.5, 1.7, 0.5).translate(0, 0.36, 0)
    const clear = (p: Spot) => p.z < -5 || Math.abs(p.x - stage.end - 3) > 3.6 // the sign at the end stays in view
    return {
      isles: land.map((s, i) => ({ s, g: island(s.w, 30 + i, look) })), far, mat, trees: trees.filter(clear), glow: glow.filter(clear), gems: gems.filter(clear), oak, cap, stalk, gem,
      leaves: foliage(leafTexture()), bark: new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#8f7a9c', roughness: 1 }),
      shine: new THREE.MeshBasicMaterial(), pale: new THREE.MeshStandardMaterial({ color: '#efe4ff' }), glass: new THREE.MeshStandardMaterial({ emissive: '#7a6ad0', emissiveIntensity: 0.45, roughness: 0.15, transparent: true, opacity: 0.88, flatShading: true }),
    }
  }, [stage, look, small])
  useEffect(() => () => {
    ;[...made.isles, ...made.far].forEach(i => i.g.dispose())
    ;[made.mat, made.oak.leaves, made.oak.wood, made.cap, made.stalk, made.gem, made.leaves, made.bark, made.shine, made.pale, made.glass].forEach(x => x.dispose())
  }, [made])
  return (
    <>
      {made.isles.map(({ s, g }) => <mesh key={s.x} geometry={g} material={made.mat} position={[s.x + s.w / 2, s.y, 0]} receiveShadow />)}
      {made.far.map(f => <mesh key={f.x} geometry={f.g} material={made.mat} position={[f.x + f.w / 2, f.y, f.z]} />)}
      <Many geo={made.oak.leaves} mat={made.leaves} spots={made.trees} shadow /><Many geo={made.oak.wood} mat={made.bark} spots={made.trees} shadow />
      <Many geo={made.cap} mat={made.shine} spots={made.glow} /><Many geo={made.stalk} mat={made.pale} spots={made.glow} />
      <Many geo={made.gem} mat={made.glass} spots={made.gems} />
    </>
  )
}

/* ---------- things on the way ---------- */

function Things({ run, stage, look }: { run: Run; stage: Stage; look: Look }) {
  const shelves = useRef<(THREE.Group | null)[]>([])
  const beasts = useRef<(THREE.Group | null)[]>([])
  const cherries = useRef<THREE.Group>(null)
  const cats = useMemo(() => stage.critters.map(() => { const b = newBody(); b.amp = 0.8; return b }), [stage])
  const made = useMemo(() => {
    const wood = new THREE.MeshStandardMaterial({ map: barkTexture(), color: { forest: '#a87c55', maredumilli: '#9a8a5a', city: '#6f6a88', sky: '#c9a9ec' }[stage.id], roughness: 0.9 })
    return { wood, rock: [71, 72, 73].map(s => stone(s)), stone: new THREE.MeshStandardMaterial({ color: { forest: '#8d8378', maredumilli: '#7a6352', city: '#8d8aa2', sky: '#a58fd0' }[stage.id], roughness: 0.8 }) }
  }, [stage])
  useEffect(() => () => { made.wood.map?.dispose(); made.wood.dispose(); made.stone.dispose(); made.rock.forEach(g => g.dispose()) }, [made])
  const list = stage.solids.filter(s => s.kind === 'shelf')
  useFrame(({ clock }, dt) => {
    list.forEach((s, i) => { const p = run.at(s); shelves.current[i]?.position.set(p.x, p.y, 0) })
    stage.critters.forEach((c, i) => {
      const g = beasts.current[i]
      if (!g) return
      if (run.run.dozing[i]) { // curled up, breathing slowly
        const nap = 0.62 + Math.sin(clock.elapsedTime * 2) * 0.03
        g.scale.y += (nap * g.scale.x - g.scale.y) * Math.min(1, dt * 14)
        cats[i].sit += (1 - cats[i].sit) * Math.min(1, dt * 8)
        cats[i].amp = 0
        return
      }
      g.position.set(run.critterAt(c), c.y, 0)
      const going = Math.cos(run.run.clock * 0.9 + c.x) > 0 ? 1 : -1
      g.rotation.y += ((going * Math.PI) / 2 - g.rotation.y) * Math.min(1, dt * 6)
      cats[i].phase += dt * 7
    })
    cherries.current?.children.forEach((c, i) => {
      const got = run.run.got[i]
      const k = c.scale.x
      c.scale.setScalar(got ? Math.max(0, k - dt * 7) : 1)
      c.position.y = stage.cherries[i].y + Math.sin(clock.elapsedTime * 2.4 + i) * 0.06 + (got ? (1 - k) * 0.7 : 0)
      c.rotation.y = clock.elapsedTime * 1.4 + i * 0.5
      c.visible = k > 0.01 && Math.abs(stage.cherries[i].x - run.me.x) < 18
    })
  })
  return (
    <>
      {list.map((s, i) => (
        <group key={i} ref={g => { shelves.current[i] = g }}>
          {stage.id === 'city'
            ? <mesh material={made.wood} position={[s.w / 2, -0.09, 0]} castShadow receiveShadow><boxGeometry args={[s.w, 0.18, 1.5]} /></mesh>
            : [-0.5, -0.17, 0.17, 0.5].map(z => <mesh key={z} material={made.wood} position={[s.w / 2, -0.16, z]} rotation-z={Math.PI / 2} castShadow receiveShadow><cylinderGeometry args={[0.16, 0.165, s.w, 12]} /></mesh>)}
          {s.move && <mesh position={[s.w / 2, -0.24, 0.62]}><boxGeometry args={[s.w * 0.9, 0.05, 0.05]} /><meshBasicMaterial color={look.night > 0.5 ? '#4fd8ff' : '#ffc233'} /></mesh>}
        </group>
      ))}
      {stage.solids.filter(s => s.kind === 'block').map((s, i) => stage.id === 'city' ? (
        <group key={i} position={[s.x + s.w / 2, s.y - s.h! / 2, -0.1]}>
          <mesh material={made.stone} castShadow receiveShadow><boxGeometry args={[s.w, s.h!, 1.5]} /></mesh>
          <mesh position={[0, 0, 0.76]}><circleGeometry args={[Math.min(s.h!, s.w) * 0.36, 24]} /><meshStandardMaterial color="#2a2a3e" /></mesh>
          {[0, 1, 2, 3].map(k => <mesh key={k} position={[0, 0, 0.775]} rotation-z={(k * Math.PI) / 4}><planeGeometry args={[Math.min(s.h!, s.w) * 0.68, 0.025]} /><meshStandardMaterial color="#a5a2bd" /></mesh>)}
        </group>
      ) : Array.from({ length: s.h! > 1.5 ? 2 : 1 }, (_, k) => { // a high one is two, one on the other
        const h = s.h! > 1.5 ? s.h! / 2 : s.h!
        return <mesh key={`${i} ${k}`} geometry={made.rock[(i + k) % 3]} material={made.stone} position={[s.x + s.w / 2, s.y - k * h - h * 0.55, -0.1 - k * 0.05]} rotation-y={k * 1.7} scale={[s.w * (0.6 + k * 0.08), h * 0.8, 0.85]} castShadow receiveShadow />
      }))}
      {run.boxes.map((s, i) => <Box key={i} at={s} i={i} run={run} />)}
      <Halfway stage={stage} run={run} />
      <Pole stage={stage} run={run} />
      {stage.springs.map((s, i) => <Bouncer key={i} at={s} run={run} />)}
      {stage.critters.map((_, i) => (
        <group key={i} ref={g => { beasts.current[i] = g }} scale={stage.id === 'city' ? 1.7 : 2.7}>
          {stage.id === 'city' ? <WalkingCat body={cats[i]} coat={i % 2 ? PALE_CAT : GINGER_CAT} seed={i} /> : stage.id === 'sky' ? <Turtle /> : <Hedgehog />}
        </group>
      ))}
      <group ref={cherries}>{stage.cherries.map((c, i) => <group key={i} position={[c.x, c.y, 0]}><Cherries /></group>)}</group>
    </>
  )
}
const RED = new THREE.MeshPhysicalMaterial({ color: '#d3122f', roughness: 0.18, clearcoat: 1, emissive: '#5a0010', emissiveIntensity: 0.5 })
const STEM = new THREE.MeshStandardMaterial({ color: '#5d8a34', side: THREE.DoubleSide })
const FRUIT = new THREE.SphereGeometry(0.125, 18, 14)
const LEAF = new THREE.CircleGeometry(0.11, 10).scale(1, 0.45, 1).translate(0.1, 0, 0)
const STALKS = [-1, 1].map(k => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(k * 0.12, 0.06, 0), new THREE.Vector3(k * 0.09, 0.24, 0), new THREE.Vector3(0, 0.32, 0)), 8, 0.011, 5))
/** Two cherries on a stalk. What else would Cherry's game collect? */
const Cherries = () => (
  <>
    {[-1, 1].map((k, i) => <group key={k}><mesh geometry={FRUIT} material={RED} position={[k * 0.12, k * 0.03 - 0.03, 0]} /><mesh geometry={STALKS[i]} material={STEM} /></group>)}
    <mesh geometry={LEAF} material={STEM} position={[0, 0.31, 0]} rotation={[0.3, 0, 0.35]} />
  </>
)
const GOLD = '#ffc233'
const HEART = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, -0.2)
  s.bezierCurveTo(-0.34, 0.03, -0.25, 0.27, -0.1, 0.25)
  s.bezierCurveTo(-0.04, 0.24, 0, 0.18, 0, 0.15)
  s.bezierCurveTo(0, 0.18, 0.04, 0.24, 0.1, 0.25)
  s.bezierCurveTo(0.25, 0.27, 0.34, 0.03, 0, -0.2)
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }).translate(0, 0, -0.04)
})()
/** A golden box with Cherry's paw on it. Hit it from below. */
function Box({ at, i, run }: { at: Solid; i: number; run: Run }) {
  const box = useRef<THREE.Group>(null)
  const prize = useRef<THREE.Group>(null)
  const shell = useRef<THREE.MeshStandardMaterial>(null)
  const paw = useRef<THREE.Group>(null)
  const out = useRef(run.run.opened[i] ? 9 : 0)
  useFrame((_, dt) => {
    const [open, k] = [run.run.opened[i], run.run.knock[i] / 0.25]
    if (box.current) box.current.position.y = -at.h! / 2 + Math.sin(k * Math.PI) * 0.28
    shell.current?.color.set(open ? '#a58a62' : GOLD)
    if (paw.current) paw.current.visible = !open
    if (open) out.current += dt
    if (prize.current) {
      const t = out.current
      prize.current.visible = open && t < 0.8
      prize.current.position.y = 0.2 + Math.sin(Math.min(1, t / 0.8) * Math.PI * 0.6) * 1.35
      prize.current.rotation.y = t * 9
      prize.current.scale.setScalar(Math.min(1, (0.8 - t) * 6))
    }
  })
  return (
    <group position={[at.x + at.w / 2, at.y, 0]}>
      <group ref={prize} visible={false}>
        {at.prize === 'heart' ? <mesh geometry={HEART} material={RED} scale={1.5} /> : [-0.28, 0, 0.28].map(x => <group key={x} position={[x, 0.1 - Math.abs(x) * 0.4, 0]}><Cherries /></group>)}
      </group>
      <group ref={box}>
        <mesh castShadow><boxGeometry args={[at.w - 0.04, at.h! - 0.04, 0.9]} /><meshStandardMaterial ref={shell} color={GOLD} roughness={0.5} emissive="#7a4a00" emissiveIntensity={0.25} /></mesh>
        {[-1, 1].flatMap(x => [-1, 1].map(y => <mesh key={`${x}${y}`} position={[x * 0.36, y * 0.36, 0.455]}><circleGeometry args={[0.04, 10]} /><meshStandardMaterial color="#9a5f3a" /></mesh>))}
        <group ref={paw} position={[0, -0.04, 0.46]}>
          {[[0, -0.06, 0.15, 0.85], [-0.2, 0.09, 0.066, 1.25], [-0.07, 0.2, 0.07, 1.25], [0.07, 0.2, 0.07, 1.25], [0.2, 0.09, 0.066, 1.25]].map(([x, y, r, tall], k) => <mesh key={k} position={[x, y, 0]} scale={[1, tall, 1]}><circleGeometry args={[r, 20]} /><meshBasicMaterial color="#fffaf0" fog={false} /></mesh>)}
        </group>
      </group>
    </group>
  )
}
const CLOTH = new THREE.PlaneGeometry(1, 0.62, 14, 4).translate(0.5, 0, 0)
/** A flag that moves in the wind; `up` says how high it hangs. */
function Flag({ up, color, children }: { up: () => number; color: () => string; children?: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const cloth = useMemo(() => CLOTH.clone(), [])
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useEffect(() => () => cloth.dispose(), [cloth])
  useFrame(({ clock }, dt) => {
    if (g.current) g.current.position.y += (up() - g.current.position.y) * Math.min(1, dt * 7)
    mat.current?.color.set(color())
    const p = cloth.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6 - clock.elapsedTime * 5) * 0.09 * p.getX(i))
    p.needsUpdate = true
    cloth.computeVertexNormals()
  })
  return <group ref={g} position={[0.04, up(), 0]}><mesh geometry={cloth} castShadow><meshStandardMaterial ref={mat} side={THREE.DoubleSide} roughness={0.8} /></mesh>{children}</group>
}
/** Halfway: the flag goes up once you have passed. */
const Halfway = ({ stage, run }: { stage: Stage; run: Run }) => (
  <group position={[stage.flag.x, stage.flag.y, -0.95]}>
    <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 2.3, 10]} /><meshStandardMaterial color="#f4e8d4" /></mesh>
    <Flag up={() => (run.run.flag ? 1.95 : 0.65)} color={() => (run.run.flag ? '#d91f3c' : '#e8dfd2')} />
  </group>
)
/** The end of a stage: slide down, and the flag comes with you. */
const Pole = ({ stage, run }: { stage: Stage; run: Run }) => {
  const y = landAt(stage, stage.end)?.y ?? 0
  return (
    <group position={[stage.end, y, 0]}>
      <mesh position={[0, POLE / 2, 0]} castShadow><cylinderGeometry args={[0.05, 0.06, POLE, 12]} /><meshStandardMaterial color="#f7f3ea" roughness={0.35} /></mesh>
      <mesh position={[0, POLE + 0.1, 0]} castShadow><sphereGeometry args={[0.16, 20, 14]} /><meshStandardMaterial color={GOLD} roughness={0.3} emissive="#7a4a00" emissiveIntensity={0.4} /></mesh>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow><cylinderGeometry args={[0.26, 0.32, 0.2, 20]} /><meshStandardMaterial color="#a58a72" roughness={0.9} /></mesh>
      <Flag up={() => (run.run.grab || run.run.done ? Math.max(0.6, run.me.y - y + 0.9) : POLE - 0.45)} color={() => '#d91f3c'}>
        <group position={[0.5, -0.1, 0.12]} scale={0.8}><Cherries /></group>
      </Flag>
    </group>
  )
}
/** A mushroom that throws you up. */
function Bouncer({ at, run }: { at: { x: number; y: number }; run: Run }) {
  const cap = useRef<THREE.Group>(null)
  const squash = useRef(0)
  useFrame((_, dt) => {
    const { me } = run
    if (me.vy > 17 && Math.abs(me.x - at.x) < 1) squash.current = 1
    squash.current *= Math.exp(-dt * 6)
    cap.current?.scale.set(1 + squash.current * 0.25, 1 - squash.current * 0.5 * Math.cos(squash.current * 9), 1 + squash.current * 0.25)
  })
  return (
    <group position={[at.x, at.y, 0]}>
      <mesh position={[0, 0.16, 0]} castShadow><cylinderGeometry args={[0.15, 0.22, 0.36, 16]} /><meshStandardMaterial color="#f4e8d4" roughness={0.9} /></mesh>
      <group ref={cap} position={[0, 0.28, 0]}>
        <mesh castShadow><sphereGeometry args={[0.72, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d8324f" roughness={0.45} /></mesh>
        <mesh rotation-x={Math.PI / 2}><circleGeometry args={[0.72, 28]} /><meshStandardMaterial color="#f7ead6" side={THREE.DoubleSide} /></mesh>
        {[[0, 0.95], [0.9, 0.6], [2, 0.75], [3.2, 0.6], [4.3, 0.8], [5.4, 0.55]].map(([a, b], i) => <mesh key={i} position={[Math.sin(b) * Math.cos(a) * 0.7, Math.cos(b) * 0.7, Math.sin(b) * Math.sin(a) * 0.7]} scale={[1, 0.6, 1]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#fffaf0" /></mesh>)}
      </group>
    </group>
  )
}

/** The sign at the end of a stage. */
function Finish({ stage }: { stage: Stage }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512; c.height = 220
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#e9d3a4'; ctx.fillRect(0, 0, 512, 220)
    ctx.strokeStyle = 'rgba(150,105,55,0.28)'
    for (let y = 8; y < 220; y += 11) { ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(170, y + 5, 340, y - 5, 512, y + 2); ctx.stroke() }
    ctx.fillStyle = '#14302b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = `800 104px ${getComputedStyle(document.body).getPropertyValue('--font-display') || 'system-ui'}, system-ui, sans-serif`
    ctx.fillText('Good boy!', 256, 116, 460)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => map.dispose(), [map])
  const y = landAt(stage, stage.end + 2)?.y ?? 0
  return (
    <group position={[stage.end + 3.4, y, -1.5]}>
      {[-1, 1].map(k => <mesh key={k} position={[k * 1.05, 0.9, -0.06]} castShadow><boxGeometry args={[0.16, 1.9, 0.14]} /><meshStandardMaterial color="#8a5636" roughness={0.9} /></mesh>)}
      <mesh position={[0, 1.75, 0]} castShadow><boxGeometry args={[2.7, 1.2, 0.1]} /><meshStandardMaterial color="#9a5f3a" roughness={0.9} /></mesh>
      <mesh position={[0, 1.75, 0.055]}><planeGeometry args={[2.52, 1.04]} /><meshStandardMaterial map={map} roughness={0.9} /></mesh>
    </group>
  )
}

/* ---------- the two of us ---------- */

function Pair({ run, outfit, ends, keys, live, onEvent }: { run: Run; outfit: Outfit; ends: [string, string]; keys: MutableRefObject<Keys>; live: boolean; onEvent: (h: Happened) => void }) {
  const me = useRef<THREE.Group>(null)
  const dog = useRef<THREE.Group>(null)
  const [bodies] = useState(() => [newBody(), newBody()] as const)
  const trail = useRef<{ x: number; y: number; air: boolean; far: number }[]>([])
  const d = useRef({ face: 1, x: -1.35, y: 0, idle: 0, hi: 0, still: 0 })
  useEffect(() => { trail.current = []; d.current = { face: 1, x: run.me.x - 1.35, y: run.me.y, idle: 0, hi: 0, still: 0 } }, [run])
  useEffect(() => { for (const g of [me.current, dog.current]) g?.traverse(o => { if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) o.castShadow = true }) })

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05)
    const now = live ? run.step(keys.current, dt) : {}
    if (Object.keys(now).length) onEvent(now)
    const m = run.me
    const [mine, his] = bodies
    const soft = 1 - Math.exp(-dt * 12)
    const speed = Math.abs(m.vx)
    const s = d.current
    s.hi = live && !run.run.done ? 0 : s.hi + dt
    const greet = !live || run.run.done // turned to the visitor
    if (me.current) {
      me.current.position.set(m.x, m.y, 0)
      me.current.visible = run.run.hurt <= 0 || Math.floor(run.run.hurt * 14) % 2 === 0
      const to = greet && speed < 0.4 ? 0.12 : m.face * (Math.PI / 2 - 0.32)
      me.current.rotation.y += (to - me.current.rotation.y) * (1 - Math.exp(-dt * 11))
    }
    if (m.grounded) {
      mine.amp += (clamp(speed / 2.2, 0, 1) - mine.amp) * soft
      mine.run += ((speed > 3 ? 1 : 0) - mine.run) * soft
      mine.phase += speed * 2.35 * dt
      mine.arms += (0 - mine.arms) * soft
    } else if (run.run.grab) { // holding on to the pole
      mine.amp += (0.25 - mine.amp) * soft
      mine.run += (1 - mine.run) * soft
      mine.arms += (0 - mine.arms) * soft
    } else { // a leap: one knee up, arms out
      mine.amp += (1 - mine.amp) * soft
      mine.run += (0.85 - mine.run) * soft
      const near = Math.round((mine.phase - 0.9) / (Math.PI * 2)) * Math.PI * 2 + 0.9
      mine.phase += (near - mine.phase) * soft
      mine.arms += (clamp(0.35 - m.vy * 0.035, 0.1, 0.8) - mine.arms) * soft
    }
    mine.wave += ((greet && m.grounded && s.hi > 0.4 && s.hi < 4 ? 1 : 0) - mine.wave) * (1 - Math.exp(-dt * 5))

    // Cherry comes along where I went, a length behind
    const t = trail.current
    const last = t[t.length - 1]
    const gone = last ? Math.hypot(m.x - last.x, m.y - last.y) : 0
    if (!last || gone > 0.04) {
      if (gone > 3) t.length = 0
      t.push({ x: m.x, y: m.y, air: !m.grounded, far: (t.length ? last!.far : 0) + (t.length ? gone : 0) })
      if (t.length > 160) t.shift()
    }
    const head = t[t.length - 1].far
    let p = t[0]
    for (const q of t) if (head - q.far >= 1.35) p = q
    const behind = head - p.far >= 1.3
    let tx = behind ? p.x : t[0].x - (1.35 - (head - t[0].far))
    let ty = behind ? p.y : t[0].y
    let air = p.air
    // when I stop he does not wait in mid-air: he comes down, or to my side if there is nothing below
    s.still = m.grounded && speed < 0.3 ? s.still + dt : 0
    if (s.still > 0.12) {
      const under = run.stage.solids.map(q => ({ ...run.at(q), w: q.w })).filter(q => tx > q.x + 0.2 && tx < q.x + q.w - 0.2 && q.y <= ty + 0.1 && q.y > ty - 5).map(q => q.y)
      if (under.length) ty = Math.max(...under)
      else { tx = m.x - m.face * 0.55; ty = m.y }
      air = false
    }
    const was = s.x
    if (Math.abs(tx - s.x) > 5 || Math.abs(ty - s.y) > 5) { s.x = tx; s.y = ty }
    s.x += (tx - s.x) * (1 - Math.exp(-dt * 22))
    // on his feet he stands on the land, in the air he follows my curve
    const floor = !air ? landAt(run.stage, s.x)?.y : undefined
    s.y += ((floor !== undefined && Math.abs(floor - ty) < 0.4 ? floor : ty) - s.y) * (1 - Math.exp(-dt * (s.still > 0.12 ? 9 : 24)))
    const v = (s.x - was) / Math.max(dt, 1e-3)
    if (Math.abs(v) > 1) s.face = Math.sign(v)
    s.idle = Math.abs(v) < 0.2 && !air ? s.idle + dt : 0
    if (dog.current) {
      dog.current.position.set(s.x, s.y, -0.42)
      const to = greet && s.idle > 0.3 ? 0.3 : s.face * (Math.PI / 2 - 0.25)
      dog.current.rotation.y += (to - dog.current.rotation.y) * (1 - Math.exp(-dt * 10))
    }
    his.amp += (clamp(Math.abs(v) / 1.5, 0, 1) * (air ? 0.2 : 1) - his.amp) * soft
    his.run += ((Math.abs(v) > 3 ? 1 : 0) - his.run) * soft
    his.fly += ((air ? 0.75 : 0) - his.fly) * soft
    his.phase += Math.min(Math.abs(v) * 4.2, 15) * dt
    his.sit += ((s.idle > 1.2 ? 1 : 0) - his.sit) * (1 - Math.exp(-dt * 4))
  })
  return (
    <>
      <group ref={me} scale={3.05}><Me key={outfit.cut} body={bodies[0]} outfit={outfit} ends={ends} /></group>
      <group ref={dog} scale={1.85}><Dog body={bodies[1]} /></group>
    </>
  )
}

/* ---------- light, sky and camera ---------- */

function useSmall() { return useThree(s => s.size.width) < 768 }

function Air({ stage, look }: { stage: Stage; look: Look }) {
  const g = useRef<THREE.Group>(null)
  const made = useMemo(() => ({
    clouds: [3, 14, 27].map(s => new THREE.MeshBasicMaterial({ map: cloudTexture(s), transparent: true, depthWrite: false, fog: false, opacity: look.night > 0.5 ? 0.12 : 0.9, color: look.night > 0.5 ? '#8a7ac8' : stage.id === 'sky' ? '#ffe3f2' : '#ffffff' })),
    stars: (() => {
      const rand = seeded(3)
      return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 260 }, () => [(rand() - 0.5) * 190, rand() * 62 - 6, -100]).flat(), 3))
    })(),
  }), [look, stage])
  useEffect(() => () => { made.clouds.forEach(m => { m.map?.dispose(); m.dispose() }); made.stars.dispose() }, [made])
  useFrame(({ camera, clock }) => {
    g.current?.position.set(camera.position.x * 0.94, camera.position.y - 3, 0)
    g.current?.children.forEach((c, i) => { if (c.userData.cloud) c.position.x = ((((i * 31 + clock.elapsedTime * 0.35) % 170) + 170) % 170) - 85 })
  })
  const sky = stage.id === 'sky'
  return (
    <group ref={g}>
      {[[16, 30], [25, 40], [9, 22], [31, 44], [20, 26], ...(sky ? [[-9, 60], [-13, 74], [-7, 48], [-15, 80], [-10, 56]] : [])].map(([y, w], i) => (
        <mesh key={i} userData={{ cloud: true }} position={[0, y, -92 + (y < 0 ? 24 : 0)]} scale={[i % 2 ? -w : w, w / 2.1, 1]} material={made.clouds[i % 3]} renderOrder={-2}><planeGeometry /></mesh>
      ))}
      {(sky || look.night > 0.5) && <points geometry={made.stars} renderOrder={-4}><pointsMaterial color="#ffffff" size={2.2} sizeAttenuation={false} transparent opacity={sky ? 0.55 : 0.9} fog={false} depthWrite={false} /></points>}
      {(sky ? [[-24, 20, 6, '#fff1dc'], [17, 25, 2.8, '#ffc9e6']] : look.night > 0.5 ? [[22, 22, 3.6, '#fff4d6']] : []).map(([x, y, r, c]) => (
        <mesh key={x} position={[x as number, y as number, -98]} renderOrder={-3}><circleGeometry args={[r as number, 48]} /><meshBasicMaterial color={c as string} fog={false} /></mesh>
      ))}
    </group>
  )
}

function Rig({ run, stage, look, dressing }: { run: Run; stage: Stage; look: Look; dressing: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  const small = useSmall()
  const { camera, scene, size } = useThree()
  const at = useRef<{ x: number; y: number; ahead: number; close: number } | null>(null)
  useEffect(() => { scene.fog = new THREE.Fog(look.low, ...look.fog); return () => { scene.fog = null } }, [scene, look])
  useEffect(() => { at.current = null }, [stage])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05)
    const m = run.me
    const c = (at.current ??= { x: m.x, y: m.y, ahead: 0, close: dressing ? 1 : 0 })
    const tall = size.height > size.width
    c.close += ((dressing ? 1 : 0) - c.close) * (1 - Math.exp(-dt * 3.5))
    c.ahead += (m.face * (tall ? 1.1 : 2.4) * Math.min(1, Math.abs(m.vx) / 4) - c.ahead) * (1 - Math.exp(-dt * 1.6))
    c.x += (m.x - c.x) * (1 - Math.exp(-dt * 9))
    const y = Math.max(m.y, run.run.safe.y - 2) // it does not follow me into the depths
    c.y += (y - c.y) * (1 - Math.exp(-dt * (m.grounded ? 5 : y < c.y - 1 ? 8 : 1.6)))
    const k = c.close * c.close * (3 - 2 * c.close)
    // while dressing, I stand beside (on a phone above) the wardrobe
    const far = lerp(tall ? 14.5 : 12.4, tall ? 6.9 : 5, k)
    const [ox, oy] = [lerp(c.ahead, tall ? -0.25 : 1.25, k), lerp(tall ? 1.6 : 2.0, tall ? -0.3 : 0.88, k)]
    camera.position.set(c.x + ox, c.y + oy + lerp(1.5, 0.2, k), far)
    camera.lookAt(c.x + ox, c.y + oy, -0.5)
    if (sun.current) {
      sun.current.position.set(c.x + 7, c.y + 14, 10)
      sun.current.target.position.set(c.x, c.y, -2)
      sun.current.target.updateMatrixWorld()
    }
  })
  return (
    <>
      <hemisphereLight args={[look.fill, look.under, look.fillI]} />
      <directionalLight ref={sun} color={look.sun} intensity={look.sunI} castShadow={!small} shadow-mapSize={[2048, 2048]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={13} shadow-camera-bottom={-13} shadow-camera-far={60} shadow-bias={-0.0006} shadow-normalBias={0.04} />
      <directionalLight color="#fff1e2" intensity={look.night > 0.5 ? 0.9 : 0.35} position={[-1, 2, 8]} />
    </>
  )
}

export default function Scene({ run, stage, outfit, ends, keys, live, dressing, onEvent }: { run: Run; stage: Stage; outfit: Outfit; ends: [string, string]; keys: MutableRefObject<Keys>; live: boolean; dressing: boolean; onEvent: (h: Happened) => void }) {
  const look = LOOKS[stage.id]
  const sky = useMemo<Sky>(() => ({ top: new THREE.Color(look.top), low: new THREE.Color(look.low), night: look.night }), [look])
  const small = window.innerWidth < 768
  return (
    <Canvas flat shadows={!small} dpr={[1, small ? 1.5 : 1.75]} camera={{ fov: 38, near: 0.1, far: 240 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
      <Rig run={run} stage={stage} look={look} dressing={dressing} />
      <Air key={`air-${stage.id}`} stage={stage} look={look} />
      <group key={stage.id}>
        {stage.id === 'city' ? <City stage={stage} look={look} /> : stage.id === 'sky' ? <><Islands stage={stage} look={look} /><Verge stage={stage} look={look} round /></> : <><Ground stage={stage} look={look} /><Country stage={stage} look={look} sky={sky} /><Verge stage={stage} look={look} /></>}
        <Things run={run} stage={stage} look={look} />
        <Finish stage={stage} />
      </group>
      <Pair run={run} outfit={outfit} ends={ends} keys={keys} live={live} onEvent={onEvent} />
    </Canvas>
  )
}
