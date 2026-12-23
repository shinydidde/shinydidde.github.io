'use client'

// Low-poly people, pets, wildlife and props, all built from primitives.
// Every model stands on y = 0 and faces +z. Sizes are arbitrary; scenes scale them.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Outfit, Pattern } from './wardrobe'
import * as THREE from 'three'

const UP = new THREE.Vector3(0, 1, 0)

/** Shared walking gait: `phase` advances with distance walked, `amp` is 0 (standing) to 1. */
export const gait = { phase: 0, amp: 0 }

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

export function Pine({ color = '#0f9d8a' }: { color?: string }) {
  return (
    <group>
      <mesh material={mat('#7c4a2d')} position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 0.12, 6]} />
      </mesh>
      {[0, 1, 2].map(i => (
        <mesh key={i} material={mat(color)} position={[0, 0.16 + i * 0.09, 0]}>
          <coneGeometry args={[0.13 - i * 0.03, 0.16, 7]} />
        </mesh>
      ))}
    </group>
  )
}

export function RoundTree({ color }: { color: string }) {
  return (
    <group>
      <mesh material={mat('#7c4a2d')} position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 0.18, 6]} />
      </mesh>
      <mesh material={mat(color)} position={[0, 0.25, 0]}>
        <icosahedronGeometry args={[0.13, 0]} />
      </mesh>
      <mesh material={mat(color)} position={[0.07, 0.2, 0.03]}>
        <icosahedronGeometry args={[0.08, 0]} />
      </mesh>
    </group>
  )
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

export function Flower({ color }: { color: string }) {
  return (
    <group>
      <mesh material={mat('#16a34a')} position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 0.06, 4]} />
      </mesh>
      <mesh material={mat(color, 0.3)} position={[0, 0.065, 0]}>
        <dodecahedronGeometry args={[0.022, 0]} />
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

export function Eyes({ x, y, z, r = 0.01, color = '#1e1b2e' }: { x: number; y: number; z: number; r?: number; color?: string }) {
  return (
    <>
      {[-1, 1].map(s => (
        <mesh key={s} material={mat(color)} position={[s * x, y, z]}>
          <sphereGeometry args={[r, 6, 6]} />
        </mesh>
      ))}
    </>
  )
}

export function Fox() {
  const tail = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (tail.current) tail.current.rotation.y = Math.sin(t * 3) * 0.5
    if (head.current) head.current.rotation.y = Math.sin(t * 0.7) * 0.4
  })
  const orange = mat('#ff7a1a')
  const white = mat('#fff7ed')
  const dark = mat('#2b1a12')
  return (
    <group>
      {[[-0.05, 0.09], [0.05, 0.09], [-0.05, -0.09], [0.05, -0.09]].map(([x, z], i) => (
        <mesh key={i} material={dark} position={[x, 0.06, z]}>
          <cylinderGeometry args={[0.022, 0.018, 0.12, 5]} />
        </mesh>
      ))}
      <mesh material={orange} position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.08, 0.16, 3, 7]} />
      </mesh>
      <mesh material={white} position={[0, 0.16, 0.13]}>
        <icosahedronGeometry args={[0.06, 0]} />
      </mesh>
      <group ref={head} position={[0, 0.28, 0.15]}>
        <mesh material={orange}>
          <icosahedronGeometry args={[0.08, 0]} />
        </mesh>
        <mesh material={white} position={[0, -0.02, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.045, 0.11, 6]} />
        </mesh>
        <mesh material={dark} position={[0, -0.02, 0.14]}>
          <sphereGeometry args={[0.015, 6, 6]} />
        </mesh>
        {[-1, 1].map(s => (
          <mesh key={s} material={orange} position={[s * 0.045, 0.08, -0.01]} rotation={[0, 0, -s * 0.2]}>
            <coneGeometry args={[0.03, 0.08, 4]} />
          </mesh>
        ))}
        <Eyes x={0.035} y={0.02} z={0.065} r={0.011} />
      </group>
      <group ref={tail} position={[0, 0.2, -0.16]}>
        <group rotation={[-1.0, 0, 0]}>
          <mesh material={orange} position={[0, 0.1, 0]}>
            <capsuleGeometry args={[0.05, 0.14, 3, 7]} />
          </mesh>
          <mesh material={white} position={[0, 0.2, 0]}>
            <icosahedronGeometry args={[0.04, 0]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/** Deer that lowers its head to graze now and then. */
export function Deer() {
  const neck = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const graze = Math.max(0, Math.sin(clock.elapsedTime * 0.5)) // 0..1
    if (neck.current) neck.current.rotation.x = 0.2 + graze * 1.1
  })
  const fur = mat('#b5713d')
  const light = mat('#f3e3c9')
  const antler = mat('#e9d8b4')
  return (
    <group>
      {[[-0.04, 0.09], [0.04, 0.09], [-0.04, -0.09], [0.04, -0.09]].map(([x, z], i) => (
        <mesh key={i} material={fur} position={[x, 0.09, z]}>
          <cylinderGeometry args={[0.014, 0.011, 0.18, 5]} />
        </mesh>
      ))}
      <mesh material={fur} position={[0, 0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.065, 0.16, 3, 7]} />
      </mesh>
      <mesh material={light} position={[0, 0.24, -0.15]}>
        <icosahedronGeometry args={[0.025, 0]} />
      </mesh>
      {[[0.03, 0.26, 0.02], [-0.035, 0.25, -0.05], [0.02, 0.27, -0.08]].map((p, i) => (
        <mesh key={i} material={light} position={p as [number, number, number]}>
          <sphereGeometry args={[0.009, 5, 5]} />
        </mesh>
      ))}
      <group ref={neck} position={[0, 0.24, 0.1]}>
        <mesh material={fur} position={[0, 0.07, 0.02]} rotation={[0.35, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.04, 0.14, 6]} />
        </mesh>
        <group position={[0, 0.15, 0.05]}>
          <mesh material={fur} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.045, 0.12, 6]} />
          </mesh>
          <mesh material={mat('#2b1a12')} position={[0, 0, 0.065]}>
            <sphereGeometry args={[0.012, 5, 5]} />
          </mesh>
          <Eyes x={0.03} y={0.015} z={0.0} r={0.009} />
          {[-1, 1].map(s => (
            <group key={s} position={[s * 0.025, 0.03, -0.03]} rotation={[0, 0, -s * 0.4]}>
              <mesh material={antler} position={[0, 0.05, 0]}>
                <cylinderGeometry args={[0.006, 0.008, 0.1, 4]} />
              </mesh>
              <mesh material={antler} position={[s * 0.02, 0.07, 0]} rotation={[0, 0, -s * 0.8]}>
                <cylinderGeometry args={[0.005, 0.006, 0.05, 4]} />
              </mesh>
            </group>
          ))}
          {[-1, 1].map(s => (
            <mesh key={`e${s}`} material={fur} position={[s * 0.05, 0.02, -0.03]} rotation={[0, 0, -s * 1.1]}>
              <coneGeometry args={[0.016, 0.05, 4]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}

/** Elephant flapping its ears and swinging its trunk. */
export function Elephant() {
  const trunk = useRef<THREE.Group>(null)
  const ears = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (trunk.current) trunk.current.rotation.x = 0.2 + Math.sin(t * 1.4) * 0.35
    ears.current.forEach((e, i) => {
      if (e) e.rotation.y = (i ? -1 : 1) * (0.3 + Math.sin(t * 2.2) * 0.25)
    })
  })
  const grey = mat('#9ca3c4')
  const dark = mat('#7c83a3')
  return (
    <group>
      {[[-0.06, 0.08], [0.06, 0.08], [-0.06, -0.08], [0.06, -0.08]].map(([x, z], i) => (
        <mesh key={i} material={grey} position={[x, 0.07, z]}>
          <cylinderGeometry args={[0.035, 0.038, 0.14, 7]} />
        </mesh>
      ))}
      <mesh material={grey} position={[0, 0.2, 0]} scale={[1, 0.9, 1.25]}>
        <icosahedronGeometry args={[0.12, 1]} />
      </mesh>
      <group position={[0, 0.25, 0.15]}>
        <mesh material={grey}>
          <icosahedronGeometry args={[0.08, 1]} />
        </mesh>
        {[-1, 1].map((s, i) => (
          <mesh
            key={s}
            ref={el => { ears.current[i] = el }}
            material={dark}
            position={[s * 0.075, 0.01, -0.03]}
            scale={[0.25, 1, 0.9]}
          >
            <icosahedronGeometry args={[0.075, 0]} />
          </mesh>
        ))}
        <Eyes x={0.04} y={0.02} z={0.065} r={0.01} />
        {[-1, 1].map(s => (
          <mesh key={`t${s}`} material={mat('#fffaf0')} position={[s * 0.03, -0.045, 0.06]} rotation={[1.3, 0, 0]}>
            <coneGeometry args={[0.009, 0.05, 5]} />
          </mesh>
        ))}
        <group ref={trunk} position={[0, -0.02, 0.07]}>
          <mesh material={grey} position={[0, -0.04, 0.01]} rotation={[0.2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.026, 0.09, 6]} />
          </mesh>
          <mesh material={grey} position={[0, -0.1, 0.035]} rotation={[0.6, 0, 0]}>
            <cylinderGeometry args={[0.016, 0.02, 0.07, 6]} />
          </mesh>
        </group>
      </group>
      <mesh material={dark} position={[0, 0.2, -0.16]} rotation={[0.5, 0, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 0.08, 4]} />
      </mesh>
    </group>
  )
}

/** Brown bear swaying gently. */
export function Bear() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 1.2) * 0.06
  })
  const fur = mat('#7a4a2a')
  const muzzle = mat('#c99a6b')
  return (
    <group ref={g}>
      {[[-0.055, 0.07], [0.055, 0.07], [-0.055, -0.07], [0.055, -0.07]].map(([x, z], i) => (
        <mesh key={i} material={fur} position={[x, 0.05, z]}>
          <cylinderGeometry args={[0.032, 0.035, 0.1, 6]} />
        </mesh>
      ))}
      <mesh material={fur} position={[0, 0.16, 0]} scale={[1, 0.85, 1.25]}>
        <icosahedronGeometry args={[0.11, 1]} />
      </mesh>
      <group position={[0, 0.22, 0.13]}>
        <mesh material={fur}>
          <icosahedronGeometry args={[0.075, 1]} />
        </mesh>
        <mesh material={muzzle} position={[0, -0.02, 0.06]} scale={[1, 0.8, 0.8]}>
          <icosahedronGeometry args={[0.035, 1]} />
        </mesh>
        <mesh material={mat('#1e1b2e')} position={[0, -0.005, 0.088]}>
          <sphereGeometry args={[0.012, 6, 6]} />
        </mesh>
        {[-1, 1].map(s => (
          <mesh key={s} material={fur} position={[s * 0.055, 0.06, -0.01]}>
            <sphereGeometry args={[0.025, 6, 6]} />
          </mesh>
        ))}
        <Eyes x={0.03} y={0.02} z={0.062} r={0.009} />
      </group>
    </group>
  )
}

