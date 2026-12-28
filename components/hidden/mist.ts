// The mist on /hidden: a small fluid simulation (CPU, about 60 cells across)
// that a finger pushes aside, drawn in WebGL as drifting fog. The words lie in
// the mist and are carried away with it.

/** 9 x 16 RGB colours of a place, the light that shines through the mist */
export const HINT_W = 9
export const HINT_H = 16

const QUAD = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`

const HEAD = `precision highp float; varying vec2 uv;
uniform sampler2D field, hint, fog, words; uniform vec2 size; uniform float time, wordsOn, climb;
vec2 carried(vec4 f){ return f.gb - 128.0 / 255.0; }`

// pass 1, small: the fog itself
const FOG = `${HEAD}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s / 0.94; }
void main(){
  vec4 f = texture2D(field, uv);
  vec2 off = carried(f);
  vec2 q = (uv + off) * size / min(size.x, size.y * 0.6) + vec2(0.0, climb);
  vec2 bend = vec2(fbm(q * 1.5 + vec2(time * 0.05, 3.0)), fbm(q * 1.5 + vec2(8.0, -time * 0.04)));
  float n = fbm(q * vec2(1.7, 2.6) + bend * 1.7 + vec2(time * 0.07, 0.0));
  float d = f.r;
  float a = smoothstep(0.0, 1.0, d * 1.75 - (1.0 - n) * 0.8) ;
  a *= mix(0.86, 1.0, smoothstep(0.25, 0.6, n));
  vec3 light = texture2D(hint, clamp(uv + off * 0.5 + (bend - 0.5) * 0.16, 0.04, 0.96)).rgb;
  float lum = dot(light, vec3(0.3, 0.6, 0.1));
  light = max(mix(vec3(lum), light, 1.35), 0.0);
  vec3 col = mix(light, vec3(0.97, 0.965, 0.95), 0.36 + 0.42 * smoothstep(0.3, 0.75, n));
  col *= 0.9 + 0.14 * n;
  // the torn edge catches the light
  col += (1.0 - smoothstep(0.35, 0.95, d)) * 0.1;
  gl_FragColor = vec4(min(col, 1.0), a);
}`

// pass 2, full size: fog and words together
const SHOW = `${HEAD}
void main(){
  vec4 f = texture2D(field, uv), m = texture2D(fog, vec2(uv.x, 1.0 - uv.y));
  float w = texture2D(words, uv + carried(f)).a * smoothstep(0.3, 0.85, f.r) * wordsOn;
  vec3 col = mix(m.rgb, vec3(0.07, 0.15, 0.14), w * 0.92);
  float a = max(m.a, w);
  gl_FragColor = vec4(col * a, a);
}`

export type MistEvents = { onTouch: () => void; onClear: () => void; onCovered: () => void }

export class Mist {
  private gl: WebGLRenderingContext
  private programs: { fog: WebGLProgram; show: WebGLProgram }
  private tex: Record<'field' | 'hint' | 'fog' | 'words', WebGLTexture>
  private fbo: WebGLFramebuffer
  private w = 0; private h = 0            // css pixels
  private fw = 0; private fh = 0          // fog picture
  private W = 0; private H = 0            // cells
  private u!: Float32Array; private v!: Float32Array; private d!: Float32Array
  private ox!: Float32Array; private oy!: Float32Array
  private a!: Float32Array; private b!: Float32Array; private p!: Float32Array; private div!: Float32Array
  private px!: Uint8Array
  private hintNow = new Float32Array(HINT_W * HINT_H * 3)
  private hintNext: Uint8Array = new Uint8Array(HINT_W * HINT_H * 3)
  private hintPx = new Uint8Array(HINT_W * HINT_H * 4).fill(255)
  private mode: 'mist' | 'clearing' | 'clear' | 'covering' | 'tide' = 'mist'
  private since = 0                       // seconds in this mode
  private idle = 0                        // seconds since the last touch
  private touched = false
  private from = { x: 0.5, y: 0.6 }
  private lines: string[] = []
  private font = 'sans-serif'
  private wordsOn = 0
  private tideTo = 0; private tideNow = 0; private pull = 0; private words = ''; private climb = 0; private quiet = false
  private raf = 0; private last = 0; private time = 20

  constructor(private canvas: HTMLCanvasElement, private still: boolean, private on: MistEvents) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true })
    if (!gl) throw new Error('no WebGL')
    this.gl = gl
    const program = (frag: string) => {
      const p = gl.createProgram()!
      for (const [type, src] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, frag]] as const) {
        const s = gl.createShader(type)!
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s)
      }
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p)
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'mist')
      gl.useProgram(p)
      ;['field', 'hint', 'fog', 'words'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(p, n), i))
      return p
    }
    this.programs = { fog: program(FOG), show: program(SHOW) }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const texture = (unit: number) => {
      const t = gl.createTexture()!
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t)
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      return t
    }
    this.tex = { field: texture(0), hint: texture(1), fog: texture(2), words: texture(3) }
    this.fbo = gl.createFramebuffer()!
    this.resize()
    this.raf = requestAnimationFrame(this.frame)
  }

  /** What lies behind the mist, and the words in it */
  setPlace(hint: Uint8Array, lines: string[], font: string) {
    this.hintNext = hint
    this.lines = lines; this.font = font
    if (this.time === 20) this.hintNow.set(hint)
    this.drawWords()
    this.wordsOn = 0; this.words = ''
    this.mode = 'mist'; this.since = 0; this.idle = 0; this.touched = false
  }

  /**
   * The drive: scrolling decides how much mist there is (0 to 1). It closes and
   * opens around the middle and tears the words along with it.
   */
  tide(cover: number, hint: Uint8Array, lines: string[], climb: number) {
    if (this.mode !== 'tide') { this.mode = 'tide'; this.tideNow = this.left(); this.touched = true }
    const words = lines.join(' ')
    if (words !== this.words) {
      this.words = words; this.lines = lines; this.hintNext = hint
      this.ox.fill(0); this.oy.fill(0); this.wordsOn = 1
      this.drawWords()
    }
    this.tideTo = cover; this.climb = climb; this.quiet = false
  }

  /** Back at the top: the place there stays open */
  leaveTide() {
    if (this.mode !== 'tide') return
    this.mode = 'clear'; this.words = ''
    this.d.fill(0); this.u.fill(0); this.v.fill(0)
    this.draw(0)
  }

  resize() {
    const { gl, canvas } = this
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h || (w === this.w && h === this.h)) return
    this.w = w; this.h = h
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
    const k = Math.min(0.7, 900 / Math.max(w, h))
    this.fw = Math.round(w * k); this.fh = Math.round(h * k)
    gl.activeTexture(gl.TEXTURE2)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.fw, this.fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex.fog, 0)
    const cell = Math.sqrt((w * h) / 6400)
    this.W = Math.round(w / cell); this.H = Math.round(h / cell)
    const n = this.W * this.H, make = () => new Float32Array(n)
    this.u = make(); this.v = make(); this.ox = make(); this.oy = make()
    this.a = make(); this.b = make(); this.p = make(); this.div = make()
    this.d = make().fill(this.mode === 'mist' || this.mode === 'covering' ? 1 : this.mode === 'tide' ? this.tideNow : 0)
    this.quiet = false
    this.px = new Uint8Array(n * 4)
    this.drawWords()
  }

  /** A stroke from one point to the next, in css pixels, taking `dt` seconds */
  stroke(x0: number, y0: number, x1: number, y1: number, dt: number, ghost = false) {
    if (this.mode !== 'mist' && this.mode !== 'tide') return
    this.quiet = false
    if (!ghost) {
      this.idle = 0
      if (!this.touched) { this.touched = true; this.on.onTouch() }
      this.from = { x: x1 / this.w, y: y1 / this.h }
    }
    const { W, H, u, v, d } = this
    const cell = this.w / W
    const r = (Math.min(this.w, this.h * 0.6) * (ghost ? 0.1 : 0.14)) / cell
    const ax = x0 / cell, ay = y0 / cell, bx = x1 / cell, by = y1 / cell
    const lx = bx - ax, ly = by - ay, len2 = lx * lx + ly * ly
    const t = Math.max(dt, 1 / 60)
    const max = 90, sp = Math.hypot(lx, ly) / t, k = (sp > max ? max / sp : 1) / t
    const R = r * 2
    const x2 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + R)), y2 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + R))
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - R)); y <= y2; y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - R)); x <= x2; x++) {
        const s = len2 ? Math.min(1, Math.max(0, ((x - ax) * lx + (y - ay) * ly) / len2)) : 0
        const dx = x - ax - s * lx, dy = y - ay - s * ly, dist = Math.hypot(dx, dy)
        const g = Math.exp(-(dist * dist) / (r * r * 0.5)), i = y * W + x
        u[i] += (lx * k - u[i]) * g * 0.6 + (dx / (dist + 0.5)) * g * 5
        v[i] += (ly * k - v[i]) * g * 0.6 + (dy / (dist + 0.5)) * g * 5
        d[i] *= 1 - g * (ghost ? 0.4 : 0.75)
      }
  }

  /** Blow the rest away (also without wiping, for the keyboard) */
  clear() {
    if (this.mode !== 'mist') return
    this.mode = 'clearing'; this.since = 0
    if (!this.touched) { this.touched = true; this.on.onTouch() }
    this.on.onClear()
  }

  /** Let the mist roll back in; calls onCovered when nothing shows any more */
  cover(hint: Uint8Array) {
    this.hintNext = hint
    this.mode = 'covering'; this.since = 0
  }

  destroy() {
    cancelAnimationFrame(this.raf)
  }

  private drawWords() {
    if (!this.lines.length || !this.w) return
    const c = document.createElement('canvas')
    c.width = this.canvas.width; c.height = this.canvas.height
    const x = c.getContext('2d')!, k = c.width / this.w
    const room = Math.min(this.w * 0.86, this.h * 0.52)
    const set = (px: number) => { x.font = `800 ${px}px ${this.font}` }
    set(100)
    const widest = Math.max(...this.lines.map((l) => x.measureText(l).width))
    const px = Math.min((100 * room) / widest, this.h * 0.125) * k
    set(px)
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'
    const top = this.h * k * 0.36 - (this.lines.length * px * 0.92) / 2
    this.lines.forEach((l, i) => x.fillText(l, c.width / 2, top + px * (0.78 + i * 0.92)))
    const { gl } = this
    gl.activeTexture(gl.TEXTURE3)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0)
  }

  /** Bring `src` along with the flow into `out` */
  private carry(src: Float32Array, out: Float32Array, dt: number) {
    const { W, H, u, v } = this
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        const sx = Math.min(W - 1.001, Math.max(0, x - u[i] * dt)), sy = Math.min(H - 1.001, Math.max(0, y - v[i] * dt))
        const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0, j = y0 * W + x0
        out[i] = (src[j] * (1 - fx) + src[j + 1] * fx) * (1 - fy) + (src[j + W] * (1 - fx) + src[j + W + 1] * fx) * fy
      }
  }

  private step(dt: number) {
    const { W, H, div, p, mode } = this
    const { u, v } = this
    // the mist cannot pile up: take out what flows together
    for (let y = 1; y < H - 1; y++)
      for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) div[i] = (u[i + 1] - u[i - 1] + v[i + W] - v[i - W]) * 0.5
    for (let k = 0; k < 14; k++)
      for (let y = 1; y < H - 1; y++)
        for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) p[i] = (p[i - 1] + p[i + 1] + p[i - W] + p[i + W] - div[i]) * 0.25
    for (let y = 1; y < H - 1; y++)
      for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
        u[i] -= (p[i + 1] - p[i - 1]) * 0.5
        v[i] -= (p[i + W] - p[i - W]) * 0.5
      }
    // opening and closing: a push outwards from the last touch
    if (mode === 'clearing' && this.since < 1.4) {
      const cx = this.from.x * W, cy = this.from.y * H, f = 55 * dt
      for (let y = 0, i = 0; y < H; y++)
        for (let x = 0; x < W; x++, i++) {
          const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) + 4
          u[i] += (dx / l) * f; v[i] += (dy / l) * f
        }
    }
    if (mode === 'tide' && this.pull) {
      const cx = W * 0.5, cy = H * 0.5, f = this.pull * (this.pull > 0 ? 75 : 18) // gently when it closes, or it crumples the words
      for (let y = 0, i = 0; y < H; y++)
        for (let x = 0; x < W; x++, i++) {
          const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) + 6
          u[i] += (dx / l) * f; v[i] += (dy / l) * f
        }
    }
    const { a, b } = this
    this.carry(this.d, a, dt); [this.d, this.a] = [a, this.d]
    this.carry(this.ox, b, dt); [this.ox, this.b] = [b, this.ox]
    this.carry(this.oy, this.b, dt); [this.oy, this.b] = [this.b, this.oy]
    const damp = Math.exp(-dt * 1.3), back = Math.exp(-dt * (mode === 'mist' ? 0.55 : mode === 'tide' && this.pull <= 0 ? 1.4 : 0.2))
    const heal = mode === 'mist' ? (!this.touched ? 0.7 : this.idle > 5 ? 0.3 : 0.04) : 0
    const { d, ox, oy } = this
    const soon = 1 - Math.exp(-dt * 7), open = (1 - this.tideNow) * 1.75, wide = Math.min(this.w, this.h * 0.75) / this.w
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        ox[i] = Math.max(-0.49, Math.min(0.49, (ox[i] - (u[i] * dt) / W) * back))
        oy[i] = Math.max(-0.49, Math.min(0.49, (oy[i] - (v[i] * dt) / H) * back))
        if (mode === 'tide') {
          // a hole growing from the middle, ragged at the edge
          const dx = (x / W - 0.5) / wide, dy = y / H - 0.5
          const far = Math.hypot(dx, dy) * 1.5 + 0.12 * Math.sin(x * 0.23 + 1) * Math.sin(y * 0.17 + this.climb)
          const to = Math.max(0, Math.min(1, (far - open) * 2.6 + 1.05))
          d[i] += (to - d[i]) * soon
        } else if (heal) d[i] += (1 - d[i]) * heal * dt
        else if (mode === 'clearing') d[i] *= Math.exp(-dt * (0.4 + this.since * 2.2))
        else if (mode === 'covering') {
          // from both sides and below, like fog off the water
          const edge = Math.min(x / W, 1 - x / W) * 1.5 + (1 - y / H) * 0.55
          const go = Math.max(0, Math.min(1, (this.since * 0.85 - edge) * 2.2 + 0.25 * Math.sin(y * 0.21 + x * 0.13)))
          d[i] += (1 - d[i]) * go * 5 * dt
        }
      }
    this.a.set(u); this.b.set(v)
    this.carry(this.a, this.div, dt); this.carry(this.b, this.p, dt)
    for (let i = 0; i < W * H; i++) { u[i] = this.div[i] * damp; v[i] = this.p[i] * damp; this.p[i] = 0; this.div[i] = 0 }
  }

  /** How much is left where the picture is */
  private left() {
    const { W, H, d } = this
    const half = Math.min(0.5, ((this.h * 9) / 16 / this.w) * 0.5), x0 = Math.floor((0.5 - half) * W), x1 = Math.ceil((0.5 + half) * W)
    let s = 0
    for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) s += d[y * W + x]
    return s / (H * (x1 - x0))
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const dt = Math.min(0.034, (now - (this.last || now)) / 1000)
    this.last = now
    if (this.mode === 'clear' || (this.mode === 'tide' && this.quiet)) return // nothing to draw: leave the phone alone
    this.since += dt; this.idle += dt
    if (!this.still) this.time += dt; else if (this.time === 20) this.time = 21

    if (this.mode === 'mist') {
      // nobody touched it yet: a passing breath shows that something is there
      const beat = this.idle % 6 - 1.4
      if (!this.touched && !this.still && beat > 0 && beat < 1.5) {
        const at = (t: number) => [this.w * (0.5 + 0.27 * Math.sin(t * 4.2 - 1.6) * Math.min(1, (this.h * 0.6) / this.w)), this.h * (0.52 + t * 0.17)]
        const [x0, y0] = at(Math.max(0, beat - dt)), [x1, y1] = at(beat)
        this.stroke(x0, y0, x1, y1, dt, true)
      }
      this.wordsOn = Math.min(1, this.wordsOn + dt * 1.2)
    }
    if (this.mode === 'tide') {
      const was = this.tideNow
      this.tideNow += (this.tideTo - was) * (1 - Math.exp(-dt * 9))
      this.pull = was - this.tideNow
      if (Math.abs(this.pull) < 1e-4) this.pull = 0
    }
    this.step(dt)
    const rest = this.left()
    if (this.mode === 'mist' && this.touched && rest < 0.8) this.clear()
    else if (this.mode === 'clearing' && (rest < 0.004 || this.since > 4)) {
      this.mode = 'clear'
      this.d.fill(0); this.u.fill(0); this.v.fill(0)
    } else if (this.mode === 'tide') {
      if (this.tideTo === 0 && rest < 0.003) { this.d.fill(0); this.quiet = true }
    } else if (this.mode === 'covering') {
      this.wordsOn = 0
      if (rest > 0.985 || this.since > 4) {
        this.d.fill(1); this.ox.fill(0); this.oy.fill(0)
        this.mode = 'mist'; this.idle = 0; this.touched = false
        this.on.onCovered()
      }
    }
    this.draw(dt)
  }

  private draw(dt: number) {
    const { gl, W, H, px, d, ox, oy } = this
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      px[j] = Math.max(0, Math.min(1, d[i])) * 255
      px[j + 1] = Math.round(ox[i] * 255) + 128
      px[j + 2] = Math.round(oy[i] * 255) + 128
      px[j + 3] = 255
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
    const { hintNow, hintNext, hintPx } = this, k = 1 - Math.exp(-dt * 2.5)
    for (let i = 0; i < HINT_W * HINT_H; i++)
      for (let c = 0; c < 3; c++) hintPx[i * 4 + c] = hintNow[i * 3 + c] += (hintNext[i * 3 + c] - hintNow[i * 3 + c]) * k
    gl.activeTexture(gl.TEXTURE1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, HINT_W, HINT_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, hintPx)

    const pass = (p: WebGLProgram, target: WebGLFramebuffer | null, w: number, h: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.viewport(0, 0, w, h)
      gl.useProgram(p)
      gl.uniform2f(gl.getUniformLocation(p, 'size'), this.w, this.h)
      gl.uniform1f(gl.getUniformLocation(p, 'time'), this.time)
      gl.uniform1f(gl.getUniformLocation(p, 'wordsOn'), this.wordsOn)
      gl.uniform1f(gl.getUniformLocation(p, 'climb'), this.climb)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    // the fog picture must not be read while it is drawn
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null)
    pass(this.programs.fog, this.fbo, this.fw, this.fh)
    gl.bindTexture(gl.TEXTURE_2D, this.tex.fog)
    pass(this.programs.show, null, this.canvas.width, this.canvas.height)
  }
}
