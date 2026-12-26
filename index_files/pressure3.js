/* The pressure equation on a grid of boxes, solved exactly rather than by repeated guessing: across and up the grid it is split into the grid's own standing waves, and each wave leaves a simple chain of equations along the wind.
   Loaded before air3.js. */
Tunnel.part(function (Tunnel) {
  const PAD = 2;
  /* Standing waves of a row of boxes with walls at both ends: columns of vectors scaled by box width, and their stiffness. Jacobi's method. */
  function waves(wide, gap, n, first = 0, middle = 'wall') {
    const A = Array.from({ length: n }, () => new Float64Array(n)), V = Array.from({ length: n }, (_, i) => { const r = new Float64Array(n); r[i] = 1; return r; });
    for (let i = 0; i < n; i++) for (const j of [i - 1, i + 1]) { const g = 1 / gap[first + Math.max(i, j)]; if (j >= 0 && j < n) { A[i][i] += g / wide[first + i]; A[i][j] -= g / Math.sqrt(wide[first + i] * wide[first + j]); } else if (j === n && middle === 'odd') A[i][i] += (2 * g) / wide[first + i]; }
    for (let sweep = 0; sweep < 60; sweep++) {
      let off = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) off += A[i][j] ** 2; if (off < 1e-24) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue; const t0 = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(t0 || 1) / (Math.abs(t0) + Math.sqrt(t0 * t0 + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
      }
    }
    return { n, stiff: A.map((r, i) => Math.max(0, r[i])), vector: V };
  }
  Tunnel.BoxPressure = class {
    constructor(X, Y, Z, closed) {
      Object.assign(this, { X, Y, Z, closed }); const { n: nx } = X, ny = Y.n, nz = Z.n, half = ny / 2; if (ny % 2) throw new Error('The grid needs an even number of boxes across');
      for (let j = 0; j < half; j++) if (Math.abs(Y.wide[PAD + j] - Y.wide[PAD + ny - 1 - j]) > 1e-9) throw new Error('The grid must be the same on the left and the right');
      /* Left and right mirror each other, so waves are either even or odd, which halves the work. */
      this.even = waves(Y.wide, Y.gap, half, PAD, 'wall'); this.odd = waves(Y.wide, Y.gap, half, PAD, 'odd'); this.up = waves(Z.wide, Z.gap, nz, PAD);
      this.rootY = Float64Array.from({ length: half }, (_, j) => Math.sqrt(Y.wide[PAD + j])); this.rootZ = Float64Array.from({ length: nz }, (_, k) => Math.sqrt(Z.wide[PAD + k]));
      this.a = new Float64Array(nx * ny * nz); this.b = new Float64Array(nx * ny * nz); this.flat = (m) => { const f = new Float64Array(m.n * m.n), g = new Float64Array(m.n * m.n); for (let i = 0; i < m.n; i++) for (let j = 0; j < m.n; j++) { f[i * m.n + j] = m.vector[j][i]; g[i * m.n + j] = m.vector[i][j]; } return { to: f, from: g }; };
      this.E = this.flat(this.even); this.O = this.flat(this.odd); this.U = this.flat(this.up);
      /* The chains along the wind, eliminated once and for all. */
      this.below = new Float64Array(nx); this.over = new Float64Array(nx * ny * nz); this.pivot = new Float64Array(nx * ny * nz); let pinned = !closed;
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
        const stiff = this.up.stiff[k] + (j < half ? this.even.stiff[j] : this.odd.stiff[j - half]), o = nx * (j + ny * k); let before = 0;
        for (let i = 0; i < nx; i++) {
          const w = X.perWide[PAD + i], l = i ? X.perGap[PAD + i] * w : 0, last = i === nx - 1, r = last ? (closed ? 0 : 2 * w * w) : X.perGap[PAD + i + 1] * w; let d = -(l + r + stiff);
          if (!pinned && last && stiff < 1e-9) { pinned = true; d -= 1; } /* in a closed box only differences of pressure count, so one value is pinned */
          const pivot = 1 / (d - l * before); this.below[i] = l; this.pivot[o + i] = pivot; before = this.over[o + i] = last ? 0 : r * pivot;
        }
      }
    }
    /* out row m = sum over j of T[m][j] times in row j; rows are nx long. Four at a time, which keeps the processor fed. */
    mix(T, n, from, fromStep, to, toStep, nx) {
      for (let m = 0; m < n; m++) {
        const o = to + m * toStep, { src, dst } = this; let j = 0; for (let i = 0; i < nx; i++) dst[o + i] = 0;
        for (; j + 3 < n; j += 4) { const a = from + j * fromStep, b = a + fromStep, c = b + fromStep, d = c + fromStep, p = T[m * n + j], q = T[m * n + j + 1], r = T[m * n + j + 2], s = T[m * n + j + 3]; for (let i = 0; i < nx; i++) dst[o + i] += p * src[a + i] + q * src[b + i] + r * src[c + i] + s * src[d + i]; }
        for (; j < n; j++) { const a = from + j * fromStep, p = T[m * n + j]; for (let i = 0; i < nx; i++) dst[o + i] += p * src[a + i]; }
      }
    }
    /* field holds the right side in the solver's padded layout and receives the answer. */
    solve(field) {
      const { X, Y, Z, a, b, rootY, rootZ, over, pivot, below } = this, nx = X.n, ny = Y.n, nz = Z.n, half = ny / 2, sy = X.N, sz = X.N * Y.N, page = nx * ny;
      for (let k = 0; k < nz; k++) for (let j = 0; j < half; j++) { const s = PAD + sy * (PAD + j) + sz * (PAD + k), t = PAD + sy * (PAD + ny - 1 - j) + sz * (PAD + k), e = nx * j + page * k, o = e + nx * half, f = rootY[j] * rootZ[k] * 0.5; for (let i = 0; i < nx; i++) { const l = field[s + i], r = field[t + i]; a[e + i] = f * (l + r); a[o + i] = f * (l - r); } }
      this.src = a; this.dst = b; for (let k = 0; k < nz; k++) { this.mix(this.E.to, half, page * k, nx, page * k, nx, nx); this.mix(this.O.to, half, page * k + nx * half, nx, page * k + nx * half, nx, nx); }
      this.src = b; this.dst = a; for (let j = 0; j < ny; j++) this.mix(this.U.to, nz, nx * j, page, nx * j, page, nx);
      for (let o = 0; o < a.length; o += nx) { let before = 0; for (let i = 0; i < nx; i++) before = a[o + i] = (a[o + i] - below[i] * before) * pivot[o + i]; for (let i = nx - 2; i >= 0; i--) a[o + i] -= over[o + i] * a[o + i + 1]; }
      this.src = a; this.dst = b; for (let j = 0; j < ny; j++) this.mix(this.U.from, nz, nx * j, page, nx * j, page, nx);
      this.src = b; this.dst = a; for (let k = 0; k < nz; k++) { this.mix(this.E.from, half, page * k, nx, page * k, nx, nx); this.mix(this.O.from, half, page * k + nx * half, nx, page * k + nx * half, nx, nx); }
      for (let k = 0; k < nz; k++) for (let j = 0; j < half; j++) { const s = PAD + sy * (PAD + j) + sz * (PAD + k), t = PAD + sy * (PAD + ny - 1 - j) + sz * (PAD + k), e = nx * j + page * k, o = e + nx * half, f = 1 / (rootY[j] * rootZ[k]); for (let i = 0; i < nx; i++) { const l = a[e + i], r = a[o + i]; field[s + i] = f * (l + r); field[t + i] = f * (l - r); } }
    }
  };
});
