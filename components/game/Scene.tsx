'use client'

// What the game looks like. The land comes from stages.ts, the rules from run.ts,
// and the plants, water, Cherry and I are the same models as on the trail.
// Each stage's country has its own file: rooftops, islands and arabia; forest and Maredumilli are here.

import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Bunny, Dog, Frog, GINGER_CAT, Hedgehog, PALE_CAT, Squirrel, Turtle, WalkingCat } from '../three/animals'
import { stone } from '../three/Campfire'
import { seeded, softDot } from '../three/creatures'
import { Butterflies } from '../three/festive'
import { bamboo, bambooTexture, barkTexture, bush, firMaterial, firTree, firTrunk, flower, foliage, grassClump, groundTexture, leafTexture, leafTree, natural } from '../three/flora'
import { Me } from '../three/me'
import { Channel, Mist, cloudTexture, type Sky } from '../three/nature'
import { newBody } from '../three/play'
import { Ridges } from '../three/TrailScene'
import type { Outfit } from '../three/wardrobe'
import { Arabia, Carpet } from './arabia'
import { Blown, Breeze, Fireflies, Glow, SparkCloud, Wings, createSparks, type Sparks } from './effects'
import { Bone, Cherries, GOLD, HEART, RED } from './fruit'
import { Walls } from './castle'
import { BombShape, Foes } from './foes'
import { Ice, Palms, Water } from './country'
import { MapWorld, type MapState } from './map'
import { Shelf } from './shelves'
import { DEEP, Islands, MID } from './islands'
import { LOOKS, type Look } from './looks'
import { BACK, FRONT, Many, clamp, landAt, lerp, lit, pick, smoothstep, useSmall, type Spot } from './parts'
import { Rooftops } from './rooftops'
import { POLE, type Happened, type Keys, type Run } from './run'
import type { Solid, Stage } from './stages'

/* ---------- what we stand on ---------- */