/** Fluffy sheep made of puffs. */
export function Sheep() {
  const head = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (head.current) head.current.rotation.x = Math.max(0, Math.sin(clock.elapsedTime * 0.7)) * 0.6
  })
  const wool = mat('#f8f7ff')
  const face = mat('#3b3550')
  const puffs: [number, number, number][] = [[0, 0.16, 0], [0.05, 0.15, 0.05], [-0.05, 0.15, 0.05], [0.05, 0.15, -0.05], [-0.05, 0.15, -0.05], [0, 0.2, 0.02], [0, 0.19, -0.05]]
  return (
    <group>
      {[[-0.04, 0.05], [0.04, 0.05], [-0.04, -0.05], [0.04, -0.05]].map(([x, z], i) => (
        <mesh key={i} material={face} position={[x, 0.05, z]}>
          <cylinderGeometry args={[0.013, 0.012, 0.1, 5]} />
        </mesh>
      ))}
      {puffs.map((p, i) => (
        <mesh key={i} material={wool} position={p}>
          <icosahedronGeometry args={[0.06, 0]} />
        </mesh>
      ))}
      <group ref={head} position={[0, 0.17, 0.1]}>
        <mesh material={face} position={[0, 0, 0.03]} scale={[0.8, 1, 1.1]}>
          <icosahedronGeometry args={[0.04, 1]} />
        </mesh>
        <mesh material={wool} position={[0, 0.035, 0.015]}>
          <icosahedronGeometry args={[0.03, 0]} />
        </mesh>
        {[-1, 1].map(s => (
          <mesh key={s} material={face} position={[s * 0.045, 0.01, 0.01]} rotation={[0, 0, s * 1.2]}>
            <capsuleGeometry args={[0.008, 0.03, 2, 4]} />
          </mesh>
        ))}
        <Eyes x={0.02} y={0.012} z={0.065} r={0.007} color="#ffffff" />
      </group>
    </group>
  )
}

/** Hedgehog: a spiky dome with a pointy nose. */
export function Hedgehog() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (g.current) g.current.scale.y = 1 + Math.sin(clock.elapsedTime * 2) * 0.04
  })
  const spikes = useMemo(() => {
    const out: { p: THREE.Vector3; q: THREE.Quaternion }[] = []
    for (let i = 0; i < 26; i++) {
      const phi = Math.acos(1 - (i / 26) * 0.95)
      const th = i * 2.4
      const n = new THREE.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th))
      if (n.z > 0.55) continue // keep the face clear
      out.push({ p: n.clone().multiplyScalar(0.065), q: new THREE.Quaternion().setFromUnitVectors(UP, n) })
    }
    return out
  }, [])
  const spike = mat('#5a3b28')
  return (
    <group ref={g}>
      <group position={[0, 0.03, 0]} scale={[1, 0.8, 1.2]}>
        <mesh material={mat('#8a6347')}>
          <icosahedronGeometry args={[0.065, 1]} />
        </mesh>
        {spikes.map((s, i) => (
          <mesh key={i} material={spike} position={s.p} quaternion={s.q}>
            <coneGeometry args={[0.012, 0.045, 4]} />
          </mesh>
        ))}
      </group>
      <mesh material={mat('#e6c9a8')} position={[0, 0.03, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.025, 0.05, 6]} />
      </mesh>
      <mesh material={mat('#1e1b2e')} position={[0, 0.03, 0.108]}>
        <sphereGeometry args={[0.008, 5, 5]} />
      </mesh>
      <Eyes x={0.018} y={0.045} z={0.075} r={0.006} />
    </group>
  )
}

/** Squirrel holding an acorn, flicking its big tail. */
export function Squirrel() {
  const tail = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (tail.current) tail.current.rotation.x = -0.3 + Math.sin(clock.elapsedTime * 4) * 0.15
  })
  const fur = mat('#c0602a')
  const belly = mat('#f3d2a8')
  return (
    <group>
      <mesh material={fur} position={[0, 0.07, 0]} scale={[0.9, 1.2, 0.9]}>
        <icosahedronGeometry args={[0.05, 1]} />
      </mesh>
      <mesh material={belly} position={[0, 0.07, 0.03]} scale={[0.6, 0.9, 0.5]}>
        <icosahedronGeometry args={[0.045, 1]} />
      </mesh>
      <group position={[0, 0.15, 0.015]}>
        <mesh material={fur}>
          <icosahedronGeometry args={[0.04, 1]} />
        </mesh>
        {[-1, 1].map(s => (
          <mesh key={s} material={fur} position={[s * 0.022, 0.04, -0.005]}>
            <coneGeometry args={[0.012, 0.035, 4]} />
          </mesh>
        ))}
        <Eyes x={0.018} y={0.008} z={0.035} r={0.007} />
      </group>
      {/* acorn */}
      <group position={[0, 0.1, 0.06]}>
        <mesh material={mat('#a0662f')}>
          <icosahedronGeometry args={[0.018, 0]} />
        </mesh>
        <mesh material={mat('#5a3b28')} position={[0, 0.015, 0]}>
          <sphereGeometry args={[0.019, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
      <group ref={tail} position={[0, 0.05, -0.05]}>
        <mesh material={fur} position={[0, 0.06, -0.03]} rotation={[-0.4, 0, 0]} scale={[1, 1, 0.8]}>
          <capsuleGeometry args={[0.035, 0.09, 3, 7]} />
        </mesh>
        <mesh material={fur} position={[0, 0.14, 0.0]} rotation={[0.5, 0, 0]} scale={[1, 1, 0.8]}>
          <capsuleGeometry args={[0.03, 0.05, 3, 7]} />
        </mesh>
      </group>
    </group>
  )
}

/** Turtle poking its head in and out. */
export function Turtle() {
  const head = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (head.current) head.current.position.z = 0.075 + Math.sin(clock.elapsedTime * 0.9) * 0.02
  })
  const skin = mat('#8fbf6a')
  return (
    <group>
      <mesh material={mat('#2f7d4a')} position={[0, 0.025, 0]} scale={[1, 0.65, 1.15]}>
        <sphereGeometry args={[0.07, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={mat('#4caf6e')} position={[0, 0.06, 0]} scale={[1, 0.3, 1.1]}>
        <icosahedronGeometry args={[0.045, 0]} />
      </mesh>
      {[[-0.05, 0.05], [0.05, 0.05], [-0.05, -0.05], [0.05, -0.05]].map(([x, z], i) => (
        <mesh key={i} material={skin} position={[x, 0.015, z]}>
          <sphereGeometry args={[0.018, 5, 5]} />
        </mesh>
      ))}
      <group ref={head} position={[0, 0.03, 0.075]}>
        <mesh material={skin}>
          <icosahedronGeometry args={[0.025, 1]} />
        </mesh>
        <Eyes x={0.013} y={0.008} z={0.02} r={0.005} />
      </group>
    </group>
  )
}

/** Duck paddling in circles on the pond. */
export function Duck() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.6
    if (g.current) {
      g.current.position.set(Math.cos(t) * 0.09, 0.02 + Math.sin(t * 6) * 0.004, Math.sin(t) * 0.09)
      g.current.rotation.y = -t
    }
  })
  return (
    <group ref={g}>
      <mesh material={mat('#ffffff')} position={[0, 0.02, 0]} scale={[0.9, 0.7, 1.3]}>
        <icosahedronGeometry args={[0.035, 1]} />
      </mesh>
      <group position={[0, 0.055, 0.03]}>
        <mesh material={mat('#ffffff')}>
          <icosahedronGeometry args={[0.022, 1]} />
        </mesh>
        <mesh material={mat('#ff9f1c')} position={[0, -0.004, 0.025]} rotation={[Math.PI / 2, 0, 0]} scale={[1.4, 1, 0.6]}>
          <coneGeometry args={[0.009, 0.02, 4]} />
        </mesh>
        <Eyes x={0.012} y={0.006} z={0.016} r={0.004} />
      </group>
    </group>
  )
}

