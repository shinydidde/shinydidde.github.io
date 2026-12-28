'use client'

import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { evenLight } from '../three/flora'
import type { Layout } from './stages'

export const { lerp, clamp, smoothstep } = THREE.MathUtils
export const FRONT = 1.7 // the strip we run on, from here back to BACK
export const BACK = -2.6

/* ---------- many of one thing ---------- */

export type Spot = { x: number; y: number; z: number; s: number; turn?: number; c?: string; flat?: number }
export function Many({ geo, mat, spots, shadow = false }: { geo: THREE.BufferGeometry; mat: THREE.Material; spots: Spot[]; shadow?: boolean }) {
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
export const lit = (m: THREE.MeshStandardMaterial) => { m.onBeforeCompile = evenLight; return m }
export const pick = <T,>(list: T[], r: number) => list[Math.floor(r * list.length) % list.length]

/** How high the land is at x, and whether there is any. */
export const landAt = (stage: Layout, x: number) => stage.solids.find(s => s.kind === 'land' && x >= s.x && x <= s.x + s.w)
export const useSmall = () => useThree(s => s.size.width) < 768