/** Earth with a worn way along the top: a box whose top edge is uneven at the front. */
function turf(s: Solid, look: Look) {
  const n = Math.max(2, Math.round(s.w / 0.4))
  const deep = 9
  const top = new THREE.PlaneGeometry(s.w, FRONT - BACK, n, 14).rotateX(-Math.PI / 2).translate(s.x + s.w / 2, s.y, (FRONT + BACK) / 2)
  const front = new THREE.PlaneGeometry(s.w, deep, n, 10).translate(s.x + s.w / 2, s.y - deep / 2, FRONT)
  const sides = [-1, 1].map(k => new THREE.PlaneGeometry(FRONT - BACK, deep, 8, 10).rotateY((k * Math.PI) / 2).translate(k < 0 ? s.x : s.x + s.w, s.y - deep / 2, (FRONT + BACK) / 2))
  const [grass, path, earth, c] = [look.snow ? new THREE.Color('#e4edf6') : new THREE.Color(natural(look.grass[1], 0.4)).multiplyScalar(0.72), new THREE.Color(look.path), new THREE.Color(look.earth), new THREE.Color()]
  const paint = (g: THREE.BufferGeometry, wall: boolean) => {
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      if (wall) {
        const down = s.y - y
        c.copy(earth).multiplyScalar(lerp(1.05, 0.5, Math.min(1, down / 6)) * (0.86 + 0.2 * Math.sin(x * 2.3 + down * 4) * Math.sin(down * 2.1 + z)))
        if (look.snow) c.lerp(grass, 1 - smoothstep(down + 0.12 * Math.sin(x * 2.7) + 0.08 * Math.sin(x * 6.1), 0.16, 0.42)) // snow over the edge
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
    const gaps = land.slice(1).map((s, i) => ({ x: land[i].x + land[i].w, w: s.x - land[i].x - land[i].w, y: Math.min(s.y, land[i].y) - (stage.id === 'river' ? 0.45 : 1.7) })).filter(g => g.w > 0.5)
    const height = (x: number, z: number) => {
      const back = BACK - z
      const rise = look.rise ?? 1
      const y = smooth(x) - 0.12 - (stage.id === 'river' ? 1.6 * smoothstep(back, 3.5, 7) * (1 - smoothstep(back, 30, 36)) : 0) + rise * smoothstep(back, 2, 30) * (3 + 2.2 * Math.sin(x * 0.13 + z * 0.05) + 1.3 * Math.sin(x * 0.31 - z * 0.12)) + rise * smoothstep(back, 26, 60) * 8
      const near = land.find(s => x >= s.x && x <= s.x + s.w)
      let h = near ? Math.min(y, lerp(near.y - 0.12, y, smoothstep(back, 0, 4))) : y
      for (const g of gaps) h = lerp(g.y - 0.6, h, Math.min(1, smoothstep(Math.abs(x + Math.sin(z * 0.35) * smoothstep(back, 1, 8) * 1.6 - g.x - g.w / 2), g.w / 2 - 0.1, g.w / 2 + 0.9) + smoothstep(back, 12, 20)))
      return h
    }
    return { gaps, height }
  }, [stage, look])

  const small = useSmall()
  const made = useMemo(() => {
    const from = -40, to = stage.end + 50
    const g = new THREE.PlaneGeometry(to - from, 62, Math.round((to - from) / 0.6), 54).rotateX(-Math.PI / 2).translate((from + to) / 2, 0, BACK - 31)
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    const [grass, hill, bed, c] = [look.snow ? new THREE.Color('#dde8f2') : new THREE.Color(natural(look.grass[1], 0.4)).multiplyScalar(0.62), new THREE.Color(look.hills), new THREE.Color('#6a5844'), new THREE.Color()]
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
    const ghats = look.tall === 'bamboo'
    const fir = firMaterial()
    fir.userData.snow.value = look.snow ? 0.95 : 0
    const [oak, birch] = [leafTree(small ? 170 : 340, 31, 1.12, true), leafTree(small ? 140 : 280, 58, 0.78, true)]
    const cane = ghats ? bamboo(small ? 8 : 13) : { wood: firTrunk(), leaves: firTree(small ? 70 : 110) }
    const bark = new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#8a6a50', roughness: 1 })
    const mats = {
      ground: lit(new THREE.MeshStandardMaterial({ map: groundTexture(), vertexColors: true, roughness: 1 })), bark, leaves: foliage(leafTexture()),
      tall: ghats ? foliage(bambooTexture()) : fir, cane: ghats ? new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8c9a4a', roughness: 0.6 }) : bark,
    }
    const rand = seeded(7)
    const trees: Spot[] = [], talls: Spot[] = [], bushes: Spot[] = []
    const dry = (x: number, r: number) => !gaps.some(q => x > q.x - r && x < q.x + q.w + r)
    for (let i = 0; i < (small ? 260 : 460); i++) {
      const x = from + rand() * (to - from), z = BACK - 1.6 - rand() ** 1.6 * 38, r = rand()
      if (!dry(x, z > -12 ? 1.6 : 0) || (z > -8 && Math.abs(x - stage.end - 3) < 3.6)) continue // the sign at the end stays in view
      const spot = { x, y: height(x, z) - 0.05, z, s: (0.8 + rand() * 0.75) * (z > -7 ? 0.8 : 1), turn: rand() * 6.28 }
      if (stage.id === 'river' && z < -7 && z > -34) continue // the river itself
      if (r < (look.mix ?? 0.4)) trees.push({ ...spot, c: natural(pick(look.leaves, rand()), 0.25) })
      else if (r < 0.75 && look.tall !== 'palm') talls.push({ ...spot, c: natural(ghats ? '#76a845' : '#4a8a4c', 0.3) })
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
      {stage.id !== 'river' && gaps.map(q => <Channel key={q.x} x={q.x - 0.9} w={q.w + 1.8} y={q.y} back={-18} front={FRONT + 3} sky={sky} />)}
    </>
  )
}

/** Grass and flowers along the strip, leaving the way itself clear. */
function Verge({ stage, look, round = false }: { stage: Stage; look: Look; round?: boolean }) {
  const small = useSmall()
  const made = useMemo(() => {
    const rand = seeded(12)
    const grass: Spot[] = [], flowers: Spot[] = [], fringe: Spot[] = [], pebbles: Spot[] = []
    for (const s of stage.solids) {
      if (s.kind !== 'land') continue
      if (!round) {
        if (!look.snow) for (let i = 0; i < s.w * (small ? 9 : 16); i++) fringe.push({ x: s.x + 0.08 + rand() * (s.w - 0.16), y: s.y - 0.02 - rand() * 0.05, z: FRONT + 0.01, s: 0.75 + rand() * 0.75, turn: (rand() - 0.5) * 0.7, c: natural(pick(look.grass, rand()), 0.45) })
        for (let i = 0; i < s.w * 1.5; i++) { const down = 0.5 + rand() ** 1.5 * 5; pebbles.push({ x: s.x + 0.3 + rand() * (s.w - 0.6), y: s.y - down, z: FRONT - 0.1, s: 0.08 + rand() ** 2 * 0.34, flat: 0.6 + rand() * 0.3, turn: rand() * 6, c: pick(['#8d8071', '#a39583', '#76695c', '#b3a48f'], rand()) }) }
      }
      for (let i = 0; i < s.w * (small ? 16 : 34) * (look.snow ? 0.16 : 1); i++) {
        const x = s.x + 0.05 + rand() * (s.w - 0.1)
        const r = rand()
        const z = r < 0.42 ? FRONT - 0.02 - rand() ** 2 * 0.75 : r < 0.5 ? BACK + rand() * 4 : -1.05 - rand() * 1.6
        if (Math.abs(z + 0.1) < 0.62 || (round && ((x - s.x - s.w / 2) / (s.w / 2)) ** 2 + ((z - MID) / DEEP) ** 2 > 0.93)) continue
        const spot = { x, y: s.y - 0.02, z, s: (z > 0 ? 0.6 : 0.95) * (0.7 + rand() * 0.6), turn: rand() * 6.28 }
        if (!look.snow && rand() < (stage.id === 'autumn' ? 0.03 : 0.09)) flowers.push({ ...spot, s: spot.s * 0.9, c: pick(['#ffffff', '#b78ae0', '#f48fb8', '#ffd76a', '#8fb4f0', '#ffffff'], rand()) })
        else grass.push({ ...spot, c: natural(pick(look.grass, rand()), 0.45) })
      }
    }
    const f = flower()
    const plain = (color: string) => lit(new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.85 }))
    return { grass, flowers, fringe, pebbles, hang: grassClump(small ? 12 : 18).rotateX(2.25), pebble: stone(77), grey: lit(new THREE.MeshStandardMaterial({ roughness: 0.95 })), clump: grassClump(small ? 14 : 22), f, blade: lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 })), petal: lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 })), stem: plain('#567d36'), heart: plain('#e8a91c') }
  }, [stage, look, small, round])
  useEffect(() => () => { [made.clump, made.hang, made.pebble, made.grey, made.f.petals, made.f.heart, made.f.stem, made.blade, made.petal, made.stem, made.heart].forEach(x => x.dispose()) }, [made])
  return (
    <>
      <Many geo={made.clump} mat={made.blade} spots={made.grass} />
      <Many geo={made.hang} mat={made.blade} spots={made.fringe} /><Many geo={made.pebble} mat={made.grey} spots={made.pebbles} />
      <Many geo={made.f.petals} mat={made.petal} spots={made.flowers} /><Many geo={made.f.stem} mat={made.stem} spots={made.flowers} /><Many geo={made.f.heart} mat={made.heart} spots={made.flowers} />
    </>
  )
}

