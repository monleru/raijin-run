// Nitro: a gas jet in the tail pipes. Pressure noise with a deep body, a rough flutter and a thin hiss on top, plus the bang that lights it.
export function jetDsp(lib) {
  const { clamp, num, pole, f64, Rand, Svf } = lib;

  class JetCore {
    constructor(fs, seed = 41) {
      this.fs = fs; this.rand = new Rand(seed); this.goal = 0; this.level = 0; this.flutter = 0; this.kick = 0; this.nz = f64(128);
      this.side = [0, 1].map(k => ({ body: new Svf(fs, 95 + 7 * k, 0.8), roar: new Svf(fs, 420 + 30 * k, 0.6), hiss: new Svf(fs, 3600 + 250 * k, 0.5), out: f64(128) }));
    }
    set(s) { const v = clamp(num(s.boost), 0, 1); if (v > 0.05 && this.goal <= 0.05) this.kick = 1; this.goal = v; }
    process(L, R, SL, SR, n) {
      const from = this.level; this.level += (this.goal - this.level) * pole(this.goal > this.level ? 0.03 : 0.12, this.fs / n); if (this.level < 1e-4 && this.goal === 0) { this.level = 0; if (from === 0) return; }
      this.kick *= Math.exp(-n / (0.16 * this.fs)); this.flutter += (this.rand.bi() - this.flutter) * 0.32;
      const open = this.level, g0 = from * (1 + 1.6 * this.kick), g1 = open * (1 + 1.6 * this.kick), d = (g1 - g0) / n;
      this.side.forEach((c, k) => {
        this.rand.fill(this.nz, n); c.out.fill(0); c.roar.set((300 + 260 * open + 420 * this.kick) * (1 + 0.16 * this.flutter), 0.6);
        c.body.addBand(this.nz, c.out, 1.5, n); c.roar.addBand(this.nz, c.out, 0.62 * (1 + 0.5 * this.flutter), n); c.hiss.addBand(this.nz, c.out, 0.12, n);
        const dry = k ? R : L, wet = k ? SR : SL; let g = g0; for (let i = 0; i < n; i++) { g += d; const y = c.out[i] * g * 0.42; dry[i] += y; wet[i] += y * 0.25; }
      });
    }
  }
  return JetCore;
}
