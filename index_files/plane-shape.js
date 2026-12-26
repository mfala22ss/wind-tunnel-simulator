/* The aeroplane as triangles, built from the same surfaces the solver uses. Points are in metres in the aeroplane's own axes. */
(function () {
  const RADIANS = Math.PI / 180, ROUND = 20, KIND = { skin: 0, body: 1, dark: 2, skin2: 3 };
  const add = (a, b, f = 1) => a.map((v, i) => v + f * b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const smooth = (list, f) => { const i = Math.min(list.length - 2, Math.floor(f)), t = f - i, [a, b, c, d] = [list[Math.max(0, i - 1)], list[i], list[i + 1], list[Math.min(list.length - 1, i + 2)]]; return b.map((v, k) => v + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + t * (3 * (v - c[k]) + d[k] - a[k])))); };

  /* Collects vertices: position, normal, lift value, kind. */
  class Shape {
    constructor() { this.data = []; }
    put(p, n, value, kind) { this.data.push(...p, ...n, value, kind); }
    /* Skin over rows of points; every row is a closed loop with the same number of points. Ends are closed flat. */
    loft(rows, kind, value = () => 0) {
      const R = rows.length, N = rows[0].length, centres = rows.map((row) => row.reduce((s, p) => add(s, p, 1 / N), [0, 0, 0])); let out = 0;
      const normals = rows.map((row, r) => row.map((p, i) => { const n = unit(cross(add(rows[Math.min(R - 1, r + 1)][i], rows[Math.max(0, r - 1)][i], -1), add(row[(i + 1) % N], row[(i + N - 1) % N], -1))); out += dot(n, add(p, centres[r], -1)); return n; })), sign = out < 0 ? -1 : 1;
      const corner = (r, i) => this.put(rows[r][i], normals[r][i].map((v) => v * sign), value(r, i), kind), tri = (list) => (sign > 0 ? list : list.reverse()).forEach(([r, i]) => corner(r, i));
      for (let r = 0; r < R - 1; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; tri([[r, i], [r + 1, i], [r + 1, j]]); tri([[r, i], [r + 1, j], [r, j]]); }
      for (const [r, inner] of [[0, 1], [R - 1, R - 2]]) { const n = unit(add(centres[r], centres[inner], -1)); for (let i = 0; i < N; i++) { const a = rows[r][i], b = rows[r][(i + 1) % N], forward = dot(cross(add(a, centres[r], -1), add(b, centres[r], -1)), n) > 0; for (const p of forward ? [centres[r], a, b] : [centres[r], b, a]) this.put(p, n, value(r, i), kind); } }
    }
    /* A tube along a line, wide in x and thin across: struts, legs, blades. */
    tube(a, b, wide, thin, kind) { const along = unit(add(b, a, -1)), x = unit(add([1, 0, 0], along, -along[0])), y = cross(along, x); this.loft([a, add(a, add(b, a, -1), 0.5), b].map((c) => Array.from({ length: 12 }, (_, i) => { const t = (i * Math.PI) / 6; return add(add(c, x, wide * Math.cos(t)), y, thin * Math.sin(t)); })), kind); }
    wheel([x, y, z], radius, half) { this.loft([[-1, 0.7], [-0.75, 0.94], [0, 1], [0.75, 0.94], [1, 0.7]].map(([s, r]) => Array.from({ length: 20 }, (_, i) => [x + radius * r * Math.cos((i * Math.PI) / 10), y + s * half, z + radius * r * Math.sin((i * Math.PI) / 10)])), KIND.dark); }
  }

  /* One wing section: a loop from the tail edge over the top to the nose and back underneath, in fractions of the chord. */
  const thickness = (x, t) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  function section(s, from, to, turned, hinge) {
    const n = 14, xs = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * (1 - Math.cos((i * Math.PI) / n))) / 2), line = (x) => 4 * s.camber * x * (1 - x) - Math.tan(s.twist * RADIANS) * x;
    const loop = [...[...xs].reverse().map((x) => [x, line(x) + thickness(x, s.thick)]), ...xs.map((x) => [x, line(x) - thickness(x, s.thick)])]; if (!turned) return loop;
    const c = Math.cos(turned), k = Math.sin(turned), h = line(hinge); return loop.map(([x, z]) => [hinge + (x - hinge) * c + (z - h) * k, h + (z - h) * c - (x - hinge) * k]);
  }
  function surface(shape, s, controls, loadAt) {
    const hinge = 1 - 1 / s.chordwise, turned = Plane.deflection({ moving: s.moving, side: s.side }, controls), GAP = 0.006;
    const part = (a, b, from, to, turn) => {
      const steps = Math.max(1, Math.round((b - a) * 14)), cuts = Array.from({ length: steps + 1 }, (_, i) => a + ((b - a) * i) / steps), loop = section(s, from, to, turn, hinge);
      shape.loft(cuts.map((f) => { const [x, y, z, chord] = s.root.map((v, i) => v + f * (s.tip[i] - v)); return loop.map(([u, h]) => (s.upright ? [x + u * chord, y - h * chord, z] : [x + u * chord, y, z + h * chord])); }), KIND.skin, (r, i) => loadAt(cuts[r], loop[i][0]));
    };
    if (s.from > 0) part(0, s.from, 0, 1, 0); if (s.to < 1) part(s.to, 1, 0, 1, 0);
    part(s.from, s.to, 0, hinge, 0); part(s.from + GAP, s.to - GAP, hinge + 0.012, 1, turned);
  }
  function body(shape) {
    const rows = [], b = Plane.BODY, steps = 72; for (let k = 0; k <= steps; k++) { const [x, wide, middle, high] = smooth(b, ((b.length - 1) * k) / steps); rows.push(Array.from({ length: 2 * ROUND }, (_, i) => { const t = (i * Math.PI) / ROUND, c = Math.cos(t), s = Math.sin(t), square = (v) => Math.sign(v) * Math.abs(v) ** 0.8; return [x, Math.max(0.004, wide) * square(c), middle + Math.max(0.004, high) * square(s)]; })); }
    shape.loft(rows, KIND.body);
    if (Plane.LOOK) { fittings(shape, Plane.LOOK); return; }
    for (const y of [-1, 1]) { shape.tube([0.55, 0.5 * y, -0.38], [0.78, 2.7 * y, 0.83], 0.075, 0.025, KIND.skin); shape.tube([0.95, 0.35 * y, -0.42], [1.1, 1.12 * y, -1.1], 0.09, 0.03, KIND.skin); shape.wheel([1.1, 1.22 * y, -1.12], 0.23, 0.08); }
    shape.tube([-1.72, 0, -0.35], [-1.85, 0, -1.12], 0.04, 0.04, KIND.skin); shape.wheel([-1.85, 0, -1.16], 0.19, 0.07);
  }
  /* Engines, propellers, struts and wheels of a real type, from Plane.design. */
  const ring = ([x, y, z], half, tall = half) => Array.from({ length: 24 }, (_, i) => [x, y + half * Math.cos((i * Math.PI) / 12), z + tall * Math.sin((i * Math.PI) / 12)]);
  function fittings(shape, { pods, props, struts, legs, wheels, wide }) {
    for (const { from: [x, y, z], long, half, open, hang } of pods) {
      const outline = open ? [[0, 0.86], [0.03, 0.96], [0.14, 1], [0.45, 0.97], [0.75, 0.78], [1, 0.52]] : [[0, 0.34], [0.05, 0.62], [0.18, 0.96], [0.4, 1], [0.7, 0.72], [1, 0.1]]; shape.loft(outline.map(([f, r]) => ring([x + f * long, y, z], half * r)), KIND.skin2);
      if (open) for (const [f, r, d] of [[-0.004, 0.76, 1], [1.004, 0.42, 1]]) shape.loft([ring([x + f * long, y, z], half * r), ring([x + (f + 0.002 * d) * long, y, z], half * r)], KIND.dark); if (hang) shape.tube([x + 0.5 * long, y, z], hang, 0.42 * half, 0.1 * half, KIND.skin2);
    }
    for (const [x, y, z, blade] of props) { shape.loft([[-0.2, 0.02], [-0.12, 0.09], [0.02, 0.13]].map(([f, r]) => ring([x + f * blade, y, z], r * blade)), KIND.skin2); }
    for (const [a, b] of struts) shape.tube(a, b, wide, 0.4 * wide, KIND.skin2); for (const [a, b] of legs) shape.tube(a, b, 1.2 * wide, 0.5 * wide, KIND.skin2); for (const [x, y, z, r, half] of wheels) shape.wheel([x, y, z], r, half);
  }
  /* loads: pressure difference on each panel, looked up at a place on a surface and blended along the span. */
  function reader(lattice, which, s) {
    const rows = []; lattice.panels.forEach((p, i) => { if (p.which === which) (rows[p.j] ||= [])[p.i] = lattice.load[i]; });
    const length = s.tip[1] - s.root[1] || s.tip[2] - s.root[2], base = s.tip[1] - s.root[1] ? 1 : 2, mids = []; lattice.panels.forEach((p) => { if (p.which === which && p.i === 0) mids[p.j] = (p.control[base] - s.root[base]) / length; });
    return (f, x) => { const n = s.chordwise, c = Math.max(0, Math.min(n - 1, x * n - 0.5)), i = Math.min(n - 2, Math.floor(c)), u = c - i; let j = 0; while (j < mids.length - 2 && mids[j + 1] < f) j++; const v = Math.max(0, Math.min(1, (f - mids[j]) / (mids[j + 1] - mids[j]))), at = (row) => row[i] * (1 - u) + row[i + 1] * u; return at(rows[j]) * (1 - v) + at(rows[j + 1]) * v; };
  }
  /* Everything that turns: propeller blades, and the fan inside the mouth of each jet. turn is in radians; the two sides of a wing turn the same way, as on most types. */
  Plane.bladeShape = (turn) => {
    const shape = new Shape(), look = Plane.LOOK, blades = (x, y, z, long, count, thick, kind) => { for (let i = 0; i < count; i++) { const t = turn + (i * 2 * Math.PI) / count; shape.tube([x, y, z], [x, y + long * Math.cos(t), z + long * Math.sin(t)], 0.02, thick * long, kind); } };
    if (!look) blades(-2.36, 0, 0, 0.92, 2, 0.076, KIND.dark); else { for (const [x, y, z, blade] of look.props) blades(x, y, z, blade, 3, 0.07, KIND.dark); for (const { from: [x, y, z], half, open } of look.pods) if (open) blades(x - 0.02 * half, y, z, 0.74 * half, 7, 0.09, KIND.skin2); }
    return new Float32Array(shape.data);
  };
  Plane.bodyShape = () => { const shape = new Shape(); body(shape); return new Float32Array(shape.data); };
  Plane.wingShape = (lattice, controls) => { const shape = new Shape(); Plane.surfaces.forEach((s, i) => surface(shape, s, controls, reader(lattice, i, s))); return new Float32Array(shape.data); };
  /* Outlines of the solver's panels, lifted slightly off the skin, as pairs of points. */
  Plane.latticeLines = (panels) => { const out = []; for (const p of panels) { const up = p.upright ? [0, -0.09, 0] : [0, 0, 0.13], down = up.map((v) => -v); for (const side of [up, down]) p.corners.forEach((c, i) => out.push(...add(c, side), ...add(p.corners[(i + 1) % 4], side))); } return new Float32Array(out); };
})();
