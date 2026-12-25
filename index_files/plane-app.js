/* The aeroplane tab: solves the lattice when a control moves, traces the air, and shows the forces. */
(function () {
  const $ = (id) => document.getElementById(id), KEYS = ['angle', 'ailerons', 'elevator', 'rudder'], RADIANS = Math.PI / 180;
  const LINES = 150, POINTS = 150, DT = 0.11, START = -4.6, SWIRLS = 15, SWIRL_POINTS = 130, DARTS = 9, REACH = 0.34, BUDGET = 5; /* milliseconds of tracing per frame */
  const PACE = 2.2; /* metres of air per second on screen: the wind is slowed about 23 times so the eye can follow it */
  const VIEWS = { Angle: [-0.62, 0.36, 17], Side: [0, 0.03, 18], Front: [-Math.PI / 2 + 0.001, 0.05, 23], Top: [0, 1.5, 25] }, G = 9.81;
  const TEAL = [0, 0.4, 0.41], RED = [0.78, 0.05, 0.05], BLUE = [0, 0.25, 0.8];
  /* The body only pushes the drawn air aside: sources along its length, as strong as its section grows (slender body rule). It adds no lift. */
  const SOURCES = Array.from({ length: 42 }, (_, i) => { const at = -2.35 + ((i + 0.5) * 8.35) / 42, area = (x) => { const b = Plane.bodyAt(x); return b ? Math.PI * b[1] * b[3] : 0; }, h = 8.35 / 84; return [at, (area(at + h) - area(at - h)) / (4 * Math.PI), Plane.bodyAt(at)[2]]; });
  const pushed = (v, p) => { for (const [x, s, z] of SOURCES) { const dx = p[0] - x, dz = p[2] - z, q = dx * dx + p[1] * p[1] + dz * dz + 0.02, k = s / (q * Math.sqrt(q)); v[0] += k * dx; v[1] += k * p[1]; v[2] += k * dz; } return v; };

  Tunnel.PlaneApp = class {
    constructor(canvas, controls) {
      this.controls = controls; this.view = new Tunnel.PlaneView(canvas); this.lattice = new Plane.Lattice(Plane.panels()); this.view.shape('body', Plane.bodyShape()); this.mesh = Plane.latticeLines(); this.travelled = 0; this.solves = 0;
      $('views').innerHTML = Object.keys(VIEWS).map((name) => `<button type="button" data-view="${name}">${name}</button>`).join(''); $('views').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.look(b.dataset.view); });
      $('side-readings').innerHTML = `<dl><dt>Lift, as weight held up</dt><dd id="r-lift"></dd><dt>Induced drag</dt><dd id="r-drag"></dd></dl>${['roll', 'pitch', 'yaw'].map((k) => `<div class="turning"><span>${k[0].toUpperCase() + k.slice(1)}</span><i id="r-${k}"></i><span id="r-${k}-text"></span></div>`).join('')}<p>Wing, tail and fin only, at 50 m/s in sea-level air. No friction and no stall.</p>`;
      const seeds = Array.from({ length: LINES }, (_, i) => { const a = (i + 0.5) / LINES, b = (i * 0.618034) % 1; return i % 3 ? [START, -6.6 + 13.2 * a, 0.75 + 1.5 * (b - 0.5) ** 3 * 8] : [START, -6.6 + 13.2 * a, -1.6 + 4.6 * b]; }), line = (seed, points, swirl) => ({ seed, points, swirl, goal: new Float32Array(3 * points), now: null, phase: Math.random(), dt: swirl ? 0.16 : DT });
      this.lines = seeds.map((s) => line(s, POINTS, 0)); for (const side of [-1, 1]) for (let i = 0; i < SWIRLS; i++) { const t = i * 2.399963, r = 0.05 + 0.45 * Math.sqrt((i + 0.5) / SWIRLS); this.lines.push(line([1.5, side * 5.45 + r * Math.cos(t), 0.93 + r * Math.sin(t)], SWIRL_POINTS, side)); }
      this.order = this.lines.map((_, i) => i).sort((a, b) => ((a * 61) % 180) - ((b * 61) % 180)); this.eye = { around: VIEWS.Angle[0], above: VIEWS.Angle[1], off: VIEWS.Angle[2], far: 1, target: [1.6, 0, 0.3] };
    }
    enter() { this.at = { ...this.controls.values }; this.zoomed = 1; this.solve(); this.trace(Infinity); for (const l of this.lines) l.now = Float32Array.from(l.goal); }
    look(name = 'Angle') { const [around, above, off] = VIEWS[name]; this.going = { around, above, off }; this.zoomed = 1; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(this.eye, this.going); this.going = null; } }
    orbit(dx, dy) { this.going = null; this.eye.around -= dx * 0.006; this.eye.above = Math.max(-1.5, Math.min(1.5, this.eye.above + dy * 0.006)); }
    zoom(factor) { this.zoomed = Math.max(0.5, Math.min(6, this.zoomed * factor)); }
    solve() { this.forces = this.lattice.solve(this.at); this.solves++; this.view.shape('wings', Plane.wingShape(this.lattice, this.at)); this.left = [...this.order]; this.show(); }
    /* Retraces lines until the time is up; the rest wait for the next frame. */
    trace(budget) {
      const end = performance.now() + budget, { lattice } = this, speed = (p) => pushed(lattice.air(p, 0.14), p);
      while (this.left.length && performance.now() < end) {
        const line = this.lines[this.left.shift()], { goal, seed, points, dt } = line, tilt = Math.tan(this.at.angle * RADIANS), p = line.swirl ? [...seed] : [seed[0], seed[1], seed[2] + seed[0] * tilt];
        for (let i = 0; i < points; i++) { goal.set(p, 3 * i); const v = speed(p), m = speed([p[0] + 0.5 * dt * v[0], p[1] + 0.5 * dt * v[1], p[2] + 0.5 * dt * v[2]]); for (let k = 0; k < 3; k++) p[k] += dt * m[k]; }
      }
    }
    frame(seconds, running) {
      const { eye, view, controls: { layers, values }, at } = this; let moved = false;
      for (const key of KEYS) { const gap = values[key] - at[key]; if (gap) { at[key] = Math.abs(gap) < 0.05 ? values[key] : at[key] + gap * (1 - Math.exp(-9 * seconds)); moved = true; } this.controls.paint(key, at[key]); }
      if (moved) this.solve(); this.trace(BUDGET); if (running) this.travelled += seconds * PACE;
      const settle = 1 - Math.exp(-7 * seconds); for (const { now, goal } of this.lines) for (let i = 0; i < now.length; i++) now[i] += settle * (goal[i] - now[i]);
      if (this.going) { const f = 1 - Math.exp(-6 * seconds); let gap = 0; for (const k of ['around', 'above', 'off']) { eye[k] += f * (this.going[k] - eye[k]); gap += Math.abs(this.going[k] - eye[k]); } if (gap < 1e-3) this.going = null; }
      const aspect = view.canvas.clientWidth / view.canvas.clientHeight; eye.far = Math.max(eye.off, (1.35 * eye.off) / aspect) / this.zoomed;
      view.begin(eye, at.angle * RADIANS); view.drawSolid(layers.load);
      if (layers.lattice) { const m = this.mesh; for (let i = 0; i < m.length; i += 6) view.add(m[i], m[i + 1], m[i + 2], m[i + 3], m[i + 4], m[i + 5], 0.05, 0.12, 0.14, 0.6); view.drawStreaks(0.8, false); }
      if (layers.smoke) { for (const l of this.lines) if (!l.swirl) this.thread(l, TEAL, 0.34); view.drawStreaks(1, false); }
      if (layers.wake) { for (const l of this.lines) if (l.swirl) this.thread(l, this.swirlColour(l), 0.62); view.drawStreaks(1.2, false); }
      if (layers.arrows) { for (const l of this.lines) if (!l.swirl || layers.wake) this.darts(l); view.drawStreaks(1.9, true); }
    }
    /* Seen from behind, looking forward, the vortex off the right wingtip turns anticlockwise while the wing lifts; red and blue mark the two directions. */
    swirlColour(line) { const tip = this.lattice.strips.filter((s) => (line.swirl > 0 ? s.right[1] > 5.4 : s.left[1] < -5.4))[0]; return (tip ? tip.g : 1) * line.swirl > 0 ? RED : BLUE; }
    thread({ now, points }, [r, g, b], alpha) { for (let i = 0; i < points - 1; i++) { const o = 3 * i, ends = Math.min(1, i / 8, (points - 2 - i) / 25); this.view.add(now[o], now[o + 1], now[o + 2], now[o + 3], now[o + 4], now[o + 5], r, g, b, alpha * ends); } }
    /* Arrows ride their line at the speed of the air: equal times between points. They fade in and out at the ends of the line. */
    darts(line) {
      const { now, points, phase, dt } = line, each = (points - 5) / DARTS, [r, g, b] = line.swirl ? this.swirlColour(line) : TEAL, along = (s, k) => { const i = Math.floor(s), f = s - i; return now[3 * i + k] * (1 - f) + now[3 * i + 3 + k] * f; };
      for (let d = 0; d < DARTS; d++) { const s = ((((phase + d) * each + this.travelled / dt) % (points - 5)) + points - 5) % (points - 5), e = s + REACH / dt, fade = Math.min(1, s / 12, (points - 5 - s) / 12); this.view.add(along(s, 0), along(s, 1), along(s, 2), along(e, 0), along(e, 1), along(e, 2), r, g, b, 0.9 * fade); }
    }
    show() {
      const f = this.forces, push = 0.5 * Plane.DENSITY * Plane.SPEED ** 2 * Plane.AREA, round = (v, n) => Tunnel.signed((Math.round(v / n) * n).toLocaleString('en-AU')); this.said = {};
      $('r-lift').textContent = `${round((f.lift * push) / G, 10)} kg`; $('r-drag').textContent = `${round(f.drag * push, 1)} N`;
      for (const [key, arm, most, yes, no] of [['roll', Plane.SPAN, 0.12, 'right', 'left'], ['pitch', Plane.CHORD, 0.5, 'nose up', 'nose down'], ['yaw', Plane.SPAN, 0.045, 'nose right', 'nose left']]) {
        const turn = Math.round((f[key] * push * arm) / 10) * 10, text = turn ? `${round(Math.abs(turn), 10)} N m ${turn > 0 ? yes : no}` : 'balanced'; $('r-' + key).style.setProperty('--at', Math.max(-1, Math.min(1, f[key] / most)).toFixed(3)); $(`r-${key}-text`).textContent = this.said[key] = text;
      }
    }
    words() { return `Lift holds up ${$('r-lift').textContent}. Roll ${this.said.roll}, pitch ${this.said.pitch}, yaw ${this.said.yaw}.`; }
    peek() { return { ...this.forces, at: { ...this.at }, left: this.left.length, solves: this.solves, travelled: this.travelled, eye: { ...this.eye }, said: this.said }; }
  };
})();
