/* The vehicles tab: plays back the 3D air, carries arrows and smoke along in it, and turns the sheet of mesh lines towards the person. */
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), AHEAD = 5, LEAST_RATE = 3, MOST_RATE = 24;
  const ARROWS = 6500, LIFE = 60, REACH = 1.15, RAKE = 34, PUFFS = 150, JOLT = 12, START_UP = 60, RECENT = 400, SETTLING = 0.45, WISP_LIFE = 0.45, SLOWED = 4; /* the picture runs at a quarter of the real speed, so the eye can follow it */
  const CLOUDS = { pressure: { what: 0, thick: 1.5, calm: 0.03 }, vorticity: { what: 1, thick: 8, calm: 0.03 }, friction: { what: 2, thick: 7, calm: 0.03 } }; /* how dense each colour hangs in the air, and the share of full scale below which it stays clear */
  /* Where the eye starts: angles in radians, then how far off and what it looks at, in metres. */
  const HOME = { car: { off: 13.2, target: [0.75, 0, 0.62] }, racer: { off: 12.8, target: [0.65, 0, 0.45] }, lorry: { off: 30, target: [1.6, 0, 1.7] }, convoy: { off: 30, target: [1.2, 0, 1.1] } }, VIEWS = { Angle: [-0.6, 0.2], Side: [0, 0.045], Front: [-Math.PI / 2 + 0.001, 0.09], Top: [0, 1.5] };
  const IN = (name) => Tunnel.SOLIDS[name], SEEN = { level: { car: 0.65, racer: 0.5, lorry: 1.9, convoy: 1.3 }, behind: { car: 2.75, racer: 2.95, lorry: 5.6, convoy: -0.3 }, wide: { car: 1, racer: 0.95, lorry: 1.35, convoy: 1.05 }, high: { car: 1.75, racer: 1.35, lorry: 4.3, convoy: 2.9 } }; /* for the page's own vehicles; a real model brings its own */
  const frameOf = (name) => IN(name).frame || HOME[name];
  const seen = (i, k) => (i * [0.8191725, 0.6710436, 0.5497005][k]) % 1;

  Tunnel.RoadApp = class {
    constructor(canvas, controls, chart, equation, send) { Object.assign(this, { controls, chart, send, equation, wait: [], asked: 0, clock: 0, rate: 12, view: new Tunnel.RoadView(canvas), puffs: [], travelled: 0, eye: { around: VIEWS.Angle[0], above: VIEWS.Angle[1], off: 13, far: 1, target: [0, 0, 0.6] }, kept: new Map(), told: '' }); this.boxes = new Tunnel.BoxAir(this.view.gl); this.haze = new Tunnel.Haze(this.view, this.boxes); this.hull = new Tunnel.Hull(this.view.gl); }
    enter(name, scene) { Object.assign(this, { name, scene, wait: [], asked: 0, clock: 0, grid: null, travelled: 0, steadyFrom: START_UP, told: '', made: [], puffs: [], pressed: null }); this.view.wearing = null; this.suit(); this.home(true); }
    /* Another vehicle: a row of the catalogue, or null for the page's own. The air starts again around it. */
    fit(row) { Tunnel.fitRoad(this.name, row && Tunnel.traced(row)); this.enter(this.name, this.scene); this.equation.begin(this.scene); this.controls.notice('Building the vehicle and the air around it'); this.controls.scale(); this.restart(); }
    /* Words, colour strengths and sliders that depend on which vehicle it is. */
    suit() {
      const { scene, name } = this, it = IN(name), own = (scene.own ||= { vorticity: scene.vorticity, spot: scene.spot, where: scene.where }), real = it.model; Object.assign(scene, own, real && { vorticity: 0.7 / real.high, spot: it.spot, where: 'just behind it' });
      const key = { racer: 'tilt', lorry: 'fairing' }[name], slider = key && document.getElementById(key); if (slider) { slider.disabled = !it.key; slider.closest('.dial').classList.toggle('unused', !it.key); slider.title = it.key ? '' : name === 'racer' ? 'This one has no rear wing' : 'Only a lorry with a cab and a box takes a fairing'; } if (name === 'racer') document.getElementById('line-a').textContent = it.winged === false ? 'Lift' : scene.lines[0];
    }
    home(now, view = 'Angle') { this.controls.viewing((this.facing = view)); const [around, above] = VIEWS[view], { off, target } = frameOf(this.name), phone = innerWidth < 760 ? 0.86 : 1; this.zoomed = 1; this.going = { around, above, off: off * phone, target: [...target] }; if (now || still.matches) { Object.assign(this.eye, this.going, { target: [...target] }); this.going = null; } }
    orbit(dx, dy) { this.controls.viewing((this.facing = null)); this.going = null; this.eye.around -= dx * 0.006; this.eye.above = Math.max(0.03, Math.min(1.52, this.eye.above + dy * 0.006)); }
    zoom(factor) { this.zoomed = Math.max(0.6, Math.min(7, this.zoomed * factor)); }
    look(view) { this.home(false, view); }
    wear(dress) { dress.paint = IN(dress.scene).paint; dress.solid = Tunnel.solidOf(dress.scene, dress.setting).all; this.view.dress(dress); this.hull.take(dress.hull); }
    /* After a change, leave the average alone until new air has crossed most of the view. */
    settle() { this.steadyFrom = Math.max(this.steadyFrom, this.chart.lift.length + this.crossing); }
    /* Heavier or lighter air changes the push at once and leaves the flow as it was, so the average carries on; only the raw numbers on the chart start a new count. */
    weather() { this.sameAir = this.chart.lift.length + AHEAD; this.toldAt = 0; }
    get settled() { return Math.max(this.steadyFrom, this.sameAir); }
    /* How much of the wait for a fair average is over, in per cent. */
    get progress() { const { crossing } = this, end = this.steadyFrom + crossing; return Math.max(0, Math.min(99, Math.round(100 * (1 - (end - this.chart.lift.length) / (crossing + Math.max(crossing, START_UP)))))); }
    get crossing() { return (SETTLING * (this.space.right - this.space.left)) / (this.grid?.pace || 0.1); }

    receive(m) {
      if (m.type === 'skin') { this.view.skin(m.key, m.data, m.triangles); return; } if (m.scene !== this.name || (m.type !== 'state' && m.model !== IN(this.name).id)) return;
      if (m.type === 'grid') { this.grid = { ...m, size: m.mids.map((a) => a.length), finders: m.mids.map((a) => finder(a)) }; this.wait = []; this.asked = 0; this.clock = 0; this.chart.clear(); this.heavy = []; this.sameAir = 0; this.steadyFrom = START_UP; this.boxes.lay(m.mids); this.puffs = []; this.made = []; this.choose(); this.probe(this.scene.spot); return; }
      if (m.type === 'dressed') { if (this.view.wearing?.scene === m.scene && this.wait.length) this.pending = m; else this.wear(m); return; }
      if (m.type !== 'state' || m.grid !== this.grid?.id) return; if (this.pending) { m.dress = this.pending; this.pending = null; } if (m.step) { this.asked--; this.made.push(performance.now()); if (this.made.length > 12) this.made.shift(); } this.wait.push(m);
    }
    /* Which way the sheet faces: up when seen from above, along the road when seen from in front or behind, otherwise sideways. It holds on a little so it does not flicker between two. */
    choose() {
      const { eye, kept, sheet: was } = this, flat = Math.abs(Math.sin(eye.around)), pull = (n) => (was?.axis === n ? 0.06 : 0), axis = eye.above > 0.95 - pull(2) ? 2 : flat > 0.93 - pull(0) ? 0 : 1; if (was?.axis === axis && was.grid === this.grid.id && was.worn === this.view.wearing) return was;
      const { mids, size } = this.grid, it = IN(this.name), level = it.level ?? SEEN.level[this.name], place = axis === 1 ? 0 : axis === 2 ? level : it.behind ?? SEEN.behind[this.name], n = axis === 1 ? size[1] / 2 : mids[axis].findIndex((v) => v > place), [a, b] = [0, 1, 2].filter((d) => d !== axis), A = size[a], B = size[b], points = new Float32Array(3 * A * B), lines = [];
      for (let q = 0, o = 0; q < B; q++) for (let p = 0; p < A; p++, o += 3) { points[o + a] = mids[a][p]; points[o + b] = mids[b][q]; points[o + axis] = axis === 1 ? 0 : mids[axis][n]; const c = q * A + p; if (p < A - 1) lines.push(c, c + 1); if (q < B - 1) lines.push(c, c + A); }
      const { solid } = this.view.wearing || {}, away = new Float32Array(A * B); for (let i = 0; i < away.length; i++) away[i] = solid ? solid(points[3 * i], points[3 * i + 1], points[3 * i + 2]) : 1;
      /* The lines fade out towards the borders of the sheet, except at the road. */
      const low = [0, 1, 2].map((d) => (d === axis ? -1e6 : d === 2 ? mids[2][0] - 1e6 : mids[d][0])), high = [0, 1, 2].map((d) => (d === axis ? 1e6 : mids[d].at(-1))), soft = [0, 1, 2].map((d) => 0.22 * (mids[d].at(-1) - mids[d][0]));
      kept.clear(); return (this.sheet = { low, high, soft, id: `${this.grid.id}/${axis}/${this.view.wearing?.setting}`, worn: this.view.wearing, away, grid: this.grid.id, axis, n, a, b, A, B, place: points, lines: Uint32Array.from(lines) });
    }
    /* Speed of the air at a point, blended in space and between two moments. */
    air(x, y, z, out) {
      const { grid: { finders, size: [X, Y] }, wait: [s, t = s], clock: f } = this, [i, a] = finders[0](x), [j, b] = finders[1](y), [k, c] = finders[2](z), o = i + X * (j + Y * k); let u = 0, v = 0, w = 0;
      for (let q = 0; q < 8; q++) { const m = o + (q & 1) + (q & 2 ? X : 0) + (q & 4 ? X * Y : 0), g = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c); u += g * (s.u[m] + f * (t.u[m] - s.u[m])); v += g * (s.v[m] + f * (t.v[m] - s.v[m])); w += g * (s.w[m] + f * (t.w[m] - s.w[m])); } out[0] = u; out[1] = v; out[2] = w; return out;
    }
    frame(seconds, { air, on }) {
      const { view, wait, eye, controls, grid } = this, { layers } = controls; this.camera(seconds); if (!grid || !view.wearing || !wait.length) { if (this.view.wearing === null) { view.look(eye); } return; }
      /* The road, the wheels and everything the wind carries move with the Speed slider. The eddies themselves change as fast as this computer can solve them, but never faster than the wind on screen. */
      const going = wait[0].now.speed / 3.6 / SLOWED, flow = air * going, pace = seconds > 0 && on ? air / seconds : 1, gust = flow * wait[0].now.wind; this.travelled += flow; view.passing = on ? (pace * going) / 60 : 0;
      const { made } = this; if (made.length > 5) { const solved = ((made.length - 1) * 1000) / (made.at(-1) - made[0]), full = wait.length >= AHEAD - 1; this.rate += 0.02 * (Math.max(LEAST_RATE, Math.min(MOST_RATE, going / grid.pace, (solved / pace) * (full ? 1.25 : wait.length < 3 ? 0.8 : 0.97))) - this.rate); }
      if (on) this.clock = Math.min(this.clock + air * this.rate, wait.length - 1);
      while (this.clock >= 1 && wait.length > 1) { this.clock--; wait.shift(); const s = wait[0]; if (s.dress) this.wear(s.dress); if (s.step > JOLT) { this.chart.add(s.lift, s.drag); this.heavy.push(s.now.density); } this.freshLoads = true; this.learn(s); }
      if (on || wait.length < 2) while (wait.length + this.asked < AHEAD) { this.asked++; this.send({ type: 'steps', count: 1 }); }
      const [s, t = s] = wait, f = this.clock; this.boxes.show(s, t, f); const moved = this.travelled; this.shownNow = Object.fromEntries(Object.keys(s.now).map((k) => [k, s.now[k] + f * (t.now[k] - s.now[k])])); for (const { key } of this.scene.dials) controls.paint(key, this.shownNow[key]);
      const shown = controls.colour, colour = shown === 'speed' || (shown !== 'pressure' && !(s.swirl && t.swirl)) || (shown === 'friction' && !(s.rubbed && t.rubbed)) ? null : shown, sheet = this.choose(), scale = frameOf(this.name).off / 2.6;
      /* When a drag turns the sheet to face another way, its lines come in gently. */
      if (this.axis !== sheet.axis) { this.fresh = this.axis === undefined || still.matches ? 1 : 0; this.axis = sheet.axis; } this.fresh = Math.min(1, this.fresh + 3 * seconds);
      view.look(eye); view.drawRoad(moved, scale); view.drawVehicle(moved, layers.pressure ? this.loads(s) : null, [-0.8 * this.scene.pressure, 0.5 * this.scene.pressure]);
      this.haze.blow(gust, Math.sqrt(this.space.k), Math.max(0.9 * this.space.k, Math.min(2.4 * this.space.k, WISP_LIFE * going)));
      if (colour) this.haze.draw(() => view.drawVehicle(moved, null, [0, 1]), { ...CLOUDS[colour], thick: CLOUDS[colour].thick / this.space.k, scale: Tunnel.SCALES[colour], strength: this.scene[colour] || 1, colours: view.textures[colour] });
      if (layers.mesh) view.drawSheet(sheet, this.fresh);
      if (layers.smoke) this.smoke(gust); else this.puffs = []; if (layers.velocity) this.pins(); if (layers.arrows) this.drift(gust, shown);
      this.average();
    }
    camera(seconds) {
      const { eye, view: { canvas } } = this; if (this.going) { const k = 1 - Math.exp(-6 * seconds); let gap = 0; for (const n of ['around', 'above', 'off']) { eye[n] += k * (this.going[n] - eye[n]); gap += Math.abs(this.going[n] - eye[n]); } if (gap < 1e-3) this.going = null; }
      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight), want = Math.max(eye.off, (1.42 * eye.off) / aspect) / this.zoomed; eye.far = want;
    }
    /* Pressure on the skin, read from the air one box away from it. */
    loads(s) {
      const { view: { wearing, skins }, grid } = this; if (this.pressed && !this.freshLoads && this.pressed.of === wearing) { this.pressed.fresh = false; return this.pressed; } this.freshLoads = false; const out = { fresh: true, of: wearing }, reach = 0.9 * grid.faces[0].reduce((m, v, i, l) => (i ? Math.min(m, v - l[i - 1]) : m), 9), [fx, fy, fz] = grid.finders, [X, Y] = grid.size, { p } = s;
      wearing.at.forEach((shift, c) => wearing.keys.forEach((key, k) => { const skin = skins.get(key); if (!skin) return; const { data } = skin, n = data.length / 6, list = new Float32Array(n); for (let v = 0, o = 0; v < n; v++, o += 6) { const [i, a] = fx(data[o] + shift + reach * data[o + 3]), [j, b] = fy(data[o + 1] + reach * data[o + 4]), [m, g] = fz(data[o + 2] + reach * data[o + 5]), q = i + X * (j + Y * m), z = X * Y; list[v] = (1 - g) * ((1 - b) * ((1 - a) * p[q] + a * p[q + 1]) + b * ((1 - a) * p[q + X] + a * p[q + X + 1])) + g * ((1 - b) * ((1 - a) * p[q + z] + a * p[q + z + 1]) + b * ((1 - a) * p[q + z + X] + a * p[q + z + X + 1])); } out[`${c}/${k}`] = list; })); return (this.pressed = out);
    }
    get space() { const { off, target } = frameOf(this.name), k = off / 13; return { left: target[0] - 6.4 * k, right: target[0] + 7.4 * k, side: 3.4 * k, high: 3.1 * k, k }; }
    /* Three boxes of air, one inside the other. The widest reaches past the edges of the picture however far out the person goes; it goes beyond the solved air, where the wind is all but undisturbed. */
    zones() { const { space: { left, right, side, high, k } } = this; return { low: [[left, -0.6 * side, 0], [left - 2.5 * k, -1.5 * side, 0], [left - 7 * k, -3.6 * side, 0]], high: [[right + 1.5 * k, 0.6 * side, 0.8 * high], [right + 5 * k, 1.5 * side, 1.5 * high], [right + 7 * k, 3.6 * side, 3.3 * high]], reach: REACH * k, life: [LIFE * k, 2.4 * LIFE * k], ground: 0.015 * k }; }
    drift(flow, colour) {
      const { view, space: { k } } = this; if (!this.ribbons) this.ribbons = new Tunnel.Ribbons(view.gl, Math.round(ARROWS * Math.max(0.4, Math.min(1, innerWidth / 1300))), this.boxes, this.hull); const { ribbons } = this;
      if (this.filled !== this.grid) { this.filled = this.grid; ribbons.fill(this.zones()); } ribbons.drift(Math.min(flow, k)); ribbons.draw(view, { wide: 0.0135 * k, off: this.eye.far, share: colour && colour !== 'speed' ? 0.42 : 1, scale: colour === 'speed' ? Tunnel.SCALES.speed : null, colours: view.textures.speed });
    }
    /* Arrows at fixed points on the sheet. */
    pins() {
      const { sheet: { a, b, axis, place }, space: S } = this, v = [0, 0, 0], gap = 0.42 * S.k, low = [S.left, -S.side, 0.12 * S.k], high = [S.right, S.side, S.high], at = [0, 0, 0]; at[axis] = place[axis]; for (let p = low[a]; p < high[a]; p += gap) for (let q = low[b]; q < high[b]; q += 0.62 * gap) { at[a] = p; at[b] = q; if (this.hull.at(at) < 0) continue; this.air(...at, v); const l = Math.hypot(...v); if (l < 0.03) continue; const k = 0.3 * S.k * Math.min(1.5, l) / l; this.view.add(...at, at[0] + k * v[0], at[1] + k * v[1], at[2] + k * v[2], 0.05, 0.09, 0.1, 0.85); } this.view.drawStreaks(2, true);
    }
    /* Threads of smoke let out at fixed points ahead of the vehicle. */
    smoke(flow) {
      const { puffs, space: S } = this, { wide, high } = IN(this.name).smoke || { wide: SEEN.wide[this.name], high: SEEN.high[this.name] }, every = (S.right - S.left) / PUFFS, v = [0, 0, 0];
      if (!puffs.length) for (let i = 0; i < RAKE; i++) { const row = i % 3, seed = [S.left, (row - 1) * 0.62 * wide + (row === 1 ? 0.02 : 0), 0.1 + (high * (i - row + row / 3)) / RAKE]; puffs.push({ seed, points: [[...seed]], owed: 0 }); }
      if (!still.matches && puffs[0].points.length < 2) for (const l of puffs) { const p = [...l.seed]; l.points = []; for (let n = 0; n < PUFFS; n++) { l.points.unshift([...p]); this.air(...p, v); for (let d = 0; d < 3; d++) p[d] += every * v[d]; this.hull.keep(p); if (p[0] > S.right) break; } }
      /* Small steps, so that fast air neither cuts corners nor leaves gaps between puffs. */
      for (let left = flow; left > 1e-7; left -= every) { const push = Math.min(left, every); for (const l of puffs) {
        for (const p of l.points) { this.air(...p, v); for (let d = 0; d < 3; d++) p[d] += push * v[d]; this.hull.keep(p); p[2] = Math.max(0.01, p[2]); } l.owed += push; if (l.owed >= every) { l.owed %= every; l.points.push([...l.seed]); } while (l.points.length > PUFFS * 1.3 || l.points[0]?.[0] > S.right) l.points.shift();
      } }
      for (const l of puffs) {
        const list = [...l.points, l.seed]; for (let n = 1; n < list.length; n++) { const [a, b] = [list[n - 1], list[n]], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d > 6 * every) continue; const fade = Math.min(1, (S.right - a[0]) / (1.5 * S.k), (b[0] - S.left) / (0.6 * S.k) + 0.15, 2.4 * every / Math.max(d, every), 4 * (1.15 - (list.length - n) / PUFFS)); this.view.add(...b, ...a, 0.02, 0.2, 0.23, 0.7 * Math.max(0, fade)); }
      }
      this.view.drawStreaks(1.6, false);
    }
    average() { const now = performance.now(); if (now < (this.toldAt || 0)) return; this.toldAt = now + 400; const { chart, steadyFrom, scene, heavy } = this, { times: { density }, gusts } = Tunnel.sky, mean = (l) => { const from = Math.ceil(Math.max(steadyFrom, l.length - RECENT)); let sum = 0; for (let i = from; i < l.length; i++) sum += l[i] / heavy[i]; return (density * sum) / (l.length - from); }; this.told = chart.lift.length > steadyFrom + this.crossing ? scene.facts({ ...this.shownNow, area: this.wait[0].area, winged: IN(this.name).winged }, (this.mean = { lift: mean(chart.lift), drag: mean(chart.drag) })) : ((this.mean = null), `Averaging, once the new air has gone past: ${this.progress}%`); if (gusts) this.told += `. Wind now ${Math.round(this.shownNow.speed * this.shownNow.wind)} km/h`; Tunnel.garage?.figures(this); }
    /* For the panel of real models: what the solver finds, beside what the published drag figure would give. */
    figure(row) {
      const s = this.wait[0]; if (!s) return []; const { speed } = s.now, push = 0.5 * Tunnel.AIR_DENSITY * Tunnel.sky.times.density * (speed / 3.6) ** 2 * s.area, whole = (v) => Tunnel.signed(Math.round(v).toLocaleString('en-AU')), power = (f) => `${((f * speed) / 3600).toFixed(1)} kW`, { mean } = this, wait = 'averaging', list = [['Speed', `${Math.round(speed)} km/h`], ['Area facing the wind', `${s.area.toFixed(2)} m²`]];
      list.push(['Drag coefficient', mean ? (mean.drag / push).toFixed(2) : wait], ['Drag', mean ? `${whole(mean.drag)} N` : wait], ['Power to push the air', mean ? power(mean.drag) : wait], [IN(this.name).key === 'tilt' && this.name === 'racer' ? 'Lift of the wings' : 'Lift', mean ? `${whole(mean.lift)} N` : wait]);
      if (row?.[10]) list.push(['Drag from the published coefficient', `${whole(row[10] * push)} N`], ['Power from the published coefficient', power(row[10] * push)]); return list;
    }
    words() { return this.told ? `${this.told}.` : ''; }
    /* Works out the equation at the box nearest to this place from now on. */
    probe(point) { if (!point || !this.grid) return; const { box, point: at } = this.pick(point); this.spot = at; this.send({ type: 'set', values: { spot: box } }); }
    learn(s) { if (s.terms && this.view.wearing.solid(...this.spot) < 0) this.equation.take(null); else if (s.terms) this.equation.take(s.terms, s.thicker, ((s.now.speed * s.now.wind) / 3.6) ** 2); }
    pick(point) { const box = point.map((v, d) => { const [i, f] = this.grid.finders[d](v); return Math.max(1, Math.min(this.grid.size[d] - 2, i + (f > 0.5 ? 1 : 0))); }); return { box, point: box.map((i, d) => this.grid.mids[d][i]) }; }
    peek() { const s = this.wait[0]; return { model: IN(this.name).model?.name || null, mean: this.mean, area: s?.area, waiting: this.wait.length, step: s?.step, lift: s?.lift, drag: s?.drag, ...s?.now, rate: this.rate, travelled: this.travelled, eye: { ...this.eye }, sheet: this.sheet?.axis, darts: this.ribbons?.count, boxes: this.grid?.size.reduce((a, b) => a * b, 1), told: this.told }; }
  };
  /* Quick lookup from a coordinate to the box before it and the share of the way to the next. */
  function finder(list) {
    const n = list.length, from = list[0], span = list[n - 1] - from, N = 2048, table = new Uint16Array(N + 1); for (let q = 0, i = 0; q <= N; q++) { const v = from + (span * q) / N; while (i < n - 2 && list[i + 1] <= v) i++; table[q] = i; } const out = [0, 0];
    return (v) => { const x = v < from ? from : v > from + span ? from + span : v; let i = table[Math.floor(((x - from) / span) * N)]; while (i < n - 2 && list[i + 1] < x) i++; out[0] = i; out[1] = (x - list[i]) / (list[i + 1] - list[i]); return out; };
  }
})();
