// The stages of the game, laid out from left to right in metres.
// Plain data, so scripts/game-check.ts can play every stage through without drawing it.

export type Solid = { x: number; y: number; w: number; kind: 'land' | 'shelf' | 'block' | 'box'; h?: number; prize?: 'cherries' | 'heart' | Power; move?: { dx: number; dy: number; t: number }; soft?: Soft; at?: number; ice?: boolean; weak?: boolean }
/** Shelves that don't last. sinks: goes under while I stand on it. crumbles: breaks off after a moment. blinks: comes and goes (`at`: how far along). */
export type Soft = 'sinks' | 'crumbles' | 'blinks'
export type Wind = { x: number; w: number; push: number; t: number }
/** wings: jump again in the air and glide. star: nothing can hurt. nose: Cherry fetches every cherry nearby.
 *  bombs: five to throw. guard: a bubble that takes the next knock. */
export type Power = 'wings' | 'star' | 'nose' | 'bombs' | 'guard'
/** None of them is an animal: those are friends. troll: a heap of stones that walks, falls apart when hopped on. burr: a rolling ball of
 *  thorns, never to be hopped on. cloud: hangs overhead and strikes. giant: a big troll, three hits. `from`: the level it appears at. */
export type Foe = { kind: 'troll' | 'burr' | 'cloud' | 'giant'; x: number; y: number; range: number; from: number }
export type Layout = { solids: Solid[]; springs: { x: number; y: number }[]; critters: { x: number; y: number; range: number; up?: boolean; leap?: number }[]; cherries: { x: number; y: number }[]; bones: { x: number; y: number }[]; winds: Wind[]; foes: Foe[]; flags: { x: number; y: number }[]; end: number; fly?: boolean }
export type StageId = 'forest' | 'river' | 'maredumilli' | 'autumn' | 'city' | 'snow' | 'fireflies' | 'sky' | 'carpet' | 'castle'
export type Stage = Layout & { id: StageId; name: string; about: string }

const PRIZES: Record<string, Solid['prize']> = { c: 'cherries', h: 'heart', w: 'wings', s: 'star', n: 'nose', b: 'bombs', g: 'guard' }

/** Lays land out from a pen that moves right; `back` is measured from the pen. */
class Pen {
  x = -6
  y = 0
  icy = false
  out: Layout = { solids: [], springs: [], critters: [], cherries: [], bones: [], winds: [], foes: [], flags: [], end: 0 }
  land(w: number, up = 0) { this.y += up; this.out.solids.push({ x: this.x, y: this.y, w, kind: 'land', ice: this.icy }); this.x += w; return this }
  /** A gap to jump, cherries showing the way over it. */
  gap(w: number) { for (const t of [0.2, 0.5, 0.8]) this.cherry(this.x + w * t, this.y + 1.7 + Math.sin(t * Math.PI) * 1.1); this.x += w; return this }
  /** Something to land on from below or above. */
  shelf(back: number, up: number, w: number, move?: Solid['move']) {
    const [x, y] = [this.x - back, this.y + up]
    this.out.solids.push({ x, y, w, kind: 'shelf', move })
    if (!move) for (let i = 0; i < Math.max(1, Math.floor(w)); i++) this.cherry(x + w / 2 + (i - (Math.max(1, Math.floor(w)) - 1) / 2) * 0.9, y + 0.8)
    return this
  }
  /** A wide gap with `n` shelves of one kind to hop across; `ups`: how much higher each lies. */
  cross(n: number, soft: Soft, ups: number[] = [], w = 2.2, space = 2) {
    for (let i = 0; i < n; i++) {
      const x = this.x + space + i * (w + space)
      this.out.solids.push({ x, y: this.y + (ups[i] ?? 0), w, kind: 'shelf', soft, at: 36 - i * 0.55 })
      for (const k of [-0.45, 0.45]) this.cherry(x + w / 2 + k, this.y + (ups[i] ?? 0) + 0.9)
    }
    this.x += space + n * (w + space)
    return this
  }
  /** One of Cherry's three golden bones, a little out of the way. */
  bone(back: number, up: number) { this.out.bones.push({ x: this.x - back, y: this.y + up }); return this }
  /** Gusts over a stretch: `push` in metres a second, every `t` seconds. */
  wind(back: number, w: number, push: number, t = 5) { this.out.winds.push({ x: this.x - back, w, push, t }); return this }
  /** From here on the ground is slippery, or not. */
  frozen(on: boolean) { this.icy = on; return this }
  foe(back: number, kind: Foe['kind'], range = 1.6, from = 1) { this.out.foes.push({ kind, x: this.x - back, y: this.y, range, from }); return this }
  /** A cracked rock with cherries inside. Bombs break it. */
  weak(back: number, h = 1.5, w = 1.4) { this.out.solids.push({ x: this.x - back, y: this.y + h, w, kind: 'block', h, weak: true }); return this }
  block(back: number, h = 0.9, w = 1.2) { this.out.solids.push({ x: this.x - back, y: this.y + h, w, kind: 'block', h }); return this }
  /** Boxes to hit with the head from below. `prizes`: see PRIZES. */
  box(back: number, prizes = 'c') { [...prizes].forEach((p, i) => this.out.solids.push({ x: this.x - back + i, y: this.y + 3.35, w: 0.94, h: 0.94, kind: 'box', prize: PRIZES[p] })); return this }
  /** A flag on the way: out of hearts, you go on from here. */
  flag(back: number) { this.out.flags.push({ x: this.x - back, y: this.y }); return this }
  spring(back: number) { this.out.springs.push({ x: this.x - back, y: this.y }); return this }
  /** `leap`: how high it hops as it goes. */
  critter(back: number, range = 1.6, leap = 0) { this.out.critters.push({ x: this.x - back, y: this.y, range, leap }); return this }
  row(back: number, n: number, up = 0.8) { for (let i = 0; i < n; i++) this.cherry(this.x - back + i, this.y + up); return this }
  cherry(x: number, y: number) { this.out.cherries.push({ x, y }) }
  /** `back`: how much land lies behind the start, so its end isn't in the picture. */
  done(back = 16) { this.block(9.6).block(8.4, 1.8); const first = this.out.solids[0]; first.x -= back; first.w += back; this.out.end = this.x - 5; this.out.solids.findLast(s => s.kind === 'land')!.w += 14; return this.out }
}

