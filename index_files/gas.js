/* Fast gas: the compressible Euler equations (mass, momentum, energy) solved step by step on a grid of quadrilaterals that fits the body.
   Every grid point owns a small cell; what flows through each wall between two cells is worked out by the HLLC rule, second order in space and time.
   Close to strong shocks the plainer HLL rule is used, because HLLC can buckle there. No friction. */
Tunnel.part(function (Tunnel) {
  const G = 1.4, SAFE = 0.8, LEAST = 1e-6, JUMP = 1.35; /* pressure ratio between neighbours that counts as a shock */
  Tunnel.Gas = class {
    /* grid: { x, y, quads, edges: [[a, b, kind]] } with the gas on the left of every edge. kinds: wall, far, inlet, exit. free: { rho, u, v, p } far away. */
    constructor(grid, free) {
      Object.assign(this, grid); this.free = free; this.back = null; const n = this.x.length; this.n = n; this.time = 0;
      for (const k of ['r', 'u', 'v', 'p', 'volume', 'fr', 'fu', 'fv', 'fe', 'shocky', 'pace', 'r0', 'm0', 'k0', 'e0', 'uOld', 'vOld']) this[k] = new Float64Array(n); this.slopes = Array.from({ length: 8 }, () => new Float64Array(n));
      const { x, y, quads, volume } = this, links = new Map(), link = (a, b, X, Y) => { const flip = a > b, key = flip ? b * n + a : a * n + b, l = links.get(key) || links.set(key, [0, 0]).get(key); l[0] += flip ? -X : X; l[1] += flip ? -Y : Y; };
      for (let q = 0; q < quads.length; q += 4) {
        const c = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]], gx = c.reduce((s, i) => s + x[i], 0) / 4, gy = c.reduce((s, i) => s + y[i], 0) / 4, mid = c.map((a, k) => { const b = c[(k + 1) % 4]; return [(x[a] + x[b]) / 2, (y[a] + y[b]) / 2]; });
        c.forEach((a, k) => { const [mx, my] = mid[k], [px, py] = mid[(k + 3) % 4]; link(a, c[(k + 1) % 4], gy - my, mx - gx); volume[a] += Math.abs((gx - x[a]) * (py - my) - (gy - y[a]) * (px - mx)) / 2; });
      }
      const m = links.size; this.A = new Int32Array(m); this.B = new Int32Array(m); this.nx = new Float64Array(m); this.ny = new Float64Array(m); let k = 0; for (const [key, [X, Y]] of links) { this.A[k] = Math.floor(key / n); this.B[k] = key % n; this.nx[k] = X; this.ny[k++] = Y; }
      this.rim = this.edges.map(([a, b, kind]) => ({ a, b, kind, X: (y[b] - y[a]) / 2, Y: (x[a] - x[b]) / 2 })); this.slide = new Map(); const seen = new Map(); for (const { a, b, kind, X, Y } of this.rim) if (kind === 'wall') for (const i of [a, b]) { const s = seen.get(i) || seen.set(i, []).get(i); s.push([X, Y]); }
      for (const [i, list] of seen) { const [p, q = p] = list, dot = (p[0] * q[0] + p[1] * q[1]) / (Math.hypot(...p) * Math.hypot(...q)); if (dot > 0.9) { const s = [p[0] + q[0], p[1] + q[1]], l = Math.hypot(...s); this.slide.set(i, [s[0] / l, s[1] / l]); } }
      this.fill(() => free);
    }
    fill(rule) { for (let i = 0; i < this.n; i++) { const s = rule(this.x[i], this.y[i], i); this.r[i] = s.rho; this.u[i] = s.u; this.v[i] = s.v; this.p[i] = s.p; } this.tidy(); this.uOld.set(this.u); this.vOld.set(this.v); }
    tidy() { const { u, v } = this; for (const [i, [X, Y]] of this.slide) { const out = u[i] * X + v[i] * Y; u[i] -= out * X; v[i] -= out * Y; } }
    /* How fast each quantity changes from point to point. */
    measure() {
      const { A, B, nx, ny, r, u, v, p, volume, slopes, shocky, rim } = this, of = [r, u, v, p]; shocky.fill(1); for (const s of slopes) s.fill(0);
      for (let k = 0; k < A.length; k++) { const a = A[k], b = B[k], jump = p[a] > p[b] ? p[a] / p[b] : p[b] / p[a]; if (jump > shocky[a]) shocky[a] = jump; if (jump > shocky[b]) shocky[b] = jump; }
      for (let f = 0; f < 4; f++) {
        const q = of[f], X = slopes[2 * f], Y = slopes[2 * f + 1];
        for (let k = 0; k < A.length; k++) { const a = A[k], b = B[k], h = 0.5 * (q[a] + q[b]), sx = h * nx[k], sy = h * ny[k]; X[a] += sx; Y[a] += sy; X[b] -= sx; Y[b] -= sy; }
        for (const { a, b, X: ex, Y: ey } of rim) { const s = 0.75 * q[a] + 0.25 * q[b], t = 0.75 * q[b] + 0.25 * q[a]; X[a] += s * ex; Y[a] += s * ey; X[b] += t * ex; Y[b] += t * ey; }
        for (let i = 0; i < this.n; i++) { X[i] /= volume[i]; Y[i] /= volume[i]; }
      }
    }
    /* Flow of mass, momentum and energy through a wall (X, Y) between two states. */
    through(rl, ul, vl, pl, rr, ur, vr, pr, X, Y, plain, out) {
      const l = Math.sqrt(X * X + Y * Y), nx = X / l, ny = Y / l, ql = ul * nx + vl * ny, qr = ur * nx + vr * ny, cl = Math.sqrt((G * pl) / rl), cr = Math.sqrt((G * pr) / rr), el = pl / (G - 1) + 0.5 * rl * (ul * ul + vl * vl), er = pr / (G - 1) + 0.5 * rr * (ur * ur + vr * vr);
      const wl = Math.sqrt(rl), wr = Math.sqrt(rr), w = 1 / (wl + wr), um = (wl * ul + wr * ur) * w, vm = (wl * vl + wr * vr) * w, hm = ((wl * (el + pl)) / rl + (wr * (er + pr)) / rr) * w, cm = Math.sqrt(Math.max(LEAST, (G - 1) * (hm - 0.5 * (um * um + vm * vm)))), qm = um * nx + vm * ny, sl = Math.min(ql - cl, qm - cm), sr = Math.max(qr + cr, qm + cm);
      let a, b, c, d; const left = () => { a = rl * ql; b = a * ul + pl * nx; c = a * vl + pl * ny; d = (el + pl) * ql; }, right = () => { a = rr * qr; b = a * ur + pr * nx; c = a * vr + pr * ny; d = (er + pr) * qr; };
      if (sl >= 0) left(); else if (sr <= 0) right();
      else if (plain) { const k = 1 / (sr - sl), s = sl * sr, al = rl * ql, ar = rr * qr; a = (sr * al - sl * ar + s * (rr - rl)) * k; b = (sr * (al * ul + pl * nx) - sl * (ar * ur + pr * nx) + s * (rr * ur - rl * ul)) * k; c = (sr * (al * vl + pl * ny) - sl * (ar * vr + pr * ny) + s * (rr * vr - rl * vl)) * k; d = (sr * (el + pl) * ql - sl * (er + pr) * qr + s * (er - el)) * k; }
      else {
        const sm = (pr - pl + rl * ql * (sl - ql) - rr * qr * (sr - qr)) / (rl * (sl - ql) - rr * (sr - qr));
        if (sm >= 0) { left(); const f = (rl * (sl - ql)) / (sl - sm), e = f * (el / rl + (sm - ql) * (sm + pl / (rl * (sl - ql)))); a += sl * (f - rl); b += sl * (f * (ul + (sm - ql) * nx) - rl * ul); c += sl * (f * (vl + (sm - ql) * ny) - rl * vl); d += sl * (e - el); }
        else { right(); const f = (rr * (sr - qr)) / (sr - sm), e = f * (er / rr + (sm - qr) * (sm + pr / (rr * (sr - qr)))); a += sr * (f - rr); b += sr * (f * (ur + (sm - qr) * nx) - rr * ur); c += sr * (f * (vr + (sm - qr) * ny) - rr * vr); d += sr * (e - er); }
      }
      out[0] = a * l; out[1] = b * l; out[2] = c * l; out[3] = d * l;
    }
    rates() {
      const { A, B, nx, ny, x, y, r, u, v, p, fr, fu, fv, fe, slopes: [rx, ry, ux, uy, vx, vy, px, py], shocky, rim } = this, out = (this.out ||= new Float64Array(4)); this.measure(); fr.fill(0); fu.fill(0); fv.fill(0); fe.fill(0);
      /* A gentle slope that never makes a new peak (van Albada). */
      const gentle = (d, e) => (d * e <= 0 ? 0 : (d * e * (d + e)) / (d * d + e * e + 1e-30));
      for (let k = 0; k < A.length; k++) {
        const a = A[k], b = B[k], X = x[b] - x[a], Y = y[b] - y[a], dr = r[b] - r[a], du = u[b] - u[a], dv = v[b] - v[a], dp = p[b] - p[a];
        const rl = r[a] + 0.5 * gentle(2 * (rx[a] * X + ry[a] * Y) - dr, dr), rr = r[b] - 0.5 * gentle(2 * (rx[b] * X + ry[b] * Y) - dr, dr), pl = p[a] + 0.5 * gentle(2 * (px[a] * X + py[a] * Y) - dp, dp), pr = p[b] - 0.5 * gentle(2 * (px[b] * X + py[b] * Y) - dp, dp);
        this.through(rl, u[a] + 0.5 * gentle(2 * (ux[a] * X + uy[a] * Y) - du, du), v[a] + 0.5 * gentle(2 * (vx[a] * X + vy[a] * Y) - dv, dv), pl, rr, u[b] - 0.5 * gentle(2 * (ux[b] * X + uy[b] * Y) - du, du), v[b] - 0.5 * gentle(2 * (vx[b] * X + vy[b] * Y) - dv, dv), pr, nx[k], ny[k], shocky[a] > JUMP || shocky[b] > JUMP, out);
        fr[a] -= out[0]; fu[a] -= out[1]; fv[a] -= out[2]; fe[a] -= out[3]; fr[b] += out[0]; fu[b] += out[1]; fv[b] += out[2]; fe[b] += out[3];
      }
      for (const { a, b, kind, X, Y } of rim) for (const i of [a, b]) {
        if (kind === 'wall') { fu[i] -= p[i] * X; fv[i] -= p[i] * Y; continue; }
        const s = this.beyond(kind, i, X, Y); this.through(r[i], u[i], v[i], p[i], s.rho, s.u, s.v, s.p, X, Y, false, out); fr[i] -= out[0]; fu[i] -= out[1]; fv[i] -= out[2]; fe[i] -= out[3];
      }
    }
    /* The gas just outside the grid. */
    beyond(kind, i, X, Y) {
      const { r, u, v, p, free } = this; if (kind === 'far') return free; const c = Math.sqrt((G * p[i]) / r[i]);
      if (kind === 'inlet') { /* a big still reservoir at pressure 1 and sound speed 1: the gas speeds up smoothly from rest, and sound coming back out passes through */ const k = 2 / (G - 1), R = u[i] - k * c, a = 1 + k, s = (-R + Math.sqrt(Math.max(0, R * R - a * ((R * R) / k - 1)))) / a, q = Math.min(1, s ** (G * k)); return { p: q, rho: (G * q) / (s * s), u: Math.max(0, R + k * s), v: 0 }; }
      const out = (u[i] * X + v[i] * Y) / Math.hypot(X, Y); if (out >= c || this.back === null) return { rho: r[i], u: u[i], v: v[i], p: p[i] };
      const rho = r[i] * (this.back / p[i]) ** (1 / G), g = Math.sqrt((G * this.back) / rho); return { rho, p: this.back, u: u[i] + (2 / (G - 1)) * (c - g), v: v[i] };
    }
    /* The longest step in which no wave crosses a cell. */
    longest() { const { A, B, nx, ny, r, u, v, p, volume, pace } = this; pace.fill(0); for (let k = 0; k < A.length; k++) { const a = A[k], b = B[k], l = Math.sqrt(nx[k] ** 2 + ny[k] ** 2); for (const i of [a, b]) pace[i] += Math.abs(u[i] * nx[k] + v[i] * ny[k]) + l * Math.sqrt((G * p[i]) / r[i]); } let t = Infinity; for (let i = 0; i < this.n; i++) t = Math.min(t, (2 * volume[i]) / pace[i]); return SAFE * t; }
    substep(dt) {
      const { n, r, u, v, p, volume, r0, m0, k0, e0, fr, fu, fv, fe } = this; for (let i = 0; i < n; i++) { r0[i] = r[i]; m0[i] = r[i] * u[i]; k0[i] = r[i] * v[i]; e0[i] = p[i] / (G - 1) + 0.5 * r[i] * (u[i] * u[i] + v[i] * v[i]); }
      for (let stage = 0; stage < 2; stage++) {
        this.rates(); const keep = stage ? 0.5 : 0, go = stage ? 0.5 : 1;
        for (let i = 0; i < n; i++) { const e = p[i] / (G - 1) + 0.5 * r[i] * (u[i] * u[i] + v[i] * v[i]), k = dt / volume[i], R = Math.max(LEAST, keep * r0[i] + go * (r[i] + k * fr[i])), M = keep * m0[i] + go * (r[i] * u[i] + k * fu[i]), K = keep * k0[i] + go * (r[i] * v[i] + k * fv[i]), E = keep * e0[i] + go * (e + k * fe[i]); r[i] = R; u[i] = M / R; v[i] = K / R; p[i] = Math.max(LEAST, (G - 1) * (E - (0.5 * (M * M + K * K)) / R)); }
        this.tidy();
      }
      this.time += dt;
    }
    /* Goes forward by a set time, in as many steps as it needs. */
    run(time) { this.uOld.set(this.u); this.vOld.set(this.v); this.span = time; const n = Math.max(1, Math.ceil(time / this.longest())); for (let k = 0; k < n; k++) this.substep(time / n); return n; }
    get broken() { const { p, r } = this; for (let i = 0; i < this.n; i += 7) if (!Number.isFinite(p[i] + r[i])) return true; return false; }
  };
  /* A grid of columns i and rows j. place(s, t) gives the point; rim gives the kind of each side: under, right, over, left. Each may be a rule of the column. */
  Tunnel.gasGrid = function (columns, rows, place, rim) {
    const n = (columns + 1) * (rows + 1), x = new Float64Array(n), y = new Float64Array(n), quads = [], edges = [], at = (i, j) => j * (columns + 1) + i; for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) [x[at(i, j)], y[at(i, j)]] = place(i / columns, j / rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) quads.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    for (let i = 0; i < columns; i++) { edges.push([at(i, 0), at(i + 1, 0), rim.under]); edges.push([at(i + 1, rows), at(i, rows), rim.over]); } for (let j = 0; j < rows; j++) { edges.push([at(columns, j), at(columns, j + 1), rim.right]); edges.push([at(0, j + 1), at(0, j), rim.left]); }
    return { x, y, quads, edges, columns, rows, at };
  };
});
