/* Ambient fireflies, prompt sparkles, and butterflies in flight. */
class FxLayer {
  constructor() {
    this.canvas = document.getElementById('fxCanvas')
    this.ctx = this.canvas.getContext('2d')
    this.dpr = 1
    this.w = 0; this.h = 0
    this.sparks = []
    this.flights = []
    this.flies = []
    this.imgCache = new Map()
    this.reduced = false
    this.running = false
    this.last = 0
    this._frame = this._frame.bind(this)
    this._resize = this._resize.bind(this)
  }
  init() {
    this.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this._resize()
    window.addEventListener('resize', this._resize)
    this._seedFlies()
    if (!this.running) { this.running = true; requestAnimationFrame(this._frame) }
  }
  _resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.w = window.innerWidth; this.h = window.innerHeight
    this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.h * this.dpr)
    if (this.flies.length && this._lastW) {
      const sx = this.w / this._lastW, sy = this.h / this._lastH
      for (const f of this.flies) { f.x *= sx; f.y *= sy }
      this._seedFlies()
    }
    this._lastW = this.w; this._lastH = this.h
  }
  _seedFlies() {
    const target = this.reduced ? 0 : (this.w < 700 ? 9 : 17)
    // Resize the flock sensibly, keeping existing fireflies.
    while (this.flies.length > target) this.flies.pop()
    while (this.flies.length < target) {
      const mint = Math.random() < 0.28
      this.flies.push({
        x: Math.random() * this.w, y: this.h * (0.08 + Math.random() * 0.88),
        vx: (Math.random() - 0.5) * 7, vy: -2 - Math.random() * 6,
        r: 0.9 + Math.random() * 1.8, phase: Math.random() * 6.28, twinkle: 0.5 + Math.random() * 1.2,
        color: mint ? [141, 238, 203] : [255, 215, 143], life: 0, max: 480 + Math.random() * 420,
        wobble: 0.3 + Math.random() * 0.8,
      })
    }
  }
  _img(src) {
    if (this.imgCache.has(src)) return this.imgCache.get(src)
    const img = new Image(); img.decoding = 'async'; img.src = src
    this.imgCache.set(src, img)
    return img
  }
  _spawnSpark(x, y, opt = {}) {
    const colors = opt.colors || ['#ffe2a6', '#f5c16c', '#8fe8c8', '#ffffff']
    const count = opt.count ?? 22
    for (let i = 0; i < count; i++) {
      const a = (opt.angle ?? (Math.random() * Math.PI * 2)) + (opt.angleVar ?? 0) + (i / count) * (opt.ring ? Math.PI * 2 : 0) + (Math.random() - .5) * (opt.spread ?? 0.7)
      const sp = (opt.power ?? 90) * (0.35 + Math.random() * 0.95)
      this.sparks.push({
        x: x + (Math.random() - .5) * (opt.jitter ?? 10), y: y + (Math.random() - .5) * (opt.jitter ?? 10),
        vx: Math.cos(a) * sp + (opt.driftX || 0), vy: Math.sin(a) * sp + (opt.driftY || 0),
        g: opt.gravity ?? 28, drag: opt.drag ?? 0.965,
        life: 0, max: (opt.life ?? 0.9) * (0.6 + Math.random() * 0.8),
        size: (opt.size ?? 2.6) * (0.45 + Math.random() * 1.1),
        color: colors[(Math.random() * colors.length) | 0], star: Math.random() < (opt.stars ?? 0.3), rot: Math.random() * 3,
      })
    }
  }
  burstAt(el, opt = {}) {
    if (this.reduced || !el) return
    const r = el.getBoundingClientRect()
    this._spawnSpark(r.left + r.width / 2, r.top + r.height / 2, opt)
  }
  burstAtPoint(x, y, opt = {}) { if (!this.reduced) this._spawnSpark(x, y, opt) }
  swirlAt(el, opt = {}) {
    if (this.reduced || !el) return
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, rad = Math.min(r.width, r.height) * 0.36
    this._spawnSpark(cx, cy, { count: 26, ring: true, jitter: rad, spread: 0.1, power: 30, gravity: -22, drag: 0.94, life: 1.15, size: 2.4, ...opt })
  }
  flyTo(imgSrc, fromEl, toEl, onDone) {
    if (!fromEl) { onDone && onDone(); return }
    const from = fromEl.getBoundingClientRect()
    const to = toEl ? toEl.getBoundingClientRect() : null
    const start = { x: from.left + from.width / 2, y: from.top + from.height / 2, size: Math.min(from.width, from.height) * 0.72 }
    const end = to && to.width > 4
      ? { x: to.left + to.width / 2, y: to.top + to.height / 2, size: Math.min(to.width * .72, to.height * .58) }
      : { x: this.w * 0.5, y: this.h - 34, size: 44 }
    if (this.reduced) { onDone && onDone(); return }
    const img = this._img(imgSrc)
    const flight = { img, src: imgSrc, start, end, t: 0, dur: 0.92, onDone, done: false, sparkT: 0, ctrlY: Math.min(start.y, end.y) - Math.min(130, Math.abs(start.x - end.x) * .22 + 58) }
    this.flights.push(flight)
  }
  celebrate() {
    if (this.reduced) return
    const colors = ['#ffe3a8', '#f7c46d', '#8fe8c8', '#9cc7ff', '#f6a9cc', '#c9a6ff', '#ffffff']
    for (let i = 0; i < 4; i++) {
      setTimeout(() => this._spawnSpark(this.w * (0.2 + Math.random() * .6), this.h * (0.16 + Math.random() * .3), { count: 26, colors, power: 210, gravity: 120, drag: 0.975, life: 1.7, size: 3.2, spread: 2.2, stars: 0.55 }), i * 130)
    }
  }
  _frame(ts) {
    const ctx = this.ctx
    const dt = Math.min(0.05, this.last ? (ts - this.last) / 1000 : 0.016)
    this.last = ts
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.clearRect(0, 0, this.w, this.h)

    // Fireflies
    ctx.globalCompositeOperation = 'lighter'
    for (const f of this.flies) {
      f.life += dt
      if (f.life > f.max || f.y < -30 || f.x < -30 || f.x > this.w + 30) {
        f.x = Math.random() * this.w; f.y = this.h * (0.72 + Math.random() * 0.3); f.life = 0
        f.vx = (Math.random() - .5) * 8; f.vy = -3 - Math.random() * 7; f.phase = Math.random() * 6.28
      }
      f.phase += dt * f.twinkle
      f.x += (f.vx + Math.sin(f.phase * .8) * 9 * f.wobble) * dt
      f.y += f.vy * dt
      const fadeIn = Math.min(1, f.life / 2.2), fadeOut = Math.min(1, (f.max - f.life) / 3)
      const a = Math.max(0, (0.16 + 0.6 * Math.pow(Math.max(0, Math.sin(f.phase)), 2))) * fadeIn * fadeOut
      if (a <= 0.01) continue
      const [r, g, b] = f.color
      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 7)
      grad.addColorStop(0, `rgba(${r},${g},${b},${a})`)
      grad.addColorStop(.25, `rgba(${r},${g},${b},${a * .5})`)
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`)
      ctx.fillStyle = grad
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 7, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = `rgba(255,250,232,${a * .8})`
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * .55, 0, Math.PI * 2); ctx.fill()
    }

    // Flight path helpers
    for (const fl of this.flights) {
      if (fl.done) continue
      fl.t += dt / fl.dur
      const t = Math.min(1, fl.t)
      const e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
      const omt = 1 - e
      const x = omt * omt * fl.start.x + 2 * omt * e * ((fl.start.x + fl.end.x) / 2) + e * e * fl.end.x
      const y = omt * omt * fl.start.y + 2 * omt * e * fl.ctrlY + e * e * fl.end.y
      const size = fl.start.size + (fl.end.size - fl.start.size) * e
      // Position trail sparks behind the butterfly
      fl.sparkT += dt
      if (fl.sparkT > 0.035) {
        fl.sparkT = 0
        this._spawnSpark(x, y, { count: 1, power: 22, gravity: 12, drag: .95, life: .65, size: 2.0, jitter: size * .28, colors: ['#ffe3a8', '#f7c46d', '#9ff0d1'], stars: 0.35 })
      }
      fl.current = { x, y, size }
      if (t >= 1 && !fl.done) { fl.done = true; fl.onDone && fl.onDone() }
    }

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i]
      p.life += dt
      if (p.life >= p.max) { this.sparks.splice(i, 1); continue }
      p.vx *= Math.pow(p.drag, dt * 60); p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.g * dt
      p.x += p.vx * dt; p.y += p.vy * dt
      const k = 1 - p.life / p.max
      ctx.save()
      ctx.globalAlpha = Math.min(1, k * 1.5)
      ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 9
      if (p.star) {
        const r = p.size * (0.8 + k * 1.5) * 2.2, inner = r * .22
        ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.life * 1.4)
        ctx.beginPath()
        for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4, rr = n % 2 ? inner : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) }
        ctx.closePath(); ctx.fill()
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.45 + k * .75), 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
    }

    // Butterflies in flight
    for (const fl of this.flights) {
      if (fl.done || !fl.current) continue
      const { x, y, size } = fl.current
      const t = Math.min(1, fl.t)
      const img = fl.img
      if (!img.complete || !img.naturalWidth) continue
      const rot = Math.sin(t * Math.PI * 2.6) * 0.28 + (fl.end.x > fl.start.x ? .18 : -.18) * Math.sin(t * Math.PI)
      const flap = 0.78 + 0.22 * Math.abs(Math.cos(t * Math.PI * 6.5))
      ctx.save()
      ctx.translate(x, y); ctx.rotate(rot); ctx.scale(flap, 1)
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8
      ctx.drawImage(img, -size / 2, -size / 2, size, size)
      ctx.restore()
    }
    this.flights = this.flights.filter(f => !f.done)

    ctx.globalCompositeOperation = 'source-over'
    requestAnimationFrame(this._frame)
  }
}

export const fx = new FxLayer()
