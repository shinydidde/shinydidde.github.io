// The rules of the game: running, jumping, landing, bumping into things.
// No drawing and no browser here, so it can be checked by scripts/game-check.ts.

import type { Layout, Solid } from './stages'

export type Keys = { left: boolean; right: boolean; jump: boolean }
export type Happened = { jumped?: boolean; bounced?: boolean; picked?: boolean; bumped?: boolean; fell?: boolean; landed?: boolean; done?: boolean }

const SPEED = 5.8
const PUSH = 38 // how quickly full speed is reached
const GRAVITY = 34
const JUMP = 13.4 // about 2.6 m high, 4.9 m far
const SPRING = 19.5
const HALF = 0.27 // half as wide as I am
const TALL = 1.7
const STEP = 1 / 120

export function createRun(stage: Layout) {
  const me = { x: 0, y: 0, vx: 0, vy: 0, face: 1, grounded: true, on: null as Solid | null }
  const run = { me, time: 0, clock: 0, got: stage.cherries.map(() => false), count: 0, done: false, hurt: 0, safe: { x: 0, y: 0 } }
  let late = 0 // still allowed to jump just after an edge
  let early = 0 // a press just before landing counts
  let held = false
  let leapt = false // in the air from my own jump, not from a mushroom
  let rest = 0

  /** Where a solid is now, and how fast it is moving. */
  const at = (s: Solid, t = run.clock) => (s.move ? { x: s.x + s.move.dx * Math.sin((t * 2 * Math.PI) / s.move.t), y: s.y + s.move.dy * Math.sin((t * 2 * Math.PI) / s.move.t) } : s)
  const critterAt = (c: Layout['critters'][number]) => c.x + c.range * Math.sin(run.clock * 0.9 + c.x)

  const tick = (keys: Keys, now: Happened) => {
    const before = run.clock
    run.clock += STEP
    if (!run.done) run.time += STEP
    run.hurt = Math.max(0, run.hurt - STEP)
    if (keys.jump && !held) early = 0.13
    held = keys.jump
    early -= STEP
    late = me.grounded ? 0.1 : late - STEP

    const want = run.done ? 0 : ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * SPEED
    if (run.hurt < 0.45) {
      const by = PUSH * (me.grounded ? 1 : 0.75) * STEP
      me.vx += Math.max(-by, Math.min(by, want - me.vx))
      if (want) me.face = Math.sign(want)
    }
    if (early > 0 && late > 0 && !run.done) { me.vy = JUMP; early = late = 0; me.grounded = false; me.on = null; leapt = true; now.jumped = true }
    // let go early for a small hop
    me.vy -= GRAVITY * (me.vy > 0 && !held && leapt ? 1.9 : 1) * STEP
    me.vy = Math.max(me.vy, -24)

    if (me.on?.move) { const [a, b] = [at(me.on, before), at(me.on)]; me.x += b.x - a.x; me.y += b.y - a.y }
    // sideways: land and blocks stop me, shelves do not
    me.x += me.vx * STEP
    for (const s of stage.solids) {
      if (s.kind === 'shelf' || me.y >= s.y - 0.02 || (s.h && me.y + TALL < s.y - s.h)) continue
      if (me.x + HALF <= s.x || me.x - HALF >= s.x + s.w) continue
      if (me.x < s.x + s.w / 2) me.x = s.x - HALF
      else me.x = s.x + s.w + HALF
      me.vx = 0
    }
    me.x = Math.max(me.x, -5)
    // down
    const from = me.y
    me.y += me.vy * STEP
    const flying = !me.grounded
    me.grounded = false
    let on: Solid | null = null
    for (const s of stage.solids) {
      const [p, was] = [at(s), at(s, before)]
      if (me.x + HALF * 0.8 <= p.x || me.x - HALF * 0.8 >= p.x + s.w) continue
      if (me.vy <= 0 && from >= Math.min(was.y, p.y) - 0.04 && me.y <= p.y) { me.y = p.y; me.vy = 0; me.grounded = true; on = s }
    }
    me.on = on
    if (me.grounded && flying) now.landed = true
    if (on?.kind === 'land') {
      rest += STEP
      if (rest > 0.05) run.safe = { x: Math.max(on.x + Math.min(1, on.w / 2), Math.min(on.x + on.w - Math.min(1.2, on.w / 2), me.x)), y: on.y }
    } else rest = 0

    for (const s of stage.springs) if (me.vy <= 0 && Math.abs(me.x - s.x) < 0.75 && me.y >= s.y - 0.05 && me.y < s.y + 0.55) { me.vy = SPRING; leapt = false; me.y = s.y + 0.56; me.grounded = false; now.bounced = true }
    for (const c of stage.critters) {
      if (run.hurt > 0 || run.done || Math.abs(me.x - critterAt(c)) > 0.5 || me.y > c.y + 0.42 || me.y < c.y - 0.5) continue
      run.hurt = 0.9
      me.vx = -Math.sign(critterAt(c) - me.x || 1) * 5
      me.vy = 6.5
      leapt = false
      me.grounded = false
      now.bumped = true
    }
    stage.cherries.forEach((c, i) => { if (!run.got[i] && Math.abs(me.x - c.x) < 0.62 && c.y > me.y - 0.35 && c.y < me.y + 2) { run.got[i] = true; run.count++; now.picked = true } })
    if (me.y < run.safe.y - 9) { Object.assign(me, { x: run.safe.x, y: run.safe.y + 0.6, vx: 0, vy: 0 }); now.fell = true }
    if (!run.done && me.x > stage.end && me.grounded) { run.done = true; now.done = true }
  }

  let spare = 0
  const step = (keys: Keys, dt: number): Happened => {
    const now: Happened = {}
    for (spare += Math.min(dt, 0.1); spare >= STEP; spare -= STEP) tick(keys, now)
    return now
  }
  return { stage, run, me, step, at, critterAt }
}
export type Run = ReturnType<typeof createRun>
