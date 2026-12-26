/* New scenes that need no solver, because their formula is known: the shock tube, a source of sound in wind, and water waves. */
Tunnel.part(function (Tunnel) {
  const G = 1.4, { near } = Tunnel, CENTRE = 1.745, HALF = 3;
  class Formula extends Tunnel.Sheet {
    lay(left, right, low, high, gap, tall = gap) {
      const columns = Math.round((right - left) / gap), rows = Math.round((high - low) / tall), triangles = []; for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) { const a = j * (columns + 1) + i, b = a + 1, c = a + columns + 1, d = c + 1; if ((i + j) % 2) triangles.push(a, b, c, b, d, c); else triangles.push(a, b, d, a, d, c); }
      this.hold((columns + 1) * (rows + 1), Int32Array.from(triangles)); Object.assign(this, { columns, rows }); for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= columns; i++, k++) { this.x[k] = left + ((right - left) * i) / columns; this.y[k] = low + ((high - low) * j) / rows; }
    }
    /* Terms of the equation from the formula itself: at(x, y, t) gives [u, v, p, density]. */
    terms([x, y]) {
      const h = 0.004, at = (X, Y, T) => this.at(X, Y, this.time + T), q = at(x, y, 0), d = (a, b, s) => a.map((v, i) => (v - b[i]) / (2 * s)), X = d(at(x + h, y, 0), at(x - h, y, 0), h), Y = d(at(x, y + h, 0), at(x, y - h, 0), h), T = d(at(x, y, h), at(x, y, -h), h);
      if (Math.abs(at(x + h, y, 0)[3] / at(x - h, y, 0)[3] - 1) > 0.02) return null; /* a shock or the edge between the two gases is passing: there is no slope to measure */
      return { change: [T[0], T[1]], carried: [q[0] * X[0] + q[1] * Y[0], q[0] * X[1] + q[1] * Y[1]], pressure: [-X[2] / q[3], -Y[2] / q[3]], friction: [0, 0], speed: [q[0], q[1]], thicker: 1 };
    }
  }
  /* Tube: gas at rest, squeezed to `burst` times the pressure on the left of a membrane that bursts at time 0. fan_solves and shock_jumps in proofs/Gases.lean. */
  const C = 0.3, WAIT = 0.6, ENDS = 7.6, GAUGE = 3; Tunnel.TUBE = { C, GAUGE };
  Tunnel.MORE.tube = class extends Formula {
    constructor({ burst }, detail) { super(); this.now = { burst }; this.time = -WAIT; this.lay(CENTRE - 9.6, CENTRE + 9.6, -HALF, HALF, detail > 1 ? 0.045 : 0.06, 0.5); this.solve(burst); this.fill(); }
    solve(burst) { this.wave = Tunnel.Laws.tube(burst, C); Object.assign(this.now, { burst, strength: this.wave.M, behind: this.wave.u / C, push: this.wave.p, cold: (this.wave.p / this.wave.r3 / (C * C)) * G, warm: (this.wave.p / this.wave.r2 / (C * C)) * G }); }
    state(x, t) { return this.wave.at(t > 1e-6 ? (x - CENTRE) / t : (x < CENTRE ? -1e9 : 1e9)); }
    at(x, y, t) { const s = this.state(x, t); return [s.u, 0, s.p, s.rho]; }
    /* The membrane bursts again when the shock reaches the end of the picture, or when its pressure is changed. */
    step({ burst }) { this.time += Tunnel.STEP; if (burst !== this.now.burst || this.time * this.wave.shock > ENDS) { if (burst !== this.now.burst) this.solve(burst); this.time = -WAIT; } this.fill(); }
    fill() {
      const { columns, rows, x, wave } = this, row = Array.from({ length: columns + 1 }, (_, i) => this.state(x[i], this.time)), slope = row.map((s, i) => Math.abs((row[Math.min(columns, i + 1)].rho - row[Math.max(0, i - 1)].rho) / (x[Math.min(columns, i + 1)] - x[Math.max(0, i - 1)])) / s.rho);
      for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= columns; i++, k++) { const s = row[i]; this.u[k] = s.u; this.p[k] = s.p; this.swirl[k] = s.u / Math.sqrt((G * s.p) / s.rho); this.f[k] = slope[i]; }
      this.now.reach = Math.max(0, this.time) * wave.shock; this.chart = [this.state(CENTRE + GAUGE, this.time).p, this.state(CENTRE - GAUGE, this.time).p];
    }
  };
  /* Sound from a small source held still in wind at Mach M: a pulse goes out again and again as a round wave, and the wind carries it along. A flat slice through waves that spread in all directions. sound_solves in proofs/Gases.lean. */
  const SOUND = 0.5, SPACE = 2.2, LOUD = 0.012, SOFT = 0.1, NARROW = 0.15;
  Tunnel.SOUND = { SOUND, SPACE };
  Tunnel.MORE.sound = class extends Formula {
    constructor({ mach }, detail) { super(); this.now = { mach }; this.time = 30; this.gap = detail > 1 ? 0.06 : 0.07; this.lay(-6.1, 11.9, -5.7, 5.7, this.gap); this.fill(); }
    /* The source's signal at time t: a short rounded pulse once every period; its first and second rates of change. */
    signal(t) { const T = SPACE / SOUND, w = NARROW * T, s = (t / T - Math.round(t / T)) * T / w, e = LOUD * Math.exp(-s * s); return [e, (-2 * s * e) / w, ((4 * s * s - 2) * e) / (w * w)]; }
    /* Speed potential of the sound, and from it speed and pressure. Sound leaves at time `when` and arrives now. */
    at(x, y, t) {
      let M = this.now.mach; if (Math.abs(M - 1) < 0.01) M = 0.99; const c = SOUND, b = 1 - M * M, U = M * c, q = x * x + b * y * y; if (M > 1 && (x <= 0 || q <= 0)) return [U, 0, 0, 1];
      const R = Math.sqrt(q + SOFT * SOFT), S = x / R; let fx = 0, fy = 0, ft = 0;
      for (const s of M > 1 ? [1, -1] : [1]) {
        const when = t - (s * R - M * x) / (c * b), [e, d] = this.signal(when), tx = -(s * S - M) / (c * b), ty = (-s * y) / (c * R), across = (NARROW * SPACE) / (this.gap * Math.hypot(tx, ty) * c), seen = Math.min(1, Math.max(0, (across - 0.7) / 0.4)); /* waves squeezed closer than the grid can draw are left out */
        fx += seen * ((d * tx) / R - (e * x) / R ** 3); fy += seen * ((d * ty) / R - (e * b * y) / R ** 3); ft += (seen * d) / R;
      }
      return [U + fx, fy, -(ft + U * fx), 1];
    }
    step({ mach }) { this.now.mach = near(this.now.mach, mach, 0.02); this.time += Tunnel.STEP; this.fill(); }
    fill() {
      const { x, y, columns, now } = this, p = this.p; for (let k = 0; k < x.length; k++) { const [u, v, q] = this.at(x[k], y[k], this.time); this.u[k] = u; this.v[k] = v; p[k] = q; this.swirl[k] = Math.hypot(u, v) / SOUND; }
      const wide = columns + 1, n = x.length; for (let k = 0; k < n; k++) { const l = k % wide ? k - 1 : k, r = k % wide < columns ? k + 1 : k, d = k >= wide ? k - wide : k, t = k + wide < n ? k + wide : k; this.f[k] = Math.hypot((p[r] - p[l]) / (x[r] - x[l]), (p[t] - p[d]) / (y[t] - y[d])) / (SOUND * SOUND); }
      const heard = (X) => this.at(X, 0, this.time)[2]; this.chart = [heard(-3), heard(3)]; now.cone = now.mach > 1 ? (Math.asin(1 / now.mach) * 180) / Math.PI : 0;
    }
  };
  /* Waves on water of depth d: small waves, so the squares of their height are left out (Airy). wave_solves in proofs/Gases.lean. One unit is one metre, played at a third of real speed. */
  const GRAVITY = 9.81, SLOW = 0.125, LEVEL = 1.3; Tunnel.WAVES = { LEVEL, SLOW, FLOOR: -HALF };
  Tunnel.MORE.waves = class extends Formula {
    constructor({ long, swell, depth }, detail) { super(); this.now = { long, swell, depth }; this.time = 0; this.phase = 0; this.lay(CENTRE - 9, CENTRE + 9, 0, 1, detail > 1 ? 0.1 : 0.14, 1 / 26); this.share = Float32Array.from(this.y); this.fill(); }
    get rule() { const { long, swell, depth } = this.now, k = (2 * Math.PI) / long, w = Math.sqrt(GRAVITY * k * Math.tanh(k * depth)); return { k, w, a: swell / 2, d: depth }; }
    rise(x, t) { const { k, w, a } = this.rule; return a * Math.cos(k * (x - CENTRE) - this.phase - w * SLOW * (t - this.time)); }
    /* Speeds are per unit of tunnel time, so arrows move with the drawn waves. Pressure is the part the waves add. */
    at(x, y, t) { const { k, w, a, d } = this.rule, z = Math.min(0.6, y - LEVEL), s = k * (x - CENTRE) - this.phase - w * SLOW * (t - this.time), up = Math.sinh(k * d), C_ = Math.cosh(k * (z + d)) / up, S_ = Math.sinh(k * (z + d)) / up; return [a * w * SLOW * C_ * Math.cos(s), a * w * SLOW * S_ * Math.sin(s), (a * w * w * SLOW * SLOW * C_ * Math.cos(s)) / k, 1]; }
    terms(spot) { return { ...super.terms(spot), speed: [1, 0] }; } /* water goes round in circles, so measure along the way the wave travels */
    step({ long, swell, depth }) { const { now } = this; now.long = near(now.long, long, 0.12); now.swell = near(now.swell, swell, 0.02); now.depth = near(now.depth, depth, 0.05); this.time += Tunnel.STEP; this.phase += this.rule.w * SLOW * Tunnel.STEP; this.fill(); }
    fill() {
      const { x, share, now } = this, { k, w, d } = this.rule, unit = 1 / (GRAVITY * SLOW * SLOW); for (let i = 0; i < x.length; i++) { const top = LEVEL + this.rise(x[i], this.time), low = LEVEL - d, y = low + (top - low) * share[i], [u, v, p] = this.at(x[i], y, this.time); this.y[i] = y; this.u[i] = u; this.v[i] = v; this.p[i] = p * unit; this.f[i] = Math.hypot(u, v) / SLOW; }
      Object.assign(now, { phase: this.phase, pace: w / k, deep: Math.sqrt(GRAVITY / k), shallow: Math.sqrt(GRAVITY * d), beat: (2 * Math.PI) / w, steep: (Math.PI * now.swell) / now.long }); this.chart = [this.rise(CENTRE, this.time), Math.hypot(...this.at(CENTRE, LEVEL, this.time).slice(0, 2)) / SLOW];
    }
  };
});
