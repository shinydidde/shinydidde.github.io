'use client'

// Low-poly people, pets, wildlife and props, all built from primitives.
// Every model stands on y = 0 and faces +z. Sizes are arbitrary; scenes scale them.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DecoratedFir } from './DecoratedFir'


export function seeded(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const matCache = new Map<string, THREE.MeshStandardMaterial>()
export function mat(color: string, emissive = 0) {
  const key = `${color}-${emissive}`
  let m = matCache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: 0.85,
      emissive: emissive ? new THREE.Color(color) : undefined,
      emissiveIntensity: emissive,
    })
    matCache.set(key, m)
  }
  return m
}

export function Mushroom() {
  return (
    <group scale={0.8}>
      <mesh material={mat('#fff7ed')} position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.02, 0.025, 0.08, 6]} />
      </mesh>
      <mesh material={mat('#ff3d6e')} position={[0, 0.08, 0]}>
        <sphereGeometry args={[0.06, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={mat('#ffffff')} position={[0.025, 0.125, 0.02]}>
        <sphereGeometry args={[0.012, 6, 6]} />
      </mesh>
    </group>
  )
}

export function Rock() {
  return (
    <mesh material={mat('#a8a2c4')} position={[0, 0.02, 0]} scale={[1, 0.6, 0.8]}>
      <dodecahedronGeometry args={[0.06, 0]} />
    </mesh>
  )
}

/* ---------- wildlife ---------- */

/* ---------- my pets ---------- */


/** Red collar with a round black name tag reading "CHERRY". */
export function Collar() {
  const tagTexture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#111111'
    ctx.beginPath()
    ctx.arc(128, 128, 124, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#d4d4d8'
    ctx.lineWidth = 10
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 54px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('CHERRY', 128, 120)
    ctx.fillStyle = '#ef4444'
    ctx.font = '40px system-ui, sans-serif'
    ctx.fillText('♥', 128, 180)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => tagTexture.dispose(), [tagTexture])

  return (
    // sits around the neck, tilted to follow it from chest to head
    <group rotation={[-0.93, 0, 0]} scale={1.06}>
      <mesh material={mat('#e11d48')}>
        <torusGeometry args={[0.058, 0.013, 6, 16]} />
      </mesh>
      {/* tag hangs from the front of the collar */}
      <group position={[0, -0.062, 0.012]} rotation={[0.93, 0, 0]}>
        <mesh material={mat('#c0c0c8')} position={[0, 0.012, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.006, 0.002, 4, 8]} />
        </mesh>
        <mesh position={[0, -0.012, 0.006]}>
          <circleGeometry args={[0.024, 20]} />
          <meshStandardMaterial map={tagTexture} roughness={0.4} metalness={0.3} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

/* ---------- me ---------- */

const smoothCache = new Map<string, THREE.MeshStandardMaterial>()
/** Non-faceted material for faces and hair, which look harsh flat-shaded. */
export function smooth(color: string, roughness = 0.6) {
  const key = `${color}-${roughness}`
  let m = smoothCache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness })
    smoothCache.set(key, m)
  }
  return m
}

/* ---------- Christmas ---------- */

const LIGHT_COLORS = ['#ff3d6e', '#ffd23f', '#22d3ee', '#b8f53a']

