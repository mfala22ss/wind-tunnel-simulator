/* Runs the flow and reports each step. The same class works inside a background worker or, if that is not allowed, on the page. */
Tunnel.part(function (Tunnel) {
  const SOFT_START = 40; // steps for the wind to rise from still air
  const ease = (at, want, most) => (Math.abs(want - at) < 1e-3 ? want : at + Math.max(-most, Math.min(most, 0.2 * (want - at))));

  Tunnel.Engine = class {
    constructor(post) { this.post = post; this.meshes = new Map(); this.scene = 'flapping'; this.sky = Tunnel.sky; }
    handle(message) {
      if (message.type === 'start') { Object.assign(this, message.values, { scene: message.scene || 'flapping', detail: message.detail, model: message.model }); this.begin(); }
      if (message.type === 'set') Object.assign(this, message.values); if (message.values?.sky) this.sky = Tunnel.weather(message.values.sky);
      if (message.type === 'steps') for (let i = 0; i < message.count; i++) this.advance();
      if (message.type === 'reset') this.begin();
    }
    begin() {
      this.count = 0; this.kind = Tunnel.MORE?.[this.scene] ? 'more' : ['cylinder', 'flapping'].includes(this.scene) ? this.scene : Tunnel.SOLIDS[this.scene] ? 'road' : 'exact';
      if (this.kind === 'road') { this.beginRoad(); return; } if (this.kind === 'flapping') this.beginFlapping(); if (this.kind === 'more') this.beginMore();
      if (this.kind === 'cylinder') {
        const key = 'round/' + this.detail; if (!this.meshes.has(key)) this.meshes.set(key, Tunnel.roundMesh(this.detail));
        this.flow = new Tunnel.Flow(this.meshes.get(key), { ...Tunnel.roundOptions(this.reynolds), buildUp: SOFT_START * Tunnel.STEP }); this.now = { reynolds: this.reynolds, spin: 0, turned: 0 };
      } else if (this.kind === 'exact') { this.flow = new Tunnel.ExactFlow(this.scene, this.value, this.detail); }
      this.announce(); this.report({ lift: 0, drag: 0 });
    }
    advance() {
      if (this.kind === 'exact') { this.flow.wanted = this.value; this.flow.step(); this.count++; const { fastest, spin } = this.flow.peaks(); this.report({ lift: fastest, pressureDrag: spin }); return; }
      if (this.kind === 'road') { this.advanceRoad(); return; } if (this.kind === 'flapping') { this.advanceFlapping(); return; }
      if (this.kind === 'cylinder') { this.advanceCylinder(); return; } if (this.kind === 'more') { this.advanceMore(); return; }
    }
    advanceCylinder() {
      const { flow, now, sky } = this; flow.gusts = sky.gusts; now.reynolds = ease(now.reynolds, Math.max(20, Math.min(180, this.reynolds / sky.times.thin)), 4); /* thicker air lowers the Reynolds number of the same wind and cylinder */ now.spin = ease(now.spin, this.spin, 0.05); flow.viscosity = 1 / now.reynolds;
      flow.roll = 2 * (now.spin + Tunnel.nudge(Math.max(0, flow.time - flow.buildUp))); now.turned += flow.roll * Tunnel.STEP; flow.step(); this.count++;
      const { lift, drag } = flow.forces(); if (!Number.isFinite(lift + drag)) { this.post({ type: 'trouble' }); this.begin(); return; }
      this.report({ lift: 2 * lift, pressureDrag: 2 * drag }); // coefficients: the cylinder is 1 across
    }
    announce() { const { mesh } = this.flow; this.meshId = (this.meshId || 0) + 1; this.post({ type: 'mesh', id: this.meshId, triangles: Int32Array.from(mesh.triangles) }); }
    report(force) {
      const { flow } = this, copy = (list) => Float32Array.from(list);
      const state = { type: 'state', mesh: this.meshId, step: this.count, scene: this.scene, now: this.kind === 'exact' ? { value: flow.value } : { ...this.now }, lift: force.lift, drag: force.pressureDrag ?? 0, x: copy(flow.x), y: copy(flow.y), u: copy(flow.u), v: copy(flow.v), p: copy(flow.p), swirl: copy(flow.swirl), ...this.apart() };
      this.post(state, [state.x.buffer, state.y.buffer, state.u.buffer, state.v.buffer, state.p.buffer, state.swirl.buffer, state.f.buffer]);
    }
    /* Friction at every point, and all the terms of the equation at the scene's fixed spot. */
    apart() {
      const { flow, kind, spot, scene } = this, n = flow.x.length;
      if (kind === 'more') { const t = spot && this.count ? flow.terms(spot) : null; return { f: Float32Array.from(flow.f), terms: t && Tunnel.balance(t), thicker: 1 }; }
      if (kind === 'exact') { const nu = Tunnel.EXACT.viscosity(scene, flow.value), t = spot && Tunnel.exactTerms(scene, spot[0], spot[1], flow.value, flow.s), inside = spot && spot[1] > flow.rule.low && spot[1] < flow.rule.high; return { f: this.wantFriction ? Tunnel.exactFriction(flow, nu) : new Float32Array(n), terms: inside ? Tunnel.balance(t) : null, thicker: 1 }; }
      const [fx, fy] = Tunnel.meshFriction(flow), t = spot && this.count ? Tunnel.meshTerms(flow, ...spot) : null; return { f: n ? Tunnel.softened(flow, Tunnel.alongFlow(fx, fy, flow.u, flow.v)) : null, terms: t && Tunnel.balance(t), thicker: t?.thicker };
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
