/* Runs the flow and reports each step. The same class works inside a background worker or, if that is not allowed, on the page. */
Tunnel.part(function (Tunnel) {
  const FLAP_HOP = 2.5; // a mesh is made for every 2.5 degrees of flap and bent in between
  const BUILD_UP = 75; // steps for the wind to rise from still air

  const SOFT_START = 40; // the same for the cylinder
  const ease = (at, want, most) => (Math.abs(want - at) < 1e-3 ? want : at + Math.max(-most, Math.min(most, 0.2 * (want - at))));

  Tunnel.Engine = class {
    constructor(post) { this.post = post; this.meshes = new Map(); this.scene = 'wing'; this.sky = Tunnel.sky; }
    meshFor(flap) {
      const key = flap + '/' + this.detail;
      if (!this.meshes.has(key)) this.meshes.set(key, Tunnel.wingMesh(flap, this.detail));
      return this.meshes.get(key);
    }
    handle(message) {
      if (message.type === 'start') { Object.assign(this, message.values, { scene: message.scene || 'wing', detail: message.detail, model: message.model }); this.begin(); }
      if (message.type === 'set') Object.assign(this, message.values); if (message.values?.sky) this.sky = Tunnel.weather(message.values.sky);
      if (message.type === 'steps') for (let i = 0; i < message.count; i++) this.advance();
      if (message.type === 'reset') this.begin();
      if (message.type === 'ahead') this.meshAhead();
    }
    begin() {
      this.count = 0; this.force = null; this.wind = 1; this.gusts = 0; this.kind = Tunnel.MORE?.[this.scene] ? 'more' : ['wing', 'cylinder', 'flapping'].includes(this.scene) ? this.scene : Tunnel.SOLIDS[this.scene] ? 'road' : 'exact';
      if (this.kind === 'road') { this.beginRoad(); return; } if (this.kind === 'flapping') this.beginFlapping(); if (this.kind === 'more') this.beginMore();
      if (this.kind === 'cylinder') {
        const key = 'round/' + this.detail; if (!this.meshes.has(key)) this.meshes.set(key, Tunnel.roundMesh(this.detail));
        this.flow = new Tunnel.Flow(this.meshes.get(key), { ...Tunnel.roundOptions(this.reynolds), buildUp: SOFT_START * Tunnel.STEP }); this.now = { reynolds: this.reynolds, spin: 0, turned: 0 };
      } else if (this.kind === 'exact') { this.flow = new Tunnel.ExactFlow(this.scene, this.value, this.detail); }
      if (this.kind !== 'wing') { this.announce(); this.report({ lift: 0, drag: 0 }); return; }
      this.flow = new Tunnel.Flow(this.meshFor(this.flap), { angle: this.angle, buildUp: BUILD_UP * Tunnel.STEP });
      this.announce(); this.report({ lift: 0, drag: 0 });
    }
    advance() {
      if (this.kind === 'exact') { this.flow.wanted = this.value; this.flow.step(); this.count++; const { fastest, spin } = this.flow.peaks(); this.report({ lift: fastest, pressureDrag: spin }); return; }
      if (this.kind === 'road') { this.advanceRoad(); return; } if (this.kind === 'flapping') { this.advanceFlapping(); return; }
      if (this.kind === 'cylinder') { this.advanceCylinder(); return; } if (this.kind === 'more') { this.advanceMore(); return; }
      const { flow, sky } = this; flow.viscosity = 1e-5 * sky.times.thin; flow.target = this.angle; flow.flapTarget = this.flap;
      const nearest = Math.round(flow.flap / FLAP_HOP) * FLAP_HOP, hopped = nearest !== flow.mesh.flap && Math.abs(flow.flap - flow.mesh.flap) > 0.6 * FLAP_HOP;
      if (hopped) { flow.changeMesh(this.meshFor(nearest)); this.announce(); }
      flow.step(); this.count++;
      /* A gust is taken as a steady wind of that moment's strength: the pattern stays and the push follows the square of the wind. Speeding up the whole tunnel instead gives false lift at the slot by the flap. */
      this.gusts = ease(this.gusts || 0, sky.gusts, 0.02); this.wind = 1 + Tunnel.gust(flow.time, this.gusts); const push = sky.times.density * this.wind ** 2;
      /* On the step that swaps the mesh the pressure settles onto the new triangles; that jolt is not aerodynamics, so repeat the last force. */
      const measured = flow.forces(), force = hopped && this.force ? this.force : measured; this.force = measured;
      if (!Number.isFinite(measured.lift + measured.drag)) { this.post({ type: 'trouble' }); this.begin(); return; }
      this.report({ lift: force.lift * push, pressureDrag: (force.pressureDrag ?? 0) * push });
    }
    advanceCylinder() {
      const { flow, now, sky } = this; flow.gusts = sky.gusts; now.reynolds = ease(now.reynolds, Math.max(20, Math.min(180, this.reynolds / sky.times.thin)), 4); /* thicker air lowers the Reynolds number of the same wind and cylinder */ now.spin = ease(now.spin, this.spin, 0.05); flow.viscosity = 1 / now.reynolds;
      flow.roll = 2 * (now.spin + Tunnel.nudge(Math.max(0, flow.time - flow.buildUp))); now.turned += flow.roll * Tunnel.STEP; flow.step(); this.count++;
      const { lift, drag } = flow.forces(); if (!Number.isFinite(lift + drag)) { this.post({ type: 'trouble' }); this.begin(); return; }
      this.report({ lift: 2 * lift, pressureDrag: 2 * drag }); // coefficients: the cylinder is 1 across
    }
    /* Use idle time to prepare the neighbouring flap positions. */
    meshAhead() { if (this.kind !== 'wing') return; for (let d = 1; d <= 16; d++) for (const s of [1, -1]) { const flap = this.flow.mesh.flap + s * d * FLAP_HOP; if (flap >= 0 && flap <= 40 && !this.meshes.has(flap + '/' + this.detail)) { this.meshFor(flap); return; } } }
    announce() { const { mesh } = this.flow; this.meshId = (this.meshId || 0) + 1; this.post({ type: 'mesh', id: this.meshId, triangles: Int32Array.from(mesh.triangles) }); }
    report(force) {
      const { flow } = this, wind = this.kind === 'wing' ? this.wind || 1 : 1, copy = (list, by = 1) => (by === 1 ? Float32Array.from(list) : Float32Array.from(list, (a) => a * by));
      const state = { type: 'state', mesh: this.meshId, step: this.count, scene: this.scene, now: this.kind === 'wing' ? { angle: flow.angle, flap: flow.flap, wind } : this.kind === 'exact' ? { value: flow.value } : { ...this.now }, lift: force.lift, drag: force.pressureDrag ?? 0, x: copy(flow.x), y: copy(flow.y), u: copy(flow.u, wind), v: copy(flow.v, wind), p: copy(flow.p, wind ** 2), swirl: copy(flow.swirl, wind), ...this.apart() };
      this.post(state, [state.x.buffer, state.y.buffer, state.u.buffer, state.v.buffer, state.p.buffer, state.swirl.buffer, state.f.buffer]);
    }
    /* Friction at every point, and all the terms of the equation at the scene's fixed spot. */
    apart() {
      const { flow, kind, spot, scene } = this, n = flow.x.length;
      if (kind === 'more') { const t = spot && this.count ? flow.terms(spot) : null; return { f: Float32Array.from(flow.f), terms: t && Tunnel.balance(t), thicker: 1 }; }
      if (kind === 'exact') { const nu = Tunnel.EXACT.viscosity(scene, flow.value), t = spot && Tunnel.exactTerms(scene, spot[0], spot[1], flow.value, flow.s), inside = spot && spot[1] > flow.rule.low && spot[1] < flow.rule.high; return { f: this.wantFriction ? Tunnel.exactFriction(flow, nu) : new Float32Array(n), terms: inside ? Tunnel.balance(t) : null, thicker: 1 }; }
      const [fx, fy] = Tunnel.meshFriction(flow), t = spot && this.count ? Tunnel.meshTerms(flow, ...spot) : null; return { f: n ? Tunnel.softened(flow, Tunnel.alongFlow(fx, fy, flow.u, flow.v)) : null, terms: t && Tunnel.balance(t).map((a) => (kind === 'wing' ? a * this.wind ** 2 : a)), thicker: t?.thicker };
    }
  };

  /* Page side: returns { send, background }. Falls back to the page itself when workers are blocked. */
  Tunnel.connect = function (receive) {
    const local = () => { const engine = new Tunnel.Engine(receive); return (message) => setTimeout(() => engine.handle(message)); };
    try {
      const source = 'var Tunnel = { part(f) { f(Tunnel); } };\n' + Tunnel.parts.map((part) => `Tunnel.part(${part});`).join('\n') + '\nconst engine = new Tunnel.Engine((m, t) => postMessage(m, t)); onmessage = (e) => engine.handle(e.data);';
      const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))), sent = []; let alive = false, send = (message) => { if (!alive) sent.push(message); worker.postMessage(message); };
      worker.onmessage = (e) => { alive = true; receive(e.data); };
      worker.onerror = (e) => { if (alive) { console.error(e.message); return; } worker.terminate(); send = local(); sent.forEach(send); };
      return (message) => send(message);
    } catch { return local(); }
  };
});