/* ---------- things on the way ---------- */

/** A weathered boulder: broad faces, cracks and layers, moss on top. */
function boulder(seed: number) {
  const g = new THREE.SphereGeometry(1, 72, 48)
  const rand = seeded(seed)
  const cuts = Array.from({ length: 15 }, () => ({ n: new THREE.Vector3(rand() * 2 - 1, rand() * 1.7 - 0.7, rand() * 2 - 1).normalize(), d: 0.72 + rand() * 0.2 }))
  const { position: p, uv } = g.attributes
  const col = new Float32Array(p.count * 3)
  const [v, c, moss] = [new THREE.Vector3(), new THREE.Color(), new THREE.Color('#7f9a4c')]
  const k = rand() * 9
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const [x, y, z] = v
    let r = 1.02
    for (const q of cuts) { const a = v.dot(q.n); if (a > 0.05) { const flat = q.d / a; if (flat < r) r = lerp(r, flat, 0.86) } } // where a piece broke off
    const rough = Math.sin(x * 9 + k) * Math.sin(y * 11 - z * 7) * 0.5 + Math.sin(x * 21 - z * 17 + k) * Math.sin(y * 19) * 0.5
    v.multiplyScalar(r * (1 + rough * 0.028))
    p.setXYZ(i, v.x, v.y, v.z)
    c.setScalar(0.92 + rough * 0.16 - 0.3 * smoothstep(-y, 0.1, 0.9) + 0.07 * Math.sin(y * 26 + x * 3 + rough * 3))
    c.lerp(moss, smoothstep(y + rough * 0.4, 0.5, 0.85) * 0.75)
    c.toArray(col, i * 3)
    uv.setXY(i, (x + z * 0.7) * 0.8, (y + z * 0.4) * 0.8)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

function Things({ run, stage }: { run: Run; stage: Stage }) {
  const shelves = useRef<(THREE.Group | null)[]>([])
  const beasts = useRef<(THREE.Group | null)[]>([])
  const cherries = useRef<THREE.Group>(null)
  const bones = useRef<THREE.Group>(null)
  const cats = useMemo(() => stage.critters.map(() => { const b = newBody(); b.amp = 0.8; return b }), [stage])
  const made = useMemo(() => {
    const built = stage.id === 'city' || stage.id === 'castle'
    const rocks: Record<Stage['id'], string> = { forest: '#8d8378', river: '#8f8578', maredumilli: '#7a6352', autumn: '#8a7a6a', city: '#9a9488', snow: '#9aa6b4', fireflies: '#6f7580', sky: '#a89a88', carpet: '#d9b98c', castle: '#a79da4' }
    return { rock: [71, 72, 73].map(boulder), stone: new THREE.MeshStandardMaterial({ map: built ? null : groundTexture(), vertexColors: !built, color: rocks[stage.id], roughness: 0.95 }) }
  }, [stage])
  useEffect(() => () => { made.stone.map?.dispose(); made.stone.dispose(); made.rock.forEach(g => g.dispose()) }, [made])
  const list = stage.solids.filter(s => s.kind === 'shelf')
  useFrame(({ clock }, dt) => {
    list.forEach((s, i) => {
      const [p, g, k] = [run.at(s), shelves.current[i], run.soft.get(s)]
      if (!g) return
      // a branch about to break trembles, then drops; later it is back
      const shake = k && s.soft === 'crumbles' && k.rest && !k.gone ? Math.sin(clock.elapsedTime * 70) * 0.03 : 0
      g.position.set(p.x + shake, p.y, 0)
      g.rotation.z = shake * 0.5 - (k?.gone ?? 0) * 0.25
      g.visible = !k?.gone || k.gone < 1.4
    })
    bones.current?.children.forEach((b, i) => {
      const got = run.run.bones[i]
      b.scale.setScalar(got ? Math.max(0, b.scale.x - dt * 4) : 1.25)
      b.visible = b.scale.x > 0.01
      b.position.y = stage.bones[i].y + Math.sin(clock.elapsedTime * 1.8 + i) * 0.1 + (got ? (1.25 - b.scale.x) * 1.2 : 0)
      b.rotation.y = clock.elapsedTime * (got ? 12 : 1.6)
    })
    stage.critters.forEach((c, i) => {
      const g = beasts.current[i]
      if (!g) return
      if (run.run.dozing[i]) { // curled up, breathing slowly
        g.position.y += (c.y - g.position.y) * Math.min(1, dt * 9)
        const nap = 0.62 + Math.sin(clock.elapsedTime * 2) * 0.03
        g.scale.y += (nap * g.scale.x - g.scale.y) * Math.min(1, dt * 14)
        cats[i].sit += (1 - cats[i].sit) * Math.min(1, dt * 8)
        cats[i].amp = 0
        return
      }
      g.position.set(run.critterAt(c), run.critterUp(c), 0)
      const going = Math.cos(run.run.clock * 0.9 + c.x) > 0 ? 1 : -1
      g.rotation.y += ((going * Math.PI) / 2 - g.rotation.y) * Math.min(1, dt * 6)
      cats[i].phase += dt * 7
    })
    cherries.current?.children.forEach((c, i) => {
      const got = run.run.got[i]
      const k = c.scale.x
      c.scale.setScalar(got ? Math.max(0, k - dt * 6) : 1)
      if (got) c.position.x += (run.me.x - c.position.x) * Math.min(1, dt * 9) // it comes to me
      c.position.y = stage.cherries[i].y + Math.sin(clock.elapsedTime * 2.4 + i) * 0.06 + (got ? (run.me.y + 1 - stage.cherries[i].y) * (1 - k) : 0)
      c.rotation.y = clock.elapsedTime * 1.4 + i * 0.5
      c.visible = k > 0.01 && Math.abs(stage.cherries[i].x - run.me.x) < 18
    })
  })
  return (
    <>
      {list.map((s, i) => (
        <group key={i} ref={g => { shelves.current[i] = g }}><Shelf s={s} id={stage.id} run={run} /></group>
      ))}
      {stage.solids.filter(s => s.kind === 'block' && !stage.fly && !s.weak).map((s, i) => stage.id === 'castle' ? (
        <group key={i} position={[s.x + s.w / 2, s.y - s.h! / 2, -0.1]}>
          <mesh material={made.stone} castShadow receiveShadow><boxGeometry args={[s.w, s.h!, 1.5]} /></mesh>
          {[-1, 1].map(k => <mesh key={k} position={[0, k * (s.h! / 2 - 0.05), 0]} castShadow><boxGeometry args={[s.w + 0.14, 0.14, 1.64]} /><meshStandardMaterial color="#cfc6cc" roughness={0.9} /></mesh>)}
          <mesh position={[0, 0, 0.76]} rotation-z={Math.PI / 4}><planeGeometry args={[s.h! * 0.36, s.h! * 0.36]} /><meshStandardMaterial color="#5a6fae" roughness={0.6} /></mesh>
        </group>
      ) : stage.id === 'city' ? (
        <group key={i} position={[s.x + s.w / 2, s.y - s.h! / 2, -0.1]}>
          <mesh material={made.stone} castShadow receiveShadow><boxGeometry args={[s.w, s.h!, 1.5]} /></mesh>
          <mesh position={[0, 0, 0.76]}><circleGeometry args={[Math.min(s.h!, s.w) * 0.36, 24]} /><meshStandardMaterial color="#2a2a3e" /></mesh>
          {[0, 1, 2, 3].map(k => <mesh key={k} position={[0, 0, 0.775]} rotation-z={(k * Math.PI) / 4}><planeGeometry args={[Math.min(s.h!, s.w) * 0.68, 0.025]} /><meshStandardMaterial color="#a5a2bd" /></mesh>)}
        </group>
      ) : Array.from({ length: s.h! > 1.5 ? 2 : 1 }, (_, k) => { // a high one is two, one on the other
        const h = s.h! > 1.5 ? s.h! / 2 : s.h!
        return <mesh key={`${i} ${k}`} geometry={made.rock[(i + k) % 3]} material={made.stone} position={[s.x + s.w / 2, s.y - k * h - h * 0.55, -0.1 - k * 0.05]} rotation-y={k * 1.7} scale={[s.w * (0.6 + k * 0.08), h * 0.8, 0.85]} castShadow receiveShadow />
      }))}
      {stage.solids.filter(s => s.weak).map((s, i) => <Weak key={i} s={s} run={run} geo={made.rock[i % 3]} mat={made.stone} />)}
      {!stage.fly && <Foes run={run} id={stage.id} />}
      {run.boxes.map((s, i) => <Box key={i} at={s} i={i} run={run} />)}
      <Halfway stage={stage} run={run} />
      <Pole stage={stage} run={run} />
      {stage.springs.map((s, i) => <Breeze key={i} at={s} id={stage.id} />)}
      {!stage.fly && stage.critters.map((_, i) => (
        <group key={i} ref={g => { beasts.current[i] = g }} scale={BEASTS[stage.id]}>
          {stage.id === 'city' || stage.id === 'castle' ? <WalkingCat body={cats[i]} coat={i % 2 ? PALE_CAT : GINGER_CAT} seed={i} /> : stage.id === 'sky' ? <Turtle /> : stage.id === 'river' ? <Frog /> : stage.id === 'snow' ? <Bunny /> : stage.id === 'autumn' ? <Squirrel /> : <Hedgehog />}
        </group>
      ))}
      <group ref={bones}>{stage.bones.map((b, i) => <group key={i} position={[b.x, b.y, 0]}><Bone /><sprite scale={1.7} position={[0, 0, -0.2]}><spriteMaterial map={softDot()} color="#ffd76a" transparent opacity={0.45} depthWrite={false} fog={false} /></sprite></group>)}</group>
      <group ref={cherries}>{stage.cherries.map((c, i) => <group key={i} position={[c.x, c.y, 0]}><Cherries /></group>)}</group>
    </>
  )
}
/** A cracked rock: something red shines through. */
function Weak({ s, run, geo, mat }: { s: Solid; run: Run; geo: THREE.BufferGeometry; mat: THREE.Material }) {
  const g = useRef<THREE.Group>(null)
  const lines = useMemo(() => {
    const rand = seeded(Math.round(s.x)), pos: number[] = []
    for (let k = 0; k < 7; k++) {
      let [x, y, a] = [0, 0, (k / 7) * 6.28 + rand() * 0.5]
      for (let n = 0; n < 5; n++) { const [w, v] = [0.034 - n * 0.006, 0.034 - (n + 1) * 0.006]; const [nx, ny] = [x + Math.cos(a) * 0.17, y + Math.sin(a) * 0.17]; const [px, py] = [-Math.sin(a), Math.cos(a)]; pos.push(x - px * w, y - py * w, 0, nx - px * v, ny - py * v, 0, x + px * w, y + py * w, 0, x + px * w, y + py * w, 0, nx - px * v, ny - py * v, 0, nx + px * v, ny + py * v, 0); x = nx; y = ny; a += (rand() - 0.5) * 1.3 }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  }, [s])
  useEffect(() => () => lines.dispose(), [lines])
  useFrame(() => { if (g.current) g.current.visible = !run.run.broken.has(s) })
  const h = s.h!
  return (
    <group ref={g} position={[s.x + s.w / 2, s.y - h * 0.54, -0.1]}>
      <mesh geometry={geo} material={mat} scale={[s.w * 0.6, h * 0.66, 0.85]} castShadow receiveShadow />
      <mesh geometry={lines} position={[0, 0.02, 0.86]}><meshBasicMaterial color="#ff8a3a" side={THREE.DoubleSide} fog={false} /></mesh>
      <sprite position={[0, 0, 0.9]} scale={1.3}><spriteMaterial map={softDot()} color="#ff7a2a" transparent opacity={0.35} depthWrite={false} fog={false} /></sprite>
    </group>
  )
}
const BEASTS: Record<Stage['id'], number> = { forest: 2.7, river: 3.4, maredumilli: 2.7, autumn: 2.7, city: 1.7, snow: 2.7, fireflies: 2.7, sky: 2.7, carpet: 1, castle: 1.7 }
const STAR = (() => {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) { const [a, r] = [Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 0.15 : 0.32]; s.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3 }).translate(0, 0, -0.04)
})()
const PAW: [number, number, number, number][] = [[0, -0.06, 0.15, 0.85], [-0.2, 0.09, 0.066, 1.25], [-0.07, 0.2, 0.07, 1.25], [0.07, 0.2, 0.07, 1.25], [0.2, 0.09, 0.066, 1.25]]
const Token = ({ kind }: { kind: Solid['prize'] }) => kind === 'heart' ? <mesh geometry={HEART} material={RED} scale={1.5} />
  : kind === 'star' ? <mesh geometry={STAR} scale={1.3}><meshStandardMaterial color="#ffd76a" roughness={0.25} emissive="#ffb01f" emissiveIntensity={0.7} /></mesh>
  : kind === 'nose' ? <>{PAW.map(([x, y, r, tall], k) => <mesh key={k} position={[x * 1.5, y * 1.5, 0]} scale={[1.5, tall * 1.5, 0.7]}><sphereGeometry args={[r, 18, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.4} emissive="#ff9ad5" emissiveIntensity={0.35} /></mesh>)}</>
  : kind === 'bombs' ? <group scale={1.5}><BombShape /></group>
  : kind === 'guard' ? <mesh scale={0.4}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#9fdcff" roughness={0.08} clearcoat={1} transparent opacity={0.75} emissive="#5fb8ff" emissiveIntensity={0.5} /></mesh>
  : kind === 'wings' ? <>{[-1, 1].map(k => <group key={k} scale={[k, 1, 1]}>{[[0.24, 0.16, 0.26, 0.5], [0.19, -0.15, 0.18, -0.5]].map(([x, y, r, turn]) => <mesh key={y} position={[x, y, 0]} rotation-z={turn} scale={[1, 0.7, 0.18]}><sphereGeometry args={[r, 18, 12]} /><meshStandardMaterial color="#c99bff" roughness={0.3} emissive="#8a5fe0" emissiveIntensity={0.5} /></mesh>)}</group>)}</>
  : <>{[-0.28, 0, 0.28].map(x => <group key={x} position={[x, 0.1 - Math.abs(x) * 0.4, 0]}><Cherries /></group>)}</>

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
        <Token kind={at.prize} />
      </group>
      <group ref={box}>
        <mesh castShadow><boxGeometry args={[at.w - 0.04, at.h! - 0.04, 0.9]} /><meshStandardMaterial ref={shell} color={GOLD} roughness={0.5} emissive="#7a4a00" emissiveIntensity={0.25} /></mesh>
        {[-1, 1].flatMap(x => [-1, 1].map(y => <mesh key={`${x}${y}`} position={[x * 0.36, y * 0.36, 0.455]}><circleGeometry args={[0.04, 10]} /><meshStandardMaterial color="#9a5f3a" /></mesh>))}
        <group ref={paw} position={[0, -0.04, 0.46]}>
          {PAW.map(([x, y, r, tall], k) => <mesh key={k} position={[x, y, 0]} scale={[1, tall, 1]}><circleGeometry args={[r, 20]} /><meshBasicMaterial color="#fffaf0" fog={false} /></mesh>)}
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
/** Flags on the way: each goes up once you have passed. */
const Halfway = ({ stage, run }: { stage: Stage; run: Run }) => (
  <>{stage.flags.map((f, i) => <group key={i} position={[f.x, f.y, -0.95]}>
    <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 2.3, 10]} /><meshStandardMaterial color="#f4e8d4" /></mesh>
    <Flag up={() => (run.run.flag > i ? 1.95 : 0.65)} color={() => (run.run.flag > i ? '#d91f3c' : '#e8dfd2')} />
  </group>)}</>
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

