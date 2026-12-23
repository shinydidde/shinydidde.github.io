// What the four of us get up to on the walk. Scrolling sets how fast the party
// moves; within it everyone keeps a place of their own and now and then leaves
// it to play. Little scenes come up in shuffled order, so no two walks are alike.
// Preview one again and again with ?play=fetch (any name in `scenes`).

import * as THREE from 'three'

const { clamp, smoothstep } = THREE.MathUtils

/** How a body is held right now, each from 0 to 1. The models read these every frame. */
const POSE = {
  sit: 0, // haunches down
  bow: 0, // elbows down, tail up: "play with me"
  roll: 0, // over on the back
  crouch: 0, // low, ready to jump
  fly: 0, // stretched out in a leap
  sniff: 0, // nose to the ground
  wave: 0,
  arms: 0, // arms out to the sides
  toss: 0, // swing of a throw, -1 (behind) to 1 (let go)
  lift: 0, // metres off the ground
}
type Pose = typeof POSE
export type Body = Pose & {
  phase: number // advances with distance covered
  amp: number // 0 standing, 1 walking
  run: number // 0 walking, 1 running: only the animals, and only at play
  carry: boolean
  mouth: THREE.Vector3 // where a ball is held, in the world
  hand: THREE.Vector3
}
export const newBody = (): Body => ({ ...POSE, phase: 0, amp: 0, run: 0, carry: false, mouth: new THREE.Vector3(), hand: new THREE.Vector3() })

type Act = {
  dur: number
  stay?: boolean // keeps to one spot on the ground while the party moves on
  pace?: number // metres a second, on top of the party's
  to?: (t: number) => [number, number] // place in the party: metres ahead, metres to the right
  face?: 'visitor' | 'ahead'
  spin?: (t: number) => number
  pose?: (t: number) => Partial<Pose>
  step?: number // keeps the feet moving on the spot
}
type Actor = {
  body: Body
  place: [number, number]
  a: number; o: number; va: number; vo: number
  heading: number
  act: Act | null
  t: number
  stride: [number, number] // steps per metre, and the most per second
  runs: [number, number] // speeds between which walking turns into running, at play
  x: number; y: number; z: number; turn: number
}

type Land = { pathX: (d: number) => number; pathHeading: (d: number) => number; groundY: (x: number, z: number) => number; end: number }

const BALL = 0.075
/** 0 to 1 and back again over `dur`, easing for `ease` seconds at both ends. */
const during = (t: number, dur: number, ease = 0.35) => smoothstep(t, 0, ease) * (1 - smoothstep(t, dur - ease, dur))
const hop = (t: number, from: number, long: number) => { const u = (t - from) / long; return u > 0 && u < 1 ? 4 * u * (1 - u) : 0 }
const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

