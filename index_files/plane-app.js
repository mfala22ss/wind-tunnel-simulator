/* The aeroplane tab: solves the lattice when a control moves, traces the air, and shows the forces. */
(function () {
  const $ = (id) => document.getElementById(id), KEYS = ['angle', 'ailerons', 'elevator', 'rudder', 'thrust'], ADVANCE = 0.7 /* how far a propeller moves on in one turn, in its own widths: usual in cruise */, STEPS = [0.12, 0.16, 0.07], RADIANS = Math.PI / 180;
  const LINES = 150, POINTS = 150, DT = 0.11, START = -4.6, SWIRLS = 15, SWIRL_POINTS = 130, DARTS = 9, REACH = 0.3, BUDGET = 5; /* milliseconds of tracing per frame */
  const WIDE = 300, WIDE_POINTS = 104, WIDE_DT = 0.4, WIDEST = 27, FINER = 1.4, CHART_RATE = 36, GUST_CLOCK = 1.2 /* how fast the gusts go by, for each second on screen */, STEADY = 0.1; /* long lines that fill the view, the farthest the eye goes, panels at high resolution, chart points per second, share of a full turn still called steady */
  const PACE = 2.2; /* metres of air per second on screen: the wind is slowed about 23 times so the eye can follow it */
  const VIEWS = { Angle: [-0.62, 0.36, 17], Side: [0, 0.03, 18], Front: [-Math.PI / 2 + 0.001, 0.05, 23], Top: [0, 1.5, 25] }, G = 9.81;
  const AIR = 1.48e-5; /* friction of air, m2/s */
  /* Three boxes of air around the aeroplane, one inside the other; the widest reaches past the edges of the picture. */
  const ARROWS = 9000, ZONES = { low: [[-3.6, -7.2, -1.5], [-9, -12, -5], [-24, -25, -17]], high: [[11, 7.2, 3.2], [18, 12, 6.5], [27, 25, 17]], reach: 1.5, life: [150, 400] };
  const TEAL = [0, 0.4, 0.41], RED = [0.78, 0.05, 0.05], BLUE = [0, 0.25, 0.8];
  /* The body only pushes the drawn air aside: sources along its length, as strong as its section grows (slender body rule). It adds no lift. */
  const PIECES = 42; let SOURCES = [];
  const sources = () => { const from = Plane.BODY[0][0], long = Plane.BODY.at(-1)[0] - from, h = long / (2 * PIECES), area = (x) => { const b = Plane.bodyAt(x); return b ? Math.PI * b[1] * b[3] : 0; }; return Array.from({ length: PIECES }, (_, i) => { const at = from + ((i + 0.5) * long) / PIECES; return [at, (area(at + h) - area(at - h)) / (4 * Math.PI), Plane.bodyAt(at)[2]]; }); };
  const pushed = (v, p) => { for (const [x, s, z] of SOURCES) { const dx = p[0] - x, dz = p[2] - z, q = dx * dx + p[1] * p[1] + dz * dz + 0.02, k = s / (q * Math.sqrt(q)); v[0] += k * dx; v[1] += k * p[1]; v[2] += k * dz; } return v; };

  Tunnel.PlaneApp = class {
    constructor(canvas, controls, chart, equation) {
      this.equation = equation; this.controls = controls; this.chart = chart; this.owed = 0; this.facing = 'Angle'; this.view = new Tunnel.PlaneView(canvas); this.air = new Tunnel.VortexAir(this.view.gl, SOURCES); this.hull = new Tunnel.Hull(this.view.gl); this.turned = 0; this.ribbons = new Tunnel.Ribbons(this.view.gl, Math.round(ARROWS * Math.max(0.4, Math.min(1, innerWidth / 1300))), this.air, this.hull); this.ribbons.fill(ZONES);
      this.travelled = 0; this.solves = 0; this.eye = { around: VIEWS.Angle[0], above: VIEWS.Angle[1], off: VIEWS.Angle[2], far: 1, target: [1.6, 0, 0.3] }; this.build();
    }
    /* Everything that depends on which aeroplane it is. */
    build() {
      const { BODY, SPAN } = Plane, front = Math.min(START, BODY[0][0] - 1.5), wing = Plane.surfaces.find((s) => s.name === 'wing' && s.side > 0), rim = SPAN / 2 + 1.1, own = !Plane.model;
      SOURCES = sources(); this.air.sources = SOURCES; this.spot = own ? [0.9, 2.6, 1.35] : wing.root.map((v, i) => v + 0.47 * (wing.tip[i] - v)).slice(0, 3).map((v, i) => v + [0.6 * wing.root[3], 0, 0.45][i]); this.eye.target = own ? [1.6, 0, 0.3] : [(BODY[0][0] + BODY.at(-1)[0]) / 2, 0, 0.3]; this.tip = SPAN / 2 - 0.1; this.view.shape('body', Plane.bodyShape()); this.hull.take(this.solidMap()); this.view.shape('blades', Plane.bladeShape(this.turned));
      const seeds = Array.from({ length: LINES }, (_, i) => { const a = (i + 0.5) / LINES, b = (i * 0.618034) % 1; return i % 3 ? [front, -rim + 2 * rim * a, 0.75 + 1.5 * (b - 0.5) ** 3 * 8] : [front, -rim + 2 * rim * a, -1.6 + 4.6 * b]; }), line = (seed, points, swirl, dt = swirl ? 0.16 : DT) => ({ seed, points, swirl, goal: new Float32Array(3 * points), now: null, phase: Math.random(), dt });
      this.lines = seeds.map((s) => line(s, POINTS, 0)); for (const side of [-1, 1]) for (let i = 0; i < SWIRLS; i++) { const t = i * 2.399963, r = 0.05 + 0.45 * Math.sqrt((i + 0.5) / SWIRLS); this.lines.push(line([wing.tip[0] + wing.tip[3] + 0.12, side * (SPAN / 2 - 0.05) + r * Math.cos(t), wing.tip[2] - 0.01 + r * Math.sin(t)], SWIRL_POINTS, side)); }
      /* The rest of the air, so that no part of the view is bare. Spread by a rule that never clumps, leaving out the block already filled. */
      for (let i = 0, made = 0; made < WIDE; i++) { const y = -19 + 38 * ((i * 0.7548777) % 1), z = -15 + 30 * ((i * 0.5698403) % 1); if (Math.abs(y) < 6.6 && z > -1.6 && z < 3) continue; made++; this.lines.push({ ...line([-20, y, z], WIDE_POINTS, 0, WIDE_DT), wide: true }); }
      const turn = (i) => (i * 0.618034) % 1; this.lines.forEach((l, i) => (l.turn = turn(i))); this.order = this.lines.map((_, i) => i).sort((a, b) => turn(a) - turn(b)); const finer = !!this.finer; this.finer = null; this.refine(finer);
    }
    /* How far every place around the aeroplane is from its skin. */
    solidMap() { const all = [...Plane.surfaces.flatMap((s) => [s.root, s.tip].flatMap(([x, y, z, c]) => [[x, y, z], [x + c, y, z]])), ...Plane.BODY.flatMap(([x, w, z, h]) => [[x, -w, z - h], [x, w, z + h]])], M = 0.4, edge = (f, m) => [0, 1, 2].map((d) => f(...all.map((p) => p[d])) + m); return Tunnel.distanceField((...p) => Plane.distance(p), edge(Math.min, -M), edge(Math.max, M), STEPS); }
    /* Another aeroplane: a row of the catalogue, or null for the page's own. */
    fit(row) { Plane.design(row); this.build(); if (this.at) this.trace(Infinity); for (const l of this.lines) l.now = Float32Array.from(l.goal); this.chart.clear(); this.controls.viewing((this.facing = 'Angle')); this.look(); }
    /* High resolution: more panels across the span, where the lift changes fastest. */
    refine(on) {
      if (this.finer === on) return; this.finer = on; const k = on ? FINER : 1, panels = Plane.panels(Plane.surfaces.map((s) => ({ ...s, spanwise: Math.round(s.spanwise * k) })));
      this.lattice = new Plane.Lattice(panels); this.mesh = Plane.latticeLines(panels); if (this.at) this.solve();
    }
    enter() { this.controls.viewing(this.facing); this.at = { ...this.controls.values }; this.zoomed = 1; this.solve(); this.trace(Infinity); for (const l of this.lines) l.now = Float32Array.from(l.goal); }
    look(name = 'Angle') { const [around, above, off] = VIEWS[name]; this.controls.viewing((this.facing = name)); this.going = { around, above, off }; this.zoomed = 1; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(this.eye, this.going); this.going = null; } }
    orbit(dx, dy) { this.controls.viewing((this.facing = null)); this.going = null; this.eye.around -= dx * 0.006; this.eye.above = Math.max(-1.5, Math.min(1.5, this.eye.above + dy * 0.006)); }
    zoom(factor) { this.zoomed = Math.min(6, this.zoomed * factor); }
    solve() { this.forces = this.lattice.solve(this.at); this.solves++; this.jets = Plane.jets(this.forces.drag, this.at.thrust); this.air.jets = this.jets; this.hull.tip = [Math.cos(this.at.angle * RADIANS), Math.sin(this.at.angle * RADIANS)]; this.air.take(this.lattice, this.at.angle * RADIANS); this.view.shape('wings', Plane.wingShape(this.lattice, this.at)); this.left = [...this.order]; this.show(); this.learn(); }
    /* Speed of the air at a place in the aeroplane's own axes. */
    speed(p) { return Plane.blow(this.calm(p), p, this.jets); }
    /* The same without the engines. */
    calm(p) { return pushed(this.lattice.air(p, 0.14), p); }
    /* The terms of the equation, each worked out separately from the speeds around one spot behind the wing. The engines' stream is left out here, because Bernoulli's law does not hold across a propeller. The flow is steady, so nothing changes at a fixed spot; pressure comes from Bernoulli's law. */
    learn() {
      const { spot } = this, H = 0.02, at = (p) => this.calm(p), v = at(spot), carried = [0, 0, 0], pressure = [0, 0, 0], friction = [0, 0, 0], nu = (AIR * Tunnel.sky.times.thin) / (Plane.SPEED * Plane.SCALE), half = (q) => (q[0] ** 2 + q[1] ** 2 + q[2] ** 2) / 2;
      for (let d = 0; d < 3; d++) { const a = at(spot.map((q, i) => q + (i === d ? H : 0))), b = at(spot.map((q, i) => q - (i === d ? H : 0))); pressure[d] = (half(a) - half(b)) / (2 * H); for (let i = 0; i < 3; i++) { carried[i] += (v[d] * (a[i] - b[i])) / (2 * H); friction[i] += (nu * (a[i] - 2 * v[i] + b[i])) / (H * H); } }
      this.equation.take(Tunnel.balance({ change: [0, 0, 0], carried, pressure, friction, speed: v }), 1, Plane.SPEED ** 2);
    }
    /* Retraces lines until the time is up; the rest wait for the next frame. */
    trace(budget) {
      const end = performance.now() + budget, speed = (p) => this.speed(p);
      while (this.left.length && performance.now() < end) {
        const line = this.lines[this.left.shift()], { goal, seed, points, dt } = line, tilt = Math.tan(this.at.angle * RADIANS), p = line.swirl ? [...seed] : [seed[0], seed[1], seed[2] + seed[0] * tilt];
        for (let i = 0; i < points; i++) { goal.set(p, 3 * i); const v = speed(p), m = speed([p[0] + 0.5 * dt * v[0], p[1] + 0.5 * dt * v[1], p[2] + 0.5 * dt * v[2]]); for (let k = 0; k < 3; k++) p[k] += dt * m[k]; this.hull.keep(p); }
      }
    }
    frame(seconds, { air, on }) {
      const { eye, view, controls: { layers, values }, at } = this; let moved = false;
      for (const key of KEYS) { const gap = values[key] - at[key]; if (gap) { at[key] = Math.abs(gap) < 0.05 ? values[key] : at[key] + gap * (1 - Math.exp(-9 * seconds)); moved = true; } this.controls.paint(key, at[key]); }
      if (moved) this.solve(); this.trace(BUDGET); this.blown = (this.blown || 0) + air * GUST_CLOCK; this.gusts = (this.gusts || 0) + (Tunnel.sky.gusts - (this.gusts || 0)) * (1 - Math.exp(-3 * seconds)); if (Math.abs(this.gusts - Tunnel.sky.gusts) < 1e-3) this.gusts = Tunnel.sky.gusts; this.wind = 1 + Tunnel.gust(this.blown, this.gusts); const flow = air * PACE * this.wind; /* a gust along the flight path: the pattern stays and the push follows the square of the wind */ this.travelled += flow; if (at.thrust > 0 && flow) { const [, , , r] = Plane.engines()[0] || [0, 0, 0, 1]; this.turned += (2 * Math.PI * flow * (0.6 + 0.4 * at.thrust)) / (ADVANCE * 2 * Math.max(r, 0.45)); this.view.shape('blades', Plane.bladeShape(this.turned)); }
      const settle = 1 - Math.exp(-7 * seconds); for (const { now, goal } of this.lines) for (let i = 0; i < now.length; i++) now[i] += settle * (goal[i] - now[i]);
      if (this.going) { const f = 1 - Math.exp(-6 * seconds); let gap = 0; for (const k of ['around', 'above', 'off']) { eye[k] += f * (this.going[k] - eye[k]); gap += Math.abs(this.going[k] - eye[k]); } if (gap < 1e-3) this.going = null; }
      const aspect = view.canvas.clientWidth / view.canvas.clientHeight; this.share = Math.max(0.3, (view.canvas.clientWidth * view.canvas.clientHeight) / 9e5); /* fewer arrows on small screens */ const near = Math.max(eye.off, (1.35 * eye.off) / aspect); this.zoomed = Math.max(this.zoomed, Math.min(1, near / WIDEST)); eye.far = near / this.zoomed;
      if (on) { this.owed += air * CHART_RATE; for (; this.owed >= 1; this.owed--) this.chart.add(this.forces.lift * this.wind ** 2, this.forces.drag * this.wind ** 2); }
      view.begin(eye, at.angle * RADIANS); view.drawSolid(layers.pressure);
      if (layers.mesh) { const m = this.mesh; for (let i = 0; i < m.length; i += 6) view.add(m[i], m[i + 1], m[i + 2], m[i + 3], m[i + 4], m[i + 5], 0.05, 0.12, 0.14, 0.6); view.drawStreaks(0.8, false); }
      if (layers.smoke) { for (const l of this.lines) if (!l.swirl) this.thread(l, TEAL, l.wide ? 0.24 : 0.34); view.drawStreaks(1, false); }
      if (layers.vorticity) { for (const l of this.lines) if (l.swirl) this.thread(l, this.swirlColour(l), 0.62); view.drawStreaks(1.2, false); }
      if (layers.velocity) { for (const l of this.lines) if (!l.swirl) this.darts(l, true); view.drawStreaks(2.2, true); }
      if (layers.arrows) { this.ribbons.drift(flow); const tinted = this.controls.colour === 'speed'; this.ribbons.draw({ camera: view.level, canvas: view.canvas, ratio: view.ratio }, { wide: 0.022, off: eye.far, share: tinted ? 1 : 0.5, scale: tinted ? Tunnel.SCALES.speed : null, colours: view.speeds }); if (layers.vorticity) { for (const l of this.lines) if (l.swirl) this.darts(l); view.drawStreaks(2.2, true); } }
    }
    /* Seen from behind, looking forward, the vortex off the right wingtip turns anticlockwise while the wing lifts; red and blue mark the two directions. */
    swirlColour(line) { const tip = this.lattice.strips.filter((s) => (line.swirl > 0 ? s.right[1] > this.tip : s.left[1] < -this.tip))[0]; return (tip ? tip.g : 1) * line.swirl > 0 ? RED : BLUE; }
    thread({ now, points }, [r, g, b], alpha) { for (let i = 0; i < points - 1; i++) { const o = 3 * i, ends = Math.min(1, i / 8, (points - 2 - i) / 25); this.view.add(now[o], now[o + 1], now[o + 2], now[o + 3], now[o + 4], now[o + 5], r, g, b, alpha * ends); } }
    /* Arrows ride their line at the speed of the air: equal times between points. They fade in and out at the ends of the line. */
    darts(line, still) {
      if (line.turn > this.share) return;
      const { now, points, phase, dt } = line, each = (points - 5) / DARTS, reach = Math.min(1.6, (REACH * this.eye.far) / 17), [r, g, b] = line.swirl ? this.swirlColour(line) : TEAL, along = (s, k) => { const i = Math.floor(s), f = s - i; return now[3 * i + k] * (1 - f) + now[3 * i + 3 + k] * f; };
      for (let d = 0; d < DARTS; d++) { const s = ((((phase + d) * each + (still ? 0 : this.travelled / dt)) % (points - 5)) + points - 5) % (points - 5), e = s + reach / dt, fade = Math.min(1, s / 12, (points - 5 - s) / 12); this.view.add(along(s, 0), along(s, 1), along(s, 2), along(e, 0), along(e, 1), along(e, 2), r, g, b, 0.9 * fade); }
    }
    show() {
      const f = this.forces, push = 0.5 * Plane.DENSITY * Tunnel.sky.times.density * Plane.SPEED ** 2 * Plane.AREA * Plane.SCALE ** 2, round = (v, n) => Tunnel.signed((Math.round(v / n) * n).toLocaleString('en-AU')), turns = [], grain = Plane.MASS > 20000 ? 1000 : Plane.MASS > 3000 ? 100 : 10; this.said = {};
      for (const [key, arm, most, yes, no] of [['roll', Plane.SPAN, 0.12, 'rolls right', 'rolls left'], ['pitch', Plane.CHORD, 0.5, 'nose rises', 'nose drops'], ['yaw', Plane.SPAN, 0.045, 'nose swings right', 'nose swings left']]) {
        const word = f[key] > 0 ? yes : no; this.said[key] = Math.abs(f[key]) < 1e-4 ? 'balanced' : `${round(Math.abs(f[key] * push * arm * Plane.SCALE), grain)} N m, ${word}`; if (Math.abs(f[key]) > STEADY * most) turns.push(word);
      }
      const beat = f.drag + Plane.roughDrag(); this.pull = { drag: beat * push, thrust: this.at.thrust * beat * push, stream: Math.max(0, ...this.jets.map((j) => 1 + j.gain)) }; this.weight = `${round((f.lift * push) / G, grain)} kg`; this.told = `Holds up ${this.weight}, ${[...turns, ...(this.at.thrust > 1 ? ['speeding up'] : this.at.thrust < 1 ? ['slowing down'] : [])].join(', ') || 'steady'}`; this.level = Plane.MASS && f.lift > 0.02 ? Plane.SPEED * Math.sqrt((Plane.MASS * G) / (f.lift * push)) : null; Tunnel.garage?.figures(this);
      $('readings').innerHTML = `<table><tbody>${[['Lift, as weight held up', this.weight], ...(this.level ? [['Speed that holds its full weight at this angle', `${Math.round(this.level * 3.6).toLocaleString('en-AU')} km/h`]] : []), ['Induced drag', `${round(f.drag * push, 1)} N`], ['All drag, estimated', `${round(this.pull.drag, grain)} N`], ['Engine thrust', `${round(this.pull.thrust, grain)} N`], ['Air behind the engines', this.at.thrust ? `${this.pull.stream.toFixed(2)} times the wind` : 'engines off'], ['Roll', this.said.roll], ['Pitch', this.said.pitch], ['Yaw', this.said.yaw]].map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
    }
    /* For the weather panel: both follow the density of the air exactly. Gusts are left aside. */
    inAir() { const { density } = Tunnel.sky.times, whole = (v, unit) => Tunnel.signed(`${Math.round(v).toLocaleString('en-AU')} ${unit}`), held = (this.forces.lift * 0.5 * Plane.DENSITY * Plane.SPEED ** 2 * Plane.AREA * Plane.SCALE ** 2) / G, drag = this.pull.drag / density; return [['Weight held up', whole(held * density, 'kg'), whole(held, 'kg')], ['All drag, estimated', whole(drag * density, 'N'), whole(drag, 'N')]]; }
    /* For the panel of real aeroplanes: how this one flies at the angle on the slider. */
    figure() {
      const f = this.forces, q = 0.5 * Plane.DENSITY * Tunnel.sky.times.density * Plane.SPEED ** 2, slim = Plane.SPAN ** 2 / Plane.AREA, load = Plane.MASS && Plane.MASS / (Plane.AREA * Plane.SCALE ** 2);
      return [['Speed of the air here', `${Math.round(Plane.SPEED * 3.6)} km/h`], ['Weight held up at this angle', this.weight], ...(this.level ? [['Speed that holds its full weight at this angle', `${Math.round(this.level * 3.6).toLocaleString('en-AU')} km/h`]] : []), ['Lift coefficient', Tunnel.signed(f.lift.toFixed(2))], ['Drag from making lift', `${Math.round(f.drag * q * Plane.AREA * Plane.SCALE ** 2).toLocaleString('en-AU')} N`], ['All drag, estimated', `${Math.round(this.pull.drag).toLocaleString('en-AU')} N`], ['Engine thrust', `${Math.round(this.pull.thrust).toLocaleString('en-AU')} N`], ['Span squared over area', slim.toFixed(1)], ...(load ? [['Weight on each m² of wing', `${Math.round(load)} kg`]] : [])];
    }
    words() { return `${this.told}.`; }
    peek() { return { ...this.forces, at: { ...this.at }, left: this.left.length, solves: this.solves, travelled: this.travelled, wind: this.wind, turned: this.turned, pull: this.pull, jets: this.jets, eye: { ...this.eye }, said: this.said, level: this.level, model: Plane.model?.name || null, push: this.forces.lift * 0.5 * Plane.DENSITY * Plane.SPEED ** 2 * Plane.AREA * Plane.SCALE ** 2 }; }
  };
})();
