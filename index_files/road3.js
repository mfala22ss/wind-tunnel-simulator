/* Puts a vehicle in the three-dimensional air: the grid that fits it, the solid parts, the turning wheels, and its forces. */
Tunnel.part(function (Tunnel) {
  const AIR = 1.48e-5, DENSITY = 1.225; /* friction of air, m2/s, and its weight, kg/m3, at sea level and 15 C */
  Tunnel.AIR_DENSITY = DENSITY;
  /* Boxes of one size from a to b, then each a little larger than the last, out to the ends. */
  function spread(from, a, b, to, h, grow, growAfter = grow) {
    const n = Math.max(1, Math.round((b - a) / h)), out = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), run = (span, g) => { const list = []; let x = 0, w = h; while (x + 0.5 * w * g < span) { w *= g; x += w; list.push(x); } const fit = list.length ? span / list.at(-1) : 1; return list.map((v) => v * fit); };
    return [...run(a - from, grow).reverse().map((v) => a - v), ...out, ...run(to - b, growAfter).map((v) => b + v)];
  }
  /* Up from the road: thin boxes through the gap under the vehicle, growing to the usual size beside it. */
  function grounded([thin, gap], h, top, high) { const out = [0]; let w = (h * thin); while (out.at(-1) < top) { if (out.at(-1) > gap) w = Math.min(h, w * 1.18); out.push(out.at(-1) + w); } return [...out, ...spread(0, 0, out.at(-1), high, w, 1.24).slice(-spread(0, 0, out.at(-1), high, w, 1.24).filter((v) => v > out.at(-1) + 1e-9).length)]; }
  /* h: box size at the skin. gap: how thin the lowest boxes are and how high they go. wake: how far behind the vehicle the small boxes go on. room: front, back, side, top. */
  const SQUARE = ['lorry', 'convoy']; /* air sticks to these; it slides along the rounded ones, which need shorter steps */
  const LAYOUT = { car: { h: 0.09, gap: [0.5, 0.2], wake: 1.6, room: [-7, 14, 4.6, 4.4] }, racer: { h: 0.08, gap: [0.35, 0.12], wake: 1.0, room: [-7, 13, 4.2, 3.8] }, lorry: { h: 0.2, gap: [0.8, 0.5], wake: 3.5, room: [-14, 27, 9.5, 9.5] }, convoy: { h: 0.14, gap: [0.6, 0.25], wake: 2, room: [-13, 23, 6.6, 6.6] } };
  Tunnel.roadGrid = function (name, detail = 1) {
    const it = Tunnel.SOLIDS[name], { h: size, gap, wake, room: [front, back, side, high] } = it.layout || LAYOUT[name], h = size / detail, [low, top] = it.box(name === 'convoy' ? 4 : it.start), half = h * Math.ceil((top[1] + 0.12) / h);
    const y = spread(-side, -half, half, side, h, 1.24), z = grounded(gap, h, top[2] + 0.1, high), x = spread(front, low[0] - 0.35, top[0] + wake, back, h, 1.2, 1.07); return { x, y, z, h };
  };
  Tunnel.RoadAir = class {
    constructor(name, setting, speed, thick = 1, detail = 1) {
      const { x, y, z, h } = Tunnel.roadGrid(name, detail), { model, sticks: held } = Tunnel.SOLIDS[name], sticks = model ? !!held : SQUARE.includes(name); this.name = name; this.air = new Tunnel.Air3({ x, y, z, dt: (sticks ? 0.42 : 0.33) * h, small: true, slide: !sticks, viscosity: this.friction(speed, thick) }); this.shape(setting);
      const { air } = this; air.project(); air.p.fill(0); let seed = 7; const v = air.vel[1]; /* a little unevenness, as in any real wind, so the wake can start to swing */ for (let c = 0; c < air.size; c++) { seed = (seed * 16807) % 2147483647; v[c] += 0.02 * (seed / 2147483647 - 0.5); } air.project(); air.p.fill(0);
    }
    friction(speed, thick) { return (AIR * thick) / (speed / 3.6); }
    set(speed, thick) { this.air.viscosity = this.friction(speed, thick); }
    shape(setting) {
      const { name, air } = this, { all, wheelAt } = Tunnel.solidOf(name, setting), it = Tunnel.SOLIDS[name], [low, high] = it.box(setting), out = 0.4; this.setting = setting;
      const inside = (x, y, z) => x > low[0] - out && x < high[0] + out && Math.abs(y) < high[1] + out && z < high[2] + out;
      this.shade = null; air.setSolid(all, (d, x, y, z) => { if (d === 1) return 0; const w = wheelAt(x, y, z); return w ? (d ? (x - w.x) / w.r : (w.r - z) / w.r) : 0; }, inside, it.owner?.(setting));
      /* frontal area, counted on a fine sieve */ const S = 0.02; let area = 0; for (let y = S / 2; y < high[1] + 0.02; y += S) for (let z = S / 2; z < high[2] + 0.02; z += S) { let hit = false; for (let x = low[0] - 0.05; x < high[0] + 0.05 && !hit; ) { const f = all(x, y, z); hit = f < 0; x += Math.max(0.03, Math.min(0.2, 0.5 * f)); } if (hit) area += 2 * S * S; } this.area = area;
    }
    /* Newtons at the given speed in km/h. For two vans, the drag of each. */
    forces(speed) { const push = DENSITY * (speed / 3.6) ** 2, [x, , z] = this.air.force; return { drag: x * push, lift: z * push }; }
  };

  /* Distance to the skin on an even grid of about this step, for keeping arrows out of the body. */
  Tunnel.distanceField = function (solid, low, high, step) {
    const size = low.map((v, d) => Math.max(2, Math.ceil((high[d] - v) / (Array.isArray(step) ? step[d] : step)) + 1)), data = new Float32Array(size[0] * size[1] * size[2]), at = (d, i) => low[d] + ((high[d] - low[d]) * i) / (size[d] - 1); let o = 0;
    for (let k = 0; k < size[2]; k++) for (let j = 0; j < size[1]; j++) for (let i = 0; i < size[0]; i++) data[o++] = solid(at(0, i), at(1, j), at(2, k)); return { low, high, size, data };
  };
  /* How dark the road is under and beside the vehicle: 1 below it, fading within half a metre. */
  Tunnel.shadeUnder = function (all, [low, high]) {
    const M = 0.7, wide = 160, deep = 64, left = low[0] - M, far = high[0] + M, side = high[1] + M, data = new Uint8Array(wide * deep), heights = [0.06, 0.2, 0.4, 0.7];
    for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) { const x = left + ((i + 0.5) * (far - left)) / wide, y = -side + ((j + 0.5) * 2 * side) / deep; let dark = 0; for (const z of heights) { const f = Math.max(0, all(x, y, z)); dark = Math.max(dark, Math.exp(-((f / 0.24) ** 2) - z * 0.55)); } const edge = Math.min(1, i / 8, (wide - 1 - i) / 8, j / 6, (deep - 1 - j) / 6); data[j * wide + i] = 255 * dark * edge; }
    return { data, wide, deep, left, far, side };
  };
});