export function createParty({ pathX, pathHeading, groundY, end }: Land, playful: boolean) {
  const actor = (place: [number, number], stride: [number, number], runs: [number, number]): Actor => ({
    body: newBody(), place, a: place[0], o: place[1], va: 0, vo: 0, heading: 0, act: null, t: 0, stride, runs, x: 0, y: 0, z: 0, turn: 0,
  })
  const me = actor([0, -0.42], [3.6, 9.5], [0, 0])
  const cherry = actor([-0.45, 0.5], [3.6, 16], [2.2, 3.8])
  const pale = actor([-0.75, -1.32], [5.4, 22], [1.8, 3.2])
  const ginger = actor([-0.55, 1.3], [5.4, 22], [1.8, 3.2])
  const all = [me, cherry, pale, ginger]
  const ball = { at: new THREE.Vector3(), size: 0, state: 'away' as 'away' | 'hand' | 'air' | 'ground' | 'mouth' | 'back', t: 0, from: new THREE.Vector3(), d: 0, o: 0 }

  let d = 0
  let forward = true // which way we last walked
  let wait = 0.45
  let bag: string[] = []

  const play = (who: Actor, act: Act) => { who.act = act; who.t = 0 }
  const oneCat = () => (Math.random() < 0.5 ? pale : ginger)

  type Scene = { who: Actor[]; ahead?: number; walking?: boolean; begin: () => void }
  const scenes: Record<string, Scene> = {
    // I throw a ball, Cherry brings it back
    fetch: {
      who: [me, cherry], ahead: 6,
      begin: () => {
        ball.state = 'hand'
        ball.t = 0
        ball.d = d + between(4, 5)
        ball.o = between(-0.7, 0.9)
        play(me, { dur: 1.5, face: 'ahead', pose: t => ({ toss: t < 0.6 ? -smoothstep(t, 0, 0.5) : t < 0.85 ? -1 + 2 * smoothstep(t, 0.6, 0.8) : 1 - smoothstep(t, 1, 1.45) }) })
        play(cherry, {
          dur: 11, pace: 4.6, face: 'ahead',
          to: () => ball.state === 'hand' ? [0.55, 0.55] : ball.state === 'air' || ball.state === 'ground' ? [ball.d - d - 0.55, ball.o] : [me.a + 0.75, me.o + 0.45],
          pose: t => ({ crouch: ball.state === 'hand' ? 0.45 * smoothstep(t, 0, 0.4) : 0, sniff: ball.state === 'ground' ? 1 - smoothstep(ball.d - d - cherry.a, 0.6, 1.3) : 0 }),
        })
      },
    },
    // Cherry tears round me in circles
    zoomies: {
      who: [cherry], ahead: 2,
      begin: () => {
        const from = Math.atan2(cherry.o - me.o, cherry.a - me.a)
        play(cherry, { dur: 4, pace: 5.4, to: t => { const w = from + 0.5 + t * 3.7; return [me.a + 0.1 + Math.cos(w) * 1.05, me.o + Math.sin(w) * 1.05] } })
      },
    },
    bow: { who: [cherry], begin: () => play(cherry, { dur: 2.8, stay: true, face: 'visitor', pose: t => ({ bow: during(t, 2, 0.3), lift: 0.16 * hop(t, 2.05, 0.4), fly: 0.5 * hop(t, 2.05, 0.4) }) }) },
    // round and round after his own tail
    tail: { who: [cherry], begin: () => play(cherry, { dur: 2.7, stay: true, step: 1, spin: t => smoothstep(t, 0, 2.6) * Math.PI * 6 }) },
    sit: { who: [cherry], begin: () => play(cherry, { dur: 4, stay: true, face: 'visitor', pose: t => ({ sit: during(t, 4, 0.5) }) }) },
    twirl: { who: [me], begin: () => play(me, { dur: 2, step: 0.45, spin: t => smoothstep(t, 0.1, 1.8) * Math.PI * 4, pose: t => ({ arms: during(t, 2, 0.4), lift: 0.05 * hop(t, 0.5, 0.9) }) }) },
    wave: { who: [me], begin: () => play(me, { dur: 3.6, stay: true, face: 'visitor', pose: t => ({ wave: during(t, 3.6, 0.65) }) }) },
    // one cat after the other, in a loop round the path
    chase: {
      who: [pale, ginger], ahead: 4,
      begin: () => {
        const [first, second] = Math.random() < 0.5 ? [pale, ginger] : [ginger, pale]
        const side = Math.sign(first.o)
        const loop = (t: number): [number, number] => { const w = t * 2.1; return [2 - Math.cos(w) * 1.5, side * Math.cos(w * 0.5) * 1.25] }
        play(first, { dur: 6, pace: 4.2, to: loop })
        play(second, { dur: 6.2, pace: 4.2, to: t => loop(Math.max(0, t - 0.42)) })
      },
    },
    // low, a wiggle, and a leap
    pounce: { who: [ginger], ahead: 2, begin: () => play(ginger, {
      dur: 2.6, pace: 3.4, face: 'ahead', to: t => t < 1.45 ? [0.2, 1.15] : [1.7, 0.95],
      pose: t => ({ crouch: during(t, 1.5, 0.25), lift: 0.3 * hop(t, 1.45, 0.5), fly: hop(t, 1.45, 0.5) }),
    }) },
    // out onto the path, where everyone can see
    roll: { who: [pale], ahead: 3, begin: () => {
      play(pale, { dur: 1.1, pace: 3, to: () => [1.5, 0.05] })
      next.set(pale, { dur: 4.2, stay: true, face: 'visitor', pose: t => ({ roll: during(t, 4.2, 0.6) }) })
    } },
    catnap: { who: [ginger], begin: () => play(ginger, { dur: 4.5, stay: true, face: 'visitor', pose: t => ({ sit: during(t, 4.5, 0.5) }) }) },
    // a cat runs ahead, sits down and lets us catch up
    scout: { who: [pale, ginger], ahead: 4, walking: true, begin: () => {
      const cat = oneCat()
      play(cat, { dur: 1.6, pace: 3.4, to: () => [3.4, cat.place[1] * 0.85] })
      next.set(cat, { dur: 5, stay: true, face: 'visitor', pose: t => ({ sit: during(t, 5, 0.4) }) })
    } },
    sniff: { who: [cherry], begin: () => play(cherry, { dur: 3, pace: 1.2, to: t => [0.7 + 0.25 * Math.sin(t * 1.5), 1.05], pose: t => ({ sniff: during(t, 3, 0.4) }) }) },
  }
  const next = new Map<Actor, Act>()
  const only = new URLSearchParams(window.location.search).get('play')

  const choose = (v: number) => {
    const fits = (n: string) => {
      const s = scenes[n]
      return s.who.every(w => !w.act) && d + (s.ahead ?? 0) < end + 1 && (!s.walking || v > 0.6) && !(s.who.includes(me) && ball.state !== 'away')
    }
    if (only && scenes[only]) return fits(only) ? only : undefined
    if (bag.length < 4) bag = [...bag, ...Object.keys(scenes).filter(n => !bag.includes(n)).sort(() => Math.random() - 0.5)]
    const i = bag.findIndex(fits)
    return i < 0 ? undefined : bag.splice(i, 1)[0]
  }

  let greeted = false
  /** `at`: metres along the trail, `v`: metres a second. */
  const update = (at: number, v: number, dt: number, narrow: boolean) => {
    const moved = Math.abs(at - d)
    d = at
    if (v > 0.4) forward = true
    else if (v < -0.4) forward = false
    const head = d < 7.4 && Math.abs(v) < 0.5 // waiting at the trailhead
    const last = d > end - 0.5

    if (playful && document.documentElement.dataset.splashDone && document.documentElement.dataset.sceneReady) {
      wait -= dt * 0.2 + Math.min(moved, 0.5) * 0.3
      if (wait < 0 && all.filter(w => w.act).length < 3 && Math.abs(v) < 6) {
        const name = !greeted && head && !only ? 'wave' : choose(v)
        greeted = true
        if (name) scenes[name].begin()
        wait = name ? between(0.5, 1.2) : 0.15
      }
    }

    for (const w of all) {
      const cat = w === pale || w === ginger
      let act = w.act
      if (act) {
        w.t += dt
        // left behind (or far ahead): time to catch up
        if (w.t > act.dur || (act.stay && (w.a < -1.5 || w.a > 5.5))) {
          const then = w.t > act.dur ? next.get(w) : undefined
          next.delete(w)
          w.act = act = then ?? null
          w.t = 0
        }
      }
      // where to be, and how fast to get there
      let [ta, to] = w.place
      if (w === cherry && !head) ta = 0.3
      if (cat) {
        const i = w === pale ? 0 : 1
        ta += (narrow ? 2 : 0) + Math.sin(d * 0.6 + i * 2) * 0.22
        to = to * (narrow ? 0.9 : 1) + Math.sin(d * 0.45 + i * 3) * 0.14
      }
      let pace = 2.6
      if (act?.to) { [ta, to] = act.to(w.t); pace = act.pace ?? pace }
      ta = Math.min(ta, end + 0.5 - d)
      const [da, dO] = [ta - w.a, to - w.o]
      const far = Math.hypot(da, dO)
      const speed = Math.min(pace + (act?.to ? 0 : Math.max(0, far - 2)), far * (act?.to ? 7 : 3))
      let [wa, wo] = far > 1e-3 ? [(da / far) * speed, (dO / far) * speed] : [0, 0]
      if (!act && da < 0 && v > 0.3) wa = Math.max(wa, -v * 0.75) // let the others catch up rather than walk back
      if (act?.stay) [wa, wo] = [-v, 0]
      const quick = act?.stay ? 1 : 1 - Math.exp(-dt * 9)
      w.va += (wa - w.va) * quick
      w.vo += (wo - w.vo) * quick
      w.a += w.va * dt
      w.o += w.vo * dt
      // nobody walks through anybody: the smaller one makes way
      for (const other of all) {
        if (other === w) break
        const [pa, po] = [w.a - other.a, w.o - other.o]
        const gap = Math.hypot(pa, po)
        const room = other === me ? 0.6 : 0.52
        if (gap < room) {
          const push = (room - gap) * Math.min(1, dt * 8)
          w.a += (gap ? pa / gap : 0) * push
          w.o += (gap ? po / gap : 1) * push
        }
      }

      const dd = d + w.a
      w.x = pathX(dd) + w.o
      w.z = -dd
      const pose = act?.pose?.(w.t)
      const b = w.body
      for (const k of Object.keys(POSE) as (keyof Pose)[]) b[k] += ((pose?.[k] ?? 0) - b[k]) * (k === 'lift' || k === 'toss' || k === 'fly' ? 1 : 1 - Math.exp(-dt * 12))
      w.y = groundY(w.x, w.z) + 0.02 + b.lift

      // look where you are going, or whichever way suits the moment
      const along = v + w.va
      const slope = pathHeading(dd)
      const over = w.vo + Math.tan(slope) * along
      const real = Math.hypot(along, over)
      const away = Math.PI - slope
      let want = w.heading
      if (act?.face === 'visitor' && (act.stay || real < 0.5)) want = -slope
      else if (real > 0.45) want = Math.atan2(over, -along)
      else if (act?.face === 'ahead') want = away
      else if (!act) want = (head ? -slope : forward || last ? away : -slope) + (cat ? (w === pale ? 0.35 : -0.35) : 0)
      const off = Math.atan2(Math.sin(want - w.heading), Math.cos(want - w.heading))
      w.heading += off * (1 - Math.exp(-dt * (w === me ? 6 : 9)))
      w.turn = w.heading + (act?.spin?.(w.t) ?? 0)

      const soft = 1 - Math.exp(-dt * 8)
      b.amp += (Math.max(clamp(real / 0.8, 0, 1), act?.step ?? 0) * (1 - Math.max(b.sit, b.roll, b.fly)) - b.amp) * soft
      // following the scroll is always a walk, however fast it goes
      const plays = !!act?.to && w !== me
      b.run += ((plays ? smoothstep(real, ...w.runs) : 0) - b.run) * soft
      b.phase += Math.min(real * w.stride[0] + (act?.step ?? 0) * 11, w.stride[1] * (w === me || plays ? 1 : 0.75)) * dt
    }

    // the ball
    ball.t += dt
    const gone = ball.d - d
    if (ball.state === 'hand') {
      ball.at.copy(me.body.hand)
      ball.size = smoothstep(ball.t, 0, 0.2)
      if (me.t > 0.74 || !me.act) { ball.state = 'air'; ball.t = 0; ball.from.copy(ball.at) }
    } else if (ball.state === 'air' || ball.state === 'ground') {
      const x = pathX(ball.d) + ball.o
      const floor = groundY(x, -ball.d) + BALL
      const u = Math.min(ball.t / 0.85, 1)
      ball.at.set(x, floor, -ball.d)
      if (u < 1) ball.at.lerpVectors(ball.from, ball.at, u).y += 4 * u * (1 - u) * 1.15
      else { ball.at.y += 0.28 * hop(ball.t, 0.85, 0.45) + 0.09 * hop(ball.t, 1.3, 0.3); ball.state = 'ground' }
      if (ball.state === 'ground' && Math.hypot(gone - cherry.a, ball.o - cherry.o) < 0.68) { ball.state = 'mouth'; ball.t = 0 }
      else if (gone < -3 || gone > 9 || !cherry.act) { ball.state = 'away'; if (cherry.act) cherry.act = null } // walked on without it
    } else if (ball.state === 'mouth') {
      ball.at.copy(cherry.body.mouth)
      if (!cherry.act || Math.hypot(me.a + 0.75 - cherry.a, me.o + 0.45 - cherry.o) < 0.3) {
        ball.state = 'back'; ball.t = 0; ball.from.copy(ball.at)
        play(cherry, { dur: 0.9, pose: t => ({ lift: 0.14 * hop(t, 0.1, 0.35) + 0.1 * hop(t, 0.5, 0.3) }) })
      }
    } else if (ball.state === 'back') {
      const u = Math.min(ball.t / 0.4, 1)
      ball.at.lerpVectors(ball.from, me.body.hand, u).y += 4 * u * (1 - u) * 0.15
      ball.size = 1 - smoothstep(ball.t, 0.7, 1)
      if (ball.t > 1) ball.state = 'away'
    }
    if (ball.state === 'away') ball.size = Math.max(0, ball.size - dt * 4)
    cherry.body.carry = ball.state === 'mouth'
  }
  return { all, ball, radius: BALL, update, scenes: Object.keys(scenes) }
}