/** Frog on a lily pad that hops every few seconds. */
export function Frog() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const p = (clock.elapsedTime % 3.2) / 3.2
    if (g.current) g.current.position.y = 0.012 + (p > 0.85 ? Math.sin(((p - 0.85) / 0.15) * Math.PI) * 0.05 : 0)
  })
  const green = mat('#4ade80')
  return (
    <group>
      <mesh material={mat('#16a34a')} position={[0, 0.008, 0]}>
        <cylinderGeometry args={[0.055, 0.055, 0.006, 10, 1, false, 0, Math.PI * 1.75]} />
      </mesh>
      <group ref={g}>
        <mesh material={green} position={[0, 0.02, 0]} scale={[1.1, 0.7, 1]}>
          <icosahedronGeometry args={[0.03, 1]} />
        </mesh>
        {[-1, 1].map(s => (
          <group key={s}>
            <mesh material={green} position={[s * 0.016, 0.042, 0.012]}>
              <sphereGeometry args={[0.011, 6, 6]} />
            </mesh>
            <mesh material={mat('#1e1b2e')} position={[s * 0.017, 0.045, 0.021]}>
              <sphereGeometry args={[0.005, 5, 5]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/** Tiger: orange with black stripes, prowling with a swishing tail. */
export function Tiger() {
  const tail = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (tail.current) tail.current.rotation.y = Math.sin(t * 2) * 0.5
    if (head.current) head.current.rotation.y = Math.sin(t * 0.6) * 0.35
  })
  const fur = mat('#f08a24')
  const white = mat('#fff4e6')
  const black = mat('#1c1410')
  return (
    <group>
      {[[-0.045, 0.08], [0.045, 0.08], [-0.045, -0.08], [0.045, -0.08]].map(([x, z], i) => (
        <mesh key={i} material={fur} position={[x, 0.055, z]}>
          <cylinderGeometry args={[0.022, 0.02, 0.11, 6]} />
        </mesh>
      ))}
      <mesh material={fur} position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.065, 0.15, 3, 8]} />
      </mesh>
      {/* stripes wrap over the back */}
      {[-0.08, -0.03, 0.02, 0.07].map(z => (
        <mesh key={z} material={black} position={[0, 0.17, z]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.25]}>
          <torusGeometry args={[0.062, 0.007, 4, 10, Math.PI]} />
        </mesh>
      ))}
      <group ref={head} position={[0, 0.19, 0.13]}>
        <mesh material={fur}>
          <icosahedronGeometry args={[0.062, 1]} />
        </mesh>
        <mesh material={white} position={[0, -0.022, 0.045]} scale={[1.2, 0.8, 0.8]}>
          <icosahedronGeometry args={[0.03, 1]} />
        </mesh>
        <mesh material={mat('#ff8fa3')} position={[0, -0.008, 0.07]}>
          <sphereGeometry args={[0.009, 6, 6]} />
        </mesh>
        {[-1, 1].map(s => (
          <group key={s}>
            <mesh material={fur} position={[s * 0.045, 0.048, -0.01]}>
              <sphereGeometry args={[0.018, 6, 6]} />
            </mesh>
            <mesh material={black} position={[s * 0.03, 0.04, 0.035]} rotation={[0, 0, s * 0.5]}>
              <boxGeometry args={[0.022, 0.005, 0.004]} />
            </mesh>
          </group>
        ))}
        <Eyes x={0.024} y={0.012} z={0.052} r={0.008} color="#c8e64a" />
      </group>
      <group ref={tail} position={[0, 0.16, -0.14]}>
        <mesh material={fur} position={[0, 0.03, -0.05]} rotation={[-1.0, 0, 0]}>
          <capsuleGeometry args={[0.012, 0.1, 2, 6]} />
        </mesh>
        <mesh material={black} position={[0, 0.07, -0.085]}>
          <sphereGeometry args={[0.014, 6, 6]} />
        </mesh>
      </group>
    </group>
  )
}

/** Lion with a big mane, shaking it now and then. */
export function Lion() {
  const head = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (head.current) head.current.rotation.z = Math.sin(t * 0.8) * 0.12
    if (tail.current) tail.current.rotation.y = Math.sin(t * 1.5) * 0.45
  })
  const fur = mat('#dba35c')
  const mane = mat('#9a4b1c')
  const maneLight = mat('#c26b26')
  return (
    <group>
      {[[-0.045, 0.08], [0.045, 0.08], [-0.045, -0.08], [0.045, -0.08]].map(([x, z], i) => (
        <mesh key={i} material={fur} position={[x, 0.06, z]}>
          <cylinderGeometry args={[0.022, 0.02, 0.12, 6]} />
        </mesh>
      ))}
      <mesh material={fur} position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.066, 0.14, 3, 8]} />
      </mesh>
      <group ref={head} position={[0, 0.2, 0.13]}>
        {/* mane */}
        <mesh material={mane} position={[0, 0, -0.015]}>
          <dodecahedronGeometry args={[0.085, 0]} />
        </mesh>
        <mesh material={maneLight} position={[0, 0.01, 0]} rotation={[0.3, 0.4, 0]}>
          <dodecahedronGeometry args={[0.072, 0]} />
        </mesh>
        <mesh material={fur} position={[0, 0, 0.04]}>
          <icosahedronGeometry args={[0.05, 1]} />
        </mesh>
        <mesh material={mat('#f3dcb6')} position={[0, -0.02, 0.075]} scale={[1.2, 0.8, 0.8]}>
          <icosahedronGeometry args={[0.025, 1]} />
        </mesh>
        <mesh material={mat('#3b2412')} position={[0, -0.006, 0.098]}>
          <sphereGeometry args={[0.009, 6, 6]} />
        </mesh>
        <Eyes x={0.02} y={0.012} z={0.082} r={0.007} color="#5a3410" />
      </group>
      <group ref={tail} position={[0, 0.16, -0.14]}>
        <mesh material={fur} position={[0, -0.02, -0.05]} rotation={[-2.2, 0, 0]}>
          <capsuleGeometry args={[0.01, 0.1, 2, 6]} />
        </mesh>
        <mesh material={mane} position={[0, -0.07, -0.08]}>
          <icosahedronGeometry args={[0.018, 0]} />
        </mesh>
      </group>
    </group>
  )
}

/** Green snake slithering in place, tongue flicking. */
export function Snake() {
  const segs = useRef<(THREE.Mesh | null)[]>([])
  const head = useRef<THREE.Group>(null)
  const tongue = useRef<THREE.Mesh>(null)
  const N = 12
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 2.2
    segs.current.forEach((m, i) => {
      if (m) m.position.x = Math.sin(t - i * 0.6) * 0.03 * (i / N + 0.3)
    })
    if (head.current) head.current.position.x = Math.sin(t + 0.6) * 0.012
    if (tongue.current) tongue.current.visible = Math.sin(clock.elapsedTime * 6) > 0.4
  })
  return (
    <group>
      {Array.from({ length: N }, (_, i) => (
        <mesh
          key={i}
          ref={el => { segs.current[i] = el }}
          material={mat(i % 3 === 1 ? '#facc15' : '#4d9a1f')}
          position={[0, 0.016, -i * 0.022]}
        >
          <sphereGeometry args={[0.017 - i * 0.0009, 8, 6]} />
        </mesh>
      ))}
      <group ref={head} position={[0, 0.022, 0.03]}>
        <mesh material={mat('#4d9a1f')} scale={[1, 0.7, 1.4]}>
          <icosahedronGeometry args={[0.02, 1]} />
        </mesh>
        <Eyes x={0.012} y={0.008} z={0.014} r={0.004} color="#facc15" />
        <mesh ref={tongue} material={mat('#e11d48')} position={[0, -0.002, 0.035]}>
          <boxGeometry args={[0.004, 0.002, 0.02]} />
        </mesh>
      </group>
    </group>
  )
}

/** Spider dangling from a tree branch on a silk thread. */
export function DanglingSpider() {
  const g = useRef<THREE.Group>(null)
  const thread = useRef<THREE.Mesh>(null)
  const legs = useRef<(THREE.Group | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const drop = 0.08 + (Math.sin(t * 0.9) + 1) * 0.04
    if (g.current) g.current.position.y = -drop
    if (thread.current) {
      thread.current.scale.y = drop
      thread.current.position.y = -drop / 2
    }
    legs.current.forEach((l, i) => {
      if (l) l.rotation.z = (i % 2 ? -1 : 1) * (0.5 + Math.sin(t * 8 + i) * 0.15)
    })
  })
  const body = mat('#2a1f3d')
  return (
    <group>
      <mesh ref={thread} material={mat('#e5e7eb')}>
        <cylinderGeometry args={[0.0012, 0.0012, 1, 4]} />
      </mesh>
      <group ref={g}>
        <mesh material={body} position={[0, -0.02, 0]}>
          <icosahedronGeometry args={[0.022, 1]} />
        </mesh>
        <mesh material={body} position={[0, 0.002, 0]}>
          <icosahedronGeometry args={[0.013, 1]} />
        </mesh>
        <mesh material={mat('#ef4444')} position={[0, -0.03, 0.017]}>
          <sphereGeometry args={[0.006, 5, 5]} />
        </mesh>
        <Eyes x={0.005} y={0.006} z={0.011} r={0.003} color="#ffffff" />
        {Array.from({ length: 8 }, (_, i) => {
          const side = i % 2 ? -1 : 1
          const z = (Math.floor(i / 2) - 1.5) * 0.008
          return (
            <group key={i} ref={el => { legs.current[i] = el }} position={[0, -0.002, z]} rotation={[0, (Math.floor(i / 2) - 1.5) * 0.35 * side, 0]}>
              <mesh material={body} position={[side * 0.016, 0.004, 0]} rotation={[0, 0, side * 0.6]}>
                <cylinderGeometry args={[0.0015, 0.0015, 0.03, 4]} />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

/** Little songbird perched on a treetop, pecking and hopping. */
export function Songbird({ color, belly, seed = 0 }: { color: string; belly: string; seed?: number }) {
  const g = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed
    const hop = (t % 2.6) / 2.6
    if (g.current) {
      g.current.position.y = hop > 0.88 ? Math.sin(((hop - 0.88) / 0.12) * Math.PI) * 0.025 : 0
      g.current.rotation.y = Math.floor(t / 2.6) * 1.3
    }
    if (head.current) head.current.rotation.x = Math.sin(t * 5) > 0.7 ? 0.6 : 0
  })
  return (
    <group ref={g}>
      <mesh material={mat(color)} position={[0, 0.02, 0]} scale={[0.85, 0.85, 1.2]}>
        <icosahedronGeometry args={[0.022, 1]} />
      </mesh>
      <mesh material={mat(belly)} position={[0, 0.015, 0.008]} scale={[0.7, 0.7, 0.9]}>
        <icosahedronGeometry args={[0.018, 1]} />
      </mesh>
      <mesh material={mat(color)} position={[0, 0.03, -0.03]} rotation={[-0.6, 0, 0]}>
        <boxGeometry args={[0.014, 0.003, 0.025]} />
      </mesh>
      <group ref={head} position={[0, 0.04, 0.016]}>
        <mesh material={mat(color)}>
          <icosahedronGeometry args={[0.014, 1]} />
        </mesh>
        <mesh material={mat('#ffb020')} position={[0, -0.002, 0.016]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.004, 0.012, 4]} />
        </mesh>
        <Eyes x={0.008} y={0.004} z={0.01} r={0.0025} />
      </group>
    </group>
  )
}

/* ---------- my pets ---------- */

const GINGER = '#f2a154'
const GINGER_DARK = '#d97b2b'
const CREAM = '#ffe4c2'
const PINK = '#ff9db0'

/** Ginger cat sitting upright, tail swishing, looking around. */
export function SittingCat({ eye = '#4ade80' }: { eye?: string }) {
  const head = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (head.current) head.current.rotation.y = Math.sin(t * 0.5) * 0.6
    if (tail.current) tail.current.rotation.z = Math.sin(t * 1.8) * 0.5
  })
  const fur = mat(GINGER)
  const dark = mat(GINGER_DARK)
  const cream = mat(CREAM)
  return (
    <group>
      {/* body + front legs */}
      <mesh material={fur} position={[0, 0.1, 0]} scale={[1, 1.25, 0.95]}>
        <icosahedronGeometry args={[0.08, 1]} />
      </mesh>
      <mesh material={cream} position={[0, 0.1, 0.05]} scale={[0.7, 1.1, 0.5]}>
        <icosahedronGeometry args={[0.06, 1]} />
      </mesh>
      <mesh material={dark} position={[0, 0.17, -0.04]} scale={[0.9, 0.35, 0.8]}>
        <icosahedronGeometry args={[0.06, 0]} />
      </mesh>
      {[-1, 1].map(s => (
        <mesh key={s} material={fur} position={[s * 0.035, 0.05, 0.055]}>
          <cylinderGeometry args={[0.016, 0.018, 0.1, 6]} />
        </mesh>
      ))}
      {/* head */}
      <group ref={head} position={[0, 0.24, 0.03]}>
        <mesh material={fur}>
          <icosahedronGeometry args={[0.065, 1]} />
        </mesh>
        <mesh material={cream} position={[0, -0.018, 0.05]} scale={[1, 0.7, 0.7]}>
          <icosahedronGeometry args={[0.03, 1]} />
        </mesh>
        <mesh material={mat(PINK)} position={[0, -0.006, 0.07]}>
          <sphereGeometry args={[0.008, 6, 6]} />
        </mesh>
        {[-1, 1].map(s => (
          <group key={s}>
            <mesh material={fur} position={[s * 0.038, 0.058, -0.005]} rotation={[0, 0, -s * 0.25]}>
              <coneGeometry args={[0.026, 0.06, 3]} />
            </mesh>
            <mesh material={mat(PINK)} position={[s * 0.037, 0.055, 0.004]} rotation={[0, 0, -s * 0.25]}>
              <coneGeometry args={[0.014, 0.04, 3]} />
            </mesh>
            <mesh material={mat(eye, 0.4)} position={[s * 0.027, 0.012, 0.055]}>
              <sphereGeometry args={[0.012, 8, 8]} />
            </mesh>
            <mesh material={mat('#111111')} position={[s * 0.027, 0.012, 0.066]} scale={[0.35, 1, 0.4]}>
              <sphereGeometry args={[0.008, 6, 6]} />
            </mesh>
          </group>
        ))}
      </group>
      {/* tail curling up behind */}
      <group ref={tail} position={[0, 0.03, -0.08]}>
        <mesh material={fur} position={[0, 0.02, -0.04]} rotation={[-1.2, 0, 0]}>
          <capsuleGeometry args={[0.016, 0.08, 2, 6]} />
        </mesh>
        <mesh material={dark} position={[0, 0.09, -0.08]} rotation={[-0.3, 0, 0]}>
          <capsuleGeometry args={[0.016, 0.08, 2, 6]} />
        </mesh>
      </group>
    </group>
  )
}

