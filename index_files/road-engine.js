/* The engine's vehicles: runs the 3D air, sends the shapes to draw, and reports each step. Loaded after engine.js, in the worker too. */
Tunnel.part(function (Tunnel) {
  const AT_ONCE = 2, GUST_CLOCK = 0.1; /* steps of the solver between two pictures; how far a gust moves on with each picture */
  Object.assign(Tunnel.Engine.prototype, {
    beginRoad() {
      Tunnel.fitRoad(this.scene, this.model || null);
      const { key } = Tunnel.SOLIDS[this.scene], setting = key ? this[key] : 0; this.road = new Tunnel.RoadAir(this.scene, setting, this.speed, 10 ** (this.thick || 0) * this.sky.times.thin, this.detail > 1 ? 1.25 : 1); this.now = { speed: this.speed, wind: 1, gusts: 0, density: this.sky.times.density, thick: this.thick || 0, road: 0, ...(key && { [key]: setting }) };
      const { ax } = this.road.air, cut = (list, n) => Float32Array.from(list.subarray(2, 2 + n)); this.meshId = (this.meshId || 0) + 1; this.post({ type: 'grid', id: this.meshId, model: Tunnel.SOLIDS[this.scene].id, scene: this.scene, faces: ax.map((a) => cut(a.face, a.n + 1)), mids: ax.map((a) => cut(a.mid, a.n)), pace: AT_ONCE * this.road.air.dt }); this.sendSkins(); this.reportRoad({ lift: 0, drag: 0 });
    },
    sendSkins() {
      const it = Tunnel.SOLIDS[this.scene], { setting } = this.road, { all } = Tunnel.solidOf(this.scene, setting), [low, high] = it.box(setting), M = 0.4, hull = Tunnel.distanceField(all, [low[0] - M, -high[1] - M, 0], high.map((v) => v + M), high[0] - low[0] > 7 ? 0.09 : 0.055), sent = (this.skins ||= new Set()), pieces = it.pieces ? it.pieces(setting) : [{ key: String(setting), body: it.body(setting), box: it.box(setting) }];
      for (const piece of pieces) piece.key = `${this.scene} ${it.id || ''} ${piece.key}`; for (const { key, body, box } of pieces) if (!sent.has(key)) { sent.add(key); const { data, triangles } = Tunnel.skin(body, box, it.h); this.post({ type: 'skin', key, data, triangles }, [data.buffer, triangles.buffer]); }
      this.post({ type: 'dressed', scene: this.scene, model: it.id, setting, look: it.look, keys: pieces.map((p) => p.key), wheels: it.wheels(setting), at: it.parts ? it.parts(setting) : [0], shade: Tunnel.shadeUnder(all, [low, high]), hull }, [hull.data.buffer]);
    },
    /* Gusts last seconds, and air passes a car in a fraction of one, so at each moment the flow is taken as that of a steady wind of that strength: the pattern stays, and the push follows the square of the wind. The road and wheels keep the vehicle's own speed. */
    advanceRoad() {
      const { road, now, scene } = this, { key } = Tunnel.SOLIDS[scene], near = (at, want, most) => (Math.abs(want - at) < 1e-3 ? want : at + Math.max(-most, Math.min(most, 0.15 * (want - at))));
      now.speed = near(now.speed, this.speed, 6); now.thick = near(now.thick, this.thick || 0, 0.1); now.gusts = near(now.gusts, this.sky.gusts, 0.02); now.wind = 1 + Tunnel.gust(GUST_CLOCK * this.count, now.gusts); now.density = this.sky.times.density; road.set(now.speed * now.wind, 10 ** now.thick * this.sky.times.thin); if (key && now[key] !== this[key]) { now[key] = this[key]; road.shape(now[key]); this.sendSkins(); }
      const { air } = road, from = air.time; let push = [0, 0], terms = null; for (let i = 0; i < AT_ONCE; i++) { if (i === AT_ONCE - 1 && this.spot) terms = air.stepWithTerms(this.spot); else air.step(); const two = scene === 'convoy' ? [air.shares[0][0], air.shares[1][0]] : [scene === 'racer' && Tunnel.SOLIDS.racer.winged !== false ? air.shares[1][2] + air.shares[2][2] : air.force[2], air.force[0]]; push = push.map((v, n) => v + two[n] / AT_ONCE); }
      now.road += air.time - from; this.count++; if (air.broken) { this.post({ type: 'trouble' }); this.begin(); return; } const newtons = Tunnel.AIR_DENSITY * now.density * ((now.speed * now.wind) / 3.6) ** 2; this.reportRoad({ lift: push[0] * newtons, drag: push[1] * newtons }, terms);
    },
    reportRoad({ lift, drag }, terms = null) {
      const { air } = this.road, { ax: [X, Y, Z], stride: [, sy, sz], vel: [u, v, w], p } = air, size = X.n * Y.n * Z.n, [a, b, c, q] = [0, 1, 2, 3].map(() => new Float32Array(size)), flow = new Float32Array(4 * size); let o = 0;
      for (let k = 2; k < 2 + Z.n; k++) for (let j = 2; j < 2 + Y.n; j++) for (let i = 2, m = 2 + j * sy + k * sz; i < 2 + X.n; i++, m++, o++) { a[o] = 0.5 * (u[m] + u[m + 1]); b[o] = 0.5 * (v[m] + v[m + sy]); c[o] = 0.5 * (w[m] + w[m + sz]); q[o] = p[m]; flow[4 * o] = a[o]; flow[4 * o + 1] = b[o]; flow[4 * o + 2] = c[o]; flow[4 * o + 3] = p[m]; }
      const f = this.wantFriction ? this.calmed(air.friction()) : null, swirl = f || this.wantSwirl ? this.curl([a, b, c], f) : null, state = { type: 'state', grid: this.meshId, step: this.count, scene: this.scene, now: { ...this.now }, lift, drag, u: a, v: b, w: c, p: q, flow, swirl, rubbed: !!f, terms: terms && Tunnel.balance(terms), thicker: terms?.thicker, area: this.road.area }; this.post(state, [a.buffer, b.buffer, c.buffer, q.buffer, flow.buffer, ...(swirl ? [swirl.buffer] : [])]);
    },
    /* The friction picture evened out over neighbouring boxes, twice each way, because differences of differences show every box as a ripple. Only the picture uses this; the equation strip and the solver keep the raw numbers. */
    calmed(list) {
      const [X, Y, Z] = this.road.air.ax.map((a) => a.n); let from = list, to = new Float32Array(list.length);
      for (let pass = 0; pass < 2; pass++) for (const [step, n] of [[1, X], [X, Y], [X * Y, Z]]) { for (let o = 0; o < from.length; o++) { const i = Math.floor(o / step) % n; to[o] = 0.5 * from[o] + 0.25 * (from[i ? o - step : o] + from[i < n - 1 ? o + step : o]); } [from, to] = [to, from]; }
      return from;
    },
    /* How fast the air turns about each of the three directions, from the speeds in the boxes on either side; friction rides along as a fourth number. */
    curl([u, v, w], friction) {
      const { ax } = this.road.air, [X, Y, Z] = ax.map((a) => a.n), out = new Float32Array(4 * X * Y * Z), step = [1, X, X * Y], span = ax.map((a) => Float64Array.from({ length: a.n }, (_, i) => 1 / (a.mid[2 + Math.min(i + 1, a.n - 1)] - a.mid[2 + Math.max(i - 1, 0)])));
      for (let k = 0, o = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, o++) {
        const l = i ? o - 1 : o, r = i < X - 1 ? o + 1 : o, n = j ? o - step[1] : o, f = j < Y - 1 ? o + step[1] : o, d = k ? o - step[2] : o, t = k < Z - 1 ? o + step[2] : o, x = span[0][i], y = span[1][j], z = span[2][k];
        out[4 * o] = (w[f] - w[n]) * y - (v[t] - v[d]) * z; out[4 * o + 1] = (u[t] - u[d]) * z - (w[r] - w[l]) * x; out[4 * o + 2] = (v[r] - v[l]) * x - (u[f] - u[n]) * y; if (friction) out[4 * o + 3] = friction[o];
      }
      return out;
    },
  });
});
