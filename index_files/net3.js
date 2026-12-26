/* Turns a solid into triangles for drawing: one point in every small box the skin passes through, pulled onto the skin (surface nets). Only one side is worked out; the other is its mirror image. */
Tunnel.part(function (Tunnel) {
  const COARSE = 4;
  Tunnel.skin = function (solid, [low, high], h) {
    const n = [0, 1, 2].map((d) => COARSE * Math.ceil((high[d] - low[d]) / h / COARSE)), at = (d, i) => low[d] + i * h;
    const sx = 1, sy = n[0] + 1, sz = sy * (n[1] + 1), f = new Float32Array(sz * (n[2] + 1)).fill(NaN), place = (i, j, k) => i + sy * j + sz * k;
    const yOf = (j) => (j - 0.5) * h; /* a row of samples either side of the middle keeps the two halves joined */
    const near = 2.2 * COARSE * h; for (let k = 0; k <= n[2]; k += COARSE) for (let j = 0; j <= n[1]; j += COARSE) for (let i = 0; i <= n[0]; i += COARSE) { const v = solid(at(0, i), yOf(j), at(2, k)); f[place(i, j, k)] = v; }
    for (let K = 0; K < n[2]; K += COARSE) for (let J = 0; J < n[1]; J += COARSE) for (let I = 0; I < n[0]; I += COARSE) {
      let least = 1e9, sign = 0; for (let q = 0; q < 8; q++) { const v = f[place(I + COARSE * (q & 1), J + COARSE * ((q >> 1) & 1), K + COARSE * (q >> 2))]; least = Math.min(least, Math.abs(v)); sign = v; }
      const full = least < near; for (let k = K; k <= K + COARSE; k++) for (let j = J; j <= J + COARSE; j++) for (let i = I; i <= I + COARSE; i++) { const p = place(i, j, k); if (full) { if (Number.isNaN(f[p]) || Math.abs(f[p]) === 5) f[p] = solid(at(0, i), yOf(j), at(2, k)); } else if (Number.isNaN(f[p])) f[p] = Math.sign(sign) * 5; }
    }
    const index = new Int32Array(f.length).fill(-1), place3 = [], faces = [], e = h * 0.35, slope = (x, y, z) => { const g = [solid(x + e, y, z) - solid(x - e, y, z), solid(x, y + e, z) - solid(x, y - e, z), solid(x, y, z + e) - solid(x, y, z - e)], l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l, l / (2 * e)]; };
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
      const c = place(i, j, k); let mask = 0; for (let q = 0; q < 8; q++) if (f[c + (q & 1) + sy * ((q >> 1) & 1) + sz * (q >> 2)] < 0) mask |= 1 << q; if (mask === 0 || mask === 255) continue;
      let X = 0, Yy = 0, Z = 0, m = 0; for (let q = 0; q < 8; q++) for (let b = 1; b < 8; b <<= 1) { if (q & b) continue; const r = q | b, a0 = f[c + (q & 1) + sy * ((q >> 1) & 1) + sz * (q >> 2)], a1 = f[c + (r & 1) + sy * ((r >> 1) & 1) + sz * (r >> 2)]; if (a0 < 0 === a1 < 0) continue; const t = a0 / (a0 - a1); X += (q & 1) + (b === 1 ? t : 0); Yy += ((q >> 1) & 1) + (b === 2 ? t : 0); Z += (q >> 2) + (b === 4 ? t : 0); m++; }
      let p = [at(0, i + X / m), yOf(j + Yy / m), at(2, k + Z / m)]; for (let r = 0; r < 2; r++) { const g = slope(...p), v = Math.max(-0.5 * h, Math.min(0.5 * h, solid(...p) / Math.max(0.5, g[3]))); p = p.map((q, d) => q - v * g[d]); }
      if (j === 0) p[1] = 0; index[c] = place3.length; place3.push(p);
    }
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) { const c = place(i, j, k), in0 = f[c] < 0; for (const [s, a, b, ok] of [[sx, sy, sz, j && k], [sy, sz, sx, k && i], [sz, sx, sy, i && j]]) { if (!ok || f[c + s] < 0 === in0) continue; const q = [index[c], index[c - a], index[c - a - b], index[c - b]]; if (q.some((v) => v < 0)) continue; if (in0) faces.push(q[0], q[1], q[2], q[0], q[2], q[3]); else faces.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
    /* Mirror the half and give every point its direction. */
    const N = place3.length, data = new Float32Array(12 * N), triangles = new Uint32Array(2 * faces.length); place3.forEach((p, i) => { const g = slope(...p); if (p[1] === 0) { g[1] = 0; } data.set([...p, g[0], g[1], g[2]], 6 * i); data.set([p[0], -p[1], p[2], g[0], -g[1], g[2]], 6 * (N + i)); });
    for (let t = 0; t < faces.length; t += 3) { triangles.set([faces[t], faces[t + 1], faces[t + 2]], t); triangles.set([N + faces[t], N + faces[t + 2], N + faces[t + 1]], faces.length + t); } return { data, triangles };
  };
});