/** Ginger cat curled up asleep, breathing slowly. */
export function SleepingCat() {
  const body = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (body.current) body.current.scale.y = 1 + Math.sin(clock.elapsedTime * 1.6) * 0.05
  })
  const fur = mat(GINGER)
  const dark = mat(GINGER_DARK)
  return (
    <group ref={body}>
      <mesh material={fur} position={[0, 0.055, 0]} scale={[1.35, 0.6, 1.05]}>
        <icosahedronGeometry args={[0.1, 1]} />
      </mesh>
      <mesh material={dark} position={[-0.03, 0.095, -0.02]} scale={[1, 0.3, 0.9]}>
        <icosahedronGeometry args={[0.07, 0]} />
      </mesh>
      {/* tail wrapped around the front */}
      <mesh material={dark} position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0.4]}>
        <torusGeometry args={[0.12, 0.022, 5, 14, Math.PI]} />
      </mesh>
      {/* head resting on the paws */}
      <group position={[0.1, 0.07, 0.06]} rotation={[0, 0.6, 0.15]}>
        <mesh material={fur}>
          <icosahedronGeometry args={[0.058, 1]} />
        </mesh>
        <mesh material={mat(CREAM)} position={[0, -0.014, 0.045]} scale={[1, 0.7, 0.7]}>
          <icosahedronGeometry args={[0.026, 1]} />
        </mesh>
        <mesh material={mat(PINK)} position={[0, -0.004, 0.062]}>
          <sphereGeometry args={[0.007, 6, 6]} />
        </mesh>
        {[-1, 1].map(s => (
          <group key={s}>
            <mesh material={fur} position={[s * 0.034, 0.05, -0.005]} rotation={[0, 0, -s * 0.25]}>
              <coneGeometry args={[0.024, 0.055, 3]} />
            </mesh>
            {/* closed eyes */}
            <mesh material={mat('#3b2412')} position={[s * 0.024, 0.01, 0.05]} rotation={[0, 0, s * 0.15]}>
              <boxGeometry args={[0.02, 0.004, 0.004]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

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
    <group position={[0, 0.275, 0.165]} rotation={[-0.93, 0, 0]}>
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

/** Cherry: fluffy white dog with tall ears. Trots when walking, gallops otherwise. */
export function Dog({ walking = false }: { walking?: boolean }) {
  const legs = useRef<(THREE.Group | null)[]>([])
  const tail = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = walking ? gait.phase : clock.elapsedTime * 13
    const amp = walking ? gait.amp : 1
    legs.current.forEach((l, i) => {
      // walking: diagonal pairs move together; galloping: front/back pairs
      const phase = walking ? (i === 0 || i === 3 ? 0 : Math.PI) : (i < 2 ? 0 : Math.PI) + (i % 2) * 0.4
      if (l) l.rotation.x = Math.sin(t + phase) * (walking ? 0.45 : 0.8) * amp
    })
    if (tail.current) tail.current.rotation.z = Math.sin(clock.elapsedTime * 9) * 0.4
    if (body.current) body.current.position.y = Math.abs(Math.sin(t)) * (walking ? 0.01 : 0.025) * amp
  })
  const white = mat('#fbf7ee')
  const cream = mat('#efe3cc')
  const brown = mat('#5b3a29')
  return (
    <group ref={body}>
      {/* legs pivot at the hips */}
      {[[-0.045, 0.1], [0.045, 0.1], [-0.045, -0.09], [0.045, -0.09]].map(([x, z], i) => (
        <group key={i} ref={el => { legs.current[i] = el }} position={[x, 0.14, z]}>
          <mesh material={white} position={[0, -0.065, 0]}>
            <cylinderGeometry args={[0.022, 0.018, 0.13, 6]} />
          </mesh>
        </group>
      ))}
      {/* body + fluffy ruff */}
      <mesh material={white} position={[0, 0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.085, 0.17, 3, 8]} />
      </mesh>
      <mesh material={white} position={[0, 0.21, 0.12]} scale={[1.1, 1.1, 0.9]}>
        <icosahedronGeometry args={[0.085, 1]} />
      </mesh>
      <Collar />
      {/* head */}
      <group position={[0, 0.31, 0.19]}>
        <mesh material={white}>
          <icosahedronGeometry args={[0.075, 1]} />
        </mesh>
        <mesh material={cream} position={[0, -0.022, 0.07]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.04, 0.09, 6]} />
        </mesh>
        <mesh material={brown} position={[0, -0.022, 0.118]}>
          <sphereGeometry args={[0.014, 6, 6]} />
        </mesh>
        {[-1, 1].map(s => (
          <group key={s}>
            <mesh material={white} position={[s * 0.042, 0.085, -0.01]} rotation={[0, 0, -s * 0.18]}>
              <coneGeometry args={[0.03, 0.1, 4]} />
            </mesh>
            <mesh material={mat('#f6c9b8')} position={[s * 0.041, 0.08, 0.004]} rotation={[0, 0, -s * 0.18]}>
              <coneGeometry args={[0.016, 0.07, 4]} />
            </mesh>
            <mesh material={brown} position={[s * 0.03, 0.018, 0.06]}>
              <sphereGeometry args={[0.011, 6, 6]} />
            </mesh>
          </group>
        ))}
      </group>
      {/* fluffy tail curled over the back */}
      <group ref={tail} position={[0, 0.24, -0.14]}>
        <mesh material={white} position={[0, 0.06, -0.02]} rotation={[-0.5, 0, 0]}>
          <capsuleGeometry args={[0.045, 0.1, 3, 7]} />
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

const ombreMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: THREE.DoubleSide })

const HAIR_ROOT = new THREE.Color('#241416')

const SKIN = '#d9935f'
const HAIR_DARK = '#241416'
const PART = 0.012 // hair parting, a little to my left
const lerp3 = (a: number, b: number, t: number) => a + (b - a) * t

/** Half-width and half-depth of the head at height y (chin -0.045, crown 0.053): soft cheeks, small chin. */
function skull(y: number) {
  const t = THREE.MathUtils.clamp((y - 0.006) / (y > 0.006 ? 0.047 : 0.051), -1, 1)
  const ring = Math.sqrt(Math.max(0, 1 - t * t))
  return t < 0
    ? { x: 0.0385 * Math.pow(ring, 0.78) * (1 - 0.2 * Math.pow(-t, 2.2)), z: 0.037 * Math.pow(ring, 0.62) }
    : { x: 0.0385 * Math.pow(ring, 0.86), z: 0.037 * Math.pow(ring, 0.86) }
}

// the drawn face covers this patch of the head, seen from the front
const FACE = { x: 0.042, y0: -0.05, y1: 0.056 }

function headGeometry() {
  const g = new THREE.SphereGeometry(1, 64, 64)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i), ny = pos.getY(i), nz = pos.getZ(i)
    const y = 0.006 + ny * (ny > 0 ? 0.047 : 0.051)
    const r = skull(y)
    const flat = Math.hypot(nx, nz) || 1
    const x = (nx / flat) * r.x
    let z = (nz / flat) * r.z
    // button nose
    if (nz > 0) z += 0.0052 * Math.exp(-((x / 0.0046) ** 2) - ((y + 0.0125) / 0.005) ** 2)
    pos.setXYZ(i, x, y, z)
    uv.setXY(i, nz > -0.1 ? 0.5 + x / (2 * FACE.x) : 0, THREE.MathUtils.clamp((y - FACE.y0) / (FACE.y1 - FACE.y0), 0, 1))
  }
  g.computeVertexNormals()
  return g
}