/** Christmas tree with twinkling string lights, ornaments, a glowing star and presents. */
export function ChristmasTree() {
  // one material per bulb colour so they can twinkle in turn
  const bulbs = useMemo(
    () => LIGHT_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 })),
    []
  )
  useEffect(() => () => bulbs.forEach(b => b.dispose()), [bulbs])
  const star = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    bulbs.forEach((b, i) => {
      b.emissiveIntensity = 0.8 + Math.max(0, Math.sin(t * 3 - i * 1.6)) * 3
    })
    if (star.current) {
      star.current.rotation.y = t * 0.8
      star.current.scale.setScalar(1 + Math.sin(t * 4) * 0.08)
    }
  })

  // tree envelope: radius shrinks from 0.2 at y=0.1 to 0 at y=0.58
  const radiusAt = (y: number) => Math.max(0, 0.2 * (1 - (y - 0.1) / 0.48))
  // two strands of lights spiralling up in opposite directions
  const lights = useMemo(
    () =>
      [1, -1].flatMap((dir, strand) =>
        Array.from({ length: 60 }, (_, i) => {
          const t = i / 60
          const y = 0.11 + t * 0.44
          const a = dir * t * Math.PI * 9 + strand * 1.3
          const r = radiusAt(y) + 0.007
          return { p: [Math.cos(a) * r, y, Math.sin(a) * r] as [number, number, number], c: (i + strand) % LIGHT_COLORS.length }
        })
      ),
    []
  )
  const ornaments = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const y = 0.13 + (((i * 37) % 100) / 100) * 0.36
        const a = i * 2.39996
        const r = radiusAt(y) + 0.002
        return {
          p: [Math.cos(a) * r, y - 0.012, Math.sin(a) * r] as [number, number, number],
          color: ['#e11d48', '#fbbf24', '#e5e7eb', '#a855f7', '#22d3ee'][i % 5],
          size: 0.012 + (i % 3) * 0.003,
        }
      }),
    []
  )
  // gold and silver tinsel garlands
  const tinsel = useMemo(
    () =>
      [0, Math.PI].map(offset => {
        const pts = Array.from({ length: 80 }, (_, i) => {
          const t = i / 79
          const y = 0.12 + t * 0.4
          const a = t * Math.PI * 5 + offset
          const r = radiusAt(y) + 0.004
          return new THREE.Vector3(Math.cos(a) * r, y - Math.sin(t * Math.PI * 10) * 0.006, Math.sin(a) * r)
        })
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.0035, 5, false)
      }),
    []
  )
  useEffect(() => () => tinsel.forEach(g => g.dispose()), [tinsel])

  return (
    <group>
      <mesh material={mat('#6b3f22')} position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.025, 0.032, 0.1, 6]} />
      </mesh>
      <DecoratedFir />
      {tinsel.map((g, i) => (
        <mesh key={`t${i}`} geometry={g}>
          <meshStandardMaterial
            color={i ? '#e5e7eb' : '#fbbf24'}
            emissive={i ? '#cbd5e1' : '#f59e0b'}
            emissiveIntensity={0.5}
            metalness={0.9}
            roughness={0.25}
          />
        </mesh>
      ))}
      {ornaments.map((o, i) => (
        <mesh key={`o${i}`} position={o.p}>
          <sphereGeometry args={[o.size, 10, 8]} />
          <meshStandardMaterial color={o.color} metalness={0.7} roughness={0.2} emissive={o.color} emissiveIntensity={0.3} />
        </mesh>
      ))}
      {lights.map((l, i) => (
        <mesh key={`l${i}`} material={bulbs[l.c]} position={l.p}>
          <sphereGeometry args={[0.0075, 6, 6]} />
        </mesh>
      ))}
      {/* star */}
      <group ref={star} position={[0, 0.655, 0]}>
        <mesh geometry={starShape()}><meshStandardMaterial color="#ffcf4a" emissive="#d98a00" emissiveIntensity={0.75} roughness={0.35} metalness={0.3} /></mesh>
        <pointLight color="#ffcf6b" intensity={2.2} distance={1.1} />
      </group>
      {/* presents */}
      {[
        [0.13, 0.08, '#e11d48', '#fde047'],
        [-0.12, 0.1, '#3b82f6', '#ffffff'],
        [0.02, -0.15, '#22c55e', '#ef4444'],
      ].map(([x, z, box, ribbon], i) => (
        <group key={`g${i}`} position={[x as number, 0.025, z as number]} rotation={[0, i * 0.7, 0]}>
          <mesh material={mat(box as string)}>
            <boxGeometry args={[0.05, 0.05, 0.05]} />
          </mesh>
          <mesh material={mat(ribbon as string)}>
            <boxGeometry args={[0.053, 0.052, 0.012]} />
          </mesh>
          <mesh material={mat(ribbon as string)}>
            <boxGeometry args={[0.012, 0.052, 0.053]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

let starGeo: THREE.BufferGeometry | null = null
/** A five-pointed star, folded like the paper ones: raised in the middle, sharp at the edge. */
function starShape() {
  if (starGeo) return starGeo
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 ? 0.021 : 0.05
    return [Math.cos(a) * r, Math.sin(a) * r, 0]
  })
  const p = rim.flatMap((v, i) => {
    const w = rim[(i + 1) % 10]
    return [...v, ...w, 0, 0, 0.016, ...w, ...v, 0, 0, -0.016]
  })
  starGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  starGeo.computeVertexNormals()
  return starGeo
}

let softDotTex: THREE.Texture | null = null
/** Round, soft-edged sprite for snowflakes and firework sparks. */
export function softDot() {
  if (softDotTex) return softDotTex
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.8)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  softDotTex = new THREE.CanvasTexture(c)
  return softDotTex
}
