// The rules of the game: running, jumping, landing, bumping into things.
// No drawing and no browser here, so it can be checked by scripts/game-check.ts.

import type { Layout, Solid } from './stages'

export type Keys = { left: boolean; right: boolean; jump: boolean }
export type Happened = { jumped?: boolean; bounced?: boolean; picked?: boolean; bumped?: boolean; fell?: boolean; landed?: boolean; done?: boolean; box?: boolean; hopped?: boolean; life?: boolean; flag?: boolean; grabbed?: boolean; over?: boolean }

const SPEED = 5.8
const PUSH = 38 // how quickly full speed is reached
const GRAVITY = 34
const JUMP = 13.4 // about 2.6 m high, 4.9 m far
const SPRING = 19.5
const HALF = 0.27 // half as wide as I am
const TALL = 1.7
const STEP = 1 / 120
export const HEARTS = 3
export const MOST = 5 // hearts
export const EXTRA = 50 // this many cherries make a new heart
export const POLE = 4.6

type Before = { hearts?: number; bank?: number; again?: { got: boolean[]; opened: boolean[]; count: number; extra: number; time: number; flag: boolean } }

/** `hearts` and `bank` (cherries toward the next heart) come along from the stage before; `again` is a run that ran out of hearts. */
export function createRun(stage: Layout, { hearts = HEARTS, bank = 0, again }: Before = {}) {
  const boxes = stage.solids.filter(s => s.kind === 'box')
  const start = again?.flag ? stage.flag : { x: 0, y: 0 }
  const me = { ...start, vx: 0, vy: 0, face: 1, grounded: true, on: null as Solid | null }
  const run = { me, time: 0, clock: 0, got: again?.got ?? stage.cherries.map(() => false), count: again?.count ?? 0, done: false, hurt: 0, safe: { ...start },
    hearts, bank, extra: again?.extra ?? 0, over: false, flag: again?.flag ?? false, grab: false,
    opened: again?.opened ?? boxes.map(() => false), knock: boxes.map(() => 0), dozing: stage.critters.map(() => false),
  }
  run.time = again?.time ?? 0
  let late = 0 // still allowed to jump just after an edge
  let early = 0 // a press just before landing counts
  let held = false
  let leapt = false // in the air from my own jump, not from a mushroom
  let rest = 0

  /** Where a solid is now, and how fast it is moving. */
  const at = (s: Solid, t = run.clock) => (s.move ? { x: s.x + s.move.dx * Math.sin((t * 2 * Math.PI) / s.move.t), y: s.y + s.move.dy * Math.sin((t * 2 * Math.PI) / s.move.t) } : s)
  const critterAt = (c: Layout['critters'][number]) => c.x + c.range * Math.sin(run.clock * 0.9 + c.x)

  const pick = (n: number, now: Happened) => {
    run.bank += n
    now.picked = true
    if (run.bank >= EXTRA) { run.bank -= EXTRA; heart(now) }
  }
  const heart = (now: Happened) => { if (run.hearts < MOST) run.hearts++; now.life = true }
  const lose = (now: Happened) => { run.hearts--; if (run.hearts <= 0) { run.over = true; now.over = true } }

  const tick = (keys: Keys, now: Happened) => {
    const before = run.clock
    run.clock += STEP
    run.knock.forEach((k, i) => { run.knock[i] = Math.max(0, k - STEP) })
    run.hurt = Math.max(0, run.hurt - STEP)
    if (run.over) keys = { left: false, right: false, jump: false } // I still land
    else if (!run.done) run.time += STEP
    if (keys.jump && !held) early = 0.13
    held = keys.jump
    if (run.grab) { // down the pole
      const floor = Math.max(...stage.solids.filter(s => s.kind === 'land' && stage.end > s.x && stage.end < s.x + s.w).map(s => s.y))
      me.y = Math.max(floor, me.y - 4.4 * STEP)
      if (me.y <= floor) { run.grab = false; run.done = true; me.grounded = true; now.done = true }
      return
    }
    early -= STEP
    late = me.grounded ? 0.1 : late - STEP

    const want = run.done ? 0 : ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * SPEED
    if (run.hurt < 1.15) {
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
    // my head against a box: out comes the prize
    boxes.forEach((s, i) => {
      const under = s.y - s.h!
      if (me.vy <= 0 || me.y + TALL < under || from + TALL > under + 0.05 || me.x + HALF <= s.x || me.x - HALF >= s.x + s.w) return
      me.y = under - TALL - 0.01
      me.vy = -1
      run.knock[i] = 0.25
      now.box = true
      if (run.opened[i]) return
      run.opened[i] = true
      if (s.prize === 'heart') heart(now)
      else { run.extra += 5; pick(5, now) }
    })
    if (me.grounded && flying) now.landed = true
    if (on?.kind === 'land') {
      rest += STEP
      if (rest > 0.05) run.safe = { x: Math.max(on.x + Math.min(1, on.w / 2), Math.min(on.x + on.w - Math.min(1.2, on.w / 2), me.x)), y: on.y }
    } else rest = 0

    for (const s of stage.springs) if (me.vy <= 0 && Math.abs(me.x - s.x) < 0.75 && me.y >= s.y - 0.05 && me.y < s.y + 0.55) { me.vy = SPRING; leapt = false; me.y = s.y + 0.56; me.grounded = false; now.bounced = true }
    for (const [i, c] of stage.critters.entries()) {
      if (run.dozing[i] || run.done || run.over || Math.abs(me.x - critterAt(c)) > 0.62 || me.y > c.y + 0.5 || me.y < c.y - 0.5) continue
      // from above it is a gentle hop: the little one curls up for a nap, and I bounce on
      if (me.vy < -2 && me.y > c.y + 0.08) { run.dozing[i] = true; me.vy = held ? 13 : 9; leapt = false; me.grounded = false; now.hopped = true; continue }
      if (run.hurt > 0 || Math.abs(me.x - critterAt(c)) > 0.5 || me.y > c.y + 0.42) continue
      run.hurt = 1.6
      lose(now)
      me.vx = -Math.sign(critterAt(c) - me.x || 1) * 5
      me.vy = 6.5
      leapt = false
      me.grounded = false
      now.bumped = true
    }
    stage.cherries.forEach((c, i) => { if (!run.got[i] && Math.abs(me.x - c.x) < 0.62 && c.y > me.y - 0.35 && c.y < me.y + 2) { run.got[i] = true; run.count++; pick(1, now) } })
    if (me.y < run.safe.y - 9) { Object.assign(me, { x: run.safe.x, y: run.safe.y + 0.6, vx: 0, vy: 0 }); if (!run.over) { run.hurt = 1.1; now.fell = true; lose(now) } }
    if (!run.flag && me.x > stage.flag.x && me.grounded) { run.flag = true; now.flag = true }
    if (!run.done && me.x > stage.end - 0.22) { // the pole; the higher I catch it, the more cherries
      const floor = me.on?.kind === 'land' ? me.y : Math.max(...stage.solids.filter(s => s.kind === 'land' && stage.end > s.x && stage.end < s.x + s.w).map(s => s.y))
      Object.assign(me, { x: stage.end - 0.22, y: Math.min(me.y, floor + POLE - TALL - 0.2), vx: 0, vy: 0, face: 1, grounded: false, on: null })
      const high = Math.round(Math.max(0, me.y - floor) * 4)
      if (high) { run.extra += high; pick(high, now) }
      run.grab = true
      now.grabbed = true
    }
  }

  let spare = 0
  const step = (keys: Keys, dt: number): Happened => {
    const now: Happened = {}
    for (spare += Math.min(dt, 0.1); spare >= STEP; spare -= STEP) tick(keys, now)
    return now
  }
  return { stage, boxes, run, me, step, at, critterAt }
}
export type Run = ReturnType<typeof createRun>