/** My face, drawn: almond eyes with winged liner, strong brows, berry smile, beauty mark. */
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

  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(s, 1)
    const blush = ctx.createRadialGradient(22, -13, 0, 22, -13, 10)
    blush.addColorStop(0, 'rgba(214,88,70,0.42)')
    blush.addColorStop(1, 'rgba(214,88,70,0)')
    ctx.fillStyle = blush
    ctx.fillRect(10, -25, 24, 24)

    // brow
    path('M7.6,15.9 C11.5,18.3 18,19 25,14.2 C19,16.6 13,16 8,13.9 C7.1,14.2 7,15.3 7.6,15.9 Z', '#2b1512')

    if (blink) {
      path('M8.6,0.2 C12,-3 19,-3.2 23.2,0.6', undefined, '#1d0f0f', 1.5)
      path('M22.4,0 L25.8,2.6', undefined, '#1d0f0f', 1.1)
    } else {
      const almond = 'M7.9,-0.9 C10.4,5.6 18.8,7.8 23.6,1.6 C20.6,-4.9 11.6,-5.6 7.9,-0.9 Z'
      path(almond, '#fffaf4')
      ctx.save()
      ctx.clip(new Path2D(almond))
      ctx.fillStyle = '#3a1d12'
      ctx.beginPath(); ctx.arc(15.6, 0.7, 5.5, 0, 7); ctx.fill()
      ctx.fillStyle = '#6b3a20'
      ctx.beginPath(); ctx.arc(15.6, -1.1, 3.6, 0, 7); ctx.fill()
      ctx.fillStyle = '#150a08'
      ctx.beginPath(); ctx.arc(15.6, 0.7, 2.8, 0, 7); ctx.fill()
      ctx.fillStyle = 'rgba(40,16,12,0.28)'
      ctx.fillRect(6, 3.4, 20, 5)
      ctx.restore()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath(); ctx.arc(s > 0 ? 17.6 : 13.8, 2.6, 1.45, 0, 7); ctx.fill()
      ctx.beginPath(); ctx.arc(s > 0 ? 13.8 : 17.4, -1.6, 0.7, 0, 7); ctx.fill()
      // liner with a wing
      path('M7.3,-1.4 C10,5.6 18.6,8.6 24,2.2 L28.2,5.4 C24.6,11 13.4,10.4 7.3,-1.4 Z', '#1d0f0f')
      path('M11.5,-4 C15,-5.4 20,-4.6 23.4,1.2', undefined, 'rgba(70,30,24,0.55)', 0.6)
    }
    ctx.restore()
  }

  // nose: just the nostril shadow
  path('M-3.4,-15.6 C-1.8,-17.3 1.8,-17.3 3.4,-15.6', undefined, 'rgba(120,58,34,0.7)', 0.8)
  // smile
  path('M-11.6,-21.2 C-7.6,-22.1 -3.8,-22.3 -1.8,-22.2 C-0.9,-22.2 -0.4,-22.8 0,-22.8 C0.4,-22.8 0.9,-22.2 1.8,-22.2 C3.8,-22.3 7.6,-22.1 11.6,-21.2 C8,-31.6 -8,-31.6 -11.6,-21.2 Z', '#b9264a')
  path('M-12,-20.8 C-6.5,-26.8 6.5,-26.8 12,-20.8', undefined, '#6d1230', 0.75)
  path('M-4,-28.1 C-1.6,-28.8 1.6,-28.8 4,-28.1', undefined, 'rgba(255,190,200,0.55)', 0.8)
  path('M-13,-19.4 C-12.8,-20.2 -12.5,-20.6 -12,-20.8 M13,-19.4 C12.8,-20.2 12.5,-20.6 12,-20.8', undefined, 'rgba(120,50,30,0.65)', 0.7)
  // beauty mark
  ctx.fillStyle = '#3a1a12'
  ctx.beginPath(); ctx.arc(11.6, -30.4, 0.95, 0, 7); ctx.fill()
  // hairline
  path('M-43,60 L43,60 L43,8 C39,24 27,37 12,41 C-6,38 -30,29 -43,2 Z', HAIR_DARK)

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** A soft, tapered lock of hair following a curve, lying against the head. */
function lock(points: [number, number, number][], width: number, tint: number, [tone, tip]: THREE.Color[], thick = 0.5) {
  const mid = HAIR_ROOT.clone().lerp(tone, 0.12)
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  const N = 34
  const K = 10
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const c = new THREE.Color()
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const p = curve.getPoint(t)
    const tan = curve.getTangent(t)
    const out = new THREE.Vector3(p.x, Math.max(0, p.y - 0.02) * 1.6, p.z)
    out.addScaledVector(tan, -out.dot(tan)).normalize()
    const side = new THREE.Vector3().crossVectors(tan, out).normalize()
    const w = width * (0.5 + 0.5 * Math.min(1, t * 3)) * Math.pow(Math.max(0, 1 - Math.pow(t, 6)), 0.55)
    const h = THREE.MathUtils.smoothstep(-p.y, 0.035, 0.138)
    if (h < 0.5) c.copy(HAIR_ROOT).lerp(mid, h * 2)
    else c.copy(mid).lerp(tone, Math.min(1, (h - 0.5) * 2.6)).lerp(tip, THREE.MathUtils.smoothstep(-p.y, 0.112, 0.146))
    c.multiplyScalar(tint)
    for (let k = 0; k < K; k++) {
      const a = (k / K) * Math.PI * 2
      const v = p.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(out, Math.sin(a) * w * thick)
      pos.push(v.x, v.y, v.z)
      col.push(c.r, c.g, c.b)
      if (i < N) {
        const q = i * K + k
        const r = i * K + ((k + 1) % K)
        idx.push(q, r, q + K, r, r + K, q + K)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Long, side-parted hair: a full curtain at the back and soft locks framing the face. */
function hairGeometries(ends: [string, string]) {
  const tones = ends.map(e => new THREE.Color(e))
  const rand = seeded(12)
  const out: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const n = 9
    for (let j = 0; j < n; j++) {
      const u = j / (n - 1) // 0 beside the face .. 1 at the back
      const a0 = s > 0 ? 1.22 : 1.1
      const a = a0 + u * (Math.PI - a0)
      const at = (y: number, k: number): [number, number, number] => {
        const r = skull(y)
        return [s * Math.sin(a) * r.x * k, y, Math.cos(a) * r.z * k]
      }
      const front = u < 0.3
      const root = 0.024 - u * 0.05
      const over = at(0.034, 1.13)
      const fx = front ? 0.0385 + u * 0.018 : Math.sin(a) * 0.05
      const fz = front ? 0.017 - u * 0.03 : -0.026 - (1 - Math.sin(a)) * 0.014
      const end = (front ? -0.128 : -0.15) - rand() * 0.012
      const curl = front ? -0.006 : 0.004
      out.push(lock([
        [PART + s * 0.001, 0.0545 - Math.abs(u - 0.4) * 0.004, root],
        [lerp3(PART, at(0.049, 1.14)[0], 0.8), 0.0505, lerp3(root, over[2], 0.45)],
        over,
        at(0.006, 1.17),
        [s * fx, -0.036, fz],
        [s * (fx + 0.001), -0.075, fz + (front ? 0.01 : -0.002)],
        [s * (fx - 0.002), -0.108, fz + (front ? 0.013 : 0)],
        [s * (fx + curl), end, fz + (front ? 0.015 : 0.004)],
      ], front ? 0.0125 : 0.0165, 0.93 + rand() * 0.16, tones))
    }
  }
  // the sweep across my forehead
  out.push(lock([[PART + 0.002, 0.0535, 0.018], [-0.003, 0.0455, 0.0262], [-0.0185, 0.0325, 0.0292], [-0.0325, 0.0125, 0.021], [-0.0395, -0.012, 0.0165], [-0.0405, -0.045, 0.02]], 0.0072, 1.08, tones, 0.4))
  out.push(lock([[PART - 0.001, 0.0535, 0.018], [0.0205, 0.0455, 0.0235], [0.0315, 0.029, 0.0195], [0.0395, 0.004, 0.0165], [0.0405, -0.035, 0.018]], 0.0072, 1.0, tones, 0.4))
  return out
}

/** My head: drawn face (it blinks) and long dark hair with coloured ends. */
export function MyHead({ ends }: { ends: [string, string] }) {
  const { face, scalp, hair, open, shut } = useMemo(() => {
    const face = headGeometry()
    const scalp = face.clone().scale(1.05, 1.035, 1.05)
    const p = scalp.attributes.position
    const ix = scalp.index!
    const keep: number[] = []
    for (let i = 0; i < ix.count; i += 3) {
      const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]
      if ((p.getZ(v[0]) + p.getZ(v[1]) + p.getZ(v[2])) / 3 < 0.008) keep.push(...v)
    }
    scalp.setIndex(keep)
    return { face, scalp, hair: hairGeometries(ends), open: faceTexture(false), shut: faceTexture(true) }
  }, [ends])
  useEffect(() => () => [face, scalp, open, shut, ...hair].forEach(g => g.dispose()), [face, scalp, open, shut, hair])
  const skin = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (skin.current) skin.current.map = clock.elapsedTime % 4.3 < 0.13 ? shut : open
  })

  return (
    <group>
      <mesh geometry={face}>
        <meshStandardMaterial ref={skin} map={open} roughness={0.8} />
      </mesh>
      <mesh geometry={scalp}>
        <meshStandardMaterial color={HAIR_DARK} roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      {hair.map((g, i) => (
        <mesh key={i} geometry={g} material={ombreMat} />
      ))}
      {/* closes the parting where the locks meet */}
      <mesh material={smooth(HAIR_DARK, 0.7)} position={[PART, 0.0485, 0]} rotation={[0, 0, -0.25]} scale={[0.9, 0.62, 2.5]}>
        <sphereGeometry args={[0.0105, 16, 12]} />
      </mesh>
      {/* small gold hoops */}
      {[-1, 1].map(s => (
        <mesh key={s} material={smooth('#e0ab35', 0.3)} position={[s * 0.0375, -0.027, 0.012]} rotation={[0, s * 0.9, 0]}>
          <torusGeometry args={[0.006, 0.0008, 6, 20]} />
        </mesh>
      ))}
    </group>
  )
}

