/* Finds which triangle holds a point by walking across the mesh, and reads values there. */
Tunnel.part(function (Tunnel) {
  Tunnel.Locator = class {
    constructor(triangles, count) {
      this.t = triangles; const total = triangles.length, edge = new Map(); this.next = new Int32Array(total).fill(-1); this.wall = new Uint8Array(count);
      for (let k = 0; k < total; k++) {
        const a = triangles[k], b = triangles[k % 3 === 2 ? k - 2 : k + 1], other = edge.get(b * count + a);
        if (other === undefined) edge.set(a * count + b, k); else { this.next[k] = (other / 3) | 0; this.next[other] = (k / 3) | 0; edge.delete(b * count + a); }
      }
    }
    /* Nodes moved: refresh the coarse grid of starting triangles. */
    move(x, y) {
      this.x = x; this.y = y; if (this.grid) return;
      this.grid = new Int32Array(80 * 40).fill(-1); const t = this.t;
      for (let e = 0; e < t.length / 3; e++) this.grid[this.cell((x[t[3 * e]] + x[t[3 * e + 1]] + x[t[3 * e + 2]]) / 3, (y[t[3 * e]] + y[t[3 * e + 1]] + y[t[3 * e + 2]]) / 3)] = e;
      let last = 0; for (let i = 0; i < this.grid.length; i++) if (this.grid[i] < 0) this.grid[i] = last; else last = this.grid[i];
    }
    cell(x, y) { return Math.max(0, Math.min(39, Math.floor((y + 10) * 2))) * 80 + Math.max(0, Math.min(79, Math.floor((x + 10) * 2))); }
    walk(x, y, from) {
      const { t, next, x: X, y: Y } = this; let e = from;
      for (let guard = 0; guard < 400; guard++) {
        let worst = -1e-9, side = -1;
        for (let k = 0; k < 3; k++) {
          const a = t[3 * e + k], b = t[3 * e + (k === 2 ? 0 : k + 1)], s = (X[b] - X[a]) * (y - Y[a]) - (Y[b] - Y[a]) * (x - X[a]);
          if (s < worst) { worst = s; side = k; }
        }
        if (side < 0) return e;
        const n = next[3 * e + side]; if (n < 0) { this.blocked = e; return -1; }
        e = n;
      }
      this.blocked = e; return -1;
    }
    /* A triangle to start looking from. */
    near(x, y) { return this.grid[this.cell(x, y)]; }
    /* Puts p in the triangle holding it, or else in the nearest one when p is inside the wing. */
    surface(p) {
      const { t, x, y } = this; let best = Infinity, at = null;
      for (let e = 0; e < t.length / 3; e++) {
        const a = t[3 * e], b = t[3 * e + 1], c = t[3 * e + 2], cx = (x[a] + x[b] + x[c]) / 3, cy = (y[a] + y[b] + y[c]) / 3, d = (cx - p.x) ** 2 + (cy - p.y) ** 2;
        if (d < 1 && this.weights(e, p.x, p.y).slice(3).every((w) => w >= 0)) { p.e = e; return true; }
        if (d < best) { best = d; at = [cx, cy, e]; }
      }
      if (best > 0.04) return false; [p.x, p.y, p.e] = at; return true;
    }
    /* Triangle holding the point, or -1 inside the wing or outside the tunnel. */
    find(x, y, from) { const e = this.walk(x, y, from); return e >= 0 ? e : this.walk(x, y, this.grid[this.cell(x, y)]); }
    weights(e, x, y) {
      const { t, x: X, y: Y } = this, a = t[3 * e], b = t[3 * e + 1], c = t[3 * e + 2], d = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]);
      const wb = ((x - X[a]) * (Y[c] - Y[a]) - (y - Y[a]) * (X[c] - X[a])) / d, wc = ((X[b] - X[a]) * (y - Y[a]) - (Y[b] - Y[a]) * (x - X[a])) / d;
      return [a, b, c, 1 - wb - wc, wb, wc];
    }
    value(e, x, y, field) { const [a, b, c, p, q, r] = this.weights(e, x, y); return p * field[a] + q * field[b] + r * field[c]; }
  };
});
