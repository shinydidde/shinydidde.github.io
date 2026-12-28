// How Cherry and I move. Calm on purpose: the words are what people came for,
// so we go side by side at the visitor's pace: walking on a normal scroll, running
// on a fast one, and turning round to walk back when the page is scrolled back.
// I wave once at the trailhead, and Cherry sits down when the visitor stops to read.

import * as THREE from 'three'

const { clamp, lerp, smoothstep } = THREE.MathUtils

/** How a body is held right now, each from 0 to 1. The models read these every frame. */
const POSE = {
  sit: 0, // haunches down
  bow: 0, // elbows down, tail up
  roll: 0, // over on the back
  crouch: 0, // low
  fly: 0, // stretched out in a leap
  sniff: 0, // nose to the ground
  wave: 0,
  arms: 0, // arms out to the sides
  toss: 0, // swing of a throw, -1 (behind) to 1 (let go)
  lift: 0, // metres off the ground
  rise: 0, // jumping up: one knee and the other arm high
  drop: 0, // coming down: legs reaching for the ground
  bend: 0, // knees soft, after landing or riding the carpet
  wind: 0, // how much my hair flies behind me
}
export type Body = typeof POSE & {
  phase: number // advances with distance covered
  amp: number // 0 standing, 1 walking
  run: number // 0 walking, 1 running
  carry: boolean
  mouth: THREE.Vector3 // where a ball is held, in the world
  hand: THREE.Vector3
}
export const newBody = (pose: Partial<typeof POSE> = {}): Body => ({ ...POSE, ...pose, phase: 0, amp: 0, run: 0, carry: false, mouth: new THREE.Vector3(), hand: new THREE.Vector3() })

type Walker = {
  body: Body
  ahead: number; side: number // place in the party, in metres
  stride: [number, number, number] // steps per metre, and the most per second walking and running
  heading: number
  x: number; y: number; z: number
}

type Land = { end: number; pathX: (d: number) => number; pathHeading: (d: number) => number; groundY: (x: number, z: number) => number }

const WAVE = 3.6 // seconds
const RUN = [13, 8] // metres a second: faster than the first we run, slower than the second we walk again
const BACK = 0.5 // metres the other way before we turn round, so a twitch of the finger does nothing
const REST = 2.5 // seconds of standing still before Cherry sits

export function createParty({ pathX, pathHeading, groundY, end }: Land, lively: boolean) {
  const walker = (ahead: number, side: number, stride: Walker['stride']): Walker => ({ body: newBody(), ahead, side, stride, heading: 0, x: 0, y: 0, z: 0 })
  const me = walker(0, -0.42, [3.6, 7.5, 12])
  const cherry = walker(0.1, 0.62, [3.6, 9, 14])
  const all = [me, cherry]
  let waved = 0
  let still = 0
  let forward = true
  let other = 0 // metres gone against the way we face
  let pace = 0 // smoothed speed
  let running = false

  /** `at`: metres along the trail, `v`: metres a second. */
  const update = (at: number, v: number, dt: number) => {
    const { splashDone, sceneReady } = document.documentElement.dataset
    const greeting = at < 7.4 // at the trailhead we face the visitor
    if (lively && splashDone && sceneReady) waved += dt
    still = Math.abs(v) < 0.15 ? still + dt : 0
    other = v * (forward ? 1 : -1) < 0 ? other + Math.abs(v) * dt : 0
    if (other > BACK) { forward = !forward; other = 0 }
    pace += (Math.abs(v) - pace) * (1 - Math.exp(-dt * 6))
    running = pace > (running ? RUN[1] : RUN[0])
    const soft = 1 - Math.exp(-dt * 6)
    const apart = 1 + (window.innerWidth < 768 ? 0.35 : 1.15) * smoothstep(at, end - 5, end) // one each side of the fire, so it can be seen
    for (const w of all) {
      const d = at + w.ahead
      w.x = pathX(d) + w.side * apart
      w.z = -d
      w.y = groundY(w.x, w.z) + 0.02
      const slope = pathHeading(d)
      const off = (greeting || !forward ? -slope : Math.PI - slope) - w.heading
      w.heading += Math.atan2(Math.sin(off), Math.cos(off)) * soft
      const b = w.body
      b.amp += (clamp(Math.abs(v) / 0.8, 0, 1) - b.amp) * soft
      b.run += ((running ? 1 : 0) - b.run) * (1 - Math.exp(-dt * 5))
      b.phase += Math.min(Math.abs(v) * w.stride[0], lerp(w.stride[1], w.stride[2], b.run)) * dt
    }
    me.body.wave = greeting ? smoothstep(waved, 0.3, 0.95) * (1 - smoothstep(waved, WAVE - 0.65, WAVE)) : 0
    const rest = lively && !greeting && forward && still > REST ? 1 : 0
    cherry.body.sit += (rest - cherry.body.sit) * (1 - Math.exp(-dt * (rest ? 3 : 8)))
  }
  return { all, update }
}
