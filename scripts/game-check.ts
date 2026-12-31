// Plays every stage of the game with a simple robot: node scripts/game-check.ts
import { STAGES } from '../components/game/stages.ts'
import { LEVELS, createRun } from '../components/game/run.ts'

let bad = 0
for (const level of [0, 1, 2]) for (const stage of STAGES.filter(s => !s.fly)) {
  const g = createRun(stage, { hearts: 99, level })
  let falls = 0, bumps = 0, hold = 0
  let goal: null | { s: (typeof stage.solids)[number] } = null // a narrow shelf it is jumping for
  let t = 0
  for (; t < 300 && !g.run.done; t += 1 / 60) {
    const { me } = g
    const solid = (x: number, y: number) => stage.solids.some(s => { const p = g.at(s); return g.there(s) && x > p.x && x < p.x + s.w && p.y <= y + 0.1 && p.y > y - 2.6 })
    const wall = stage.solids.some(s => (s.kind === 'land' || s.kind === 'block') && s.y > me.y + 0.1 && s.x > me.x && s.x < me.x + 1.3)
    const beast = stage.critters.some(c => { const d = g.critterAt(c) - me.x; return d > 0 && d < 1.7 && Math.abs(c.y - me.y) < 0.9 }) || g.foes.some(f => { const d = g.foeAt(f).x - me.x; return !f.gone && f.kind !== 'cloud' && d > 0 && d < (f.kind === 'giant' ? 2.7 : f.kind === 'burr' ? 2.1 : 1.8) && Math.abs(f.y - me.y) < 0.9 })
    const below = stage.solids.some(s => s.kind === 'land' && me.x + 0.45 > s.x && me.x + 0.45 < s.x + s.w && s.y < me.y + 0.1) // steps down from a high shelf
    const edge = me.grounded && !below && !solid(me.x + 0.45, me.y)
    // over a wide gap it waits for the moving platform to come within reach
    const next = stage.solids.filter(s => g.at(s).x > me.x + 0.3 && (s.kind === 'land' || s.move || s.soft)).map(s => ({ ...g.at(s), s })).sort((a, b) => a.x - b.x)[0]
    const ready = !next || [0, 0.3, 0.6, 0.9].every(t => g.there(next.s, g.run.clock + t))
    const reach = ready && (!next || next.x - me.x < 4.3 && next.y - me.y < 2 && next.y - me.y > -4)
    if (hold > 0) hold -= 1 / 60
    else if (me.grounded && ((edge && reach) || wall || beast)) { hold = 0.42; goal = edge && next?.s.kind === 'shelf' ? next : null }
    const wait = edge && !reach && hold <= 0
    if (wait) me.vx = 0
    const far = goal && !me.grounded ? g.at(goal.s).x + goal.s.w / 2 - me.x : 1 // steers in the air, as anyone would
    if (me.grounded && hold <= 0) goal = null
    const now = g.step({ left: far < -0.25, right: !wait && far > 0.1, jump: hold > 0 }, 1 / 60)
    if (now.fell) { falls++; if (process.argv[2]) console.log('fell from', g.run.safe.x.toFixed(1), stage.id) }
    if (now.bumped) bumps++
  }
  if (!g.run.done) bad++
  if (process.argv[2] && !g.run.done) console.log(stage.solids.filter(s => Math.abs(s.x - g.me.x) < 14), g.me)
  console.log(`${LEVELS[level].name} ${stage.name}: ${g.run.done ? `finished in ${g.run.time.toFixed(0)} s` : `STUCK at ${g.me.x.toFixed(1)} of ${stage.end}`}, ${g.run.count}/${stage.cherries.length} cherries, ${falls} falls, ${bumps} bumps`)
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
  const under = createRun(stage).boxes.every((b, i) => { const g = createRun(stage); g.run.dozing.fill(true); g.foes.length = 0; Object.assign(g.me, { x: b.x + b.w / 2, y: b.y - 3.35 }); wait(g, 0.05); wait(g, 0.6, { ...still, jump: true }); return g.run.opened[i] && (b.prize === 'heart' ? g.run.hearts === 4 : b.prize === 'cherries' ? g.run.extra === 5 : b.prize === 'bombs' ? g.run.bombs === 5 : b.prize === 'guard' ? g.run.guard : g.run.power?.kind === b.prize) })
  say(`${stage.name}: every box opens from below`, under)
  const on = stage.critters.every((c, i) => { const g = createRun(stage); g.foes.length = 0; Object.assign(g.me, { x: g.critterAt(c), y: g.critterUp(c) + 0.6, grounded: false }); wait(g, 0.7); return g.run.dozing[i] && g.run.hearts >= 3 })
  say(`${stage.name}: hopping on every animal is safe`, on)
}
for (const stage of STAGES) {
  // something to jump from under every bone, near enough to reach it
  const near = (b: { x: number; y: number }) => stage.fly ? !stage.solids.some(s => b.x > s.x - 1 && b.x < s.x + s.w + 1 && b.y < s.y) : stage.solids.some(s => s.kind !== 'box' && b.x > s.x - 1.5 && b.x < s.x + s.w + 1.5 && b.y - s.y > 0 && b.y - s.y < 4.3)
  say(`${stage.name}: three golden bones, all within reach`, stage.bones.length === 3 && stage.bones.every(near))
}
{
  const g = createRun(STAGES[0], { hearts: 1 })
  Object.assign(g.me, { x: STAGES[0].flags[0].x + 0.1, y: STAGES[0].flags[0].y }); wait(g, 0.2)
  say('the flag counts', g.run.flag)
  Object.assign(g.me, { x: g.me.x, y: -30 }); const seen = wait(g, 0.2)
  say('no hearts left ends the run', g.run.over && seen.over === 1)
  const next = createRun(STAGES[0], { again: g.run })
  say('and it goes on from the flag with three hearts', next.me.x === STAGES[0].flags[0].x && next.run.hearts === 3 && !next.run.over)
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
{
  const by = (id: string) => STAGES.find(s => s.id === id)!
  const onto = (id: string, kind: string) => { const st = by(id), g = createRun(st), s = st.solids.find(q => q.soft === kind)!; Object.assign(g.me, { x: s.x + s.w / 2, y: s.y }); return { g, s } }
  const raft = onto('river', 'sinks'); wait(raft.g, 1); const low = raft.g.at(raft.s).y
  say('a raft sinks and carries me down', low < raft.s.y - 0.6 && Math.abs(raft.g.me.y - low) < 0.05)
  const twig = onto('autumn', 'crumbles'); wait(twig.g, 0.4); const held = twig.g.there(twig.s); wait(twig.g, 0.5); const broke = !twig.g.there(twig.s); wait(twig.g, 3)
  say('a dry branch holds, breaks, and grows back', held && broke && twig.g.there(twig.s))
  const slide = (ice: boolean) => { const g = createRun(by('snow')); const s = by('snow').solids.find(q => q.kind === 'land' && !!q.ice === ice && q.w > 10)!; Object.assign(g.me, { x: Math.max(0, s.x + 1), y: s.y, vx: 5.8 }); g.me.on = s; const x = g.me.x; wait(g, 0.8); return g.me.x - x }
  say('ice is slippery', slide(true) > slide(false) + 1)
  const w = by('autumn').winds[0]; const leaf = createRun(by('autumn')); Object.assign(leaf.me, { x: w.x + 3, y: 0.6 }); const x0 = leaf.me.x; wait(leaf, 4)
  say('the wind pushes me along', leaf.me.x > x0 + 1)
  const b = STAGES[0].bones[0], dig = createRun(STAGES[0]); Object.assign(dig.me, { x: b.x, y: b.y - 1 }); const got = wait(dig, 0.05)
  say('a bone is found once', got.bone === 1 && dig.run.bones[0])
}
{
  const near = (kind: string, id: string, by = 0, up = 0, level = 1) => { const st = STAGES.find(s => s.id === id)!, g = createRun(st, { level }), f = g.foes.find(q => q.kind === kind)!; g.run.dozing.fill(true); f.range = 0; Object.assign(g.me, { x: f.x - by, y: f.y + up, grounded: !up, vy: up ? -5 : 0 }); return { g, f } }
  const top = near('troll', 'forest', 0, 1.6); wait(top.g, 0.5)
  say('hopping on a troll breaks it', top.f.gone > 0 && top.g.run.hearts === 3)
  const side = near('troll', 'forest', 0.4); wait(side.g, 0.3)
  say('walking into it costs a heart', side.g.run.hearts === 2)
  const thorns = near('burr', 'forest', 0, 1.6); wait(thorns.g, 0.5)
  say('thorns cannot be hopped on', thorns.g.run.hearts === 2)
  const bubble = near('troll', 'forest', 0.4); bubble.g.run.guard = true; wait(bubble.g, 0.3)
  say('the bubble takes one knock', bubble.g.run.hearts === 3 && !bubble.g.run.guard)
  const bomb = near('burr', 'forest', 4); bomb.g.run.bombs = 1; wait(bomb.g, 0.05, { ...still, bomb: true } as typeof still); const heard = wait(bomb.g, 1.6)
  say('a bomb clears a ball of thorns', heard.blast === 1 && bomb.f.gone > 0 && bomb.g.run.bombs === 0 && bomb.g.run.hearts === 3)
  const st = STAGES[0], rock = st.solids.find(s => s.weak)!, g = createRun(st); g.foes.length = 0; Object.assign(g.me, { x: rock.x - 2, y: rock.y - rock.h! }); g.run.bombs = 1; wait(g, 0.05, { ...still, bomb: true } as typeof still); wait(g, 1.6)
  say('and breaks a cracked rock', g.run.broken.has(rock))
  const storm = near('cloud', 'river'); const hurt = wait(storm.g, 3.2)
  say('a storm cloud strikes below it', hurt.bolt >= 1 && storm.g.run.hearts < 3)
  const big = near('giant', 'castle', 0, 2.4); let hits = 0; for (let i = 0; i < 3; i++) { Object.assign(big.g.me, { x: big.f.x, y: big.f.y + 2.4, vy: -5, grounded: false }); hits += wait(big.g, 1).smashed ?? 0 }
  say('the giant takes three hits', hits === 3 && big.f.gone > 0)
  const n = [0, 1, 2].map(level => createRun(STAGES[1], { level }))
  say('harder has more enemies and fewer hearts', n[0].foes.length < n[1].foes.length && n[1].foes.length < n[2].foes.length && n[0].run.hearts > n[2].run.hearts)
}
process.exit(bad)
