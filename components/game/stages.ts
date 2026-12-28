// The stages of the game, laid out from left to right in metres.
// Plain data, so scripts/game-check.ts can play every stage through without drawing it.

export type Solid = { x: number; y: number; w: number; kind: 'land' | 'shelf' | 'block' | 'box'; h?: number; prize?: 'cherries' | 'heart'; move?: { dx: number; dy: number; t: number } }
export type Layout = { solids: Solid[]; springs: { x: number; y: number }[]; critters: { x: number; y: number; range: number }[]; cherries: { x: number; y: number }[]; flag: { x: number; y: number }; end: number }
export type StageId = 'forest' | 'maredumilli' | 'city' | 'sky'
export type Stage = Layout & { id: StageId; name: string; about: string }

/** Lays land out from a pen that moves right; `back` is measured from the pen. */
class Pen {
  x = -6
  y = 0
  out: Layout = { solids: [], springs: [], critters: [], cherries: [], flag: { x: 0, y: 0 }, end: 0 }
  land(w: number, up = 0) { this.y += up; this.out.solids.push({ x: this.x, y: this.y, w, kind: 'land' }); this.x += w; return this }
  /** A gap to jump, cherries showing the way over it. */
  gap(w: number) { for (const t of [0.2, 0.5, 0.8]) this.cherry(this.x + w * t, this.y + 1.7 + Math.sin(t * Math.PI) * 1.1); this.x += w; return this }
  /** Something to land on from below or above. */
  shelf(back: number, up: number, w: number, move?: Solid['move']) {
    const [x, y] = [this.x - back, this.y + up]
    this.out.solids.push({ x, y, w, kind: 'shelf', move })
    if (!move) for (let i = 0; i < Math.max(1, Math.floor(w)); i++) this.cherry(x + w / 2 + (i - (Math.max(1, Math.floor(w)) - 1) / 2) * 0.9, y + 0.8)
    return this
  }
  block(back: number, h = 0.9, w = 1.2) { this.out.solids.push({ x: this.x - back, y: this.y + h, w, kind: 'block', h }); return this }
  /** Boxes to hit with the head from below. `prizes`: c for cherries, h for a heart. */
  box(back: number, prizes = 'c') { [...prizes].forEach((p, i) => this.out.solids.push({ x: this.x - back + i, y: this.y + 3.35, w: 0.94, h: 0.94, kind: 'box', prize: p === 'h' ? 'heart' : 'cherries' })); return this }
  /** The flag halfway: out of hearts, you go on from here. */
  flag(back: number) { this.out.flag = { x: this.x - back, y: this.y }; return this }
  spring(back: number) { this.out.springs.push({ x: this.x - back, y: this.y }); return this }
  critter(back: number, range = 1.6) { this.out.critters.push({ x: this.x - back, y: this.y, range }); return this }
  row(back: number, n: number, up = 0.8) { for (let i = 0; i < n; i++) this.cherry(this.x - back + i, this.y + up); return this }
  cherry(x: number, y: number) { this.out.cherries.push({ x, y }) }
  /** `back`: how much land lies behind the start, so its end isn't in the picture. */
  done(back = 16) { this.block(9.6).block(8.4, 1.8); const first = this.out.solids[0]; first.x -= back; first.w += back; this.out.end = this.x - 5; this.out.solids.findLast(s => s.kind === 'land')!.w += 14; return this.out }
}

