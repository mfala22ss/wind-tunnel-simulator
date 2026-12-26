/* The two Fluids scenes that are solved step by step: warm fluid rising, and two layers sliding past each other. Both use the solver in fluid.js. */
Tunnel.part(function (Tunnel) {
  const { near } = Tunnel, CENTRE = 1.745, { TALL: H, WIDE: L } = Tunnel.LAYER, HALF = H / 2, SHOWN = 1.25; /* the flow repeats, so a little more than one repeat is drawn */
  class Layered extends Tunnel.Sheet {
    prepare(options, start) {
      const l = (this.layer = new Tunnel.Layer({ columns: 256, rows: 60, ...options })), { columns: N, rows } = l; for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i < N; i++, k++) [l.q[k], l.w[k]] = start((i * L) / N, j * l.dy - HALF); l.stream(); l.uOld.set(l.u); l.vOld.set(l.v);
      const wide = Math.round((SHOWN * N) / 2) * 2, triangles = []; this.wide = wide; for (let j = 0; j < rows; j++) for (let i = 0; i < wide; i++) { const a = j * (wide + 1) + i, c = a + wide + 1; if ((i + j) % 2) triangles.push(a, a + 1, c, a + 1, c + 1, c); else triangles.push(a, a + 1, c + 1, a, c + 1, c); }
      if (!this.x) this.hold((wide + 1) * (rows + 1), Int32Array.from(triangles)); this.from = new Int32Array(this.x.length); for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= wide; i++, k++) { this.x[k] = CENTRE + (i - wide / 2) * l.dx; this.y[k] = j * l.dy - HALF; this.from[k] = j * N + ((i - wide / 2 + 2 * N) % N); }
    }
    show() { const { layer: l, from } = this; l.press(); for (let k = 0; k < from.length; k++) { const i = from[k]; this.u[k] = l.u[i]; this.v[k] = l.v[i]; this.p[k] = l.p[i]; this.swirl[k] = l.w[i]; this.f[k] = l.q[i]; } }
    /* The push named "pressure" also holds the lift of warm fluid, less the even part that pressure cancels at each height. */
    terms([X, Y]) {
      const { layer: l } = this, { u, v, q, p, uOld, vOld, columns: N, rows, dx, dy, rub, lift } = l, j = Math.max(2, Math.min(rows - 2, Math.round((Y + HALF) / dy))), i = ((Math.round((X - CENTRE) / dx) % N) + N) % N, c = j * N + i, r = j * N + ((i + 1) % N), w = j * N + ((i + N - 1) % N), n = c + N, s = c - N, X_ = (f) => (f[r] - f[w]) / (2 * dx), Y_ = (f) => (f[n] - f[s]) / (2 * dy), bend = (f) => (f[r] + f[w] - 2 * f[c]) / (dx * dx) + (f[n] + f[s] - 2 * f[c]) / (dy * dy);
      let even = 0, up = 0; for (let k = 0; k < N; k++) { even += q[j * N + k] / N; up += (v[(j + 1) * N + k] ** 2 - v[(j - 1) * N + k] ** 2) / (2 * dy * N); } const dt = l.lastStep; if (!dt) return null;
      return { change: [(u[c] - uOld[c]) / dt, (v[c] - vOld[c]) / dt], carried: [u[c] * X_(u) + v[c] * Y_(u), u[c] * X_(v) + v[c] * Y_(v)], pressure: [-X_(p), -Y_(p) + lift * (q[c] - even) + up], friction: [rub * bend(u), rub * bend(v)], speed: [u[c], v[c]], thicker: 1 };
    }
  }
  /* Heat: lower plate warm, upper plate cold. Rayleigh number 10^power. Speeds are set so that freely rising warm fluid moves at about PACE. Rolls begin at 657.5 (Rayleigh 1916). */
  const PACE = 0.9, PRANDTL = [0.71, 7]; Tunnel.HEAT = { PRANDTL, ONSET: (27 * Math.PI ** 4) / 4 };
  Tunnel.MORE.heat = class extends Layered {
    constructor({ power, fluid }) {
      super(); this.now = { power, fluid }; this.prepare({ lift: (PACE * PACE) / H, rub: 1, spread: 1, warm: 0.5 }, (x, y) => { const s = Math.cos((Math.PI * y) / H), a = (2 * Math.PI * x) / L; return [-y / H + s * (0.03 * Math.cos(2 * a + 0.4) + 0.02 * Math.cos(3 * a) + 0.012 * Math.sin(5 * a + 1)), 0]; });
      this.tune(); this.tell();
    }
    tune() { const { layer: l, now } = this, pr = PRANDTL[now.fluid]; l.spread = (PACE * H) / Math.sqrt(10 ** now.power * pr); l.rub = l.spread * pr; }
    step({ power, fluid }) { this.now.power = near(this.now.power, power, 0.03); this.now.fluid = fluid; this.tune(); this.layer.run(Tunnel.STEP); this.tell(); }
    tell() { const { layer: l } = this, { columns: N } = l; let up = 0, wall = 0; for (let k = 0; k < l.n; k++) up += l.v[k] * l.q[k]; for (let i = 0; i < N; i++) wall += (((l.q[i] - l.q[i + N]) / l.dy) * H) / N; this.chart = [1 + ((up / l.n) * H) / l.spread, wall]; this.show(); }
  };
  /* Mixing: the upper layer slides right and the lower one left. `layering` is the Richardson number at the middle; above 1/4 everywhere, nothing can grow (Miles and Howard 1961). Starts again when it has played out. */
  const SPEED = 0.8, THIN = 0.35, RUB = 0.002, PLAYED = 75; Tunnel.MIX = { SPEED, THIN, RUB };
  Tunnel.MORE.mixing = class extends Layered {
    constructor({ layering }) { super(); this.now = { layering }; this.start(); this.tell(); }
    start() {
      const { layering } = this.now; this.prepare({ lift: (layering * SPEED * SPEED) / THIN, rub: RUB, spread: RUB, warm: -1 }, (x, y) => { const a = (2 * Math.PI * x) / L, s = 1 / Math.cosh(y / THIN), t = Math.tanh(y / THIN), wobble = 0.03 * Math.cos(3 * a) + 0.012 * Math.cos(2 * a + 1) + 0.006 * Math.cos(a + 2); return [t, (-SPEED / THIN) * s * s * (1 + 1.2 * wobble)]; });
      this.first = this.thick();
    }
    /* Momentum thickness: how wide the region has become where the two speeds blend. */
    thick() { const { layer: l } = this, { columns: N, rows } = l; let sum = 0; for (let j = 0; j <= rows; j++) { let m = 0; for (let i = 0; i < N; i++) m += l.u[j * N + i] / N; sum += (j % rows ? 1 : 0.5) * l.dy * (0.25 - (m / (2 * SPEED)) ** 2); } return sum; }
    step({ layering }) { if (layering !== this.now.layering || this.layer.time > PLAYED) { this.now.layering = layering; this.start(); } this.layer.run(Tunnel.STEP); this.tell(); }
    tell() { const { layer: l } = this; let up = 0; for (let k = 0; k < l.n; k++) up += l.v[k] * l.v[k]; this.now.time = l.time; this.chart = [Math.sqrt(up / l.n) / SPEED, this.thick() / this.first]; this.show(); }
  };
});
