// The rules of the game: running, jumping, landing, bumping into things.
// No drawing and no browser here, so it can be checked by scripts/game-check.ts.

import type { Foe, Layout, Power, Solid, Wind } from './stages'

export type Keys = { left: boolean; right: boolean; jump: boolean; bomb?: boolean }
export type Happened = { jumped?: boolean; bounced?: boolean; picked?: boolean; bumped?: boolean; fell?: boolean; landed?: boolean; done?: boolean; box?: boolean; hopped?: boolean; life?: boolean; flag?: boolean; grabbed?: boolean; over?: boolean; power?: Power; flap?: boolean; bone?: boolean; crack?: boolean; threw?: boolean; smashed?: boolean; guarded?: boolean; blast?: { x: number; y: number }; bolt?: boolean }

const SPEED = 5.8
const PUSH = 38 // how quickly full speed is reached
const GRAVITY = 34
const JUMP = 13.4 // about 2.6 m high, 4.9 m far
const SPRING = 19.5 // a breeze that carries me up
export const LASTS: Partial<Record<Power, number>> = { wings: 16, star: 10, nose: 16 } // seconds
const FETCH = 4.6 // how far Cherry smells a cherry
const HALF = 0.27 // half as wide as I am
const TALL = 1.7
const STEP = 1 / 120
export const HEARTS = 3
/** How hard it is. `pace`: of the enemies. `holds`: seconds before a dry branch or thin ledge breaks off. */
export const LEVELS = [
  { name: 'Easy', about: '5 hearts, few enemies', hearts: 5, pace: 0.75, holds: 1 },
  { name: 'Normal', about: '3 hearts', hearts: HEARTS, pace: 1, holds: 0.6 },
  { name: 'Hard', about: '2 hearts, more and faster enemies', hearts: 2, pace: 1.35, holds: 0.42 },
] as const
export const BOMBS = 5 // in a box
const FUSE = 1.15
export const BLAST = 2.4 // metres
export const BOLT = { every: 3, warn: 0.75, strike: 0.35, up: 3.6 } // of a storm cloud, seconds and metres
export const GIANT = 1.95 // metres high
export const MOST = 5 // hearts
export const EXTRA = 50 // this many cherries make a new heart
export const POLE = 4.6
export const BLINK = { on: 2.5, off: 1.1 } // seconds a light stays, and is away
const BACK = 2.6 // seconds until it has grown back

type Before = { level?: number; hearts?: number; bank?: number; again?: { bones: boolean[]; got: boolean[]; opened: boolean[]; count: number; extra: number; time: number; flag: number } }

