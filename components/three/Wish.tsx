'use client'

// Point at a decoration (or tap it) and it wishes you well. The canvas sits behind the
// page and takes no clicks, so this follows the pointer on the window and looks for
// decorations under it.

import { useEffect, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

type Spot = { group: THREE.Group; box: THREE.Box3 | null; lift: number }
const spots = new Set<Spot>()
const pointer = { x: 0, y: 0, on: false, until: Infinity }

/** Wrap a decoration to make it greet. */
export function Wished({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useEffect(() => {
    const spot: Spot = { group: g.current!, box: null, lift: 0 }
    spots.add(spot)
    return () => { spots.delete(spot) }
  }, [])
  return <group ref={g}>{children}</group>
}

/** Its size, leaving out smoke, glows and lights. */
function solid(root: THREE.Object3D) {
  const box = new THREE.Box3()
  const part = new THREE.Box3()
  root.updateWorldMatrix(true, true)
  root.traverse(o => {
    const m = o as THREE.Mesh
    if (!m.isMesh || (!Array.isArray(m.material) && m.material.transparent)) return
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    box.union(part.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld))
  })
  return box
}

function shown(o: THREE.Object3D | null): boolean {
  return !o || (o.visible && shown(o.parent))
}

/** Watches the pointer; `bubble` is the label to move about. */
export function WishFinder({ bubble }: { bubble: { current: HTMLDivElement | null } }) {
  const ray = useRef(new THREE.Raycaster())
  const v = useRef(new THREE.Vector3())
  const found = useRef<Spot | null>(null)

  useEffect(() => {
    const place = (e: PointerEvent | MouseEvent) => {
      pointer.x = e.clientX
      pointer.y = e.clientY
      // cards, menu and buttons are in front of the land
      pointer.on = !(e.target instanceof Element && e.target.closest('.intro-words, .stop-card:not([data-away]), header, nav, a, button'))
    }
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { place(e); pointer.until = Infinity } }
    const tap = (e: MouseEvent) => { if ((e as PointerEvent).pointerType !== 'mouse') { place(e); pointer.until = performance.now() + 3000 } }
    const leave = () => { pointer.on = false }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('click', tap)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('click', tap)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])

  useFrame(({ camera, size }, dt) => {
    const el = bubble.current
    if (!el) return
    let best: Spot | null = null
    let near = 32
    if (pointer.on && performance.now() < pointer.until) {
      ray.current.setFromCamera(new THREE.Vector2((pointer.x / size.width) * 2 - 1, 1 - (pointer.y / size.height) * 2), camera)
      const { origin, direction } = ray.current.ray
      for (const s of spots) {
        if (!shown(s.group)) continue
        s.box ??= solid(s.group)
        const c = s.box.getCenter(new THREE.Vector3())
        const half = s.box.getSize(new THREE.Vector3()).multiplyScalar(0.56).addScalar(0.12)
        // a rounded box: an ellipsoid filling most of it, so the empty corners do not answer
        const o = origin.clone().sub(c).divide(half)
        const d = direction.clone().divide(half)
        const t = -o.dot(d) / d.lengthSq()
        const away = c.distanceTo(origin)
        if (t > 0 && o.addScaledVector(d, t).length() < 1 && away < near) { best = s; near = away }
      }
    }
    // a small nod from the one being pointed at
    for (const s of spots) {
      s.lift += ((s === best ? 1 : 0) - s.lift) * (1 - Math.exp(-Math.min(dt, 0.1) * 10))
      s.group.scale.setScalar(1 + s.lift * 0.05)
    }
    if (best) {
      found.current = best
      const top = best.box!.getCenter(v.current)
      top.y = best.box!.max.y
      top.project(camera)
      const half = el.offsetWidth / 2 + 12
      const x = Math.min(Math.max((top.x * 0.5 + 0.5) * size.width, half), size.width - half)
      const y = Math.max((0.5 - top.y * 0.5) * size.height - 14, 76 + el.offsetHeight)
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
    }
    el.dataset.on = best ? '1' : ''
  })
  return null
}