function Pair({ run, id, outfit, ends, keys, live, onEvent, sparks }: { run: Run; id: Stage['id']; outfit: Outfit; ends: [string, string]; keys: MutableRefObject<Keys>; live: boolean; onEvent: (h: Happened) => void; sparks: Sparks }) {
  const me = useRef<THREE.Group>(null)
  const dog = useRef<THREE.Group>(null)
  const rug = useRef<THREE.Group>(null)
  const tilt = useRef(0)
  const wasY = useRef(0)
  const { fly } = run.stage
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
    const riding = !!fly && !run.run.grab && !run.run.done
    const dust = DUST[id]
    if (now.jumped) sparks.dust(m.x, m.y, dust, 5)
    if (now.landed) { bodies[0].bend = 0.75; sparks.dust(m.x, m.y, dust, 8) }
    if (now.bounced) sparks.shine(m.x, m.y + 0.4, ['#ffffff', '#f7a8c8'], 12, 3)
    if (now.flap) sparks.shine(m.x, m.y + 0.9, ['#ff9ad5', '#c99bff', '#8fc7ff'], 10, 2.4)
    if (now.picked) sparks.shine(m.x, m.y + 1.1, ['#fff3c4', '#ff7a90', '#ffd76a'], 7, 2.2)
    if (now.box || now.power) sparks.shine(m.x, m.y + 2.4, ['#ffd76a', '#ffffff', '#ffb01f'], 16, 3.6)
    if (now.bone) sparks.shine(m.x, m.y + 1.4, ['#ffd76a', '#ffffff', '#ffb01f', '#fff3c4'], 26, 4)
    if (now.guarded) sparks.shine(m.x, m.y + 1, ['#bfe9ff', '#ffffff', '#d9c4ff'], 24, 4)
    if (now.smashed && !now.blast) sparks.dust(m.x, m.y - 0.2, dust, 14)
    if (now.blast) sparks.boom(now.blast.x, now.blast.y)
    if (now.crack) sparks.dust(m.x, m.y, dust, 7)
    const deep = run.run.safe.y - (id === 'river' ? 0.5 : 1.8)
    if (WET.includes(id) && wasY.current > deep && m.y <= deep) sparks.shine(m.x, deep, ['#ffffff', '#cfeefa', '#8fd0ea'], 26, 4.4)
    wasY.current = m.y
    if (now.hopped) sparks.shine(m.x, m.y + 0.2, ['#ffffff', '#c9e6ff'], 8, 2)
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
    const ease = (k: 'amp' | 'run' | 'arms' | 'rise' | 'drop' | 'bend' | 'wind', to: number, fast = 12) => { mine[k] += (to - mine[k]) * (1 - Math.exp(-dt * fast)) }
    const air = !m.grounded && !riding && !run.run.grab
    const gliding = run.run.power?.kind === 'wings' && air && m.vy < -1 && m.vy > -4
    const steps = Math.floor(mine.phase / Math.PI)
    if (m.grounded) mine.phase += speed * 2.35 * dt
    if (m.grounded && speed > 3 && Math.floor(mine.phase / Math.PI) !== steps) sparks.dust(m.x - m.face * 0.2, m.y, dust, 2)
    ease('amp', riding || air ? 0 : run.run.grab ? 0.25 : clamp(speed / 2.2, 0, 1))
    ease('run', run.run.grab || (!riding && speed > 3) ? 1 : 0)
    ease('arms', riding ? 0.55 : gliding ? 0.9 : 0, 8)
    // up with one knee high, over the top, then legs and arms out for the ground
    ease('rise', air ? smoothstep(m.vy, -3, 5) : 0, air ? 16 : 22)
    ease('drop', air ? 1 - smoothstep(m.vy, -7, 1) : 0, air ? 10 : 20)
    ease('bend', riding ? 0.4 + clamp(-m.vy, 0, 4) * 0.05 : 0, riding ? 6 : 9)
    ease('wind', riding ? 0.55 : clamp(speed / 5.8, 0, 1) * 0.36 + mine.drop * 0.2, 5)
    if (run.run.power?.kind === 'star' && Math.random() < dt * 40) sparks.trail(m.x - m.face * 0.3, m.y, pick(['#ffd76a', '#ffffff', '#ff9ad5', '#8fc7ff'], Math.random()))
    if (riding && live && Math.random() < dt * 26) sparks.trail(m.x - 1.6, m.y - 0.7, pick(['#ffd76a', '#fff3c4'], Math.random()))
    mine.wave += ((greet && (m.grounded || !live) && s.hi > 0.4 && s.hi < 4 ? 1 : 0) - mine.wave) * (1 - Math.exp(-dt * 5))

    tilt.current += ((riding ? clamp(m.vy * 0.045, -0.22, 0.24) : 0) - tilt.current) * (1 - Math.exp(-dt * 6))
    if (me.current) {
      me.current.rotation.z = tilt.current * 0.6
      if (riding) me.current.position.set(m.x - 0.55, m.y + 0.16 - 0.55 * tilt.current, 0)
    }
    if (rug.current) {
      if (riding) rug.current.position.set(m.x, m.y + 0.12, -0.1)
      else rug.current.position.lerp(RUG.set(run.stage.end - 1.7, (landAt(run.stage, run.stage.end)?.y ?? 0) + 0.12, -0.5), 1 - Math.exp(-dt * 3))
      rug.current.rotation.z = tilt.current
    }
    if (riding && dog.current) { // Cherry sits in front, nose in the wind
      const s = d.current
      const greeting = !live
      s.x = m.x + 0.75; s.y = m.y + 0.16 + 0.75 * tilt.current; s.face = 1; s.idle = 0
      dog.current.position.set(s.x, s.y, -0.1)
      dog.current.rotation.z = tilt.current
      dog.current.rotation.y += ((greeting ? 0.45 : Math.PI / 2 - 0.3) - dog.current.rotation.y) * (1 - Math.exp(-dt * 8))
      his.sit += (1 - his.sit) * soft; his.amp *= 1 - soft; his.run *= 1 - soft; his.fly *= 1 - soft
      trail.current.length = 0
      return
    }
    if (dog.current) dog.current.rotation.z = 0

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
    let up = p.air
    // when I stop he does not wait in mid-air: he comes down, or to my side if there is nothing below
    s.still = m.grounded && speed < 0.3 ? s.still + dt : 0
    if (s.still > 0.12) {
      const under = run.stage.solids.map(q => ({ ...run.at(q), w: q.w })).filter(q => tx > q.x + 0.2 && tx < q.x + q.w - 0.2 && q.y <= ty + 0.1 && q.y > ty - 5).map(q => q.y)
      if (under.length) ty = Math.max(...under)
      else { tx = m.x - m.face * 0.55; ty = m.y }
      up = false
    }
    const was = s.x
    if (Math.abs(tx - s.x) > 5 || Math.abs(ty - s.y) > 5) { s.x = tx; s.y = ty }
    s.x += (tx - s.x) * (1 - Math.exp(-dt * 22))
    // on his feet he stands on the land, in the air he follows my curve
    const floor = !up ? landAt(run.stage, s.x)?.y : undefined
    s.y += ((floor !== undefined && Math.abs(floor - ty) < 0.4 ? floor : ty) - s.y) * (1 - Math.exp(-dt * (s.still > 0.12 ? 9 : 24)))
    const v = (s.x - was) / Math.max(dt, 1e-3)
    if (Math.abs(v) > 1) s.face = Math.sign(v)
    s.idle = Math.abs(v) < 0.2 && !up ? s.idle + dt : 0
    if (dog.current) {
      dog.current.position.set(s.x, s.y, -0.42)
      const to = greet && s.idle > 0.3 ? 0.3 : s.face * (Math.PI / 2 - 0.25)
      dog.current.rotation.y += (to - dog.current.rotation.y) * (1 - Math.exp(-dt * 10))
    }
    his.amp += (clamp(Math.abs(v) / 1.5, 0, 1) * (up ? 0.2 : 1) - his.amp) * soft
    his.run += ((Math.abs(v) > 3 ? 1 : 0) - his.run) * soft
    his.fly += ((up ? 0.75 : 0) - his.fly) * soft
    his.phase += Math.min(Math.abs(v) * 4.2, 15) * dt
    his.sit += ((s.idle > 1.2 ? 1 : 0) - his.sit) * (1 - Math.exp(-dt * 4))
  })
  return (
    <>
      <group ref={me} scale={3.05} rotation-order="ZYX"><Me key={outfit.cut} body={bodies[0]} outfit={outfit} ends={ends} /><group position={[0, 0.4, -0.036]} scale={0.6}><Wings run={run} /></group></group>
      <group ref={dog} scale={1.85} rotation-order="ZYX"><Dog body={bodies[1]} /></group>
      {fly && <group ref={rug} position={[0, -0.04, -0.1]}><Carpet speed={() => run.me.vx} /></group>}
      <Shine run={run} />
    </>
  )
}
const WET: Stage['id'][] = ['forest', 'river', 'maredumilli', 'autumn', 'fireflies']
const RUG = new THREE.Vector3()
const DUST: Record<Stage['id'], string> = { river: '#d8c09a', autumn: '#d9a95c', snow: '#ffffff', fireflies: '#8f98a8', castle: '#d3c8d0', forest: '#d8c09a', maredumilli: '#c9c4bb', city: '#d9c9b4', sky: '#dcd2bd', carpet: '#e9cba2' }
function Shine({ run }: { run: Run }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => { g.current?.position.set(run.me.x, run.me.y, 0) })
  return <group ref={g}><Glow run={run} /></group>
}

