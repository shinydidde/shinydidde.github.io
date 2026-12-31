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
export const bone = play(() => [784, 988, 1175, 1568, 1976].forEach((f, i) => note(f, f * 1.004, i * 0.07, 0.3, 0.05)))
export const crack = play(() => { note(190, 90, 0, 0.09, 0.07, 'square'); note(150, 70, 0.1, 0.1, 0.05, 'square') })
export const step = play(() => note(520, 640, 0, 0.07, 0.035))
export const no = play(() => { note(220, 200, 0, 0.1, 0.05); note(180, 165, 0.11, 0.14, 0.05) })
export const toss = play(() => note(260, 480, 0, 0.12, 0.05))
export const smash = play(() => { note(210, 70, 0, 0.16, 0.09, 'square'); note(120, 60, 0.05, 0.2, 0.07, 'square') })
export const guard = play(() => { note(900, 1500, 0, 0.12, 0.05); note(1500, 700, 0.08, 0.2, 0.04) })
/** Noise that is shut in more and more: a bang, or thunder further off. */
const rumble = (long: number, loud: number, from: number) => {
  if (!ctx) return
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * long), ctx.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
  const [s, f, g] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.createGain()]
  s.buffer = b
  f.type = 'lowpass'
  f.frequency.setValueAtTime(from, ctx.currentTime)
  f.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + long)
  g.gain.value = loud
  s.connect(f).connect(g).connect(ctx.destination)
  s.start()
}
export const boom = play(() => rumble(0.8, 0.4, 1400))
export const thunder = play(() => rumble(0.6, 0.14, 2600))