function lathe(profile: [number, number][], rows = 48) {
  // resample evenly by height so textures map straight onto y
  const y0 = profile[0][1]
  const y1 = profile[profile.length - 1][1]
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)))
  const fine = curve.getPoints(400)
  const pts = Array.from({ length: rows + 1 }, (_, i) => {
    const y = y0 + ((y1 - y0) * i) / rows
    const k = fine.findIndex(p => p.y >= y - 1e-7)
    return new THREE.Vector2(Math.max(0, fine[k < 0 ? fine.length - 1 : k].x), y)
  })
  return new THREE.LatheGeometry(pts, 40, -Math.PI) // front lands mid-texture
}

// bodycon dress, hem to neckline (the bare neck and shoulders share the same shape)
const DRESS: [number, number][] = [[0.0356, 0.156], [0.0359, 0.176], [0.0366, 0.205], [0.0365, 0.222], [0.0348, 0.242], [0.0303, 0.264], [0.0268, 0.284], [0.0272, 0.296], [0.0296, 0.31], [0.0338, 0.328], [0.036, 0.341], [0.0362, 0.354], [0.035, 0.366], [0.029, 0.377], [0.0185, 0.385], [0.0112, 0.393], [0.0102, 0.404]]
// the same top with a soft A-line skirt
const FLARED: [number, number][] = [[0.0505, 0.156], [0.0475, 0.176], [0.043, 0.205], [0.0403, 0.222], [0.0365, 0.242], [0.0308, 0.264], ...DRESS.slice(6)]
const HIP = 0.216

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
    case 'stripes': return Math.floor(y / 0.0085) % 2
    case 'pinstripe': return Math.cos(phi * 26) > 0.72 ? 1 : 0
    case 'diagonal': return (((phi / (Math.PI * 2)) * 16 + y / 0.0165) % 1 + 1) % 1 < 0.42 ? 1 : 0
    case 'gingham': return ((Math.cos(phi * 14) > 0 ? 1 : 0) + (Math.floor(y / 0.0075) % 2)) / 2
    case 'block': return y < 0.284 ? 1 : 0
    case 'ombre': return 1 - THREE.MathUtils.smoothstep(y, 0.175, 0.345)
    case 'zigzag': return (y / 0.016 + Math.abs((((phi / Math.PI) * 9) % 1 + 1) % 1 - 0.5) * 0.9) % 1 < 0.36 ? 1 : 0
    case 'dots': { const { a, b } = cell(16); return Math.hypot(a, b) < 0.46 ? 1 : 0 }
    case 'sparkle': { // scattered four-point glints
      const { a, b, id } = cell(18); const k = (n: number) => { const v = Math.sin(id * n) * 43758.5; return v - Math.floor(v) }
      const x = Math.abs(a - k(12.9) + 0.5), v = Math.abs(b - k(78.2) + 0.5), size = 0.2 + 0.4 * k(37.7)
      return Math.sqrt(x) + Math.sqrt(v) < Math.sqrt(size) ? 1 : 0 }
    case 'hearts': { const { a, b } = cell(13); const x = a * 1.75, v = b * 1.75 + 0.1; return (x * x + v * v - 1) ** 3 - x * x * v ** 3 < 0 ? 1 : 0 }
    case 'leaves': { const { a, b, id } = cell(12); const t = id % 2 ? 0.7 : -0.7; const x = a * Math.cos(t) - b * Math.sin(t), v = a * Math.sin(t) + b * Math.cos(t); return Math.abs(x) < 0.36 * (1 - (v / 0.85) ** 2) && Math.abs(x) > 0.035 ? 1 : 0 }
    case 'flowers': { const { a, b } = cell(11); const d = Math.hypot(a, b); return d < 0.17 ? 2 : d < 0.42 + 0.26 * Math.cos(5 * Math.atan2(b, a)) ? 1 : 0 }
    default: return 0
  }
}

