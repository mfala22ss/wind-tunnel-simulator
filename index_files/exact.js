/* Flows with an exact formula. Each formula is proved to solve the flow equations in proofs/Flows.lean; the theorem's name is given.
   A flow is laid on a plain grid so the page can draw it exactly like the solved ones. Density is 1. */
Tunnel.part(function (Tunnel) {
  const HALF = 3, CENTRE = 1.745, USUAL_GAP = 0.15, FINE_GAP = 0.12, LEFT = CENTRE - 16.05, RIGHT = CENTRE + 16.05, LOW = -10.05, HIGH = 10.05;
  const THICK = 0.5; // viscosity in the shear and channel flows
  const FLOWS = {
    /* shear_solves: u = U y / h */
    shear: { low: -HALF, high: HALF, at: (x, y, U) => { const h = 2 * HALF, Y = y + HALF; return [(U * Y) / h, 0, 0, -U / h]; } },
    /* channel_solves: u = G / (2 nu) y (h - y), p = -G x */
    channel: { low: -HALF, high: HALF, at: (x, y, G) => { const h = 2 * HALF, Y = y + HALF; return [(G / (2 * THICK)) * Y * (h - Y), 0, -G * (x - CENTRE), (-G / (2 * THICK)) * (h - 2 * Y)]; } },
    /* stagnation_solves: u = a x, v = -a y, p = -a^2 (x^2 + y^2) / 2 */
    stagnation: { low: -HALF, high: HIGH, at: (x, y, a) => { const X = x - CENTRE, Y = y + HALF; return [a * X, -a * Y, 0.5 - (a * a * (X * X + Y * Y)) / 2, 0]; } },
    /* vortex_solves: turning rate K (1 - exp(-q / s)) / q, where q is squared distance and s = 4 nu t */
    vortex: {
      low: LOW, high: HIGH, begin: 0.35, age: (s, nu, dt) => s + 4 * nu * dt,
      at: (x, y, nu, s) => { const X = x - CENTRE, q = X * X + y * y, turn = q < 1e-9 ? 1 / s : -Math.expm1(-q / s) / q; return [-y * turn, X * turn, spinPressure(q, s), (2 * Math.exp(-q / s)) / s]; },
    },
    /* vortices_solve: u = cos x sin y f, v = -sin x cos y f, f = exp(-2 nu t); s holds 2 nu t */
    vortices: { low: LOW, high: HIGH, begin: 0, age: (s, nu, dt) => s + 2 * nu * dt, at: (x, y, nu, s) => { const X = x - CENTRE, f = Math.exp(-s); return [Math.cos(X) * Math.sin(y) * f, -Math.sin(X) * Math.cos(y) * f, (-(Math.cos(2 * X) + Math.cos(2 * y)) / 4) * f * f, -2 * Math.cos(X) * Math.cos(y) * f]; } },
  };
  /* Pressure in the spinning vortex, 0 far away: minus the integral of turn^2 / 2 from q outwards, with z = q / s.
     In closed form (1/s) * [-(1 - e^-z)^2 / (2 z) - (E1(z) - E1(2 z))]. */
  function spinPressure(q, s) { const z = Math.max(q / s, 1e-6); return (-(Math.expm1(-z) ** 2) / (2 * z) - (E1(z) - E1(2 * z))) / s; }
  /* Exponential integral: series for small z, continued fraction for large z. */
  function E1(z) {
    if (z <= 1.5) { let sum = -0.5772156649015329 - Math.log(z), term = 1; for (let k = 1; k < 30; k++) { term *= -z / k; sum -= term / k; } return sum; }
    if (z > 60) return 0; let f = 0; for (let k = 60; k > 0; k--) f = k / (1 + k / (z + f)); return Math.exp(-z) / (z + f);
  }
  Tunnel.exactAt = (name, x, y, value, s) => FLOWS[name].at(x, y, value, s);
  Tunnel.EXACT = { viscosity: (name, value) => (name === 'vortex' || name === 'vortices' ? value : THICK), FLOWS, HALF, CENTRE, THICK, LEFT, RIGHT, LOW, HIGH };

  Tunnel.ExactFlow = class {
    constructor(name, value, detail = 1) {
      const GAP = detail > 1 ? FINE_GAP : USUAL_GAP;
      this.name = name; this.rule = FLOWS[name]; this.value = this.wanted = value; this.s = this.rule.begin;
      const { low, high } = this.rule, columns = Math.round((RIGHT - LEFT) / GAP), rows = Math.round((high - low) / GAP), n = (columns + 1) * (rows + 1), triangles = [];
      for (const key of ['x', 'y', 'u', 'v', 'p', 'swirl']) this[key] = new Float32Array(n);
      for (let j = 0, i = 0; j <= rows; j++) for (let k = 0; k <= columns; k++, i++) {
        this.x[i] = LEFT + k * GAP; this.y[i] = low + j * GAP;
        if (j < rows && k < columns) { const a = i, b = i + 1, c = i + columns + 1, d = c + 1; if ((j + k) % 2) triangles.push(a, b, c, b, d, c); else triangles.push(a, b, d, a, d, c); }
      }
      this.mesh = { triangles }; this.fill();
    }
    fill() { const { x, y, u, v, p, swirl, rule } = this; for (let i = 0; i < x.length; i++) [u[i], v[i], p[i], swirl[i]] = rule.at(x[i], y[i], this.value, this.s); }
    /* Fastest air and strongest spin in the part of the flow first seen on screen. */
    peaks() {
      let fastest = 0, spin = 0; const { x, y, u, v, swirl } = this;
      for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - CENTRE) < 6.4 && Math.abs(y[i]) < 4) { fastest = Math.max(fastest, u[i] * u[i] + v[i] * v[i]); spin = Math.max(spin, Math.abs(swirl[i])); }
      return { fastest: Math.sqrt(fastest), spin };
    }
    step() {
      const before = this.value; this.value += Math.max(-0.04, Math.min(0.04, 0.25 * (this.wanted - this.value))); if (Math.abs(this.wanted - this.value) < 1e-4) this.value = this.wanted;
      if (this.rule.age) this.s = this.rule.age(this.s, this.value, Tunnel.STEP); if (this.rule.age || before !== this.value) this.fill();
    }
  };
});
