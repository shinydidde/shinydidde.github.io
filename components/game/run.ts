// The rules of the game: running, jumping, landing, bumping into things.
// No drawing and no browser here, so it can be checked by scripts/game-check.ts.

import type { Layout, Power, Solid } from './stages'

export type Keys = { left: boolean; right: boolean; jump: boolean }
export type Happened = { jumped?: boolean; bounced?: boolean; picked?: boolean; bumped?: boolean; fell?: boolean; landed?: boolean; done?: boolean; box?: boolean; hopped?: boolean; life?: boolean; flag?: boolean; grabbed?: boolean; over?: boolean; power?: Power; flap?: boolean }

const SPEED = 5.8
const PUSH = 38 // how quickly full speed is reached
const GRAVITY = 34
const JUMP = 13.4 // about 2.6 m high, 4.9 m far
const SPRING = 19.5 // a breeze that carries me up
export const LASTS: Record<Power, number> = { wings: 16, star: 10, nose: 16 } // seconds
const FETCH = 4.6 // how far Cherry smells a cherry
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
    opened: again?.opened ?? boxes.map(() => false), knock: boxes.map(() => 0), dozing: stage.critters.map(() => false), power: null as null | { kind: Power; left: number },
  }
  run.time = again?.time ?? 0
  let late = 0 // still allowed to jump just after an edge
  let early = 0 // a press just before landing counts
  let held = false
  let leapt = false // in the air from my own jump, not from a breeze
  let rest = 0
  let flaps = 3

  /** Where a solid is now, and how fast it is moving. */
  const at = (s: Solid, t = run.clock) => (s.move ? { x: s.x + s.move.dx * Math.sin((t * 2 * Math.PI) / s.move.t), y: s.y + s.move.dy * Math.sin((t * 2 * Math.PI) / s.move.t) } : s)
  const swing = (c: Layout['critters'][number]) => c.range * Math.sin(run.clock * 0.9 + c.x)
  const critterAt = (c: Layout['critters'][number]) => (c.up ? c.x : c.x + swing(c))
  const critterUp = (c: Layout['critters'][number]) => (c.up ? c.y + swing(c) : c.y)
  const floorAt = (x: number) => Math.max(...stage.solids.filter(s => s.kind === 'land' && x > s.x && x < s.x + s.w).map(s => s.y))

  const pick = (n: number, now: Happened) => {
    run.bank += n
    now.picked = true
    if (run.bank >= EXTRA) { run.bank -= EXTRA; heart(now) }
  }
  const heart = (now: Happened) => { if (run.hearts < MOST) run.hearts++; now.life = true }
  const open = (i: number, now: Happened) => {
    run.knock[i] = 0.25
    now.box = true
    if (run.opened[i]) return
    run.opened[i] = true
    const { prize } = boxes[i]
    if (prize === 'heart') heart(now)
    else if (prize === 'cherries') { run.extra += 5; pick(5, now) }
    else if (prize) { run.power = { kind: prize, left: LASTS[prize] }; now.power = prize }
  }
  const collect = (now: Happened) => stage.cherries.forEach((c, i) => {
    if (run.got[i]) return
    const near = run.power?.kind === 'nose' ? Math.hypot(c.x - me.x, c.y - me.y - 0.8) < FETCH : Math.abs(me.x - c.x) < 0.62 && c.y > me.y - 0.35 && c.y < me.y + 2
    if (near) { run.got[i] = true; run.count++; pick(1, now) }
  })
  const catchPole = (now: Happened) => { // the higher I catch it, the more cherries
    if (run.done || me.x <= stage.end - 0.22) return
    const floor = floorAt(stage.end)
    Object.assign(me, { x: stage.end - 0.22, y: Math.min(me.y, floor + POLE - TALL - 0.2), vx: 0, vy: 0, face: 1, grounded: false, on: null })
    const high = Math.round(Math.max(0, me.y - floor) * 4)
    if (high) { run.extra += high; pick(high, now) }
    run.grab = true
    now.grabbed = true
  }
  const lose = (now: Happened) => { run.hearts--; if (run.hearts <= 0) { run.over = true; now.over = true } }

  const tick = (keys: Keys, now: Happened) => {
    const before = run.clock
    run.clock += STEP
    run.knock.forEach((k, i) => { run.knock[i] = Math.max(0, k - STEP) })
    run.hurt = Math.max(0, run.hurt - STEP)
    if (run.power && !run.grab && !run.done && (run.power.left -= STEP) <= 0) run.power = null
    const power = run.power?.kind
    if (run.over) keys = { left: false, right: false, jump: false } // I still land
    else if (!run.done) run.time += STEP
    if (keys.jump && !held) early = 0.13
    held = keys.jump
    if (run.grab) { // down the pole
      const floor = floorAt(stage.end)
      me.y = Math.max(floor, me.y - 4.4 * STEP)
      if (me.y <= floor) { run.grab = false; run.done = true; me.grounded = true; now.done = true }
      return
    }
    if (stage.fly && !run.done) return glide(keys, now)
    early -= STEP
    late = me.grounded ? 0.1 : late - STEP

    const want = run.done ? 0 : ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * SPEED * (power === 'star' ? 1.25 : 1)
    if (run.hurt < 1.15) {
      const by = PUSH * (me.grounded ? 1 : 0.75) * STEP
      me.vx += Math.max(-by, Math.min(by, want - me.vx))
      if (want) me.face = Math.sign(want)
    }
    if (early > 0 && late > 0 && !run.done) { me.vy = JUMP; early = late = 0; me.grounded = false; me.on = null; leapt = true; now.jumped = true }
    else if (early > 0 && !me.grounded && power === 'wings' && flaps > 0 && !run.done) { me.vy = 11; early = 0; flaps--; leapt = false; now.flap = true }
    if (me.grounded) flaps = 3
    // let go early for a small hop
    me.vy -= GRAVITY * (me.vy > 0 && !held && leapt ? 1.9 : 1) * STEP
    me.vy = Math.max(me.vy, power === 'wings' && held ? -3.6 : -24)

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
      open(i, now)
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
      if (power === 'star') { run.dozing[i] = true; now.hopped = true; continue }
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
    collect(now)
    if (me.y < run.safe.y - 9) { Object.assign(me, { x: run.safe.x, y: run.safe.y + 0.6, vx: 0, vy: 0 }); if (!run.over) { run.hurt = 1.1; now.fell = true; lose(now) } }
    if (!run.flag && me.x > stage.flag.x && me.grounded) { run.flag = true; now.flag = true }
    catchPole(now)
  }

  /** On the carpet it goes forward by itself; holding jump climbs, letting go sinks. */
  const glide = (keys: Keys, now: Happened) => {
    const star = run.power?.kind === 'star'
    const want = run.over ? 0 : 6 + (keys.right ? 2.4 : 0) - (keys.left ? 3 : 0) + (star ? 1.5 : 0)
    me.vx += Math.max(-14 * STEP, Math.min(14 * STEP, want - me.vx))
    me.vy = Math.max(-5, Math.min(5.4, me.vy + (keys.jump ? 21 : run.over ? -4 : -14) * STEP))
    me.grounded = false
    const from = me.y
    me.x += me.vx * STEP
    me.y += me.vy * STEP
    if (me.y < 0.2) { me.y = 0.2; me.vy = Math.max(0, me.vy) }
    if (me.y > 9.4) { me.y = 9.4; me.vy = Math.min(0, me.vy) }
    const bump = () => { if (run.hurt > 0 || star || run.over) return; run.hurt = 1.6; now.bumped = true; lose(now) }
    for (const s of stage.solids) {
      if (s.kind === 'box' || me.x + 0.6 <= s.x || me.x - 0.6 >= s.x + s.w || me.y >= s.y) continue
      if (from >= s.y - 0.35) { me.y = s.y; me.vy = Math.max(0, me.vy) } // skims over the top
      else if (me.x < s.x + s.w / 2) { me.x = s.x - 0.6; me.vx = -4; me.vy = 3.4; bump() }
    }
    for (const c of stage.critters) if (Math.abs(me.x - critterAt(c)) < 0.95 && Math.abs(me.y + 0.8 - critterUp(c)) < 1.15) bump()
    boxes.forEach((s, i) => { if (!run.opened[i] && Math.abs(me.x - s.x - s.w / 2) < 1 && me.y < s.y && me.y + TALL > s.y - s.h!) open(i, now) })
    collect(now)
    if (!run.flag && me.x > stage.flag.x) { run.flag = true; now.flag = true }
    catchPole(now)
  }

  let spare = 0
  const step = (keys: Keys, dt: number): Happened => {
    const now: Happened = {}
    for (spare += Math.min(dt, 0.1); spare >= STEP; spare -= STEP) tick(keys, now)
    return now
  }
  return { stage, boxes, run, me, step, at, critterAt, critterUp }
}
export type Run = ReturnType<typeof createRun>