/** The carpet ride: towers to fly over, storm clouds that rise and sink, cherries along the best line. */
function ride(): Layout {
  const out: Layout = { solids: [], springs: [], critters: [], cherries: [], bones: [{ x: 36.4, y: 1 }, { x: 101.4, y: 1.2 }, { x: 177, y: 1.1 }], winds: [], foes: [], flags: [{ x: 105.2, y: 5 }, { x: 209.3, y: 4.6 }], end: 322, fly: true }
  const towers: [number, number, number][] = [[20, 2.2, 1.8], [31, 4, 1.8], [40, 2.6, 2.2], [52, 5.2, 1.8], [59, 3, 2.6], [74, 4.4, 1.8], [81, 6, 1.8], [96, 3, 2.2], [104, 5, 2.4], [119, 6.4, 1.8], [128, 3.4, 2.2], [139, 5.4, 1.8], [146, 3, 1.8], [160, 6, 2.2], [171, 4, 1.8], [182, 2.6, 2.4], [197, 5.6, 1.8], [208, 4.6, 2.6], [221, 2.6, 1.8], [229, 6.2, 1.8], [243, 4, 2.2], [251, 6.4, 1.8], [264, 2.8, 2.6], [276, 5.4, 1.8], [283, 3.4, 1.8], [296, 6, 2.2]]
  for (const [x, y, w] of towers) {
    out.solids.push({ x, y, w, h: y + 6, kind: 'block' })
    for (const [dx, up] of [[-2.6, 0.5], [-0.9, 1.3], [0.9, 1.3], [2.6, 0.5]]) out.cherries.push({ x: x + w / 2 + dx, y: y + 0.9 + up })
  }
  for (const [x, y, range] of [[46.5, 5, 2.2], [67, 3.6, 2.6], [89, 5.4, 2.4], [112, 4.6, 2.8], [134, 7, 1.6], [153, 4.8, 3], [166, 7.2, 1.6], [177, 6, 2.2], [190, 4.4, 2.6], [203, 7, 1.6], [215, 5.6, 2.8], [236, 4.4, 2.8], [257.5, 6, 2.6], [270, 5.2, 2.8], [289.5, 6.4, 2.4], [304, 4.6, 2.4]]) out.critters.push({ x, y, range, up: true })
  for (const [x, y, p] of [[26, 4.4, 'n'], [64, 6.4, 'c'], [86, 2.4, 'h'], [109, 8, 's'], [150, 2, 'c'], [157, 7.8, 'w'], [188, 7.6, 'c'], [212, 8, 'g'], [225, 5.2, 'c'], [247, 7, 's'], [260, 3, 'h'], [280, 7.4, 'n'], [301, 7.6, 'c']] as const) out.solids.push({ x, y, w: 0.94, h: 0.94, kind: 'box', prize: p === 'w' ? 'star' : PRIZES[p] })
  for (let i = 0; i < 6; i++) out.cherries.push({ x: 8 + i * 1.2, y: 2.4 + Math.sin(i * 0.9) * 1.1 }, { x: 301 + i * 1.3, y: 5.4 - i * 0.35 })
  out.solids.push({ x: 312, y: 1.6, w: 30, kind: 'land' })
  return out
}