/** The day's dress, painted on: fabric, neckline and armholes, plus the gold "Shiny" necklace. */
function dressTexture({ pattern, base, accent, neck, sleeves, flare }: Outfit) {
  const W = 1024
  const H = 1536
  const y0 = DRESS[0][1]
  const y1 = DRESS[DRESS.length - 1][1]
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(W, H)
  const rgb = (hex: string) => new THREE.Color(hex).convertLinearToSRGB().toArray().map(v => v * 255)
  const skin = rgb(SKIN)
  const main = rgb(base)
  const second = rgb(accent)
  const girth = flare ? 0.043 : 0.036
  const centre = rgb('#ffc21a') // middle of each flower
  for (let py = 0; py < H; py++) {
    const y = y1 - ((y1 - y0) * (py + 0.5)) / H
    for (let px = 0; px < W; px++) {
      const phi = ((px + 0.5) / W - 0.5) * Math.PI * 2
      const x = Math.abs(Math.sin(phi)) * 0.0355
      const front = Math.cos(phi) > 0
      const low = front ? 0.3475 : 0.352
      const top = !front || neck === 'scoop' ? low + Math.pow(x / 0.0165, 2.4) * 0.026
        : neck === 'v' ? 0.342 + x * 1.75
        : 0.351 + Math.pow(x / 0.0185, 9) * 0.03
      const arm = sleeves ? 1 : 0.394 - Math.pow(Math.max(0, x - 0.0215) / 0.012, 1.4) * 0.036
      const cloth = y < top && y < arm
      const trim = cloth && (y < y0 + 0.0035 || top - y < 0.0014 || arm - y < 0.0014)
      const shade = trim ? 0.86 : pattern === 'plain' ? 0.93 + 0.07 * Math.cos(phi * 64) : 1
      const m = cloth && !(trim && y > 0.3) ? patternAt(pattern, phi, y, girth) : 0
      const col = !cloth ? skin : m > 1 ? centre : [0, 1, 2].map(i => (main[i] + (second[i] - main[i]) * m) * shade)
      const k = (py * W + px) * 4
      img.data.set([col[0], col[1], col[2], 255], k)
    }
  }
  ctx.putImageData(img, 0, 0)
  const Y = (y: number) => ((y1 - y) / (y1 - y0)) * H
  ctx.strokeStyle = ctx.fillStyle = '#c98a10'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(W / 2 - 200, Y(0.39))
  ctx.quadraticCurveTo(W / 2 - 90, Y(0.369), W / 2 - 44, Y(0.3645))
  ctx.moveTo(W / 2 + 200, Y(0.39))
  ctx.quadraticCurveTo(W / 2 + 90, Y(0.369), W / 2 + 44, Y(0.3645))
  ctx.stroke()
  ctx.font = 'italic 700 58px "Snell Roundhand", "Brush Script MT", cursive'
  ctx.textAlign = 'center'
  ctx.fillText('Shiny', W / 2, Y(0.36))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const clearMat = new THREE.MeshStandardMaterial({ color: '#eaf7ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false })

/** Arched foot in a see-through heel: clear sole, clear block heel, one clear band over the toes. */
function ClearHeel({ skin }: { skin: THREE.Material }) {
  return (
    <group>
      {/* heel, arch and toes */}
      <mesh material={skin} position={[0, -0.0885, -0.0025]} scale={[0.95, 0.9, 1.1]}>
        <sphereGeometry args={[0.0066, 16, 12]} />
      </mesh>
      <mesh material={skin} position={[0, -0.0955, 0.0085]} rotation={[2.2, 0, 0]} scale={[1, 1, 0.78]}>
        <capsuleGeometry args={[0.0062, 0.017, 6, 14]} />
      </mesh>
      <mesh material={skin} position={[0, -0.1035, 0.0205]} rotation={[Math.PI / 2, 0, 0]} scale={[1.22, 1, 0.62]}>
        <capsuleGeometry args={[0.0062, 0.0085, 6, 14]} />
      </mesh>
      {/* the shoe */}
      <mesh material={clearMat} position={[0, -0.0998, 0.007]} rotation={[0.62, 0, 0]}>
        <boxGeometry args={[0.0135, 0.0028, 0.025]} />
      </mesh>
      <mesh material={clearMat} position={[0, -0.1092, 0.0215]} rotation={[Math.PI / 2, 0, 0]} scale={[1.3, 1, 0.42]}>
        <capsuleGeometry args={[0.0066, 0.011, 6, 16]} />
      </mesh>
      <mesh material={clearMat} position={[0, -0.103, -0.005]}>
        <cylinderGeometry args={[0.0052, 0.0036, 0.0185, 14]} />
      </mesh>
      <mesh material={clearMat} position={[0, -0.1045, 0.0195]} rotation={[0.15, 0, 0]} scale={[1.28, 0.95, 1]}>
        <torusGeometry args={[0.0068, 0.0016, 8, 20, Math.PI]} />
      </mesh>
    </group>
  )
}

/** Red umbrella held in my right hand. */
function Umbrella() {
  return (
    <group position={[-0.092, 0.275, 0.078]} rotation={[-0.1, 0, -0.1]}>
      <mesh material={smooth('#4a3326', 0.6)} position={[0, 0.17, 0]}><cylinderGeometry args={[0.0022, 0.0022, 0.38, 8]} /></mesh>
      <mesh material={smooth('#4a3326', 0.6)} position={[0.008, -0.022, 0]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.008, 0.0028, 6, 12, Math.PI]} /></mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[0, 0.262, 0]} scale={[1, 0.62, 1]}>
          <sphereGeometry args={[0.17, 5, 10, (i * Math.PI) / 4, Math.PI / 4, 0, Math.PI * 0.42]} />
          <meshStandardMaterial color={i % 2 ? '#e5233f' : '#f24a5f'} roughness={0.55} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh material={smooth('#4a3326', 0.6)} position={[0, 0.376, 0]}><coneGeometry args={[0.005, 0.02, 8]} /></mesh>
    </group>
  )
}

/** Me: the day's dress, clear heels, watch, bracelet and necklace. */
export function Me({ outfit, ends, umbrella = false }: { outfit: Outfit; ends: [string, string]; umbrella?: boolean }) {
  const thighs = useRef<(THREE.Group | null)[]>([])
  const shins = useRef<(THREE.Group | null)[]>([])
  const swingArm = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const rest = useRef<Float32Array | null>(null)
  const g = useMemo(() => ({
    dress: lathe(outfit.flare ? FLARED : DRESS, 90),
    sleeve: lathe([[0.0112, -0.036], [0.0118, -0.018], [0.0112, 0.0], [0.004, 0.0115]], 20),
    thigh: lathe([[0.002, -0.1125], [0.0078, -0.1095], [0.0106, -0.103], [0.0116, -0.093], [0.0142, -0.062], [0.0162, -0.03], [0.0165, 0.0], [0.012, 0.018], [0.002, 0.026]], 28),
    shin: lathe([[0.0056, -0.093], [0.0058, -0.084], [0.0074, -0.066], [0.0104, -0.036], [0.0106, -0.018], [0.0101, -0.002], [0.003, 0.0095]], 28),
    arm: lathe([[0.0052, -0.128], [0.006, -0.12], [0.0078, -0.072], [0.0088, -0.036], [0.0101, -0.01], [0.009, 0.003], [0.002, 0.0095]], 28),
  }), [outfit])
  useFrame(({ clock }) => {
    const t = gait.phase
    const amp = gait.amp
    for (let i = 0; i < 2; i++) {
      const p = t + i * Math.PI
      const thigh = thighs.current[i]
      const shin = shins.current[i]
      if (thigh) thigh.rotation.x = -Math.sin(p) * 0.34 * amp
      if (shin) shin.rotation.x = Math.max(0, Math.cos(p)) * 0.6 * amp // knee bends as the leg swings through
    }
    // the skirt stretches over whichever leg is moving
    const p = g.dress.attributes.position as THREE.BufferAttribute
    rest.current ??= Float32Array.from(p.array)
    const swing = Math.sin(t) * 0.34 * amp
    for (let i = 0; i < p.count; i++) {
      const y = rest.current[i * 3 + 1]
      if (y >= HIP + 0.012) continue
      const side = THREE.MathUtils.clamp(rest.current[i * 3] / 0.014, -1, 1) // -1 right leg .. 1 left leg
      p.setZ(i, rest.current[i * 3 + 2] - (side * swing * (HIP + 0.012 - y)) / 0.68)
    }
    p.needsUpdate = true
    if (swingArm.current) swingArm.current.rotation.x = Math.sin(t) * 0.4 * amp
    if (body.current) body.current.position.y = Math.abs(Math.cos(t)) * 0.004 * amp
    if (head.current) {
      const idle = clock.elapsedTime
      head.current.rotation.z = Math.sin(t) * 0.02 * amp + Math.sin(idle * 0.7) * 0.05 * (1 - amp)
      head.current.rotation.y = Math.sin(idle * 0.5) * 0.12 * (1 - amp)
    }
  })

  const tex = useMemo(() => dressTexture(outfit), [outfit])
  useEffect(() => () => { Object.values(g).forEach(x => x.dispose()); tex.dispose() }, [g, tex])

  const skin = smooth(SKIN, 0.8)
  const black = smooth('#101014', 0.4)
  const gold = smooth('#e0ab35', 0.3)

  const arm = (
    <>
      <mesh geometry={g.arm} material={skin} />
      {outfit.sleeves && <mesh geometry={g.sleeve} material={smooth(outfit.base, 0.9)} />}
      <mesh material={skin} position={[0, -0.133, 0]} scale={[0.68, 1.25, 0.85]}>
        <sphereGeometry args={[0.0092, 14, 12]} />
      </mesh>
      <mesh material={skin} position={[0, -0.129, 0.0065]} rotation={[-0.5, 0, 0]}>
        <capsuleGeometry args={[0.0024, 0.006, 4, 8]} />
      </mesh>
    </>
  )

  return (
    <group ref={body}>
      {[-1, 1].map((s, i) => (
        <group key={s} ref={el => { thighs.current[i] = el }} position={[s * 0.0176, 0.216, 0]}>
          <mesh geometry={g.thigh} material={skin} />
          <group ref={el => { shins.current[i] = el }} position={[0, -0.102, 0]}>
            <mesh geometry={g.shin} material={skin} />
            <ClearHeel skin={skin} />
          </group>
        </group>
      ))}

      <group scale={[1, 1, 0.68]}>
        <mesh geometry={g.dress}>
          <meshStandardMaterial map={tex} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* right arm swings (thin gold bracelet); left holds the leash (black watch) */}
      {umbrella ? (
        <>
          <group position={[-0.0365, 0.36, 0]} rotation={[-0.75, 0, -0.55]}>{arm}</group>
          <Umbrella />
        </>
      ) : (
        <group ref={swingArm} position={[-0.0365, 0.36, 0]} rotation={[0, 0, -0.17]}>
          {arm}
          <mesh material={gold} position={[0, -0.114, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.0068, 0.0009, 6, 18]} />
          </mesh>
        </group>
      )}
      <group position={[0.0365, 0.36, 0]} rotation={[-0.55, 0, 0.17]}>
        {arm}
        <mesh material={black} position={[0, -0.112, 0]}>
          <cylinderGeometry args={[0.0073, 0.0071, 0.007, 18]} />
        </mesh>
        <mesh material={black} position={[0.0072, -0.112, 0]}>
          <boxGeometry args={[0.0032, 0.0105, 0.0095]} />
        </mesh>
      </group>

      <mesh material={skin} position={[0, 0.404, -0.002]}>
        <cylinderGeometry args={[0.0102, 0.0115, 0.04, 18]} />
      </mesh>
      <group ref={head} position={[0, 0.47, 0]} scale={1.36}>
        <MyHead ends={ends} />
      </group>
    </group>
  )
}

/* ---------- my cats, out for a walk ---------- */

type Coat = { fur: string; stripe: string; cream: string; eye: string; ringed?: boolean; collar?: boolean }
/** The pale one with the white-tipped tail. */
export const PALE_CAT: Coat = { fur: '#f0c280', stripe: '#dea155', cream: '#fff0d6', eye: '#a3b94a' }
/** The deeper ginger one with the ringed tail and bone tag. */
export const GINGER_CAT: Coat = { fur: '#e39a45', stripe: '#b96a22', cream: '#fbe0b8', eye: '#f2b531', ringed: true, collar: true }

