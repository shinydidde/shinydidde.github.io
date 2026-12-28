// Plays every stage of the game with a simple robot: node scripts/game-check.ts
import { STAGES } from '../components/game/stages.ts'
import { createRun } from '../components/game/run.ts'

let bad = 0
for (const stage of STAGES.filter(s => !s.fly)) {
  const g = createRun(stage, { hearts: 99 })
  let falls = 0, bumps = 0, hold = 0
  let t = 0
  for (; t < 240 && !g.run.done; t += 1 / 60) {
    const { me } = g
    const solid = (x: number, y: number) => stage.solids.some(s => { const p = g.at(s); return x > p.x && x < p.x + s.w && p.y <= y + 0.1 && p.y > y - 2.6 })
    const wall = stage.solids.some(s => (s.kind === 'land' || s.kind === 'block') && s.y > me.y + 0.1 && s.x > me.x && s.x < me.x + 1.3)
    const beast = stage.critters.some(c => { const d = g.critterAt(c) - me.x; return d > 0 && d < 1.7 && Math.abs(c.y - me.y) < 0.5 })
    const edge = me.grounded && !solid(me.x + 0.45, me.y)
    // over a wide gap it waits for the moving platform to come within reach
    const next = stage.solids.filter(s => g.at(s).x > me.x + 0.3 && (s.kind === 'land' || s.move)).map(s => g.at(s)).sort((a, b) => a.x - b.x)[0]
    const reach = !next || (next.x - me.x < 4.3 && next.y - me.y < 2)
    if (hold > 0) hold -= 1 / 60
    else if (me.grounded && ((edge && reach) || wall || beast)) hold = 0.42
    const wait = edge && !reach && hold <= 0
    if (wait) me.vx = 0
    const now = g.step({ left: false, right: !wait, jump: hold > 0 }, 1 / 60)
    if (now.fell) falls++
    if (now.bumped) bumps++
  }
  if (!g.run.done) bad++
  if (process.argv[2] && !g.run.done) console.log(stage.solids.filter(s => Math.abs(s.x - g.me.x) < 14), g.me)
  console.log(`${stage.name}: ${g.run.done ? `finished in ${g.run.time.toFixed(0)} s` : `STUCK at ${g.me.x.toFixed(1)} of ${stage.end}`}, ${g.run.count}/${stage.cherries.length} cherries, ${falls} falls, ${bumps} bumps`)
}

// the carpet: always looks for the nearest height that is free for the next few metres
for (const stage of STAGES.filter(s => s.fly)) {
  const g = createRun(stage, { hearts: 99 })
  let bumps = 0
  for (let t = 0; t < 120 && !g.run.done; t += 1 / 60) {
    const { me } = g
    const free = (y: number) => !stage.solids.some(s => s.kind === 'block' && s.x < me.x + 5.5 && s.x + s.w > me.x - 0.8 && y < s.y + 0.3) && !stage.critters.some(c => Math.abs(c.x - me.x - 1.6) < 3 && Math.abs(y + 0.8 - g.critterUp(c)) < 1.7)
    const heights = Array.from({ length: 19 }, (_, i) => i / 2).filter(free).sort((a, b) => Math.abs(a - me.y) - Math.abs(b - me.y))
    if (g.step({ left: false, right: false, jump: (heights[0] ?? 9) > me.y + me.vy * 0.12 }, 1 / 60).bumped) bumps++
  }
  if (!g.run.done) bad++
  console.log(`${stage.name}: ${g.run.done ? `finished in ${g.run.time.toFixed(0)} s` : `STUCK at ${g.me.x.toFixed(1)}`}, ${g.run.count}/${stage.cherries.length} cherries, ${bumps} bumps`)
}

// the rules, one by one
const say = (what: string, ok: boolean) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'BAD '} ${what}`) }
const still = { left: false, right: false, jump: false }
const wait = (g: ReturnType<typeof createRun>, seconds: number, keys = still) => { const all: Record<string, number> = {}; for (let t = 0; t < seconds; t += 1 / 60) for (const k of Object.keys(g.step(keys, 1 / 60))) all[k] = (all[k] ?? 0) + 1; return all }
for (const stage of STAGES.filter(s => !s.fly)) {
  const under = createRun(stage).boxes.every((b, i) => { const g = createRun(stage); Object.assign(g.me, { x: b.x + b.w / 2, y: b.y - 3.35 }); wait(g, 0.05); wait(g, 0.6, { ...still, jump: true }); return g.run.opened[i] && (b.prize === 'heart' ? g.run.hearts === 4 : b.prize === 'cherries' ? g.run.extra === 5 : g.run.power?.kind === b.prize) })
  say(`${stage.name}: every box opens from below`, under)
  const on = stage.critters.every((c, i) => { const g = createRun(stage); Object.assign(g.me, { x: g.critterAt(c), y: c.y + 1, grounded: false }); wait(g, 0.6); return g.run.dozing[i] && g.run.hearts === 3 })
  say(`${stage.name}: hopping on every animal is safe`, on)
}
{
  const g = createRun(STAGES[0], { hearts: 1 })
  Object.assign(g.me, { x: STAGES[0].flag.x + 0.1, y: STAGES[0].flag.y }); wait(g, 0.2)
  say('the flag counts', g.run.flag)
  Object.assign(g.me, { x: g.me.x, y: -30 }); const seen = wait(g, 0.2)
  say('no hearts left ends the run', g.run.over && seen.over === 1)
  const next = createRun(STAGES[0], { again: g.run })
  say('and it goes on from the flag with three hearts', next.me.x === STAGES[0].flag.x && next.run.hearts === 3 && !next.run.over)
  const high = (kind?: 'wings') => { const f = createRun(STAGES[0]); if (kind) f.run.power = { kind, left: 9 }; let top = 0; for (let i = 0; i < 90; i++) { f.step({ ...still, jump: i % 26 < 22 }, 1 / 60); top = Math.max(top, f.me.y) } return top }
  say('wings jump again in the air', high('wings') > high() + 2)
  const safe = createRun(STAGES[0]); safe.run.power = { kind: 'star', left: 9 }; const beast = STAGES[0].critters[0]
  Object.assign(safe.me, { x: safe.critterAt(beast), y: beast.y }); wait(safe, 0.2)
  say('nothing hurts under the star', safe.run.hearts === 3)
  const dog = createRun(STAGES[0]); dog.run.power = { kind: 'nose', left: 1 }; wait(dog, 0.5)
  say('Cherry fetches what is near', dog.run.count > 2)
  wait(dog, 1)
  say('and a power runs out', dog.run.power === null)
  const rich = createRun(STAGES[0], { bank: 49 }); wait(rich, 1, { ...still, right: true })
  say('fifty cherries make a heart', rich.run.hearts === 4)
}
process.exit(bad)
