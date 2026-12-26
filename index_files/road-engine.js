/* The engine's vehicles: runs the 3D air, sends the shapes to draw, and reports each step. Loaded after engine.js, in the worker too. */
Tunnel.part(function (Tunnel) {
  const AT_ONCE = 2; /* steps of the solver between two pictures */
  Object.assign(Tunnel.Engine.prototype, {
    beginRoad() {
      const { key } = Tunnel.SOLIDS[this.scene], setting = key ? this[key] : 0; this.road = new Tunnel.RoadAir(this.scene, setting, this.speed, 10 ** (this.thick || 0), this.detail > 1 ? 1.25 : 1); this.now = { speed: this.speed, thick: this.thick || 0, road: 0, ...(key && { [key]: setting }) };
      const { ax } = this.road.air, cut = (list, n) => Float32Array.from(list.subarray(2, 2 + n)); this.meshId = (this.meshId || 0) + 1; this.post({ type: 'grid', id: this.meshId, scene: this.scene, faces: ax.map((a) => cut(a.face, a.n + 1)), mids: ax.map((a) => cut(a.mid, a.n)), pace: AT_ONCE * this.road.air.dt }); this.sendSkins(); this.reportRoad({ lift: 0, drag: 0 });
    },
    sendSkins() {
      const it = Tunnel.SOLIDS[this.scene], { setting } = this.road, sent = (this.skins ||= new Set()), pieces = it.pieces ? it.pieces(setting) : [{ key: this.scene + setting, body: it.body(setting), box: it.box(setting) }];
      for (const { key, body, box } of pieces) if (!sent.has(key)) { sent.add(key); const { data, triangles } = Tunnel.skin(body, box, it.h); this.post({ type: 'skin', key, data, triangles }, [data.buffer, triangles.buffer]); }
      this.post({ type: 'dressed', scene: this.scene, setting, look: it.look, keys: pieces.map((p) => p.key), wheels: it.wheels(setting), at: it.parts ? it.parts(setting) : [0], shade: Tunnel.shadeUnder(Tunnel.solidOf(this.scene, setting).all, it.box(setting)) });
    },
    advanceRoad() {
      const { road, now, scene } = this, { key } = Tunnel.SOLIDS[scene], near = (at, want, most) => (Math.abs(want - at) < 1e-3 ? want : at + Math.max(-most, Math.min(most, 0.15 * (want - at))));
      now.speed = near(now.speed, this.speed, 6); now.thick = near(now.thick, this.thick || 0, 0.1); road.set(now.speed, 10 ** now.thick); if (key && now[key] !== this[key]) { now[key] = this[key]; road.shape(now[key]); this.sendSkins(); }
      const { air } = road, from = air.time; let push = [0, 0], terms = null; for (let i = 0; i < AT_ONCE; i++) { if (i === AT_ONCE - 1 && this.spot) terms = air.stepWithTerms(this.spot); else air.step(); const two = scene === 'convoy' ? [air.shares[0][0], air.shares[1][0]] : [scene === 'racer' ? air.shares[1][2] + air.shares[2][2] : air.force[2], air.force[0]]; push = push.map((v, n) => v + two[n] / AT_ONCE); }
      now.road += air.time - from; this.count++; if (air.broken) { this.post({ type: 'trouble' }); this.begin(); return; } const newtons = Tunnel.AIR_DENSITY * (now.speed / 3.6) ** 2; this.reportRoad({ lift: push[0] * newtons, drag: push[1] * newtons }, terms);
    },
    reportRoad({ lift, drag }, terms = null) {
      const { air } = this.road, { ax: [X, Y, Z], stride: [, sy, sz], vel: [u, v, w], p } = air, size = X.n * Y.n * Z.n, [a, b, c, q] = [0, 1, 2, 3].map(() => new Float32Array(size)); let o = 0;
      for (let k = 2; k < 2 + Z.n; k++) for (let j = 2; j < 2 + Y.n; j++) for (let i = 2, m = 2 + j * sy + k * sz; i < 2 + X.n; i++, m++, o++) { a[o] = 0.5 * (u[m] + u[m + 1]); b[o] = 0.5 * (v[m] + v[m + sy]); c[o] = 0.5 * (w[m] + w[m + sz]); q[o] = p[m]; }
      const f = this.wantFriction ? air.friction() : null, state = { type: 'state', grid: this.meshId, step: this.count, scene: this.scene, now: { ...this.now }, lift, drag, u: a, v: b, w: c, p: q, f, terms: terms && Tunnel.balance(terms), thicker: terms?.thicker, area: this.road.area }; this.post(state, [a.buffer, b.buffer, c.buffer, q.buffer, ...(f ? [f.buffer] : [])]);
    },
  });
});