/** `hearts` and `bank` (cherries toward the next heart) come along from the stage before; `again` is a run that ran out of hearts. */
export function createRun(stage: Layout, { level = 1, hearts = LEVELS[level].hearts, bank = 0, again }: Before = {}) {
  const { pace, holds } = LEVELS[level]
  const boxes = stage.solids.filter(s => s.kind === 'box')
  const start = again?.flag ? stage.flags[again.flag - 1] : { x: 0, y: 0 }
  const me = { ...start, vx: 0, vy: 0, face: 1, grounded: true, on: null as Solid | null }
  const foes = stage.foes.filter(f => f.from <= level).map(f => ({ ...f, hits: f.kind === 'giant' ? 3 : 1, gone: 0, stun: 0 }))
  const run = { me, bombs: 0, guard: false, broken: new Set<Solid>(), thrown: [] as { x: number; y: number; vx: number; vy: number; left: number }[], time: 0, clock: 0, got: again?.got ?? stage.cherries.map(() => false), count: again?.count ?? 0, bones: again?.bones ?? stage.bones.map(() => false), done: false, hurt: 0, safe: { ...start },
    hearts, bank, extra: again?.extra ?? 0, over: false, flag: again?.flag ?? 0, grab: false,
    opened: again?.opened ?? boxes.map(() => false), knock: boxes.map(() => 0), dozing: stage.critters.map(() => false), power: null as null | { kind: Power; left: number },
  }
  run.time = again?.time ?? 0
  let late = 0 // still allowed to jump just after an edge
  let early = 0 // a press just before landing counts
  let held = false
  let leapt = false // in the air from my own jump, not from a breeze
  let rest = 0
  let flaps = 3
  let tossed = false
  const struck = new Set<Foe>() // clouds in the middle of a strike

  // what the soft shelves are up to: how deep, how long stood on, how long gone
  const soft = new Map(stage.solids.filter(s => s.soft).map(s => [s, { sag: 0, rest: 0, gone: 0 }]))
  /** Can this be stood on, now or at another moment? */
  const there = (s: Solid, t = run.clock) => (s.weak ? !run.broken.has(s) : s.soft === 'blinks' ? (t + (s.at ?? 0)) % (BLINK.on + BLINK.off) < BLINK.on : s.soft === 'crumbles' ? !soft.get(s)!.gone : true)
  /** How hard the wind blows, from 0 to 1 and back. */
  const gust = (w: Wind) => Math.max(0, Math.sin((run.clock * 2 * Math.PI) / w.t + w.x)) ** 0.7

  /** Where a solid is now, and how fast it is moving. */
  const at = (s: Solid, t = run.clock) => (s.soft ? { x: s.x, y: s.y - soft.get(s)!.sag - 9 * soft.get(s)!.gone ** 2 } : s.move ? { x: s.x + s.move.dx * Math.sin((t * 2 * Math.PI) / s.move.t), y: s.y + s.move.dy * Math.sin((t * 2 * Math.PI) / s.move.t) } : s)
  const swing = (c: Layout['critters'][number]) => c.range * Math.sin(run.clock * 0.9 + c.x)
  const critterAt = (c: Layout['critters'][number]) => (c.up ? c.x : c.x + swing(c))
  const critterUp = (c: Layout['critters'][number]) => (c.up ? c.y + swing(c) : c.y + (c.leap ?? 0) * Math.abs(Math.sin(run.clock * 2.1 + c.x)) ** 1.2)
  /** Where an enemy is. */
  const foeAt = (f: Foe) => ({ x: f.x + f.range * Math.sin(run.clock * pace * (f.kind === 'burr' ? 1.5 : f.kind === 'cloud' ? 0.6 : 0.85) + f.x), y: f.kind === 'cloud' ? f.y + BOLT.up : f.y })
  /** A storm cloud: 0 quiet, up to 1 as it gathers, 2 when it strikes. */
  const bolt = (f: Foe) => { const t = (run.clock + f.x) % (BOLT.every / pace) - BOLT.every / pace + BOLT.warn + BOLT.strike; return t < 0 ? 0 : t < BOLT.warn ? t / BOLT.warn : 2 }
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
    else if (prize === 'bombs') { run.bombs = Math.min(9, run.bombs + BOMBS); now.power = prize }
    else if (prize === 'guard') { run.guard = true; now.power = prize }
    else if (prize) { run.power = { kind: prize, left: LASTS[prize]! }; now.power = prize }
  }
  const collect = (now: Happened) => stage.cherries.forEach((c, i) => {
    if (run.got[i]) return
    const near = run.power?.kind === 'nose' ? Math.hypot(c.x - me.x, c.y - me.y - 0.8) < FETCH : Math.abs(me.x - c.x) < 0.62 && c.y > me.y - 0.35 && c.y < me.y + 2
    if (near) { run.got[i] = true; run.count++; pick(1, now) }
  })
  const dig = (now: Happened) => stage.bones.forEach((b, i) => {
    if (run.bones[i] || Math.abs(me.x - b.x) > 0.7 || b.y < me.y - 0.35 || b.y > me.y + 2.1) return
    run.bones[i] = true
    now.bone = true
  })
  const give = (now: Happened) => soft.forEach((k, s) => {
    const on = me.on === s
    if (s.soft === 'sinks') {
      const by = on ? 0.85 * STEP : -Math.min(k.sag, 1.1 * STEP)
      k.sag += by
      if (on) me.y -= by
      if (k.sag > 1.5) { me.on = on ? null : me.on; if (on) me.grounded = false } // under water it holds nobody
    } else if (s.soft === 'crumbles') {
      if (k.gone) { k.gone += STEP; if (k.gone > BACK) k.gone = k.rest = 0 }
      else if (on || k.rest) { if (!k.rest) now.crack = true; k.rest += STEP; if (k.rest > holds) k.gone = STEP }
    }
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
  /** Something knocks me. The star and the bubble keep it off. */
  const knock = (from: number, now: Happened) => {
    if (run.hurt > 0 || run.over || run.done || run.power?.kind === 'star') return
    run.hurt = 1.6
    if (run.guard) { run.guard = false; now.guarded = true } else { now.bumped = true; lose(now) }
    if (stage.fly) return
    Object.assign(me, { vx: -Math.sign(from - me.x || 1) * 5, vy: 6.5, grounded: false })
    leapt = false
  }
  const hit = (f: (typeof foes)[number], now: Happened) => {
    if (f.gone || f.stun > 0) return
    now.smashed = true
    f.stun = 0.9
    if (--f.hits <= 0) { f.gone = STEP; run.extra += f.kind === 'giant' ? 20 : 2; pick(f.kind === 'giant' ? 20 : 2, now) }
  }
  const boom = (b: { x: number; y: number }, now: Happened) => {
    now.blast = { x: b.x, y: b.y }
    for (const f of foes) { const p = foeAt(f); if (Math.hypot(p.x - b.x, p.y + 0.5 - b.y) < BLAST + (f.kind === 'giant' ? 0.6 : 0)) hit(f, now) }
    for (const s of stage.solids) if (s.weak && there(s) && Math.hypot(Math.max(s.x - b.x, 0, b.x - s.x - s.w), Math.max(s.y - s.h! - b.y, 0, b.y - s.y)) < 1.2) { run.broken.add(s); run.extra += 8; pick(8, now) }
    boxes.forEach((s, i) => { if (!run.opened[i] && Math.hypot(s.x + s.w / 2 - b.x, s.y - 0.5 - b.y) < BLAST) open(i, now) })
  }
  const bombs = (keys: Keys, now: Happened) => {
    if (keys.bomb && !tossed && run.bombs > 0 && !run.done && !run.over && !run.grab && !stage.fly) {
      run.bombs--
      run.thrown.push({ x: me.x + me.face * 0.35, y: me.y + 1.1, vx: me.face * 6.4 + me.vx * 0.4, vy: 5.5, left: FUSE })
      now.threw = true
    }
    tossed = !!keys.bomb
    run.thrown = run.thrown.filter(b => {
      b.left -= STEP
      b.vy -= 26 * STEP
      const y = b.y
      b.x += b.vx * STEP
      b.y += b.vy * STEP
      for (const s of stage.solids) {
        if (s.kind === 'box' || !there(s)) continue
        const p = at(s)
        if (b.x < p.x || b.x > p.x + s.w) continue
        if (y - 0.2 >= p.y - 0.05 && b.y - 0.2 <= p.y) { b.y = p.y + 0.2; b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.4 : 0; b.vx *= b.vy ? 0.7 : 0.985 } // bounces, then rolls
        else if (s.kind !== 'shelf' && b.y < p.y - 0.05 && (!s.h || b.y > p.y - s.h)) { b.x -= b.vx * STEP * 2; b.vx *= -0.35 }
      }
      const near = foes.some(f => { const p = foeAt(f); return !f.gone && Math.hypot(p.x - b.x, p.y + (f.kind === 'giant' ? 1 : 0.5) - b.y) < (f.kind === 'giant' ? 1.3 : 0.75) })
      if (b.left > 0 && !near) return true
      boom(b, now)
      return false
    })
  }
  const meet = (now: Happened) => {
    for (const f of foes) {
      f.stun = Math.max(0, f.stun - STEP)
      if (f.gone) { f.gone += STEP; continue }
      if (run.done || run.over) continue
      const p = foeAt(f), dx = Math.abs(p.x - me.x)
      if (f.kind === 'cloud') {
        const b = bolt(f)
        if (b === 2 && dx < 9 && !struck.has(f)) { struck.add(f); now.bolt = true }
        if (b < 2) struck.delete(f)
        else if (dx < 0.6 && me.y < p.y - 0.4 && me.y > f.y - 1.5) knock(p.x + 0.01, now)
        continue
      }
      const [wide, high] = f.kind === 'giant' ? [1.15, GIANT] : f.kind === 'burr' ? [0.6, 0.85] : [0.68, 1.1]
      if (dx > wide || me.y > p.y + high || me.y < p.y - 1.2) continue
      if (run.power?.kind === 'star') { hit(f, now); continue }
      if (f.kind !== 'burr' && me.vy < 0 && me.y > p.y + high * 0.45) { // from above it falls apart
        if (f.stun > 0) continue
        hit(f, now)
        Object.assign(me, { vy: held ? 13 : 9, grounded: false })
        if (f.kind === 'giant') me.vx = -Math.sign(p.x - me.x || 1) * 5
        leapt = false
      } else if (dx < wide - 0.1 && !(f.stun > 0)) knock(p.x, now)
    }
  }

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
    bombs(keys, now)
    give(now)
    early -= STEP
    late = me.grounded ? 0.1 : late - STEP

    const go = run.done ? 0 : ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * SPEED * (power === 'star' ? 1.25 : 1)
    const blow = run.done ? 0 : stage.winds.reduce((sum, w) => (me.x > w.x && me.x < w.x + w.w ? sum + w.push * gust(w) : sum), 0)
    const want = go + blow * (me.grounded ? 0.55 : 1)
    if (run.hurt < 1.15) {
      const by = PUSH * (me.grounded ? (me.on?.ice ? 0.2 : 1) : 0.75) * STEP
      me.vx += Math.max(-by, Math.min(by, want - me.vx))
      if (go) me.face = Math.sign(go)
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
      if (s.kind === 'shelf' || !there(s) || me.y >= s.y - 0.02 || (s.h && me.y + TALL < s.y - s.h)) continue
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
      if (!there(s) || (s.soft === 'sinks' && soft.get(s)!.sag > 1.5)) continue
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
      if (run.dozing[i] || run.done || run.over || Math.abs(me.x - critterAt(c)) > 0.62 || me.y > critterUp(c) + 0.5 || me.y < critterUp(c) - 1.2) continue
      // from above it is a gentle hop: the little one curls up for a nap, and I bounce on
      if (power === 'star') { run.dozing[i] = true; now.hopped = true; continue }
      if (me.vy < (c.leap ? 0 : -2) && me.y > critterUp(c) + 0.08) { run.dozing[i] = true; me.vy = held ? 13 : 9; leapt = false; me.grounded = false; now.hopped = true; continue }
      if (run.hurt > 0 || Math.abs(me.x - critterAt(c)) > 0.5 || me.y > critterUp(c) + 0.42) continue
      knock(critterAt(c), now)
    }
    meet(now)
    collect(now)
    dig(now)
    if (me.y < run.safe.y - 9) { Object.assign(me, { x: run.safe.x, y: run.safe.y + 0.6, vx: 0, vy: 0 }); if (!run.over) { run.hurt = 1.1; now.fell = true; lose(now) } }
    if (run.flag < stage.flags.length && me.x > stage.flags[run.flag].x && me.grounded) { run.flag++; now.flag = true }
    catchPole(now)
  }

  /** On the carpet it goes forward by itself; holding jump climbs, letting go sinks. */
  const glide = (keys: Keys, now: Happened) => {
    const star = run.power?.kind === 'star'
    const want = run.over ? 0 : [5.3, 6, 6.8][level] + (keys.right ? 2.4 : 0) - (keys.left ? 3 : 0) + (star ? 1.5 : 0)
    me.vx += Math.max(-14 * STEP, Math.min(14 * STEP, want - me.vx))
    me.vy = Math.max(-5, Math.min(5.4, me.vy + (keys.jump ? 21 : run.over ? -4 : -14) * STEP))
    me.grounded = false
    const from = me.y
    me.x += me.vx * STEP
    me.y += me.vy * STEP
    if (me.y < 0.2) { me.y = 0.2; me.vy = Math.max(0, me.vy) }
    if (me.y > 9.4) { me.y = 9.4; me.vy = Math.min(0, me.vy) }
    const bump = () => knock(me.x + 1, now)
    for (const s of stage.solids) {
      if (s.kind === 'box' || me.x + 0.6 <= s.x || me.x - 0.6 >= s.x + s.w || me.y >= s.y) continue
      if (from >= s.y - 0.35) { me.y = s.y; me.vy = Math.max(0, me.vy) } // skims over the top
      else if (me.x < s.x + s.w / 2) { me.x = s.x - 0.6; me.vx = -4; me.vy = 3.4; bump() }
    }
    for (const c of stage.critters) if (Math.abs(me.x - critterAt(c)) < 0.95 && Math.abs(me.y + 0.8 - critterUp(c)) < 1.15) bump()
    boxes.forEach((s, i) => { if (!run.opened[i] && Math.abs(me.x - s.x - s.w / 2) < 1 && me.y < s.y && me.y + TALL > s.y - s.h!) open(i, now) })
    collect(now)
    dig(now)
    if (run.flag < stage.flags.length && me.x > stage.flags[run.flag].x) { run.flag++; now.flag = true }
    catchPole(now)
  }

  let spare = 0
  const step = (keys: Keys, dt: number): Happened => {
    const now: Happened = {}
    for (spare += Math.min(dt, 0.1); spare >= STEP; spare -= STEP) tick(keys, now)
    return now
  }
  return { stage, level, foes, foeAt, bolt, boxes, run, me, step, at, critterAt, critterUp, there, gust, soft }
}
export type Run = ReturnType<typeof createRun>
