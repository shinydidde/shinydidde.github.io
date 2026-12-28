// Small sounds, made on the spot. Nothing plays before the visitor has pressed something.

let ctx: AudioContext | null = null
export const sound = { on: true }

function note(from: number, to: number, at: number, long: number, loud: number, type: OscillatorType = 'triangle') {
  if (!ctx) return
  const [o, g, t] = [ctx.createOscillator(), ctx.createGain(), ctx.currentTime + at]
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + long)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(loud, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + long)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + long + 0.02)
}

/** Browsers only allow sound after a press, so call this from one. */
export function wake() {
  try { ctx ??= new AudioContext(); void ctx.resume() } catch {}
}
const play = (f: () => void) => () => { if (sound.on) f() }
export const jump = play(() => note(300, 560, 0, 0.16, 0.06))
export const bounce = play(() => note(220, 880, 0, 0.3, 0.08))
export const pick = play(() => { note(880, 890, 0, 0.09, 0.05); note(1318, 1325, 0.06, 0.16, 0.05) })
export const bump = play(() => note(240, 130, 0, 0.18, 0.08))
export const fell = play(() => note(420, 120, 0, 0.4, 0.05))
export const done = play(() => [523, 659, 784, 1047].forEach((f, i) => note(f, f * 1.005, i * 0.11, 0.35, 0.06)))
export const box = play(() => { note(180, 330, 0, 0.1, 0.09, 'square'); note(988, 990, 0.08, 0.1, 0.05); note(1319, 1322, 0.15, 0.25, 0.05) })
export const hop = play(() => note(520, 260, 0, 0.14, 0.08))
export const life = play(() => [659, 784, 1319, 1047, 1175, 1568].forEach((f, i) => note(f, f, i * 0.08, 0.14, 0.05)))
export const flag = play(() => { note(587, 590, 0, 0.12, 0.05); note(880, 885, 0.1, 0.25, 0.06) })
export const slide = play(() => note(1100, 330, 0, 0.7, 0.05))
export const over = play(() => [523, 466, 392, 330].forEach((f, i) => note(f, f * 0.98, i * 0.17, 0.3, 0.06)))
export const power = play(() => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, f * 1.01, i * 0.06, 0.22, 0.05)))
export const flap = play(() => { note(420, 760, 0, 0.14, 0.05); note(300, 520, 0.03, 0.14, 0.03) })
