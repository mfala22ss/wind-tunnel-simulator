/* Air around the lifting surfaces by the vortex lattice method.
   Each panel carries a horseshoe of vortex line: one bound piece across it and two legs running straight back for ever.
   Strengths are chosen so that no air crosses any panel. Speeds are in units of the wind; density is 1. */
(function () {
  const FOUR_PI = 4 * Math.PI;
  /* Adds to out the velocity made by a straight piece of vortex of strength g from a to b (segment_integral in proofs/Flows.lean).
     core > 0 rounds off the infinite speed on the line itself; it is used for drawing only. */
  function segment(out, p, a, b, g, core) {
    const ax = p[0] - a[0], ay = p[1] - a[1], az = p[2] - a[2], bx = p[0] - b[0], by = p[1] - b[1], bz = p[2] - b[2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, lx = b[0] - a[0], ly = b[1] - a[1], lz = b[2] - a[2], across = cx * cx + cy * cy + cz * cz + core * core * (lx * lx + ly * ly + lz * lz);
    const la = Math.sqrt(ax * ax + ay * ay + az * az), lb = Math.sqrt(bx * bx + by * by + bz * bz); if (across < 1e-14 || la < 1e-9 || lb < 1e-9) return;
    const k = (g / (FOUR_PI * across)) * ((lx * ax + ly * ay + lz * az) / la - (lx * bx + ly * by + lz * bz) / lb); out[0] += k * cx; out[1] += k * cy; out[2] += k * cz;
  }
  /* The same for a leg that starts at a and runs back along +x for ever: the limit of the piece above. */
  function leg(out, p, a, g, core) {
    const x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2], q = y * y + z * z + core * core; if (q < 1e-14) return;
    const k = (g / (FOUR_PI * q)) * (1 + x / Math.sqrt(x * x + y * y + z * z)); out[1] -= k * z; out[2] += k * y;
  }
  /* A horseshoe comes forward along the left leg, crosses to the right, and goes back. */
  function horseshoe(out, p, panel, g, core = 0, bound = true) { leg(out, p, panel.left, -g, core); if (bound) segment(out, p, panel.left, panel.right, g, core); leg(out, p, panel.right, g, core); }

  Plane.Lattice = class {
    constructor(panels, size = { area: Plane.AREA, span: Plane.SPAN, chord: Plane.CHORD, balance: Plane.BALANCE }) {
      this.panels = panels; this.size = size; const n = panels.length;
      /* velocity at each control point from each horseshoe of strength 1: depends on the shape only */
      this.reach = new Float64Array(3 * n * n); this.mid = new Float64Array(3 * n * n);
      for (let i = 0; i < n; i++) { const p = panels[i], m = p.left.map((v, k) => (v + p.right[k]) / 2); p.middle = m; for (let j = 0; j < n; j++) { const a = [0, 0, 0], b = [0, 0, 0]; horseshoe(a, p.control, panels[j], 1); horseshoe(b, m, panels[j], 1, 0, i !== j); this.reach.set(a, 3 * (i * n + j)); this.mid.set(b, 3 * (i * n + j)); } }
    }
    solve(controls) {
      const { panels, reach } = this, n = panels.length, A = new Float64Array(n * n), g = new Float64Array(n), a = (controls.angle * Math.PI) / 180, wind = (this.wind = [Math.cos(a), 0, Math.sin(a)]);
      for (let i = 0; i < n; i++) { const f = Plane.facing(panels[i], controls); g[i] = -(wind[0] * f[0] + wind[1] * f[1] + wind[2] * f[2]); for (let j = 0, k = 3 * i * n; j < n; j++, k += 3) A[i * n + j] = reach[k] * f[0] + reach[k + 1] * f[1] + reach[k + 2] * f[2]; }
      for (let c = 0; c < n; c++) {
        let best = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r * n + c]) > Math.abs(A[best * n + c])) best = r;
        if (best !== c) { for (let k = c; k < n; k++) { const t = A[c * n + k]; A[c * n + k] = A[best * n + k]; A[best * n + k] = t; } const t = g[c]; g[c] = g[best]; g[best] = t; }
        for (let r = c + 1; r < n; r++) { const f = A[r * n + c] / A[c * n + c]; if (!f) continue; for (let k = c + 1; k < n; k++) A[r * n + k] -= f * A[c * n + k]; g[r] -= f * g[c]; }
      }
      for (let r = n - 1; r >= 0; r--) { let s = g[r]; for (let k = r + 1; k < n; k++) s -= A[r * n + k] * g[k]; g[r] = s / A[r * n + r]; }
      this.strength = g; return this.forces();
    }
    /* Force on each bound piece = strength x (wind there) x (its length), as a cross product. */
    forces() {
      const { panels, mid, strength: g, wind, size: { area, span, chord, balance } } = this, n = panels.length, F = [0, 0, 0], M = [0, 0, 0]; this.load = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const v = [...wind], p = panels[i], l = [0, 1, 2].map((k) => p.right[k] - p.left[k]); for (let j = 0, k = 3 * i * n; j < n; j++, k += 3) { v[0] += g[j] * mid[k]; v[1] += g[j] * mid[k + 1]; v[2] += g[j] * mid[k + 2]; }
        const f = [v[1] * l[2] - v[2] * l[1], v[2] * l[0] - v[0] * l[2], v[0] * l[1] - v[1] * l[0]].map((c) => c * g[i]), r = p.middle.map((c, k) => c - balance[k]);
        for (let k = 0; k < 3; k++) F[k] += f[k]; M[0] += r[1] * f[2] - r[2] * f[1]; M[1] += r[2] * f[0] - r[0] * f[2]; M[2] += r[0] * f[1] - r[1] * f[0];
        this.load[i] = (2 * g[i]) / ((p.corners[3][0] - p.corners[0][0] + p.corners[2][0] - p.corners[1][0]) / 2); // pressure difference over wind pressure
      }
      const q = area / 2, lift = (F[2] * wind[0] - F[0] * wind[2]) / q, near = (F[0] * wind[0] + F[2] * wind[2]) / q;
      /* roll: right wing down; pitch: nose up; yaw: nose right. Roll and yaw are taken about the wind and the line square to it, not the tilted body. */
      return { lift, drag: this.wakeDrag() / q, nearDrag: near, side: F[1] / q, roll: -(M[0] * wind[0] + M[2] * wind[2]) / (q * span), pitch: M[1] / (q * chord), yaw: -(M[2] * wind[0] - M[0] * wind[2]) / (q * span) };
    }
    /* Induced drag read off far behind, where only the legs are left: the energy the wake carries away. */
    wakeDrag() {
      const strips = new Map(); this.panels.forEach((p, i) => { const key = p.which + '/' + p.j, s = strips.get(key) || { left: p.left, right: p.right, g: 0 }; s.g += this.strength[i]; strips.set(key, s); });
      const list = [...strips.values()]; let drag = 0; this.strips = list;
      for (const s of list) {
        const y = (s.left[1] + s.right[1]) / 2, z = (s.left[2] + s.right[2]) / 2; let v = 0, w = 0;
        for (const o of list) for (const [end, g] of [[o.left, -o.g], [o.right, o.g]]) { const Y = y - end[1], Z = z - end[2], q = Y * Y + Z * Z; if (q < 1e-12) continue; v -= (g * Z) / (2 * Math.PI * q); w += (g * Y) / (2 * Math.PI * q); }
        drag -= 0.5 * s.g * (w * (s.right[1] - s.left[1]) - v * (s.right[2] - s.left[2]));
      }
      return drag;
    }
    /* Velocity of the air anywhere, for drawing. */
    air(p, core = 0.12) {
      const out = [...this.wind]; for (const s of this.strips) { leg(out, p, s.left, -s.g, core); leg(out, p, s.right, s.g, core); }
      this.panels.forEach((q, i) => segment(out, p, q.left, q.right, this.strength[i], core)); return out;
    }
  };
  Plane.segment = segment; Plane.leg = leg;
})();