export const STAGES: Stage[] = [
  {
    id: 'forest', name: 'Forest', about: 'Learn to run and jump',
    ...new Pen()
      .land(20).row(12, 4).box(8.4, 'cw').block(4)
      .gap(2.6).land(13).shelf(9.5, 2, 3).bone(8, 5).critter(4)
      .land(9, 1.1).row(7, 4).box(4.6, 'h').gap(3).land(8, -1.1).spring(5).shelf(3.5, 4.4, 3).bone(2, 7)
      .land(9, 1.6).block(5, 1.1, 1.4).gap(3.2).land(5).flag(2.5).gap(3.2).land(12).critter(7, 2.4).shelf(6, 2.1, 2).shelf(2.8, 3.6, 2).bone(1.8, 6.6)
      .land(8, 1).row(6, 3).box(4, 'cs').gap(3.4).land(4, 1).gap(3).land(14, 1).foe(9, 'troll').block(5, 1).block(3.8, 1.9, 1.4).gap(3.4).land(9, -1.4).spring(6).shelf(5, 4.2, 3).gap(3.6)
      .land(16).row(13, 4).box(10, 'cb').foe(4.4, 'troll', 1.6, 0).gap(3).land(6, 0.8).flag(3).gap(3.2).land(14).foe(9.5, 'troll', 2).weak(4.6).gap(3.4).land(9, 1).shelf(6.4, 2.2, 2).shelf(3.4, 4.2, 2)
      .gap(3).land(13, -1).foe(7, 'burr', 2.2).gap(8.4).shelf(5.5, 0.1, 2.6, { dx: 1.4, dy: 0, t: 5 }).land(14).spring(9).shelf(7.4, 4.4, 2.4).gap(3.2).land(15).box(10.4, 'g').foe(8, 'troll', 1.8).foe(3.4, 'troll', 1.2, 2).gap(3.6).land(16).row(14, 4).done(),
  },
  {
    id: 'river', name: 'Godavari', about: 'Boats, and rafts that sink',
    ...new Pen()
      .land(18).row(12, 4).box(8.4, 'cn').gap(3).land(8).critter(4.5, 1.6, 1.1).cross(2, 'sinks').bone(5.1, 3.9)
      .land(10).block(6.4).shelf(3.6, 2.2, 2).gap(8.4).shelf(5.5, 0.1, 2.6, { dx: 1.6, dy: 0, t: 5 }).land(15).critter(11.5, 1.4, 1.2).foe(5.4, 'troll', 1.2).box(8.6, 'ch')
      .cross(3, 'sinks').land(6).flag(3).gap(3.2).land(12).spring(9).shelf(7.2, 4.4, 3).bone(5.7, 7)
      .gap(8.4).shelf(5.5, 0.1, 2.6, { dx: 1.4, dy: 0, t: 5 }).bone(4.2, 3.9).land(9).critter(5, 1.6, 1.3).block(4, 1).land(6).cross(2, 'sinks')
      .land(4).gap(3).land(12).critter(7.6, 2.2, 1.2).box(5, 'cw').gap(3.4)
      .land(14).row(12, 3).box(9.4, 'cb').foe(4.6, 'troll', 1.6, 0).cross(3, 'sinks').land(6).flag(3).gap(8.4).shelf(5.5, 0.1, 2.6, { dx: 1.7, dy: 0, t: 4.8 }).land(13).foe(8.4, 'burr', 2.2).weak(3.6).gap(3.2).land(9).critter(5, 1.6, 1.2)
      .gap(13).shelf(10.4, 0.1, 2.6, { dx: 1, dy: 0, t: 4.4 }).shelf(5.2, 0.1, 2.6, { dx: 1.1, dy: 0, t: 5 }).land(12).foe(5.6, 'cloud', 1.6).box(9.4, 'g').cross(2, 'sinks').land(13).foe(8.6, 'troll').foe(3.8, 'burr', 1.4, 2).gap(3.4).land(16).row(14, 4).done(),
  },
  {
    id: 'maredumilli', name: 'Maredumilli', about: 'Boulders over the stream',
    ...new Pen()
      .land(16).row(9, 4).box(6, 'cn').gap(3).land(2.6).gap(2.8).land(2.4, 0.5).gap(2.8).land(9, 0.4).critter(4.5)
      .block(1.6, 0.9, 1.1).land(8, 1.5).shelf(6, 2.1, 2.4).bone(4.8, 5).gap(8.4).shelf(5.4, 0.1, 2.4, { dx: 1.6, dy: 0, t: 5 }).land(11).row(8, 3).box(6.6, 'h').spring(3)
      .land(8, 3.2).shelf(5, 2.1, 2).bone(4, 5).gap(3.4).land(3, -1).gap(3.4).land(3, -1).flag(1.5).gap(3.2).land(12).critter(8).foe(3.5, 'troll', 1.4)
      .land(8, 0.8).row(6, 3).box(4, 'cw').gap(8.4).shelf(5.5, 0.3, 2.4, { dx: 0, dy: 1.1, t: 4.4 }).bone(4.3, 4).land(5, 0.6).gap(3.4).land(2.4, 0.6).gap(3.2).land(2.4, 0.6).gap(3.2).land(10, -1).critter(7.5, 1.2).block(4.2, 1.1, 1.3).gap(3.6)
      .land(15).row(13, 3).box(10, 'cb').foe(5, 'troll', 1.8, 0).gap(3).land(2.6, 0.5).gap(2.8).land(2.6, 0.5).gap(2.8).land(11).foe(6.6, 'burr', 2).flag(2).gap(3.2).land(14, 1).weak(9.6).foe(4.6, 'troll', 2).gap(8.4).shelf(5.5, 0.2, 2.4, { dx: 1.5, dy: 0, t: 4.8 })
      .land(9, 0.6).spring(1.6).gap(2.2).land(11, 3.4).foe(5, 'cloud', 1.8).box(8.4, 'g').gap(3.4).land(3, -1).gap(3.4).land(3, -1).gap(3.2).land(13, -1).foe(8.6, 'troll').foe(4, 'burr', 1.6, 2).gap(3.6).land(16).row(14, 4).done(),
  },
  {
    id: 'autumn', name: 'Autumn hills', about: 'Strong wind and dry branches',
    ...new Pen()
      .land(18).row(12, 4).box(8.4, 'cs').gap(3).land(15, 0.6).wind(16, 15, 3, 5).critter(8).block(4).gap(3.8).land(10, 1).shelf(7.6, 2.1, 2).shelf(4.6, 4.1, 2.2).bone(3.5, 6.9)
      .cross(2, 'crumbles').land(14, 0.4).wind(14, 13, -2.6, 4.6).critter(9, 2.2).block(4.6, 1.3, 1.3).box(2.8, 'h')
      .gap(2.8).land(5, 1).gap(3).land(6, 1).flag(3).cross(3, 'crumbles', [0.3, 0.7, 0.3]).bone(6.3, 4.6)
      .land(11, 0.4).critter(7).foe(2.9, 'troll', 1.4).gap(8.4).shelf(5.5, 0.2, 2.4, { dx: 0, dy: 1.2, t: 4.6 }).land(13, 0.8).wind(13, 12, 3.4, 4.4).row(10, 4).block(3.4, 1.1).gap(3.6)
      .land(11.5, -1.6).spring(8.5).shelf(6.9, 4.4, 3).bone(5.4, 7).cross(2, 'crumbles', [0, 0.4]).land(4, 0.8).gap(3.2).land(11, -1).critter(7).box(4.4, 'cw').gap(3.4)
      .land(15).row(13, 3).box(10, 'cb').foe(5, 'burr', 2.2, 0).cross(2, 'crumbles').land(13, 0.4).wind(13, 12, 2.8, 4.6).foe(6, 'troll', 2).gap(3.4).land(6, 0.8).flag(3).cross(3, 'crumbles', [0.3, 0.6, 0.3]).land(13, 0.4).weak(8.6).foe(4, 'troll')
      .gap(8.4).shelf(5.5, 0.2, 2.4, { dx: 0, dy: 1.2, t: 4.6 }).land(14, 0.4).wind(13, 12, -2.4, 5).foe(6.4, 'cloud', 2).box(10, 'g').gap(3.2).land(13, -1).foe(8.6, 'burr', 2).foe(3.4, 'troll', 1.2, 2).gap(3.4).land(16).row(14, 4).done(),
  },
  {
    id: 'city', name: 'City', about: 'Over the rooftops at night',
    ...new Pen()
      .land(16).row(9, 4).box(7.6, 'cs').block(3.6, 1.1, 1.6).gap(3.4).land(9, 0.8).critter(4.5).gap(3.4).land(7, 1.2).spring(1.6)
      .gap(2.2).land(9, 3.4).shelf(7, 2.1, 2.6).bone(5.7, 5).block(3.8, 1.2, 1.4).gap(8.4).shelf(5.5, -0.6, 2.4, { dx: 0, dy: 1.3, t: 4.5 }).land(9, 0.4).row(7, 4).box(4.6, 'h')
      .gap(3.8).land(4.5, -1.2).flag(2.2).gap(3.3).land(4.5, 1).gap(3.2).land(12, 1.2).foe(8, 'troll', 1.8).shelf(6, 2.2, 2).shelf(3, 4, 2).bone(2, 7)
      .gap(3.4).land(8, -1).critter(4).gap(8.4).shelf(5.5, 0.2, 2.4, { dx: 1.3, dy: 0, t: 4.6 }).bone(4.3, 3.8).land(6, 0.8).block(4.4, 1, 1.3).gap(3.2).land(5, 1.4).spring(1.6).gap(2.2).land(8, 3.4).row(6, 4).box(4, 'cn').gap(3.8)
      .land(15).row(13, 3).box(10, 'cb').foe(5, 'troll', 1.8, 0).gap(3.4).land(9, 1).spring(1.6).gap(2.2).land(11, 3.4).foe(5.4, 'burr', 2).gap(8.4).shelf(5.5, -0.4, 2.4, { dx: 0, dy: 1.2, t: 4.6 }).land(6, -0.4).flag(3).gap(3.6).land(4.5, -1).gap(3.3).land(4.5, 1).gap(3.3).land(14, 1).weak(9.6).foe(4.6, 'troll', 2).box(6.6, 'g')
      .gap(8.4).shelf(5.5, 0.2, 2.4, { dx: 1.5, dy: 0, t: 4.4 }).land(12, 0.4).foe(6.6, 'cloud', 2).gap(3.4).land(11, -1.4).foe(6.4, 'burr', 2.2).gap(3.4).land(13, -1).foe(8.6, 'troll').foe(3.6, 'troll', 1.2, 2).gap(3.8).land(16, -1.5).row(14, 4).done(),
  },
  {
    id: 'snow', name: 'Snowy peaks', about: 'Slippery ice and thin ledges',
    ...new Pen()
      .land(16).row(10, 4).box(6.4, 'cw').frozen(true).gap(2.8).land(12, 0.5).critter(6, 2, 1.2).gap(3).land(8, 1).block(3.6).cross(2, 'crumbles')
      .land(12, 0.4).row(9, 4).shelf(7.4, 2.2, 2).shelf(4.4, 4.2, 2.2).bone(3.3, 7).gap(3).land(6, 1.2).gap(2.8).land(6, 1.2).critter(3, 1, 1.1)
      .frozen(false).gap(3).land(6, 0.8).flag(3).box(3.4, 'h').frozen(true).cross(3, 'crumbles', [0.4, 0.8, 1.2]).bone(6.3, 5)
      .land(14, 1.4).wind(14, 13, -2.4, 4.8).critter(8.4, 2.4, 1.3).block(4, 1.1, 1.3).gap(8.4).shelf(5.5, 0, 2.6, { dx: 1.6, dy: 0.6, t: 5 }).land(9, -1).spring(1.6)
      .gap(2.2).land(8, 3.4).foe(4, 'troll').cross(2, 'crumbles', [-0.4, -0.8]).bone(3.1, 3.4).land(6, -1.6).gap(3.2).land(12, -1).critter(7, 2.2, 1.2).box(5, 'cs').frozen(false).gap(3.2)
      .land(15).row(13, 3).box(10, 'cb').foe(5, 'troll', 1.6, 0).cross(2, 'crumbles').frozen(true).land(14, 0.4).foe(7, 'burr', 2.2).gap(3).land(8, 1).frozen(false).gap(3).land(6, 0.8).flag(3).cross(3, 'crumbles', [0.3, 0.6, 0.9]).frozen(true).land(13, 1.2).weak(8.6).foe(4.2, 'troll')
      .gap(8.4).shelf(5.5, 0, 2.6, { dx: 1.5, dy: 0, t: 4.8 }).land(14).wind(13, 12, -2.2, 5).foe(6.4, 'cloud', 2).box(10, 'g').gap(3).land(13, -1).critter(8.6, 2, 1.2).foe(3.8, 'burr', 1.6, 2).frozen(false).gap(3.2).land(16).row(14, 4).done(),
  },
  {
    id: 'fireflies', name: 'Firefly night', about: 'Lights that come and go',
    ...new Pen()
      .land(17).row(11, 4).box(7.4, 'cn').gap(3).land(8, 0.4).critter(4.4).cross(2, 'blinks').land(9, 0.4).shelf(6, 2.1, 2).bone(5, 5).block(3.6, 1.1)
      .cross(3, 'blinks', [0.4, 0.8, 0.4]).land(11, 0.4).critter(7.4).foe(3.2, 'troll', 1.4).box(5.4, 'ch').gap(3.2).land(5, 1.2).spring(1.6).gap(2.2).land(8, 3.4)
      .cross(2, 'blinks', [0, 0.4]).bone(3.1, 4.2).land(6, 0.4).flag(3).gap(3.4).land(4, -1.2).gap(3.2).land(4, 1.2).cross(4, 'blinks', [0.4, 0.8, 0.8, 0.4])
      .land(12, 0.2).critter(8, 2.2).shelf(5.6, 2.2, 2).shelf(2.8, 4.2, 2.2).bone(1.7, 7).gap(8.4).shelf(5.5, 0, 2.4, { dx: 1.4, dy: 0, t: 4.4 }).land(6, 0.6).block(3.8, 1.1)
      .cross(2, 'crumbles').cross(1, 'blinks', [0.4], 2.4, 1.6).land(11, -1).critter(6.6).box(4.4, 'cw').gap(3.4)
      .land(15).row(13, 3).box(10, 'cb').foe(5, 'troll', 1.8, 0).cross(3, 'blinks', [0.3, 0.6, 0.3]).land(13, 0.2).foe(7, 'burr', 2.2).gap(3.2).land(6, 0.8).flag(3).cross(2, 'blinks').land(13, 0.4).weak(8.6).foe(4.2, 'troll', 1.8).cross(4, 'blinks', [0.4, 0.8, 0.8, 0.4])
      .land(13).foe(6, 'cloud', 2).box(10, 'g').gap(8.4).shelf(5.5, 0, 2.4, { dx: 1.4, dy: 0, t: 4.4 }).land(13, 0.4).foe(8.6, 'troll').foe(3.8, 'burr', 1.6, 2).gap(3.4).land(16, -0.6).row(14, 4).done(),
  },
  {
    id: 'sky', name: 'Floating islands', about: 'Waterfalls above the clouds',
    ...new Pen()
      .land(15).row(8, 4).box(5.4, 'cw').gap(3.4).land(5, 0.6).gap(3.6).land(4, 0.8).spring(1.6).gap(2.2).land(8, 3.4).foe(4, 'troll')
      .gap(8.4).shelf(5.5, 0.2, 2.6, { dx: 1.8, dy: 0.5, t: 5.5 }).land(6, 0.6).shelf(4, 2.2, 2).bone(3, 5).gap(3.8).land(4, -1.2).gap(3.2).land(4, 1.2).gap(3.8).land(4, -1.2).flag(2)
      .gap(13).shelf(10.4, 0.2, 2.6, { dx: 0, dy: 1.2, t: 4.6 }).bone(9.1, 4.2).shelf(5.2, 0.4, 2.6, { dx: 1.1, dy: 0, t: 4 }).land(9, 0.6).critter(6.6, 1.6).spring(1.6)
      .gap(2.2).land(7, 3.4).shelf(4.5, 2.2, 2).bone(3.5, 5).gap(3.2).land(3.6, 1.2).gap(3.2).land(3.6, 1.2).gap(8.4).shelf(5.5, 0.2, 2.6, { dx: 1.6, dy: 1, t: 5 }).land(9, 0.8).box(7, 'h').critter(4.5, 1.2).gap(3.8)
      .land(14).row(12, 3).box(9, 'cb').foe(4.6, 'troll', 1.6, 0).gap(3.6).land(4, 0.8).gap(3.6).land(4, 0.8).spring(1.6).gap(2.2).land(10, 3.4).foe(5, 'burr', 1.8).gap(8.4).shelf(5.5, 0.2, 2.6, { dx: 1.6, dy: 0.5, t: 5 }).land(6, 0.4).flag(3).gap(3.8).land(4, -1.2).gap(3.2).land(4, 1.2)
      .gap(13).shelf(10.4, 0.2, 2.6, { dx: 0, dy: 1.2, t: 4.6 }).shelf(5.2, 0.4, 2.6, { dx: 1.1, dy: 0, t: 4 }).land(14, 0.6).weak(8).foe(4.4, 'cloud', 1.8).box(11.4, 'g').gap(3.4).land(13, -1).foe(8.6, 'troll').foe(3.6, 'burr', 1.4, 2).gap(3.8).land(16, -1).row(14, 4).done(0),
  },
  { id: 'carpet', name: 'Magic carpet', about: 'Fly to the palace by moonlight', ...ride() },
  {
    id: 'castle', name: 'Castle in the clouds', about: 'Everything you have learnt',
    ...new Pen()
      .land(17).row(11, 4).box(7.4, 'cws').gap(3.2).land(9, 0.8).critter(4.6, 2).block(3.6, 1.1).cross(2, 'crumbles', [0, 0.4]).land(8, 0.8).spring(1.7)
      .gap(2.2).land(9, 3.4).shelf(6.4, 2.1, 2).shelf(3.4, 4.1, 2.2).bone(2.3, 7).cross(3, 'blinks', [0.2, 0.5, 0.2]).land(13, -0.6).wind(13, 12, -2.8, 4.6).critter(8.4, 2.2).block(3.8, 1.3, 1.4)
      .gap(8.4).shelf(5.5, 0.2, 2.4, { dx: 0, dy: 1.3, t: 4.4 }).land(6, 0.8).box(3.4, 'h').cross(2, 'blinks').land(7, 0.6).flag(3.4).gap(3.4).land(4, 1.2).gap(3.2).land(4, 1.2)
      .cross(4, 'crumbles', [0, 0.4, 0.4, 0]).bone(8.3, 4.6).land(12, -1).critter(8, 1.4).foe(4.6, 'burr', 1.2).box(6, 'cn').spring(1.4).gap(2.2).land(7, 3.4)
      .gap(13).shelf(10.4, 0.2, 2.6, { dx: 0, dy: 1.2, t: 4.4 }).shelf(5.2, 0.4, 2.6, { dx: 1.1, dy: 0, t: 4 }).bone(3.9, 4.2).land(11, 0.6).wind(11, 10, 3, 4.4).critter(6.6).block(3.8, 1.1)
      .cross(2, 'blinks', [0.2, 0.4]).cross(2, 'crumbles', [0.2, 0], 2.2, 1.6).land(6, 0.4).gap(3.4)
      .land(15).row(13, 3).box(10, 'cb').foe(5, 'troll', 1.8, 0).cross(3, 'blinks', [0.2, 0.5, 0.2]).land(14).foe(9, 'burr', 1.8).foe(3.6, 'troll', 1.2).gap(3.2).land(6, 0.8).flag(3).cross(3, 'crumbles', [0.2, 0.5, 0.2]).land(14, 0.2).weak(8).foe(4.2, 'cloud', 1.8).box(11.4, 'g')
      .gap(8.4).shelf(5.5, 0.2, 2.4, { dx: 0, dy: 1.2, t: 4.4 }).land(9, 0.4).spring(1.6).gap(2.2).land(14, 3.4).wind(13, 12, 2.6, 4.8).foe(7, 'troll', 2).gap(13).shelf(10.4, 0.2, 2.6, { dx: 0, dy: 1.2, t: 4.4 }).shelf(5.2, 0.4, 2.6, { dx: 1.1, dy: 0, t: 4 }).land(8, 0.4).foe(4, 'burr', 1.6, 2)
      .cross(2, 'blinks', [0.2, 0.4]).land(9, 0.4).flag(6).box(4, 'bh').gap(3).land(20).foe(9, 'giant', 2.6, 0).gap(3.4).land(18, -1).row(16, 5).done(),
  },
]
