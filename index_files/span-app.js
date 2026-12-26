/* The wing, cylinder, flapping and basic-flow tabs in three dimensions. These flows are solved in two, for a body endlessly wide, so every slice across the width is the same; this shows that width. */
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), AROUND = -0.5, ABOVE = 0.24, OFF = 15.5, NEAREST = 7, FARTHEST = 0.72, ARROWS = 6500, SLICES = [-1, -0.5, 0, 0.5, 1], HALF_WIDE = 0.2; /* half the width that is shown, as a share of the distance to the eye */
  const CLOUDS = { pressure: { what: 0, thick: 1.1, calm: 0.03 }, vorticity: { what: 1, thick: 3.6, calm: 0.012 }, friction: { what: 2, thick: 2.2, calm: 0.03 } };
  const { HALF, CENTRE: C } = Tunnel.EXACT, TURN = Math.PI / 2, box = (x0, x1, y, z0, z1) => [[x0, -y, z0], [x1, y, z1]], past = (inner, middle) => [inner, middle, box(-15, 30, 17, -12, 12)], between = [box(C - 7, C + 8, 4, -HALF + 0.03, HALF - 0.03), box(C - 11, C + 12, 9, -HALF + 0.03, HALF - 0.03), box(C - 22, C + 24, 18, -HALF + 0.03, HALF - 0.03)];
  /* Where the arrows live: three boxes, one inside the other. entry: 0 the air comes in at the front, 1 it comes down from above and leaves at both sides, 2 it goes round and round. */
  const PLACES = {
    wing: { zones: past(box(-4.6, 10, 4.5, -1.8, 1.9), box(-7.5, 16, 9, -4.6, 4.8)) }, cylinder: { zones: past(box(-2.6, 10, 4, -1.7, 1.7), box(-6.5, 15, 9, -4.4, 4.4)) }, flapping: { zones: past(box(-3.2, 10, 4, -2.2, 2.2), box(-6.5, 15, 9, -4.6, 4.6)) },
    shear: { zones: between, walls: [-HALF, HALF], above: 0.12, faint: 1 }, channel: { zones: between, walls: [-HALF, HALF], above: 0.12, faint: 1 }, stagnation: { zones: [box(C - 6, C + 6, 4, -HALF + 0.03, 3.4), box(C - 10, C + 10, 9, -HALF + 0.03, 6), box(C - 15, C + 15, 17, -HALF + 0.03, 9.5)], walls: [-HALF], entry: 1, faint: 1 },
    vortex: { zones: [box(C - 3, C + 3, 4, -3, 3), box(C - 6, C + 6, 9, -6, 6), box(C - 17, C + 17, 17, -13, 13)], entry: 2, faint: 1, whirl: [C, 0, 1] }, vortices: { zones: [box(C - 5 * TURN, C + 5 * TURN, 4, -3 * TURN, 3 * TURN), box(C - 7 * TURN, C + 7 * TURN, 9, -5 * TURN, 5 * TURN), box(C - 9 * TURN, C + 9 * TURN, 17, -5 * TURN, 5 * TURN)], entry: 2, faint: 1 },
  };
  Tunnel.SpanApp = class {
    constructor(canvas, controls) {
      this.view = new Tunnel.SpanView(canvas); this.controls = controls; const { gl, air } = this.view; this.haze = new Tunnel.Haze(this.view, air); this.ribbons = new Tunnel.Ribbons(gl, Math.round(ARROWS * Math.max(0.4, Math.min(1, innerWidth / 1300))), air); this.eye = { target: [0, 0, 0] };
      /* Smoke is let out by the same code as in the flat drawing; here its puffs are only collected, and drawn on several slices. */
      const { view } = this, bounds = (this.span = { left: -9, right: 10, bottom: -9.6, top: 9.6 }); this.smoker = new Tunnel.Tracers({ width: 1, height: 1, toAir: (x, y) => [x ? bounds.right : bounds.left, y ? bounds.bottom : bounds.top], drawArrows(list, n) { for (let i = 0; i < n; i++) { const o = 5 * i, x = list[o], z = list[o + 1]; view.add(x, 0, z, x + list[o + 2], 0, z + list[o + 3], 0.03, 0.3, 0.34, 0.8 * Math.min(1, (bounds.right - x) / 2, (x - bounds.left) / 0.6 + 0.2)); } } });
    }
    enter(name, scene) {
      const place = PLACES[name]; Object.assign(this, { name, scene, place, mesh: null, travelled: 0 }); this.view.air.whirl = place.whirl || [0, 0, 0]; const [low, high] = [0, 1].map((k) => place.zones.map((z) => z[k])); this.ribbons.fill({ low, high, reach: 1.05, life: [90, 200], ground: place.walls ? -HALF + 0.02 : -1e6, entry: place.entry || 0 }); this.fresh = true;
      this.smoker.clear(); this.smoker.locator = null; this.smoker.limits = scene.limits || null; Object.assign(this.smoker, { smokeAt: scene.smokeAt, smokeFrom: scene.smokeFrom, smokeDown: scene.smokeDown }); this.span.top = scene.limits?.top ?? 9.6; this.home(true);
    }
    home(now) { const { home = { x: 1.745, y: 0, zoom: 1 } } = this.scene, phone = innerWidth < 760, h = (phone && home.phone) || home; this.zoomed = 1; this.going = { around: AROUND, above: this.place.above ?? ABOVE, off: (OFF / (home.zoom || 1)) * (phone ? 0.8 : 1), target: [home.x + (phone ? -0.6 : 0.2), 0, phone ? h.y : -0.5] }; if (now || still.matches) { Object.assign(this.eye, this.going, { target: [...this.going.target] }); this.going = null; } }
    look() { this.home(); }
    orbit(dx, dy) { this.going = null; this.eye.around -= dx * 0.006; this.eye.above = Math.max(this.place.walls ? 0.02 : -1.5, Math.min(1.5, this.eye.above + dy * 0.006)); }
    zoom(factor) { this.zoomed = Math.max(FARTHEST, Math.min(NEAREST, this.zoomed * factor)); }
    /* a, b: two steps of the solver; f: how far between them; flow: how long the wind has blown since the last picture. */
    frame({ seconds, flow, a, b, f, mesh, U, V, values }) {
      const { view, eye, controls: { layers, colour }, scene, place, ribbons } = this, { air } = view; this.travelled += flow; this.camera(seconds); if (this.mesh !== mesh) { this.mesh = mesh; air.useMesh(mesh.triangles, a); }
      const half = Math.round(HALF_WIDE * eye.far * 20) / 20, [left, bottom, right, top] = air.box, wide = 1.35 * eye.far; air.low = [left, -half, bottom]; air.high = [right, half, top]; air.show(a, b, f); view.look(eye);
      const { walls } = place, middle = (z) => [eye.target[0], 0, z], shapes = walls ? [] : scene.shapes(values), pull = [-0.8 * scene.pressure, 0.5 * scene.pressure], cloud = colour && colour !== 'speed' ? colour : null;
      if (walls) view.drawWall(middle(walls[0]), wide, 0, 1); view.shapes(shapes, half); view.drawBody(layers.pressure ? pull : null, false); this.marks(values, half);
      this.haze.blow(flow, 0.8, place.entry === 2 ? 0.5 : 1.3, place.entry || walls ? 0 : 0.75);
      if (cloud) this.haze.draw(() => { if (walls) view.drawWall(middle(walls[0]), wide, 0, 1); view.drawBody(null, true); }, { ...CLOUDS[cloud], scale: Tunnel.SCALES[cloud], strength: scene[cloud] || 1, colours: view.textures[cloud], ...(scene.full && { thick: 0.22 }) });
      if (layers.mesh) view.drawMesh(middle(0), 0.75 * eye.far); if (layers.velocity || layers.smoke) this.smoker.use(mesh.locator, U, V); if (layers.velocity) this.pins();
      if (layers.smoke) { this.smoker.driftSmoke(flow); view.drawStreaks(1.5, false, SLICES.map((v) => v * half)); } else this.smoker.smoke.length = 0;
      if (layers.arrows) { ribbons.drift(flow); ribbons.draw(view, { wide: 0.0155, off: eye.far, faint: place.faint ?? 0.4, share: cloud ? 0.5 : 1, scale: cloud ? null : Tunnel.SCALES.speed, colours: view.textures.speed }); }
      if (walls?.[1]) view.drawWall(middle(walls[1]), wide, this.name === 'shear' ? (this.wallAt = (this.wallAt || 0) + flow * values.value) : 0, 0.16);
    }
    camera(seconds) {
      const { eye, going, view: { canvas } } = this; if (going) { const k = 1 - Math.exp(-6 * seconds); let gap = 0; for (const n of ['around', 'above', 'off']) { eye[n] += k * (going[n] - eye[n]); gap += Math.abs(going[n] - eye[n]); } if (gap < 1e-3) this.going = null; }
      eye.far = Math.max(eye.off, (1.42 * eye.off * canvas.clientHeight) / Math.max(1, canvas.clientWidth)) / this.zoomed;
    }
    /* A line along the cylinder shows it turning. */
    marks(values, half) { for (const [, tip] of this.scene.marks?.(values) || []) { const k = 0.506 / Math.hypot(...tip); for (const [x, z] of [tip, tip.map((v) => -v)]) this.view.add(k * x, -half, k * z, k * x, half, k * z, 0.05, 0.1, 0.12, 0.9); } this.view.drawStreaks(1.6, false); }
    /* Arrows at fixed points of the middle slice. */
    pins() { const { eye, smoker } = this, gap = eye.far * 0.03, [X, , Z] = eye.target, p = { e: 0 }; for (let i = -22; i <= 22; i++) for (let j = -14; j <= 14; j++) { p.x = X + 0.9 * i * gap; p.y = Z + 0.62 * j * gap; p.e = smoker.locator.near(p.x, p.y); if (!smoker.speed(p)) continue; const s = Math.hypot(p.u, p.v); if (s < 0.03) continue; const k = (0.72 * gap * Math.min(1.5, s)) / s; this.view.add(p.x, 0, p.y, p.x + k * p.u, 0, p.y + k * p.v, 0.05, 0.09, 0.1, 0.85); } this.view.drawStreaks(2, true); }
    peek() { return { eye: { ...this.eye }, travelled: this.travelled, zoomed: this.zoomed, darts: this.ribbons.count }; }
  };
})();
