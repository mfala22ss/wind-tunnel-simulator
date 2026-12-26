/* A layer of fluid between two smooth plates, warm and light in places, cold and heavy in others (Boussinesq). Repeats from side to side.
   Spin and warmth are carried by a rule that neither makes nor loses energy or spin (Arakawa); friction and conduction are solved exactly step by step along each wave of a Fourier sum. */
Tunnel.part(function (Tunnel) {
  const TALL = 6, WIDE = 16;
  /* Fast Fourier transform of `rows` rows of n complex numbers. */
  class Fourier {
    constructor(n) { this.n = n; this.turn = Uint16Array.from({ length: n }, (_, i) => { let r = 0; for (let b = 1, v = i; b < n; b <<= 1, v >>= 1) r = (r << 1) | (v & 1); return r; }); this.c = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n)); this.s = Float64Array.from({ length: n / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / n)); }
    run(a, b, o, back) {
      const { n, turn, c, s } = this; for (let i = 0; i < n; i++) { const j = turn[i]; if (j > i) { let t = a[o + i]; a[o + i] = a[o + j]; a[o + j] = t; t = b[o + i]; b[o + i] = b[o + j]; b[o + j] = t; } }
      for (let half = 1, jump = n / 2; half < n; half *= 2, jump /= 2) for (let i = 0; i < half; i++) { const C = c[i * jump], S = back ? s[i * jump] : -s[i * jump]; for (let p = o + i; p < o + n; p += 2 * half) { const q = p + half, x = a[q] * C - b[q] * S, y = a[q] * S + b[q] * C; a[q] = a[p] - x; b[q] = b[p] - y; a[p] += x; b[p] += y; } }
      if (back) for (let i = o; i < o + n; i++) { a[i] /= n; b[i] /= n; }
    }
  }
  Tunnel.Layer = class {
    /* lift: how strongly warmth rises. rub, spread: friction and conduction. Warmth is `warm` at the lower plate and -warm at the upper. */
    constructor({ columns = 256, rows = 60, lift, rub, spread, warm }) {
      Object.assign(this, { columns, rows, lift, rub, spread, warm, dx: WIDE / columns, dy: TALL / rows, time: 0 }); const n = (this.n = columns * (rows + 1)); this.fourier = new Fourier(columns);
      for (const k of ['w', 'q', 'psi', 'u', 'v', 'p', 'uOld', 'vOld', 'jw', 'jq', 'jwOld', 'jqOld', 'a', 'b', 'c', 'd']) this[k] = new Float64Array(n); this.fresh = true;
    }
    /* What the flow brings: J(psi, f), which is minus u f_x + v f_y, written so that energy and spin are kept. */
    carry(f, out) {
      const { psi, columns: N, rows, dx, dy } = this, k = 1 / (12 * dx * dy); for (let j = 1; j < rows; j++) for (let i = 0, o = j * N; i < N; i++) {
        const r = i === N - 1 ? 0 : i + 1, l = i ? i - 1 : N - 1, e = o + r, w = o + l, n = o + i + N, s = o + i - N, ne = e + N, nw = w + N, se = e - N, sw = w - N, c = o + i;
        out[c] = k * ((psi[e] - psi[w]) * (f[n] - f[s]) - (psi[n] - psi[s]) * (f[e] - f[w]) + psi[e] * (f[ne] - f[se]) - psi[w] * (f[nw] - f[sw]) - psi[n] * (f[ne] - f[nw]) + psi[s] * (f[se] - f[sw]) + f[n] * (psi[ne] - psi[nw]) - f[s] * (psi[se] - psi[sw]) - f[e] * (psi[ne] - psi[se]) + f[w] * (psi[nw] - psi[sw])); }
    }
    /* Solves (m - g (d2/dy2 - k2)) X = right side along every wave, the ends given. re, im: rows of Fourier numbers, answered in place. */
    along(re, im, m, g, K) {
      const { rows, columns: N, dy } = this, s = g / (dy * dy), low = (this.lowly ||= new Float64Array(rows + 1)); const d = m + 2 * s + g * K.k2; low[0] = 0; const { i } = K;
      let c = 0; for (let j = 1; j < rows; j++) { const o = j * N + i, w = 1 / (d - s * c); re[o] = (re[o] + s * re[o - N]) * w; im[o] = (im[o] + s * im[o - N]) * w; c = s * w; low[j] = c; } for (let j = rows - 1; j > 0; j--) { const o = j * N + i; re[o] += low[j] * re[o + N]; im[o] += low[j] * im[o + N]; }
    }
    waves(act) { const { columns: N } = this; for (let i = 0; i < N; i++) { const f = i <= N / 2 ? i : i - N; act({ i, k2: ((2 * Math.PI * f) / WIDE) ** 2 }); } }
    toWaves(a, b) { for (let j = 0; j <= this.rows; j++) this.fourier.run(a, b, j * this.columns, false); }
    toSpace(a, b) { for (let j = 0; j <= this.rows; j++) this.fourier.run(a, b, j * this.columns, true); }
    /* Speeds from the spin. w and q travel together as one complex number: both are plain real pictures. */
    stream() { const { w, a, b, psi, columns: N, rows, u, v, dx, dy, n } = this; a.set(w); b.fill(0); a.fill(0, 0, N); a.fill(0, n - N); this.toWaves(a, b); this.waves((K) => this.along(a, b, 0, 1, K)); this.toSpace(a, b); psi.set(a);
      for (let j = 0; j <= rows; j++) for (let i = 0, o = j * N; i < N; i++) { const c = o + i, r = o + (i === N - 1 ? 0 : i + 1), l = o + (i ? i - 1 : N - 1); u[c] = j === 0 ? (psi[c + N] - psi[c]) / dy : j === rows ? (psi[c] - psi[c - N]) / dy : (psi[c + N] - psi[c - N]) / (2 * dy); v[c] = -(psi[r] - psi[l]) / (2 * dx); }
      for (let i = 0; i < N; i++) { v[i] = 0; v[n - N + i] = 0; } }
    substep(dt) {
      const { w, q, jw, jq, jwOld, jqOld, a, b, columns: N, rows, dx, dy, lift, rub, spread, warm, n } = this; jwOld.set(jw); jqOld.set(jq); this.carry(w, jw); this.carry(q, jq);
      if (lift) for (let j = 1; j < rows; j++) for (let i = 0, o = j * N; i < N; i++) jw[o + i] += (lift * (q[o + (i === N - 1 ? 0 : i + 1)] - q[o + (i ? i - 1 : N - 1)])) / (2 * dx);
      if (this.fresh) { jwOld.set(jw); jqOld.set(jq); this.fresh = false; } this.uOld.set(this.u); this.vOld.set(this.v); this.lastStep = dt;
      const xx = 1 / (dx * dx), yy = 1 / (dy * dy), half = (f, c, i, o) => (f[o + (i === N - 1 ? 0 : i + 1)] + f[o + (i ? i - 1 : N - 1)] - 2 * f[c]) * xx + (f[c + N] + f[c - N] - 2 * f[c]) * yy;
      a.fill(0); b.fill(0); for (let j = 1; j < rows; j++) for (let i = 0, o = j * N; i < N; i++) { const c = o + i; a[c] = w[c] + dt * (1.5 * jw[c] - 0.5 * jwOld[c]) + 0.5 * dt * rub * half(w, c, i, o); b[c] = q[c] + dt * (1.5 * jq[c] - 0.5 * jqOld[c]) + 0.5 * dt * spread * half(q, c, i, o); }
      b.fill(warm, 0, N); b.fill(-warm, n - N); this.toWaves(a, b); this.apart(a, b, dt); this.time += dt; this.stream();
    }
    /* Splits the shared transform back into spin and warmth, lets each spread at its own rate, and returns to the picture. */
    apart(a, b, dt) {
      const { c, d, columns: N, rows, w, q, rub, spread } = this; for (let j = 0; j <= rows; j++) for (let i = 0, o = j * N; i < N; i++) { const m = o + ((N - i) % N), k = o + i; c[k] = 0.5 * (b[k] + b[m]); d[k] = -0.5 * (a[k] - a[m]); }
      for (let k = 0; k < this.n; k++) { const x = a[k] + d[k], y = b[k] - c[k]; a[k] = x; b[k] = y; } /* a + ib is the spin, c + id the warmth */
      this.waves((K) => { this.along(a, b, 1, 0.5 * dt * rub, K); this.along(c, d, 1, 0.5 * dt * spread, K); }); for (let k = 0; k < this.n; k++) { const x = a[k] - d[k], y = b[k] + c[k]; a[k] = x; b[k] = y; } this.toSpace(a, b); w.set(a); q.set(b);
    }
    run(time) { let fast = 1e-3; for (let i = 0; i < this.n; i++) fast = Math.max(fast, Math.abs(this.u[i]) / this.dx + Math.abs(this.v[i]) / this.dy); const steps = Math.max(1, Math.ceil((time * fast) / 0.32)); if (steps !== this.steps) { this.steps = steps; this.fresh = true; } for (let k = 0; k < steps; k++) this.substep(time / steps); return steps; }
    /* Pressure that keeps the flow from piling up, with the even part at each height taken off. */
    press() {
      const { u, v, q, a, b, columns: N, rows, dx, dy, lift, p, n } = this, at = (f, i, o) => (f[o + (i === N - 1 ? 0 : i + 1)] - f[o + (i ? i - 1 : N - 1)]) / (2 * dx), up = (f, c, j) => (j === 0 ? (f[c + N] - f[c]) / dy : j === rows ? (f[c] - f[c - N]) / dy : (f[c + N] - f[c - N]) / (2 * dy)); b.fill(0);
      for (let j = 0; j <= rows; j++) for (let i = 0, o = j * N; i < N; i++) { const c = o + i, ux = at(u, i, o), vy = up(v, c, j); a[c] = ux * ux + vy * vy + 2 * up(u, c, j) * at(v, i, o) - lift * up(q, c, j); }
      const heat = lift * this.warm; for (let i = 0; i < N; i++) { a[i] -= (2 * heat) / dy; a[n - N + i] += (-2 * heat) / dy; } this.toWaves(a, b); this.waves((K) => { if (K.k2) this.closed(a, b, K); else for (let j = 0; j <= rows; j++) { a[j * N] = 0; b[j * N] = 0; } }); this.toSpace(a, b); p.set(a); return p;
    }
    /* The same sum as along(), but with the slope given at the plates. */
    closed(re, im, { i, k2 }) {
      const { rows, columns: N, dy } = this, s = 1 / (dy * dy), d = 2 * s + k2, low = (this.lowly ||= new Float64Array(rows + 1)); let c = 0; for (let j = 0; j <= rows; j++) { const o = j * N + i, under = j === 0 ? 0 : j === rows ? 2 * s : s, over = j === 0 ? 2 * s : s, w = 1 / (d - under * c); re[o] = (re[o] + (j ? under * re[o - N] : 0)) * w; im[o] = (im[o] + (j ? under * im[o - N] : 0)) * w; c = over * w; low[j] = c; }
      for (let j = rows - 1; j >= 0; j--) { const o = j * N + i; re[o] += low[j] * re[o + N]; im[o] += low[j] * im[o + N]; }
    }
  };
  Tunnel.LAYER = { TALL, WIDE };
});
