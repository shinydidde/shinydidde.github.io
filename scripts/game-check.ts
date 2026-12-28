// Plays every stage of the game with a simple robot: node scripts/game-check.ts
import { STAGES } from '../components/game/stages.ts'
import { createRun } from '../components/game/run.ts'

let bad = 0
for (const stage of STAGES) {
  const g = createRun(stage)
  let falls = 0, bumps = 0, hold = 0
  let t = 0
  for (; t < 240 && !g.run.done; t += 1 / 60) {
    const { me } = g
    const solid = (x: number, y: number) => stage.solids.some(s => { const p = g.at(s); return x > p.x && x < p.x + s.w && p.y <= y + 0.1 && p.y > y - 2.6 })
    const wall = stage.solids.some(s => s.kind !== 'shelf' && s.y > me.y + 0.1 && s.x > me.x && s.x < me.x + 1.3)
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
process.exit(bad)
