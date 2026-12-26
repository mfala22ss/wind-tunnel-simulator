/* The vehicles tab: plays back the 3D air, carries arrows and smoke along in it, and turns the sheet of colour towards the person. */
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), TEAL = [0, 0.36, 0.38], AHEAD = 5, LEAST_RATE = 3, MOST_RATE = 24;
  const ARROWS = 620, LIFE = 7, RAKE = 34, PUFFS = 150, JOLT = 12, START_UP = 60, RECENT = 400, SETTLING = 0.45;
  /* Where the eye starts: angles in radians, then how far off and what it looks at, in metres. */
  const HOME = { car: { off: 13.2, target: [0.75, 0, 0.62] }, racer: { off: 12.8, target: [0.65, 0, 0.45] }, lorry: { off: 30, target: [1.6, 0, 1.7] }, convoy: { off: 30, target: [1.2, 0, 1.1] } }, AROUND = -0.6, ABOVE = 0.2;
  const seen = (i, k) => (i * [0.8191725, 0.6710436, 0.5497005][k]) % 1;

  Tunnel.RoadApp = class {
    constructor(canvas, controls, chart, equation, send) { Object.assign(this, { controls, chart, send, equation, wait: [], asked: 0, clock: 0, rate: 12, view: new Tunnel.RoadView(canvas), arrows: [], puffs: [], travelled: 0, eye: { around: AROUND, above: ABOVE, off: 13, far: 1, target: [0, 0, 0.6] }, kept: new Map(), told: '' }); }
    enter(name, scene) { Object.assign(this, { name, scene, wait: [], asked: 0, clock: 0, grid: null, steadyFrom: START_UP, told: '', made: [], arrows: [], puffs: [], pressed: null }); this.view.wearing = null; this.home(true); }
    home(now) { const { off, target } = HOME[this.name], phone = innerWidth < 760 ? 0.86 : 1; this.zoomed = 1; this.going = { around: AROUND, above: ABOVE, off: off * phone, target: [...target] }; if (now || still.matches) { Object.assign(this.eye, this.going, { target: [...target] }); this.going = null; } }
    orbit(dx, dy) { this.going = null; this.eye.around -= dx * 0.006; this.eye.above = Math.max(0.03, Math.min(1.52, this.eye.above + dy * 0.006)); }
    zoom(factor) { this.zoomed = Math.max(0.6, Math.min(7, this.zoomed * factor)); }
    look() { this.home(); }
    wear(dress) { dress.solid = Tunnel.solidOf(dress.scene, dress.setting).all; this.view.dress(dress); }
    /* After a change, leave the average alone until new air has crossed most of the view. */
    settle() { this.steadyFrom = Math.max(this.steadyFrom, this.chart.lift.length + this.crossing); }
    get crossing() { return (SETTLING * (this.space.right - this.space.left)) / (this.grid?.pace || 0.1); }

    receive(m) {
      if (m.type === 'skin') { this.view.skin(m.key, m.data, m.triangles); return; } if (m.scene !== this.name) return;
      if (m.type === 'grid') { this.grid = { ...m, size: m.mids.map((a) => a.length), finders: m.mids.map((a) => finder(a)) }; this.wait = []; this.asked = 0; this.clock = 0; this.chart.clear(); this.steadyFrom = START_UP; this.arrows = []; this.puffs = []; this.made = []; this.choose(); this.probe(this.scene.spot); return; }
      if (m.type === 'dressed') { if (this.view.wearing?.scene === m.scene && this.wait.length) this.pending = m; else this.wear(m); return; }
      if (m.type !== 'state' || m.grid !== this.grid?.id) return; if (this.pending) { m.dress = this.pending; this.pending = null; } if (m.step) { this.asked--; this.made.push(performance.now()); if (this.made.length > 12) this.made.shift(); } this.wait.push(m);
    }
    /* Which way the sheet faces: up when seen from above, along the road when seen from in front or behind, otherwise sideways. It holds on a little so it does not flicker between two. */
    choose() {
      const { eye, kept, sheet: was } = this, flat = Math.abs(Math.sin(eye.around)), pull = (n) => (was?.axis === n ? 0.06 : 0), axis = eye.above > 0.95 - pull(2) ? 2 : flat > 0.93 - pull(0) ? 0 : 1; if (was?.axis === axis && was.grid === this.grid.id && was.worn === this.view.wearing) return was;
      const { mids, size } = this.grid, level = { car: 0.65, racer: 0.5, lorry: 1.9, convoy: 1.3 }[this.name], place = axis === 1 ? 0 : axis === 2 ? level : { car: 2.75, racer: 2.95, lorry: 5.6, convoy: -0.3 }[this.name], n = axis === 1 ? size[1] / 2 : mids[axis].findIndex((v) => v > place), [a, b] = [0, 1, 2].filter((d) => d !== axis), A = size[a], B = size[b], points = new Float32Array(3 * A * B), index = [], lines = [];
      for (let q = 0, o = 0; q < B; q++) for (let p = 0; p < A; p++, o += 3) { points[o + a] = mids[a][p]; points[o + b] = mids[b][q]; points[o + axis] = axis === 1 ? 0 : mids[axis][n]; const c = q * A + p; if (p < A - 1 && q < B - 1) index.push(c, c + 1, c + A, c + 1, c + A + 1, c + A); if (p < A - 1) lines.push(c, c + 1); if (q < B - 1) lines.push(c, c + A); }
      const { solid } = this.view.wearing || {}, away = new Float32Array(A * B); for (let i = 0; i < away.length; i++) away[i] = solid ? solid(points[3 * i], points[3 * i + 1], points[3 * i + 2]) : 1;
      /* The colour fades out towards the borders of the sheet, except at the road. */
      const low = [0, 1, 2].map((d) => (d === axis ? -1e6 : d === 2 ? mids[2][0] - 1e6 : mids[d][0])), high = [0, 1, 2].map((d) => (d === axis ? 1e6 : mids[d].at(-1))), soft = [0, 1, 2].map((d) => 0.22 * (mids[d].at(-1) - mids[d][0]));
      kept.clear(); return (this.sheet = { low, high, soft, id: `${this.grid.id}/${axis}/${this.view.wearing?.setting}`, worn: this.view.wearing, away, grid: this.grid.id, axis, n, a, b, A, B, place: points, index: Uint32Array.from(index), lines: Uint32Array.from(lines) });
    }
    /* Colour of every point of the sheet. Swirl is the turning seen by someone looking at the sheet: anticlockwise is positive. */
    values(state, colour) {
      const { sheet: { axis, n, a, b, A, B, id }, grid: { size: [X, Y], mids } } = this, key = `${colour}/${id}`; state.drawn ||= {}; if (state.drawn[key]) return state.drawn[key]; const step = [1, X, X * Y], out = (state.drawn[key] = new Float32Array(A * B)), one = step[axis], fields = [state.u, state.v, state.w], half = axis === 1; /* the middle of the vehicle lies between two layers of boxes */
      const read = (f, c) => (half ? 0.5 * (f[c] + f[c - one]) : f[c]), from = colour === 'pressure' ? state.p : colour === 'friction' ? state.f : null, side = axis === 1 ? 1 : axis === 2 ? 1 : Math.sin(this.eye.around) > 0 ? 1 : -1;
      for (let q = 0; q < B; q++) for (let p = 0; p < A; p++) { const c = p * step[a] + q * step[b] + n * one; if (from) { out[q * A + p] = read(from, c); continue; } if (!colour) continue; const l = p ? 1 : 0, r = p < A - 1 ? 1 : 0, d = q ? 1 : 0, t = q < B - 1 ? 1 : 0; out[q * A + p] = side * ((read(fields[b], c + r * step[a]) - read(fields[b], c - l * step[a])) / (mids[a][p + r] - mids[a][p - l]) - (read(fields[a], c + t * step[b]) - read(fields[a], c - d * step[b])) / (mids[b][q + t] - mids[b][q - d])); }
      /* Points inside the body take the value of the air beside them, a few boxes deep, so colours do not smear at the skin. */
      const known = Float32Array.from(this.sheet.away, (v) => (v < 0 ? 0 : 1)); for (let ring = 0; ring < 3; ring++) { const found = []; for (let i = 0; i < out.length; i++) if (!known[i]) { let sum = 0, count = 0; for (const j of [i - 1, i + 1, i - A, i + A]) if (known[j]) { sum += out[j]; count++; } if (count) found.push([i, sum / count]); } for (const [i, v] of found) { out[i] = v; known[i] = 1; } }
      return out;
    }
    /* Speed of the air at a point, blended in space and between two moments. */
    air(x, y, z, out) {
      const { grid: { finders, size: [X, Y] }, wait: [s, t = s], clock: f } = this, [i, a] = finders[0](x), [j, b] = finders[1](y), [k, c] = finders[2](z), o = i + X * (j + Y * k); let u = 0, v = 0, w = 0;
      for (let q = 0; q < 8; q++) { const m = o + (q & 1) + (q & 2 ? X : 0) + (q & 4 ? X * Y : 0), g = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c); u += g * (s.u[m] + f * (t.u[m] - s.u[m])); v += g * (s.v[m] + f * (t.v[m] - s.v[m])); w += g * (s.w[m] + f * (t.w[m] - s.w[m])); } out[0] = u; out[1] = v; out[2] = w; return out;
    }
    frame(seconds, running) {
      const { view, wait, eye, controls, grid } = this, { layers } = controls; this.camera(seconds); if (!grid || !view.wearing || !wait.length) { if (this.view.wearing === null) { view.look(eye); } return; }
      /* Pace: as fast as this computer solves the air, up to a comfortable speed. */
      const { made } = this; if (made.length > 5) { const solved = ((made.length - 1) * 1000) / (made.at(-1) - made[0]), full = wait.length >= AHEAD - 1; this.rate += 0.02 * (Math.max(LEAST_RATE, Math.min(MOST_RATE, solved * (full ? 1.25 : wait.length < 3 ? 0.8 : 0.97))) - this.rate); }
      let passed = 0; if (running) { const before = this.clock; this.clock = Math.min(this.clock + seconds * this.rate, wait.length - 1); passed = this.clock - before; if (wait.length < 2) passed = seconds * this.rate * 0.6; }
      while (this.clock >= 1 && wait.length > 1) { this.clock--; wait.shift(); const s = wait[0]; if (s.dress) this.wear(s.dress); if (s.step > JOLT) this.chart.add(s.lift, s.drag); this.freshLoads = true; this.learn(s); }
      if (running || wait.length < 2) while (wait.length + this.asked < AHEAD) { this.asked++; this.send({ type: 'steps', count: 1 }); }
      const [s, t = s] = wait, f = this.clock, moved = s.now.road + f * (t.now.road - s.now.road), flow = passed * (t.now.road - s.now.road || grid.pace); this.shownNow = Object.fromEntries(Object.keys(s.now).map((k) => [k, s.now[k] + f * (t.now[k] - s.now[k])])); for (const { key } of this.scene.dials) controls.paint(key, this.shownNow[key]);
      const colour = controls.colour === 'friction' && !(s.f && t.f) ? null : controls.colour, sheet = this.choose(), scale = HOME[this.name].off / 2.6;
      /* When a drag turns the sheet to face another way, its colour comes in gently. */
      if (this.axis !== sheet.axis) { this.fresh = this.axis === undefined || still.matches ? 1 : 0; this.axis = sheet.axis; } this.fresh = Math.min(1, this.fresh + 3 * seconds);
      view.look(eye); view.drawRoad(moved, scale); view.drawVehicle(moved, layers.pressure ? this.loads(s) : null, [-0.8 * this.scene.pressure, 0.5 * this.scene.pressure]);
      if (colour || layers.mesh) view.drawSheet(sheet, this.values(s, colour), this.values(t, colour), f, { colour, strength: this.scene[colour] || 1, mesh: layers.mesh, clear: 0.88 * this.fresh });
      if (layers.smoke) this.smoke(flow); else this.puffs = []; if (layers.velocity) this.pins(); if (layers.arrows) this.drift(flow);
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
    get space() { const { off, target } = HOME[this.name], k = off / 13; return { left: target[0] - 6.4 * k, right: target[0] + 7.4 * k, side: 3.4 * k, high: 3.1 * k, k }; }
    /* Arrows carried by the air: most close to the vehicle, some further out, and a third in the open wind all around, so that every part of the view has some. Beyond the worked-out air the wind is undisturbed. Each keeps its place in an even spread, lives a few seconds and fades in and out, so none pops up or vanishes. */
    drift(flow) {
      const { arrows, space: S } = this, count = Math.round(1.5 * ARROWS * Math.max(0.45, Math.min(1, innerWidth / 1300))), v = [0, 0, 0], start = (p, n, age) => { const kind = n % 8, open = kind > 4, near = kind < 3, out = open ? 6 * S.k : 0; p.left = S.left - out; p.right = S.right + out; p.x = p.left + (p.right - p.left) * seen(n, 0); p.y = (2 * seen(n, 1) - 1) * S.side * (open ? 3.4 : near ? 0.36 : 1); p.z = 0.05 * S.k + (open ? 3.2 : near ? 0.62 : 1) * S.high * seen(n, 2) ** (open ? 1 : 1.25); p.age = age; p.life = LIFE * S.k * (0.7 + 0.6 * seen(n + 9, 0)); p.v = null; };
      while (arrows.length < count) { const p = {}; start(p, (this.turn = (this.turn || 0) + 1), 0); p.age = p.life * seen(this.turn, 1); arrows.push(p); } arrows.length = count; const size = Math.max(0.5, Math.min(1.1, this.eye.far / 13 / S.k)) * S.k;
      for (const p of arrows) {
        this.air(p.x, p.y, p.z, v); const mx = p.x + 0.5 * flow * v[0], my = p.y + 0.5 * flow * v[1], mz = Math.max(0.02, p.z + 0.5 * flow * v[2]); this.air(mx, my, mz, v); p.x += flow * v[0]; p.y += flow * v[1]; p.z = Math.max(0.02 * S.k, p.z + flow * v[2]); p.age += flow; const k = p.v ? 1 - Math.exp(-6 * Math.max(flow, 0.004) / S.k) : 1; p.v = p.v ? p.v.map((q, i) => q + k * (v[i] - q)) : [...v];
        const speed = Math.hypot(...p.v), edge = Math.min(p.x - p.left, p.right - p.x) / (0.8 * S.k), shown = Math.max(0, Math.min(1, p.age / (0.7 * S.k), (p.life - p.age) / (0.7 * S.k), edge, (speed - 0.04) / 0.12)); if (p.age > p.life || p.x > p.right) { start(p, ++this.turn, 0); continue; } if (speed < 0.05) p.age += 3 * flow; if (shown <= 0) continue;
        const long = (0.13 + 0.25 * Math.min(1.5, speed)) * size, [a, b, c] = p.v.map((q) => (q / speed) * long); this.view.add(p.x, p.y, p.z, p.x + a, p.y + b, p.z + c, ...TEAL, 0.92 * shown);
      }
      this.view.drawStreaks(2.1, true);
    }
    /* Arrows at fixed points on the sheet. */
    pins() {
      const { sheet: { a, b, axis, place }, space: S } = this, v = [0, 0, 0], gap = 0.42 * S.k, low = [S.left, -S.side, 0.12 * S.k], high = [S.right, S.side, S.high], at = [0, 0, 0]; at[axis] = place[axis]; for (let p = low[a]; p < high[a]; p += gap) for (let q = low[b]; q < high[b]; q += 0.62 * gap) { at[a] = p; at[b] = q; this.air(...at, v); const l = Math.hypot(...v); if (l < 0.03) continue; const k = 0.3 * S.k * Math.min(1.5, l) / l; this.view.add(...at, at[0] + k * v[0], at[1] + k * v[1], at[2] + k * v[2], 0.05, 0.09, 0.1, 0.85); } this.view.drawStreaks(2, true);
    }
    /* Threads of smoke let out at fixed points ahead of the vehicle. */
    smoke(flow) {
      const { puffs, space: S } = this, wide = { car: 1, racer: 0.95, lorry: 1.35, convoy: 1.05 }[this.name], high = { car: 1.75, racer: 1.35, lorry: 4.3, convoy: 2.9 }[this.name], every = (S.right - S.left) / PUFFS, v = [0, 0, 0];
      if (!puffs.length) for (let i = 0; i < RAKE; i++) { const row = i % 3, seed = [S.left, (row - 1) * 0.62 * wide + (row === 1 ? 0.02 : 0), 0.1 + (high * (i - row + row / 3)) / RAKE]; puffs.push({ seed, points: [[...seed]], owed: 0 }); }
      const push = Math.min(flow, 0.4); if (!still.matches && puffs[0].points.length < 2) for (const l of puffs) { const p = [...l.seed]; l.points = []; for (let n = 0; n < PUFFS; n++) { l.points.unshift([...p]); this.air(...p, v); for (let d = 0; d < 3; d++) p[d] += every * v[d]; if (p[0] > S.right) break; } }
      for (const l of puffs) {
        for (const p of l.points) { this.air(...p, v); for (let d = 0; d < 3; d++) p[d] += push * v[d]; p[2] = Math.max(0.01, p[2]); } l.owed += push; if (l.owed >= every) { l.owed %= every; l.points.push([...l.seed]); } while (l.points.length > PUFFS * 1.3 || l.points[0]?.[0] > S.right) l.points.shift();
        const list = [...l.points, l.seed]; for (let n = 1; n < list.length; n++) { const [a, b] = [list[n - 1], list[n]], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d > 6 * every) continue; const fade = Math.min(1, (S.right - a[0]) / (1.5 * S.k), (b[0] - S.left) / (0.6 * S.k) + 0.15, 2.4 * every / Math.max(d, every), 4 * (1.15 - (list.length - n) / PUFFS)); this.view.add(...b, ...a, 0.02, 0.2, 0.23, 0.7 * Math.max(0, fade)); }
      }
      this.view.drawStreaks(1.6, false);
    }
    average() { const now = performance.now(); if (now < (this.toldAt || 0)) return; this.toldAt = now + 400; const { chart, steadyFrom, scene } = this, mean = (l) => { const r = l.slice(Math.max(steadyFrom, l.length - RECENT)); return r.reduce((a, b) => a + b, 0) / r.length; }; this.told = chart.lift.length > steadyFrom + this.crossing ? scene.facts({ ...this.shownNow, area: this.wait[0].area }, { lift: mean(chart.lift), drag: mean(chart.drag) }) : 'Averaging, once the new air has gone past'; }
    words() { return this.told ? `${this.told}.` : ''; }
    /* Works out the equation at the box nearest to this place from now on. */
    probe(point) { if (!point || !this.grid) return; const { box, point: at } = this.pick(point); this.spot = at; this.send({ type: 'set', values: { spot: box } }); }
    learn(s) { if (s.terms && this.view.wearing.solid(...this.spot) < 0) this.equation.take(null); else if (s.terms) this.equation.take(s.terms, s.thicker, (s.now.speed / 3.6) ** 2); }
    pick(point) { const box = point.map((v, d) => { const [i, f] = this.grid.finders[d](v); return Math.max(1, Math.min(this.grid.size[d] - 2, i + (f > 0.5 ? 1 : 0))); }); return { box, point: box.map((i, d) => this.grid.mids[d][i]) }; }
    peek() { const s = this.wait[0]; return { waiting: this.wait.length, step: s?.step, lift: s?.lift, drag: s?.drag, ...s?.now, rate: this.rate, eye: { ...this.eye }, sheet: this.sheet?.axis, darts: this.arrows.length, boxes: this.grid?.size.reduce((a, b) => a * b, 1), told: this.told }; }
  };
  /* Quick lookup from a coordinate to the box before it and the share of the way to the next. */
  function finder(list) {
    const n = list.length, from = list[0], span = list[n - 1] - from, N = 2048, table = new Uint16Array(N + 1); for (let q = 0, i = 0; q <= N; q++) { const v = from + (span * q) / N; while (i < n - 2 && list[i + 1] <= v) i++; table[q] = i; } const out = [0, 0];
    return (v) => { const x = v < from ? from : v > from + span ? from + span : v; let i = table[Math.floor(((x - from) / span) * N)]; while (i < n - 2 && list[i + 1] < x) i++; out[0] = i; out[1] = (x - list[i]) / (list[i + 1] - list[i]); return out; };
  }
})();
