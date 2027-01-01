/* Small, warm WebAudio sound palette. No assets, no autoplay. */
export class SoundKit {
  constructor(enabled = true) {
    this.enabled = enabled
    this.ctx = null
    this.master = null
  }
  async unlock() {
    if (!this.enabled) return
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return
        this.ctx = new AC()
        this.master = this.ctx.createGain()
        this.master.gain.value = 0.16
        this.master.connect(this.ctx.destination)
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume()
    } catch { /* audio is a garnish, never a blocker */ }
  }
  setEnabled(on) {
    this.enabled = !!on
    if (on) this.unlock()
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0 }
  tone(freq, { start = 0, dur = 0.35, type = 'sine', gain = 0.5, slideTo = null, attack = 0.012 } = {}) {
    if (!this.enabled || !this.ctx) return
    const t0 = this.now + start
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(g); g.connect(this.master)
    osc.start(t0); osc.stop(t0 + dur + 0.05)
  }
  noise({ start = 0, dur = 0.5, gain = 0.18, from = 1800, to = 300, q = 0.7 } = {}) {
    if (!this.enabled || !this.ctx) return
    const t0 = this.now + start
    const len = Math.floor(this.ctx.sampleRate * dur)
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const src = this.ctx.createBufferSource(); src.buffer = buf
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = q
    filter.frequency.setValueAtTime(from, t0); filter.frequency.exponentialRampToValueAtTime(to, t0 + dur)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    src.connect(filter); filter.connect(g); g.connect(this.master)
    src.start(t0)
  }
  click() { this.unlock().then(() => this.tone(660, { dur: 0.06, gain: 0.12, type: 'sine' })) }
  create() {
    this.unlock().then(() => {
      this.noise({ dur: 0.7, gain: 0.08, from: 2400, to: 700, q: 1.2 })
      ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, { start: 0.05 + i * 0.085, dur: 0.6, gain: 0.3 - i * 0.03, type: i < 2 ? 'triangle' : 'sine' }))
      this.tone(1046.5, { start: 0.18, dur: 1.3, gain: 0.08, type: 'sine' })
    })
  }
  reveal() {
    this.unlock().then(() => {
      ;[659.25, 830.61, 987.77, 1318.5].forEach((f, i) => this.tone(f, { start: i * 0.075, dur: 0.55, gain: 0.28 - i * 0.03, type: i % 2 ? 'sine' : 'triangle' }))
    })
  }
  collect() {
    this.unlock().then(() => {
      this.noise({ dur: 0.8, gain: 0.13, from: 300, to: 2600, q: 0.8 })
      ;[587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, { start: 0.16 + i * 0.08, dur: 0.55, gain: 0.26 - i * 0.03, type: 'sine' }))
      this.tone(190, { start: 0.68, dur: 0.13, gain: 0.32, type: 'triangle', slideTo: 110 })
      this.tone(1760, { start: 0.75, dur: 0.5, gain: 0.08, type: 'sine' })
    })
  }
  upgrade() {
    this.unlock().then(() => {
      ;[1046.5, 1318.5, 1567.98, 2093].forEach((f, i) => this.tone(f, { start: i * 0.06, dur: 0.65, gain: 0.22 - i * 0.03, type: 'sine' }))
    })
  }
  softError() { this.unlock().then(() => this.tone(196, { dur: 0.25, gain: 0.25, type: 'sine', slideTo: 150 })) }
  flip() { this.unlock().then(() => { this.noise({ dur: 0.16, gain: 0.06, from: 1200, to: 500, q: 0.6 }); this.tone(392, { dur: 0.12, gain: 0.12, type: 'triangle' }) }) }
}