export const STAGES: Stage[] = [
  {
    id: 'forest', name: 'Forest', about: 'Learn to run and jump',
    ...new Pen()
      .land(20).row(12, 4).box(8.4, 'cc').block(4)
      .gap(2.6).land(13).shelf(9.5, 2, 3).critter(4)
      .land(9, 1.1).row(7, 4).box(4.6, 'h').gap(3).land(8, -1.1).spring(5).shelf(3.5, 4.4, 3)
      .land(9, 1.6).block(5, 1.1, 1.4).gap(3.2).land(5).flag(2.5).gap(3.2).land(12).critter(7, 2.4).shelf(6, 2.1, 2).shelf(2.8, 3.6, 2)
      .land(8, 1).row(6, 3).box(4, 'cc').gap(3.4).land(4, 1).gap(3).land(14, 1).critter(9).block(5, 1).block(3.8, 1.9, 1.4).gap(3.4).land(9, -1.4).spring(6).shelf(5, 4.2, 3).gap(3.6).land(16).row(14, 4).done(),
  },
  {
    id: 'maredumilli', name: 'Maredumilli', about: 'Boulders over the stream',
    ...new Pen()
      .land(16).row(9, 4).box(6, 'cc').gap(3).land(2.6).gap(2.8).land(2.4, 0.5).gap(2.8).land(9, 0.4).critter(4.5)
      .block(1.6, 0.9, 1.1).land(8, 1.5).shelf(6, 2.1, 2.4).gap(8.4).shelf(5.4, 0.1, 2.4, { dx: 1.6, dy: 0, t: 5 }).land(11).row(8, 3).box(6.6, 'h').spring(3)
      .land(8, 3.2).shelf(5, 2.1, 2).gap(3.4).land(3, -1).gap(3.4).land(3, -1).flag(1.5).gap(3.2).land(12).critter(8).critter(3.5)
      .land(8, 0.8).row(6, 3).box(4, 'cc').gap(8.4).shelf(5.5, 0.3, 2.4, { dx: 0, dy: 1.1, t: 4.4 }).land(5, 0.6).gap(3.4).land(2.4, 0.6).gap(3.2).land(2.4, 0.6).gap(3.2).land(10, -1).critter(7.5, 1.2).block(4.2, 1.1, 1.3).gap(3.6).land(16).row(14, 4).done(),
  },
  {
    id: 'city', name: 'City', about: 'Over the rooftops at night',
    ...new Pen()
      .land(16).row(9, 4).box(7.6, 'cc').block(3.6, 1.1, 1.6).gap(3.4).land(9, 0.8).critter(4.5).gap(3.4).land(7, 1.2).spring(1.6)
      .gap(2.2).land(9, 3.4).shelf(7, 2.1, 2.6).block(3.8, 1.2, 1.4).gap(8.4).shelf(5.5, -0.6, 2.4, { dx: 0, dy: 1.3, t: 4.5 }).land(9, 0.4).row(7, 4).box(4.6, 'h')
      .gap(3.8).land(4.5, -1.2).flag(2.2).gap(3.3).land(4.5, 1).gap(3.2).land(12, 1.2).critter(8, 2).shelf(6, 2.2, 2).shelf(3, 4, 2)
      .gap(3.4).land(8, -1).critter(4).gap(8.4).shelf(5.5, 0.2, 2.4, { dx: 1.3, dy: 0, t: 4.6 }).land(6, 0.8).block(4.4, 1, 1.3).gap(3.2).land(5, 1.4).spring(1.6).gap(2.2).land(8, 3.4).row(6, 4).box(4, 'cc').gap(3.8).land(16, -1.5).row(14, 4).done(),
  },
  {
    id: 'sky', name: 'Floating islands', about: 'Two moons and a long way down',
    ...new Pen()
      .land(15).row(8, 4).box(5.4, 'cc').gap(3.4).land(5, 0.6).gap(3.6).land(4, 0.8).spring(1.6).gap(2.2).land(8, 3.4).critter(4)
      .gap(8.4).shelf(5.5, 0.2, 2.6, { dx: 1.8, dy: 0.5, t: 5.5 }).land(6, 0.6).shelf(4, 2.2, 2).gap(3.8).land(4, -1.2).gap(3.2).land(4, 1.2).gap(3.8).land(4, -1.2).flag(2)
      .gap(13).shelf(10.4, 0.2, 2.6, { dx: 0, dy: 1.2, t: 4.6 }).shelf(5.2, 0.4, 2.6, { dx: 1.1, dy: 0, t: 4 }).land(9, 0.6).critter(6.6, 1.6).spring(1.6)
      .gap(2.2).land(7, 3.4).shelf(4.5, 2.2, 2).gap(3.2).land(3.6, 1.2).gap(3.2).land(3.6, 1.2).gap(8.4).shelf(5.5, 0.2, 2.6, { dx: 1.6, dy: 1, t: 5 }).land(9, 0.8).box(7, 'h').critter(4.5, 1.2).gap(3.8).land(16, -1).row(14, 4).done(0),
  },
]