/* ---------- light, sky and camera ---------- */

function Air({ stage, look }: { stage: Stage; look: Look }) {
  const g = useRef<THREE.Group>(null)
  const made = useMemo(() => ({
    moon: (() => {
      const c = document.createElement('canvas')
      c.width = c.height = 256
      const x = c.getContext('2d')!
      const r = seeded(4)
      x.fillStyle = '#fff3d4'; x.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 26; i++) { const [a, b, q] = [r() * 256, r() * 256, 10 + r() * 38]; const g = x.createRadialGradient(a, b, 0, a, b, q); g.addColorStop(0, 'rgba(196,172,140,0.34)'); g.addColorStop(1, 'rgba(196,172,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256) }
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      return t
    })(),
    clouds: [3, 14, 27].map(s => new THREE.MeshBasicMaterial({ map: cloudTexture(s), transparent: true, depthWrite: false, fog: false, opacity: look.night > 0.5 ? 0.3 : 0.9, color: look.night > 0.5 ? '#a892d8' : stage.id === 'sky' ? '#fff0ea' : '#ffffff' })),
    stars: (() => {
      const rand = seeded(3)
      return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 260 }, () => [(rand() - 0.5) * 190, rand() * 62 - 6, -100]).flat(), 3))
    })(),
  }), [look, stage])
  useEffect(() => () => { made.clouds.forEach(m => { m.map?.dispose(); m.dispose() }); made.stars.dispose(); made.moon.dispose() }, [made])
  useFrame(({ camera, clock }) => {
    g.current?.position.set(camera.position.x * 0.94, camera.position.y - 3, 0)
    g.current?.children.forEach((c, i) => { if (c.userData.cloud) c.position.x = ((((i * 31 + clock.elapsedTime * 0.35) % 170) + 170) % 170) - 85 })
  })
  return (
    <group ref={g}>
      {[[16, 30], [25, 40], [9, 22], [31, 44], [20, 26]].map(([y, w], i) => (
        <mesh key={i} userData={{ cloud: true }} position={[0, y, -92 + (y < 0 ? 24 : 0)]} scale={[i % 2 ? -w : w, w / 2.1, 1]} material={made.clouds[i % 3]} renderOrder={-2}><planeGeometry /></mesh>
      ))}
      {look.night > 0.5 && <points geometry={made.stars} renderOrder={-4}><pointsMaterial color="#ffffff" size={2.2} sizeAttenuation={false} transparent opacity={0.9} fog={false} depthWrite={false} /></points>}
      {look.night > 0.5 && ((x, y, r) => ( // the moon
        <group position={[x, y, -98]}>
          <mesh renderOrder={-4} scale={r * 7}><planeGeometry /><meshBasicMaterial map={softDot()} color="#ffe2b0" transparent opacity={0.28} depthWrite={false} fog={false} /></mesh>
          <mesh renderOrder={-3}><circleGeometry args={[r, 64]} /><meshBasicMaterial map={made.moon} fog={false} /></mesh>
        </group>
      ))(...((stage.fly ? [15, 15, 8.5] : [24, 21, 3.8]) as [number, number, number]))}
    </group>
  )
}

