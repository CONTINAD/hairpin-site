// The whole car as sound, made sample by sample: six cylinders firing into two pipes, intake, tyres, stones, wind, knocks.
class Car extends AudioWorkletProcessor {
  constructor() {
    super(); this.p = { rpm: 950, load: 0, speed: 0, slip: 0, slipF: 0, dirt: 1, off: 0, vol: 1, lim: 0, air: 0, near: 1, scr: 0, rock: 0 }; this.t = { ...this.p }; this.ph = 0; this.cyl = 0; this.seed = 1234567; this.knock = []; this.pops = 0
    const D = (n) => ({ b: new Float32Array(4096), i: 0, n, lp: 0 }); this.pipe = [D(205), D(243)]; this.col = [D(61), D(73)]; this.pulse = [0, 0]; this.pv = [0, 0]; this.vary = [1, 0.93, 1.05, 0.96, 1.04, 0.98]
    this.hp = 0; this.hx = 0; this.lp1 = 0; this.lp2 = 0; this.f = {}; for (const k of ['intake', 'roll', 'roll2', 'stone', 'sq', 'sq2', 'wind', 'body', 'rub', 'scr', 'scr2']) this.f[k] = [0, 0]; this.stone = 0; this.sqp = 0; this.jit = 0; this.whine = 0; this.w2 = 0
    this.port.onmessage = (e) => { const d = e.data; if (d.hit) { this.knock.push({ a: d.hit, t: 0, f: 60 + Math.random() * 40, r: d.rail ? 1 : 0 }); if (this.knock.length > 6) this.knock.shift(); return } if (d.shift) { this.cut = d.shift; return } Object.assign(this.t, d) }
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 1073741823.5 - 1 }
  bp(k, x, f, q) { const s = this.f[k], c = 2 * Math.sin(Math.PI * Math.min(f, 7000) / sampleRate); s[0] += c * s[1]; const h = x - s[0] - s[1] / q; s[1] += c * h; return s[1] } // band pass
  lp(k, x, f) { const s = this.f[k]; s[0] += (x - s[0]) * Math.min(1, 6.283 * f / sampleRate); return s[0] }
  process(_, out) {
    const L = out[0][0], R = out[0][1] || L, P = this.p, T = this.t, sr = sampleRate, n = L.length
    for (let i = 0; i < n; i++) {
      for (const k in T) P[k] += (T[k] - P[k]) * 0.0009 * (k === 'load' ? 3 : k === 'rpm' ? 2.2 : 1)
      const cut = this.cut > 0 ? (this.cut -= 1 / sr, 0.12) : 1, lim = P.lim > 0.4 ? (Math.sin(currentFrame / sr * 6.283 * 17 + i * 0.002) > 0 ? 1 : 0.1) : 1
      // --- firing
      const fire = P.rpm / 60 * 3; this.jit += (this.rnd() - this.jit) * 0.002; this.ph += fire * (1 + this.jit * 0.05 * (1 - Math.min(1, P.rpm / 3500))) / sr
      if (this.ph >= 1) { this.ph -= 1; this.cyl = (this.cyl + 1) % 6; const b = this.cyl & 1, a = (0.50 + 0.70 * P.load * cut * lim) * this.vary[this.cyl] * (1 + this.rnd() * (0.05 + 0.10 * (1 - P.load))); this.pv[b] = a
        if (P.load < 0.08 && P.rpm > 3600 && this.rnd() > 0.86) this.pv[b] += 1.5 * Math.abs(this.rnd()) } // burble when you lift
      let ex = 0
      for (let b = 0; b < 2; b++) {
        const w = 0.0016 + 0.0016 * (1 - P.load), k = Math.exp(-1 / (sr * w)); this.pulse[b] = this.pulse[b] * k + this.pv[b] * (1 - k) * 9; this.pv[b] *= Math.exp(-1 / (sr * 0.00085))
        const c = this.col[b], p = this.pipe[b], x = this.pulse[b] + this.rnd() * 0.05 * this.pulse[b]
        const co = c.b[(c.i - c.n + 4096) & 4095]; c.lp += (co - c.lp) * 0.62; c.b[c.i] = x - c.lp * 0.46; c.i = (c.i + 1) & 4095
        const po = p.b[(p.i - p.n + 4096) & 4095]; p.lp += (po - p.lp) * (0.30 + 0.30 * P.load); p.b[p.i] = c.b[(c.i - 1 + 4096) & 4095] * 0.62 - p.lp * 0.68; p.i = (p.i + 1) & 4095; ex += p.b[(p.i - 1 + 4096) & 4095]
      }
      this.hp = 0.995 * (this.hp + ex - this.hx); this.hx = ex; let e = this.hp; const br = 0.12 + 0.55 * P.load + 0.12 * P.rpm / 8000; this.lp1 += (e - this.lp1) * br; this.lp2 += (this.lp1 - this.lp2) * Math.min(1, br * 1.6); e = this.lp2 * 0.75 + this.lp1 * 0.35
      e = Math.tanh(e * (2.0 + 0.6 * P.load)) * (0.52 + 0.26 * P.load + 0.10 * P.rpm / 8000)
      const N = this.rnd(), N2 = this.rnd()
      const inA = this.bp('intake', N * (0.5 + 0.5 * Math.sin(this.ph * 6.283)), 320 + P.rpm * 0.16, 1.6) * P.load * cut * (0.05 + 0.22 * P.rpm / 8000)
      this.whine += P.speed * 21 / sr; this.w2 += P.rpm / 60 * 11.5 / sr; const wh = (Math.sin(this.whine * 6.283) * 0.010 * Math.min(1, P.speed / 25) + Math.sin(this.w2 * 6.283) * 0.006 * P.rpm / 8000) * (0.4 + P.load)
      // --- road
      const v = Math.min(1, P.speed / 45), g = 1 - Math.min(1, P.air * 1.0), d = Math.min(1, P.dirt + P.off), tar = 1 - d
      let roll = this.lp('roll', N, 90 + 240 * v) * (0.9 + 1.3 * d) * v * 1.5 + this.bp('roll2', N2, 380 + 900 * v, 0.7) * v * (0.05 + 0.10 * d)
      if (Math.abs(N2) > 1 - (0.0012 + 0.010 * v + 0.010 * Math.min(1, P.slip)) * d) this.stone = 0.5 + 0.5 * Math.abs(N); this.stone *= 0.986; roll += this.bp('stone', this.stone * N, 1900 + 900 * N2 * 0.2, 1.8) * 0.30 * d * Math.min(1, v * 3)
      const s = Math.min(1.4, P.slip), rub = this.bp('rub', N, 520 + 380 * Math.min(1, s), 0.8) * s * (0.20 * d + 0.05 * tar) * Math.min(1, P.speed / 6)
      this.sqp += (640 + 210 * Math.min(1, P.slip * 0.8) + 60 * this.jit * 6 + P.speed * 2) / sr; const tone = Math.sin(this.sqp * 6.283 + 1.4 * Math.sin(this.sqp * 6.283 * 0.5)); const sq = (this.bp('sq', N + tone * 0.16, 760 + 120 * s, 9) * 0.20 + this.bp('sq2', N2, 1240, 7) * 0.06) * Math.max(0, s - 0.12) * tar * Math.min(1, P.speed / 8)
      const sc = P.scr > 0.01 ? P.scr * (P.rock * (this.bp('scr', N * (0.6 + 0.4 * Math.sin(this.sqp * 0.9)), 620 + 260 * N2 * 0.3, 0.8) * 0.55) + (1 - P.rock) * (this.bp('scr2', N, 2300, 5) * 0.30 + this.bp('scr', N2, 940, 2) * 0.22)) : 0
      const wind = this.bp('wind', N2, 260 + 700 * v, 0.6) * v * v * 0.30
      let kn = 0; for (const q of this.knock) { q.t += 1 / sr; kn += (Math.sin(6.283 * q.f * q.t * (1 - q.t * 0.8)) * Math.exp(-q.t * 15) + N * Math.exp(-q.t * 38) * 0.8 + (q.r ? Math.sin(6.283 * 910 * q.t) * Math.exp(-q.t * 9) * 0.25 : 0)) * q.a }
      const a = e * 0.62 + inA + wh, r = (roll * 0.42 + rub + sq + sc) * g + wind, o = Math.tanh((a * P.near + r + kn * 0.7) * 1.05) * P.vol
      L[i] = o + (inA * 0.25 + rub * 0.12) * P.vol; R[i] = o - (inA * 0.25 + rub * 0.12) * P.vol
    }
    this.knock = this.knock.filter((q) => q.t < 0.6); return true
  }
}
registerProcessor('hairpin-car', Car)
