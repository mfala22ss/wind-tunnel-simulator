/* Incompressible Navier-Stokes in three dimensions, for the vehicles. x runs with the wind, y across, z up.
   Boxes instead of triangles: each box holds the pressure at its middle and the speed through each of its faces, so air is neither made nor lost to rounding error.
   Second order in space and time. Eddies smaller than a box are modelled (Smagorinsky). Solid parts are boxes whose faces are held at the speed of the solid. */
Tunnel.part(function (Tunnel) {
  const PAD = 2, TOP_SPEED = 6, SKIN = 0.004; /* friction coefficient of turbulent air on a smooth car-sized skin */
  /* Widths, middles and distances along one direction, with two spare boxes at each end. */
  function axis(faces) {
    const n = faces.length - 1, N = n + 2 * PAD, face = new Float64Array(N + 1), wide = new Float64Array(N), mid = new Float64Array(N), gap = new Float64Array(N);
    for (let i = 0; i <= n; i++) face[i + PAD] = faces[i];
    for (let i = PAD - 1; i >= 0; i--) face[i] = 2 * face[PAD] - face[2 * PAD - i]; for (let i = PAD + n + 1; i <= N; i++) face[i] = 2 * face[PAD + n] - face[2 * (PAD + n) - i];
    for (let i = 0; i < N; i++) { wide[i] = face[i + 1] - face[i]; mid[i] = (face[i] + face[i + 1]) / 2; } gap[0] = wide[0]; for (let i = 1; i < N; i++) gap[i] = mid[i] - mid[i - 1];
    return { n, N, face, wide, mid, gap, perWide: wide.map((v) => 1 / v), perGap: gap.map((v) => 1 / v) };
  }

  Tunnel.Air3 = class {
    /* options: x, y, z (lists of box faces), viscosity, eddy (0 switches the model off), upwind (share of third-order damping), dt, wind(), road (speed of the floor, or null for a floor the air slides on), closed (walls at both ends, for tests), slide (false: air sticks to the skin), small (seven-digit numbers, half the memory and faster) */
    constructor(options) {
      Object.assign(this, { viscosity: 1e-5, eddy: 0.11, upwind: 1, dt: 0.04, wind: () => 1, road: 1, closed: false, slide: true, small: false }, options);
      this.ax = [axis(options.x), axis(options.y), axis(options.z)]; const [X, Y, Z] = this.ax; this.size = X.N * Y.N * Z.N; this.stride = [1, X.N, X.N * Y.N]; this.time = 0; this.steps = 0;
      const List = this.small ? Float32Array : Float64Array, field = () => new List(this.size); this.vel = [field(), field(), field()]; this.rate = [field(), field(), field()]; this.last = [field(), field(), field()]; this.p = field(); this.nut = field(); this.right = field(); this.line = new Float64Array(X.N + 1);
      this.longest = this.dt; this.thin = this.ax.reduce((s, a, d) => s + (d === 2 ? 2 : 1) / Math.min(...a.wide) ** 2, 0); this.solid = [[], [], []]; this.poisson = new Tunnel.BoxPressure(X, Y, Z, this.closed, List); this.force = [0, 0, 0]; this.shares = Array.from({ length: 4 }, () => [0, 0, 0]);
      this.vel[0].fill(this.closed ? 0 : this.wind(0)); this.edges();
    }
    at(i, j, k) { return i + PAD + this.stride[1] * (j + PAD) + this.stride[2] * (k + PAD); }
    /* solid(x, y, z): distance to the skin, negative inside. speed(d, x, y, z): how fast that solid moves. near(x, y, z): false where there is nothing to look for. owner(x, y, z): which of four parts takes the push, 0 to 3.
       Just under the skin the air is a mirror image of the air outside: it slides along at the same speed and does not move through it. Air touching the skin is held back by friction. Deep inside all is still. A plate thinner than a box has no inside, so there the air crossing it is stopped.
       With slide false the air sticks to the skin instead. That suits slow, thick flow, and square bodies, where the air tears off at the edges: it gets a cube's drag right on every grid tried. On rounded bodies with boxes this large it would add far too much drag. */
    setSolid(solid, speed = () => 0, near = () => true, owner = () => 0) {
      const { ax, stride } = this, e = 1e-3, find = (axis, v, onFace) => { const list = onFace ? axis.face : axis.mid; let i = 1; while (i < axis.N - 2 && list[i + 1] <= v) i++; return [i, Math.max(0, Math.min(1, (v - list[i]) / (list[i + 1] - list[i])))]; };
      for (let d = 0; d < 3; d++) {
        const list = [], whose = [], data = [], from = [], weight = [], c = [0, 0, 0], h = [0, 0, 0];
        for (let k = 0; k < ax[2].n; k++) for (let j = 0; j < ax[1].n; j++) for (let i = 0; i < ax[0].n; i++) {
          const n = [i + PAD, j + PAD, k + PAD]; if (n[d] === PAD) continue; for (let q = 0; q < 3; q++) { c[q] = q === d ? ax[q].face[n[q]] : ax[q].mid[n[q]]; h[q] = q === d ? ax[q].gap[n[q]] : ax[q].wide[n[q]]; }
          const [x, y, z] = c; if (!near(x, y, z)) continue; const near0 = solid(x, y, z), H = Math.cbrt(h[0] * h[1] * h[2]); if (near0 > 1.5 * H) continue;
          const g = [solid(x + e, y, z) - solid(x - e, y, z), solid(x, y + e, z) - solid(x, y - e, z), solid(x, y, z + e) - solid(x, y, z - e)].map((v) => v / (2 * e)), l = Math.hypot(...g), f = near0 / Math.max(0.25, l); if (f > (this.slide ? H : H / 2)) continue;
          const u = g.map((v) => v / (l || 1)), through = 1.6 * H + f, thin = this.slide && l > 0.2 && solid(x - through * u[0], y - through * u[1], z - through * u[2]) > 0; if (thin && Math.abs(f) > 0.5 * H) continue;
          const still = !this.slide || f < -2.2 * H, part = this.slide && !thin ? 1 : Math.min(1, 0.5 - f / H), kind = thin ? 3 : still ? (part > 0.001 ? 0 : 2) : f < 0 ? 1 : 2, out = f < 0 && !thin ? Math.max(1.1 * H, -f) : 0, p = c.map((v, q) => v + (out && out - f) * u[q]);
          whose.push(owner(x, y, z)); list.push(n[0] + stride[1] * n[1] + stride[2] * n[2]); data.push(kind, part, u[0], u[1], u[2], speed(0, x, y, z), speed(1, x, y, z), speed(2, x, y, z), h[0] * h[1] * h[2], 1 / H);
          for (let q = 0; q < 3; q++) { const [[a, s], [b, t], [m, w]] = [0, 1, 2].map((r) => find(ax[r], p[r], r === q)); for (let v = 0; v < 8; v++) { from.push(a + (v & 1) + stride[1] * (b + ((v >> 1) & 1)) + stride[2] * (m + (v >> 2))); weight.push((v & 1 ? s : 1 - s) * (v & 2 ? t : 1 - t) * (v & 4 ? w : 1 - w)); } }
        }
        this.solid[d] = { list: Int32Array.from(list), whose: Uint8Array.from(whose), data: Float64Array.from(data), from: Int32Array.from(from), weight: Float64Array.from(weight), change: new Float64Array(list.length) };
      }
    }
    /* Holds the air at the solid and adds up the push. All three directions look at the same air before any of them changes. */
    hold() {
      const { solid, vel: [u, v, w], vel, dt, force, viscosity } = this, U = this.wind(this.time);
      for (let d = 0; d < 3; d++) {
        const { list, data, from, weight, change } = solid[d]; if (!list) continue; const q = vel[d];
        for (let n = 0, o = 0; n < list.length; n++, o += 10) {
          const now = q[list[n]], own = U * data[o + 5 + d]; if (data[o] === 0) { change[n] = data[o + 1] * (own - now); continue; }
          let a = 0, b = 0, g = 0; for (let k = 0, m = 24 * n; k < 8; k++, m++) { a += weight[m] * u[from[m]]; b += weight[m + 8] * v[from[m + 8]]; g += weight[m + 16] * w[from[m + 16]]; }
          a -= U * data[o + 5]; b -= U * data[o + 6]; g -= U * data[o + 7]; const nd = data[o + 2 + d], through = a * data[o + 2] + b * data[o + 3] + g * data[o + 4], mine = (d === 0 ? a : d === 1 ? b : g) - through * nd;
          if (data[o] === 1) { change[n] = own + mine - now; continue; }
          const fast = Math.sqrt(Math.max(0, a * a + b * b + g * g - through * through)), rub = dt * data[o + 9] * (2 * viscosity * data[o + 9] + 0.5 * SKIN * fast); change[n] = (-rub / (1 + rub)) * mine - (data[o] === 3 ? data[o + 1] * through * nd : 0);
        }
      }
      for (let d = 0; d < 3; d++) { const { list, whose, data, change } = solid[d]; force[d] = 0; if (!list) continue; for (const share of this.shares) share[d] = 0; for (let n = 0; n < list.length; n++) { vel[d][list[n]] += change[n]; this.shares[whose[n]][d] -= (change[n] * data[10 * n + 8]) / dt; } for (const share of this.shares) force[d] += share[d]; }
    }
    /* Fills the spare boxes: wind at the front, free slip at the sides and top, the moving road below, open at the back. */
    edges() {
      const { ax: [X, Y, Z], stride: [, sy, sz], vel: [u, v, w], closed, road } = this, { N: NX, n: nx } = X, { N: NY, n: ny } = Y, { N: NZ, n: nz } = Z, inlet = closed ? 0 : this.wind(this.time), L = PAD, R = PAD + nx;
      for (let c = 0; c < this.size; c += NX) {
        if (closed) { u[c + L] = 0; u[c + R] = 0; for (let g = 1; g <= PAD; g++) { u[c + L - g] = -u[c + L + g]; if (R + g < NX) u[c + R + g] = -u[c + R - g]; v[c + L - g] = v[c + L + g - 1]; w[c + L - g] = w[c + L + g - 1]; v[c + R + g - 1] = v[c + R - g]; w[c + R + g - 1] = w[c + R - g]; } continue; }
        u[c] = u[c + 1] = u[c + 2] = inlet; u[c + R + 1] = u[c + R]; v[c + 1] = -v[c + 2]; v[c] = -v[c + 3]; w[c + 1] = -w[c + 2]; w[c] = -w[c + 3]; v[c + R] = v[c + R + 1] = v[c + R - 1]; w[c + R] = w[c + R + 1] = w[c + R - 1];
      }
      const copy = (q, to, from, sign, plus = 0) => { for (let i = 0; i < NX; i++) q[to + i] = plus + sign * q[from + i]; };
      for (let k = 0; k < NZ; k++) {
        const b = k * sz, lo = PAD, hi = PAD + ny; copy(v, b + lo * sy, b + lo * sy, 0); copy(v, b + hi * sy, b + hi * sy, 0);
        for (let g = 1; g <= PAD; g++) { for (const q of [u, w]) { copy(q, b + (lo - g) * sy, b + (lo + g - 1) * sy, 1); copy(q, b + (hi + g - 1) * sy, b + (hi - g) * sy, 1); } copy(v, b + (lo - g) * sy, b + (lo + g) * sy, -1); if (hi + g < NY) copy(v, b + (hi + g) * sy, b + (hi - g) * sy, -1); }
      }
      const stuck = road !== null, pace = 2 * (road || 0) * (closed ? 1 : inlet), low = PAD, high = PAD + nz;
      for (let j = 0; j < NY; j++) {
        const b = j * sy; copy(w, b + low * sz, b + low * sz, 0); copy(w, b + high * sz, b + high * sz, 0);
        for (let g = 1; g <= PAD; g++) {
          copy(u, b + (low - g) * sz, b + (low + g - 1) * sz, stuck ? -1 : 1, stuck ? pace : 0); copy(v, b + (low - g) * sz, b + (low + g - 1) * sz, stuck ? -1 : 1); copy(w, b + (low - g) * sz, b + (low + g) * sz, -1);
          copy(u, b + (high + g - 1) * sz, b + (high - g) * sz, 1); copy(v, b + (high + g - 1) * sz, b + (high - g) * sz, 1); if (high + g < NZ) copy(w, b + (high + g) * sz, b + (high - g) * sz, -1);
        }
      }
    }
    /* Smagorinsky: eddies too small for the boxes act like extra viscosity, (eddy x box size)^2 x how fast the air is being sheared. */
    eddies() {
      const { ax: [X, Y, Z], stride: [, sy, sz], vel: [u, v, w], nut, eddy } = this; if (!eddy) return;
      for (let k = PAD; k < PAD + Z.n; k++) for (let j = PAD; j < PAD + Y.n; j++) {
        const row = j * sy + k * sz, hy = 0.25 / Y.wide[j], hz = 0.25 / Z.wide[k], dy = 1 / Y.wide[j], dz = 1 / Z.wide[k], area = Y.wide[j] * Z.wide[k];
        for (let i = PAD, c = row + PAD; i < PAD + X.n; i++, c++) {
          const dx = X.perWide[i], hx = 0.25 * dx, xx = (u[c + 1] - u[c]) * dx, yy = (v[c + sy] - v[c]) * dy, zz = (w[c + sz] - w[c]) * dz;
          const xy = (u[c + sy] + u[c + sy + 1] - u[c - sy] - u[c - sy + 1]) * hy + (v[c + 1] + v[c + 1 + sy] - v[c - 1] - v[c - 1 + sy]) * hx, xz = (u[c + sz] + u[c + sz + 1] - u[c - sz] - u[c - sz + 1]) * hz + (w[c + 1] + w[c + 1 + sz] - w[c - 1] - w[c - 1 + sz]) * hx, yz = (v[c + sz] + v[c + sz + sy] - v[c - sz] - v[c - sz + sy]) * hz + (w[c + sy] + w[c + sy + sz] - w[c - sy] - w[c - sy + sz]) * hy;
          nut[c] = eddy * eddy * Math.cbrt(X.wide[i] * area) ** 2 * Math.sqrt(2 * (xx * xx + yy * yy + zz * zz) + xy * xy + xz * xz + yz * yz);
        }
        nut[row + PAD - 1] = nut[row + PAD]; nut[row + PAD + X.n] = nut[row + PAD + X.n - 1];
      }
      for (let k = PAD; k < PAD + Z.n; k++) for (let i = 0; i < X.N; i++) { const b = i + k * sz; nut[b + (PAD - 1) * sy] = nut[b + PAD * sy]; nut[b + (PAD + Y.n) * sy] = nut[b + (PAD + Y.n - 1) * sy]; }
      for (let j = 0; j < Y.N; j++) for (let i = 0; i < X.N; i++) { const b = i + j * sy; nut[b + (PAD - 1) * sz] = nut[b + PAD * sz]; nut[b + (PAD + Z.n) * sz] = nut[b + (PAD + Z.n - 1) * sz]; }
    }
    /* What moves momentum d through faces that look along e: carried by the air, less what friction passes across. carry and rub switch the two parts for tests and for the equation on screen. */
    flux(d, e, out, carry = 1, rub = 1, only = null) {
      const { ax, stride, vel, nut, viscosity, line } = this, q = vel[d], b = vel[e], sd = stride[d], se = stride[e], same = d === e, nx = ax[0].n, low = [PAD, PAD, PAD], high = [PAD + nx, PAD + ax[1].n, PAD + ax[2].n], damp = (this.upwind / 8) * carry, half = carry / 4;
      low[d]++; if (same) high[e]++; else { high[e]++; } if (same) low[e] = PAD + 1; if (only) for (let r = 0; r < 3; r++) { low[r] = Math.max(low[r], only[r]); high[r] = Math.min(high[r], only[r] + 3); }
      const [xg, xw] = [ax[0].perGap, ax[0].perWide], G = same ? ax[e].perWide : ax[e].perGap, D = ax[d].perGap, V = same ? ax[e].perGap : ax[e].perWide, back = same ? 1 : 0; /* the flux of a face's own speed sits in the box behind it */
      for (let k = low[2]; k < high[2]; k++) for (let j = low[1]; j < high[1]; j++) {
        const row = j * stride[1] + k * stride[2], n = e === 1 ? j : k, m = d === 1 ? j : k, ge = e ? G[n - back] : 0, gd = d ? D[m] : 0, here = e ? V[n] : 0, there = e ? V[n - 1] : 0;
        for (let i = low[0]; i < high[0]; i++) {
          const c = row + i, a = c - se, wind = b[c - sd] + b[c], q0 = q[a], q1 = q[c], bend = wind > 0 ? q1 - 2 * q0 + q[a - se] : q[c + se] - 2 * q1 + q0;
          const slope = (q1 - q0) * (e ? ge : G[i - back]), nu = same ? 2 * (viscosity + nut[a]) : viscosity + 0.25 * (nut[c] + nut[a] + nut[c - sd] + nut[a - sd]), other = same ? 0 : (b[c] - b[c - sd]) * (d ? gd : D[i]);
          const f = wind * (half * (q0 + q1) - 0.5 * damp * bend) - rub * nu * (slope + other);
          if (e) { out[c] += f * here; out[a] -= f * there; } else { out[c] += f * V[i]; out[a] -= f * V[i - 1]; }
        }
      }
    }
    /* Rate of change of all three speeds without pressure. */
    rates(out, carry = 1, rub = 1) { this.edges(); this.eddies(); for (let d = 0; d < 3; d++) { out[d].fill(0); for (let e = 0; e < 3; e++) this.flux(d, e, out[d], carry, rub); } }
    /* The four terms of the equation in the middle of one box, over the step about to be taken. Take the step through this so that the change can be measured. */
    stepWithTerms([i, j, k]) {
      const { stride, vel, p, ax } = this, n = [i + PAD, j + PAD, k + PAD], c = n[0] + n[1] * stride[1] + n[2] * stride[2], pair = (q, d) => 0.5 * (q[c] + q[c + stride[d]]), before = [0, 1, 2].map((d) => pair(vel[d], d)), out = (this.scratch ||= new Float64Array(this.size)), only = n; this.edges(); this.eddies();
      const [carried, friction] = [[1, 0], [0, 1]].map(([carry, rub]) => [0, 1, 2].map((d) => { for (let z = 0; z < 5; z++) for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const m = c + x - 1 + (y - 1) * stride[1] + (z - 1) * stride[2]; if (m >= 0 && m < out.length) out[m] = 0; } for (let e = 0; e < 3; e++) this.flux(d, e, out, carry, rub, only); return pair(out, d); })), thicker = 1 + this.nut[c] / this.viscosity;
      this.step(); const pressure = [0, 1, 2].map((d) => -0.5 * ((p[c] - p[c - stride[d]]) * ax[d].perGap[n[d]] + (p[c + stride[d]] - p[c]) * ax[d].perGap[n[d] + 1]));
      return { change: [0, 1, 2].map((d) => (pair(vel[d], d) - before[d]) / this.dt), carried: carried.map((v) => -v), pressure, friction, speed: before, thicker };
    }
    /* Friction everywhere, along the way the air moves, in the middle of each box. */
    friction() {
      const { ax: [X, Y, Z], stride: [, sy, sz], vel: [u, v, w] } = this, r = (this.rub ||= [0, 1, 2].map(() => new Float64Array(this.size))), out = new Float32Array(X.n * Y.n * Z.n); this.rates(r, 0, 1); let o = 0;
      for (let k = PAD; k < PAD + Z.n; k++) for (let j = PAD; j < PAD + Y.n; j++) for (let i = PAD; i < PAD + X.n; i++, o++) { const c = i + j * sy + k * sz, a = u[c] + u[c + 1], b = v[c] + v[c + sy], g = w[c] + w[c + sz]; out[o] = (0.5 * (a * (r[0][c] + r[0][c + 1]) + b * (r[1][c] + r[1][c + sy]) + g * (r[2][c] + r[2][c + sz]))) / Math.sqrt(a * a + b * b + g * g + 4e-4); }
      return out;
    }
    /* Thick air passes friction on so fast that the step must shorten, or the numbers run away. The two weights allow for a step of a different length before this one. */
    step() {
      const was = this.dt; this.dt = Math.min(this.longest, 0.7 / (4 * this.viscosity * this.thin)); const { ax, stride, vel, dt } = this, [X, Y, Z] = ax, b = this.steps ? (-0.5 * dt) / was : 0, a = 1 - b; [this.rate, this.last] = [this.last, this.rate]; const { rate, last } = this; this.rates(rate);
      /* The air leaves at the back at about the speed of the wind. */
      const R = PAD + X.n, leave = this.closed ? 0 : (dt * Math.max(0.2, this.wind(this.time))) / X.wide[R - 1];
      for (let d = 0; d < 3; d++) {
        const q = vel[d], r = rate[d], l = last[d], low = [PAD, PAD, PAD]; low[d]++;
        for (let k = low[2]; k < PAD + Z.n; k++) for (let j = low[1]; j < PAD + Y.n; j++) {
          const row = j * stride[1] + k * stride[2]; if (!d && !this.closed) q[row + R] += leave * (q[row + R - 1] - q[row + R]);
          for (let i = low[0], c = row + i; i < R; i++, c++) q[c] += dt * (a * r[c] + b * l[c]);
        }
      }
      this.hold(); this.time += dt; this.steps++; this.project();
    }
    /* The pressure that leaves every box with as much air going out as coming in. */
    project() {
      const { ax: [X, Y, Z], stride: [, sy, sz], vel: [u, v, w], p, right, dt, closed } = this; this.edges();
      for (let k = PAD; k < PAD + Z.n; k++) for (let j = PAD; j < PAD + Y.n; j++) { const row = j * sy + k * sz, dy = Y.perWide[j], dz = Z.perWide[k]; for (let i = PAD, c = row + i; i < PAD + X.n; i++, c++) right[c] = ((u[c + 1] - u[c]) * X.perWide[i] + (v[c + sy] - v[c]) * dy + (w[c + sz] - w[c]) * dz) / dt; }
      this.poisson.solve(right);
      const R = PAD + X.n; for (let k = PAD; k < PAD + Z.n; k++) for (let j = PAD; j < PAD + Y.n; j++) {
        const row = j * sy + k * sz, gy = dt * Y.perGap[j], gz = dt * Z.perGap[k];
        for (let i = PAD, c = row + i; i < R; i++, c++) { const f = right[c]; if (i > PAD) u[c] -= dt * X.perGap[i] * (f - right[c - 1]); if (j > PAD) v[c] -= gy * (f - right[c - sy]); if (k > PAD) w[c] -= gz * (f - right[c - sz]); p[c] = f; }
        if (!closed) u[row + R] += 2 * dt * X.perWide[R - 1] * right[row + R - 1];
      }
      this.edges();
    }
    /* Largest amount of air made or lost in any box, per unit volume and time. */
    leak() { const { ax: [X, Y, Z], stride: [, sy, sz], vel: [u, v, w] } = this; let most = 0; for (let k = 0; k < Z.n; k++) for (let j = 0; j < Y.n; j++) for (let i = 0; i < X.n; i++) { const c = this.at(i, j, k); most = Math.max(most, Math.abs((u[c + 1] - u[c]) * X.perWide[i + PAD] + (v[c + sy] - v[c]) * Y.perWide[j + PAD] + (w[c + sz] - w[c]) * Z.perWide[k + PAD])); } return most; }
    fastest() { let most = 0; const [u, v, w] = this.vel; for (let c = 0; c < u.length; c++) most = Math.max(most, u[c] * u[c] + v[c] * v[c] + w[c] * w[c]); return Math.sqrt(most); }
    get broken() { return !(this.fastest() < TOP_SPEED * 2); }
  };
  Tunnel.Air3.PAD = PAD;
});