function Rig({ run, stage, look, dressing }: { run: Run; stage: Stage; look: Look; dressing: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  const small = useSmall()
  const { camera, scene, size } = useThree()
  const at = useRef<{ x: number; y: number; ahead: number; close: number } | null>(null)
  useEffect(() => { scene.fog = new THREE.Fog(look.haze ?? look.low, ...look.fog); return () => { scene.fog = null } }, [scene, look])
  useEffect(() => { at.current = null }, [stage])
  useEffect(() => { const c = camera as THREE.PerspectiveCamera; c.fov = FOV; c.near = 0.1; c.far = 240; c.updateProjectionMatrix() }, [camera]) // the map has its own
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05)
    const m = run.me
    const c = (at.current ??= { x: m.x, y: m.y, ahead: 0, close: dressing ? 1 : 0 })
    const tall = size.height > size.width
    c.close += ((dressing ? 1 : 0) - c.close) * (1 - Math.exp(-dt * 3.5))
    const fly = stage.fly && !run.run.done && !run.run.grab
    c.ahead += ((fly && !dressing ? (tall ? 1.7 : 4.4) : m.face * (tall ? 1.6 : 2.4) * Math.min(1, Math.abs(m.vx) / 4)) - c.ahead) * (1 - Math.exp(-dt * 1.6))
    c.x += (m.x - c.x) * (1 - Math.exp(-dt * 9))
    const y = fly && !dressing ? lerp(m.y, 4.2, 0.55) : Math.max(m.y, run.run.safe.y - 2) // it does not follow me into the depths
    c.y += (y - c.y) * (1 - Math.exp(-dt * (fly ? 3 : m.grounded ? 5 : y < c.y - 1 ? 8 : 1.6)))
    const k = c.close * c.close * (3 - 2 * c.close)
    // while dressing, I stand beside (on a phone above) the wardrobe
    const far = lerp(tall ? (stage.fly ? 17.5 : 14.5) : stage.fly ? 14.5 : 12.4, tall ? 6.9 : 5, k)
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

const FOV = 38
const AIR: Partial<Record<Stage['id'], { colors: string[]; kind: 'leaf' | 'flake' }>> = {
  autumn: { colors: ['#e0892f', '#c9552b', '#e8b23c', '#a8442e'], kind: 'leaf' }, snow: { colors: ['#ffffff'], kind: 'flake' }, castle: { colors: ['#f7c3d6', '#ffffff', '#d9b8f0'], kind: 'leaf' },
}

export default function Scene({ run, stage, outfit, ends, keys, live, dressing, map, onEvent }: { map: MapState | null; run: Run; stage: Stage; outfit: Outfit; ends: [string, string]; keys: MutableRefObject<Keys>; live: boolean; dressing: boolean; onEvent: (h: Happened) => void }) {
  const look = LOOKS[stage.id]
  const sky = useMemo<Sky>(() => ({ top: new THREE.Color(look.top), low: new THREE.Color(look.low), night: look.night }), [look])
  const small = window.innerWidth < 768 || window.innerHeight < 480
  const [sparks] = useState(createSparks)
  const [night] = useState(() => ({ current: 0 }))
  const homes = useMemo(() => { // of the butterflies: over the grass behind the way
    const rand = seeded(19)
    return Array.from({ length: Math.floor(stage.end / 3.4) }, (_, i): [number, number, number] => [i * 3.4 + rand() * 3, 0.8 + rand() * 1.3, -1.2 - rand() * 1.2])
      .flatMap(([x, y, z]): [number, number, number][] => { const land = landAt(stage, x); return land ? [[x, land.y + y, z]] : [] })
  }, [stage])
  const flies = useMemo(() => {
    const rand = seeded(44)
    return Array.from({ length: small ? 220 : 520 }, (): [number, number, number] => { const x = -12 + rand() * (stage.end + 30); return [x, (landAt(stage, x)?.y ?? landAt(stage, x + 3)?.y ?? 0) + 0.3 + rand() ** 1.6 * 4.6, 1.2 - rand() ** 1.5 * 13] })
  }, [stage, small])
  return (
    <Canvas flat shadows={!small} dpr={[1, small ? 1.5 : 1.75]} camera={{ fov: FOV, near: 0.1, far: 240 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
      {map ? <MapWorld key="map" {...map} outfit={outfit} ends={ends} /> : <>
      <Rig run={run} stage={stage} look={look} dressing={dressing} />
      <Air key={`air-${stage.id}`} stage={stage} look={look} />
      <group key={stage.id}>
        {stage.id === 'city' ? <Rooftops stage={stage} sky={sky} />
          : stage.id === 'carpet' ? <Arabia stage={stage} sky={sky} run={run} />
          : stage.id === 'sky' ? <><Islands stage={stage} look={look} /><Verge stage={stage} look={look} round /></>
          : stage.id === 'castle' ? <Walls stage={stage} look={look} sky={sky} />
          : <><Ground stage={stage} look={look} /><Country stage={stage} look={look} sky={sky} /><Verge stage={stage} look={look} />{stage.id !== 'river' && <Ridges hills={stage.id === 'maredumilli'} />}{stage.id === 'maredumilli' && <Mist sky={sky} />}</>}
        {stage.id === 'river' && <><Water stage={stage} sky={sky} /><Palms stage={stage} sky={sky} /></>}
        {stage.id === 'snow' && <Ice stage={stage} />}
        {AIR[stage.id] && <Blown run={run} count={small ? 90 : 190} {...AIR[stage.id]!} />}
        {stage.id === 'fireflies' && <Fireflies spots={flies} />}
        {(stage.id === 'forest' || stage.id === 'river' || stage.id === 'maredumilli' || stage.id === 'sky') && <Butterflies homes={homes} night={night} />}
        <group visible={!dressing}><Things run={run} stage={stage} /></group>
        <Finish stage={stage} />
      </group>
      <Pair run={run} id={stage.id} outfit={outfit} ends={ends} keys={keys} live={live} onEvent={onEvent} sparks={sparks} />
      <SparkCloud sparks={sparks} />
      </>}
    </Canvas>
  )
}