/** Ginger cat walking in step with `gait`, tail up. */
export function WalkingCat({ coat, seed = 0 }: { coat: Coat; seed?: number }) {
  const legs = useRef<(THREE.Group | null)[]>([])
  const tail = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = gait.phase * 1.5 + seed
    const now = clock.elapsedTime + seed
    legs.current.forEach((l, i) => {
      if (l) l.rotation.x = Math.sin(t + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 * gait.amp
    })
    if (body.current) body.current.position.y = Math.abs(Math.sin(t)) * 0.006 * gait.amp
    if (tail.current) tail.current.rotation.z = Math.sin(now * 1.7) * 0.22
    if (head.current) {
      head.current.rotation.y = Math.sin(now * 0.55) * 0.45 * (1 - gait.amp * 0.6)
      head.current.rotation.x = Math.sin(t * 2) * 0.05 * gait.amp
    }
  })

  const tailGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.035, -0.045], [0, 0.1, -0.062], [0, 0.165, -0.05], [0, 0.205, -0.02]].map(p => new THREE.Vector3(...(p as [number, number, number]))))
    const g = new THREE.TubeGeometry(curve, 26, 0.0135, 7, false).toNonIndexed()
    const u = g.attributes.uv
    const colors = new Float32Array(u.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < u.count; i += 3) {
      const t = (u.getX(i) + u.getX(i + 1) + u.getX(i + 2)) / 3
      const ring = Math.floor(t * 13) % 2 === 0
      c.set(coat.ringed ? (t > 0.35 ? (ring ? coat.cream : coat.stripe) : coat.fur) : t > 0.74 ? coat.cream : ring && t > 0.3 ? coat.stripe : coat.fur)
      for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return g
  }, [coat])
  useEffect(() => () => tailGeo.dispose(), [tailGeo])

  const legGeo = useMemo(() => lathe([[0.0105, -0.104], [0.0115, -0.075], [0.0155, -0.045], [0.0215, -0.012], [0.0215, 0.012], [0.008, 0.032]], 10), [])
  useEffect(() => () => legGeo.dispose(), [legGeo])
  const bodyGeo = useMemo(() => {
    // rump to throat: [z, height, half-width, half-height]
    const S = [[-0.122, 0.152, 0.006, 0.008], [-0.112, 0.15, 0.027, 0.028], [-0.085, 0.146, 0.039, 0.042], [-0.045, 0.142, 0.037, 0.043], [0.0, 0.141, 0.034, 0.04], [0.045, 0.144, 0.037, 0.043], [0.078, 0.154, 0.036, 0.042], [0.1, 0.172, 0.03, 0.036], [0.118, 0.192, 0.026, 0.03], [0.135, 0.212, 0.022, 0.024]]
    const spine = [0, 1, 2, 3].map(k => new THREE.CatmullRomCurve3(S.map((q, i) => new THREE.Vector3(i, q[k], 0))))
    const N = 44
    const K = 14
    const ring = (t: number) => Array.from({ length: K }, (_, k) => {
      const [z, y, w, h] = spine.map(c => c.getPoint(t).y)
      const a = (k / K) * Math.PI * 2
      return new THREE.Vector3(Math.sin(a) * w, y + Math.cos(a) * h, z)
    })
    const pos: number[] = []
    const col: number[] = []
    const c = new THREE.Color()
    const face = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, t: number, k: number) => {
      const up = Math.cos(((k + 0.5) / K) * Math.PI * 2) // 1 on the back, -1 on the belly
      const band = Math.sin(t * 46 + Math.abs(up) * 1.6) > 0.45
      c.set(up < -0.55 ? coat.cream : up > -0.15 && band ? coat.stripe : coat.fur)
      if (up >= -0.55 && up <= -0.15) c.lerp(new THREE.Color(coat.cream), 0.3)
      ;[a, b, d].forEach(v => { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b) })
    }
    let prev = ring(0)
    for (let i = 1; i <= N; i++) {
      const next = ring(i / N)
      for (let k = 0; k < K; k++) {
        const m = (k + 1) % K
        face(prev[k], next[k], prev[m], i / N, k)
        face(prev[m], next[k], next[m], i / N, k)
      }
      prev = next
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g
  }, [coat])
  useEffect(() => () => bodyGeo.dispose(), [bodyGeo])

  const fur = mat(coat.fur)
  const stripe = mat(coat.stripe)
  const cream = mat(coat.cream)
  return (
    <group ref={body}>
      {[[-0.0225, 0.068], [0.0225, 0.068], [-0.0245, -0.078], [0.0245, -0.078]].map(([x, z], i) => (
        <group key={i} ref={el => { legs.current[i] = el }} position={[x, 0.115, z]}>
          <mesh geometry={legGeo} material={fur} />
          <mesh material={cream} position={[0, -0.106, 0.005]} scale={[1, 0.7, 1.35]}>
            <icosahedronGeometry args={[0.0145, 1]} />
          </mesh>
        </group>
      ))}
      <mesh geometry={bodyGeo}>
        <meshStandardMaterial vertexColors flatShading roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <group ref={tail} position={[0, 0.16, -0.105]}>
        <mesh geometry={tailGeo}>
          <meshStandardMaterial vertexColors flatShading roughness={0.85} />
        </mesh>
        <mesh material={cream} position={[0, 0.205, -0.02]}>
          <icosahedronGeometry args={[0.0142, 1]} />
        </mesh>
      </group>
      {coat.collar && (
        <group position={[0, 0.192, 0.119]} rotation={[-0.75, 0, 0]}>
          <mesh material={mat('#555b66')}>
            <torusGeometry args={[0.0285, 0.005, 6, 18]} />
          </mesh>
          {/* bone-shaped tag */}
          <group position={[0, -0.037, 0.011]} rotation={[0.8, 0, 0]}>
            <mesh material={mat('#f6f7f9')}><boxGeometry args={[0.018, 0.008, 0.004]} /></mesh>
            {[[-0.01, 0.004], [-0.01, -0.004], [0.01, 0.004], [0.01, -0.004]].map(([x, y], i) => (
              <mesh key={i} material={mat('#f6f7f9')} position={[x, y, 0]}><sphereGeometry args={[0.0052, 7, 6]} /></mesh>
            ))}
          </group>
        </group>
      )}
      <group ref={head} position={[0, 0.226, 0.142]}>
        <mesh material={fur} scale={[1.08, 0.94, 0.96]}>
          <icosahedronGeometry args={[0.047, 2]} />
        </mesh>
        {[-1, 1].map(s => (
          <group key={s}>
            <mesh material={cream} position={[s * 0.0115, -0.015, 0.038]} scale={[1, 0.8, 0.8]}>
              <icosahedronGeometry args={[0.0155, 1]} />
            </mesh>
            <mesh material={fur} position={[s * 0.031, 0.045, -0.004]} rotation={[-0.1, s * 0.3, -s * 0.28]} scale={[1, 1, 0.55]}>
              <coneGeometry args={[0.02, 0.046, 5]} />
            </mesh>
            <mesh material={mat(PINK)} position={[s * 0.0305, 0.042, 0.0045]} rotation={[-0.1, s * 0.3, -s * 0.28]} scale={[1, 1, 0.4]}>
              <coneGeometry args={[0.012, 0.031, 5]} />
            </mesh>
            <mesh material={mat(coat.eye, 0.25)} position={[s * 0.0185, 0.007, 0.0385]} scale={[1, 0.95, 0.5]}>
              <sphereGeometry args={[0.0095, 12, 10]} />
            </mesh>
            <mesh material={mat('#15110d')} position={[s * 0.0187, 0.007, 0.0425]} scale={[0.42, 1, 0.3]}>
              <sphereGeometry args={[0.0078, 8, 8]} />
            </mesh>
            <mesh material={mat('#ffffff')} position={[s * 0.0187 + 0.002, 0.0105, 0.0446]}>
              <sphereGeometry args={[0.0017, 6, 6]} />
            </mesh>
          </group>
        ))}
        <mesh material={mat(PINK)} position={[0, -0.0075, 0.0515]} scale={[1.25, 0.85, 0.8]}>
          <icosahedronGeometry args={[0.0052, 1]} />
        </mesh>
        {/* forehead stripes */}
        {[-0.011, 0, 0.011].map(x => (
          <mesh key={x} material={stripe} position={[x, 0.0335, 0.0275]} rotation={[-0.85, 0, -x * 12]}>
            <boxGeometry args={[0.0034, 0.017, 0.0022]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Red leash from my hand to Cherry's collar, with a little sag. */
export function Leash({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const geo = useMemo(() => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.07, 0))
    const curve = new THREE.CatmullRomCurve3([a, mid, b])
    return new THREE.TubeGeometry(curve, 20, 0.003, 5, false)
  }, [from, to])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} material={mat('#e11d48')} />
}

export function Bunny() {
  const body = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (body.current) body.current.position.y = Math.abs(Math.sin(clock.elapsedTime * 3.2)) * 0.06
  })
  const fur = mat('#f5f3ff')
  const pink = mat('#ff8fc7')
  return (
    <group ref={body}>
      <mesh material={fur} position={[0, 0.09, 0]} scale={[1, 0.9, 1.2]}>
        <icosahedronGeometry args={[0.09, 1]} />
      </mesh>
      <mesh material={fur} position={[0, 0.19, 0.08]}>
        <icosahedronGeometry args={[0.065, 1]} />
      </mesh>
      {[-1, 1].map(s => (
        <group key={s} position={[s * 0.03, 0.3, 0.06]} rotation={[-0.2, 0, s * 0.15]}>
          <mesh material={fur}>
            <capsuleGeometry args={[0.018, 0.1, 2, 6]} />
          </mesh>
          <mesh material={pink} position={[0, 0, 0.012]} scale={[0.6, 0.85, 0.5]}>
            <capsuleGeometry args={[0.018, 0.1, 2, 6]} />
          </mesh>
        </group>
      ))}
      <mesh material={pink} position={[0, 0.19, 0.145]}>
        <sphereGeometry args={[0.012, 6, 6]} />
      </mesh>
      {[-1, 1].map(s => (
        <mesh key={s} material={mat('#1e1b4b')} position={[s * 0.035, 0.21, 0.125]}>
          <sphereGeometry args={[0.01, 6, 6]} />
        </mesh>
      ))}
      <mesh material={fur} position={[0, 0.1, -0.12]}>
        <icosahedronGeometry args={[0.035, 0]} />
      </mesh>
    </group>
  )
}

export function Owl() {
  const head = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // look around, pausing between turns
    if (head.current) head.current.rotation.y = Math.sin(t * 0.6) > 0.3 ? 0.9 : Math.sin(t * 0.6) < -0.3 ? -0.9 : 0
  })
  const brown = mat('#8b5a3c')
  const belly = mat('#e7c9a5')
  return (
    <group>
      <mesh material={brown} position={[0, 0.08, 0]} scale={[1, 1.2, 0.95]}>
        <icosahedronGeometry args={[0.07, 1]} />
      </mesh>
      <mesh material={belly} position={[0, 0.07, 0.04]} scale={[0.75, 1, 0.6]}>
        <icosahedronGeometry args={[0.06, 1]} />
      </mesh>
      <group ref={head} position={[0, 0.17, 0]}>
        <mesh material={brown}>
          <icosahedronGeometry args={[0.065, 1]} />
        </mesh>
        {[-1, 1].map(s => (
          <group key={s}>
            <mesh material={mat('#ffffff')} position={[s * 0.028, 0.005, 0.05]}>
              <sphereGeometry args={[0.024, 8, 8]} />
            </mesh>
            <mesh material={mat('#ffd23f', 0.6)} position={[s * 0.028, 0.005, 0.068]}>
              <sphereGeometry args={[0.013, 8, 8]} />
            </mesh>
            <mesh material={mat('#111111')} position={[s * 0.028, 0.005, 0.078]}>
              <sphereGeometry args={[0.006, 6, 6]} />
            </mesh>
            <mesh material={brown} position={[s * 0.04, 0.06, 0]} rotation={[0, 0, -s * 0.4]}>
              <coneGeometry args={[0.015, 0.045, 4]} />
            </mesh>
          </group>
        ))}
        <mesh material={mat('#ff9f1c')} position={[0, -0.018, 0.065]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.01, 0.025, 4]} />
        </mesh>
      </group>
    </group>
  )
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

  const green = mat('#15803d')
  const greenDark = mat('#166534')
  return (
    <group>
      <mesh material={mat('#6b3f22')} position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.025, 0.032, 0.1, 6]} />
      </mesh>
      {[
        [0.2, 0.2, 0.18],
        [0.16, 0.18, 0.29],
        [0.12, 0.16, 0.4],
        [0.08, 0.14, 0.5],
      ].map(([r, h, y], i) => (
        <mesh key={i} material={i % 2 ? green : greenDark} position={[0, y, 0]}>
          <coneGeometry args={[r, h, 9]} />
        </mesh>
      ))}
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
      <group ref={star} position={[0, 0.6, 0]}>
        {[0, Math.PI / 2].map(r => (
          <mesh key={r} rotation={[0, r, 0]} scale={[1, 1, 0.35]}>
            <octahedronGeometry args={[0.035, 0]} />
            <meshStandardMaterial color="#ffd23f" emissive="#ffb800" emissiveIntensity={2.2} />
          </mesh>
        ))}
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
