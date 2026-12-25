/* Runs the flow and reports each step. The same class works inside a background worker or, if that is not allowed, on the page. */
Tunnel.part(function (Tunnel) {
  const FLAP_HOP = 2.5, STEPS_PER_HOP = 4;

  Tunnel.Engine = class {
    constructor(post) { this.post = post; this.meshes = new Map(); }
    meshFor(flap) {
      const key = flap + '/' + this.detail;
      if (!this.meshes.has(key)) this.meshes.set(key, Tunnel.wingMesh(flap, this.detail));
      return this.meshes.get(key);
    }
    handle(message) {
      if (message.type === 'start') { Object.assign(this, { angle: message.angle, flap: message.flap, detail: message.detail }); this.begin(); }
      if (message.type === 'set') for (const key of ['angle', 'flap']) if (message[key] !== undefined) this[key] = message[key];
      if (message.type === 'steps') for (let i = 0; i < message.count; i++) this.advance();
      if (message.type === 'reset') this.begin();
      if (message.type === 'ahead') this.meshAhead();
    }
    begin() {
      this.flapNow = this.flap; this.count = 0; this.force = null;
      this.flow = new Tunnel.Flow(this.meshFor(this.flap), { angle: this.angle });
      this.announce(); this.report({ lift: 0, drag: 0 });
    }
    advance() {
      const { flow } = this; flow.target = this.angle; let hopped = false;
      if (this.flapNow !== this.flap && this.count % STEPS_PER_HOP === 0) {
        const before = this.flapNow, left = this.flap - before; this.flapNow = Math.abs(left) <= FLAP_HOP ? this.flap : this.flapNow + Math.sign(left) * FLAP_HOP;
        flow.flapSpin = ((this.flapNow - before) * Math.PI) / 180 / (STEPS_PER_HOP * Tunnel.STEP);
        flow.changeMesh(this.meshFor(this.flapNow)); this.announce(); hopped = true;
      } else if (this.flapNow === this.flap && this.count % STEPS_PER_HOP === 0) flow.flapSpin = 0;
      flow.step(); this.count++;
      /* On the step that swaps the mesh the pressure settles onto the new triangles; that jolt is not aerodynamics, so repeat the last force. */
      const measured = flow.forces(), force = hopped && this.force ? this.force : measured; this.force = measured;
      if (!Number.isFinite(measured.lift + measured.drag)) { this.post({ type: 'trouble' }); this.begin(); return; }
      this.report(force);
    }
    /* Use idle time to prepare the neighbouring flap positions. */
    meshAhead() { for (let d = 1; d <= 16; d++) for (const s of [1, -1]) { const flap = this.flapNow + s * d * FLAP_HOP; if (flap >= 0 && flap <= 40 && !this.meshes.has(flap + '/' + this.detail)) { this.meshFor(flap); return; } } }
    announce() { const { mesh } = this.flow; this.meshId = (this.meshId || 0) + 1; this.post({ type: 'mesh', id: this.meshId, triangles: Int32Array.from(mesh.triangles) }); }
    report(force) {
      const { flow } = this, copy = (list) => Float32Array.from(list);
      const state = { type: 'state', mesh: this.meshId, step: this.count, angle: flow.angle, flap: this.flapNow, lift: force.lift, drag: force.drag, x: copy(flow.x), y: copy(flow.y), u: copy(flow.u), v: copy(flow.v), p: copy(flow.p), swirl: copy(flow.swirl) };
      this.post(state, [state.x.buffer, state.y.buffer, state.u.buffer, state.v.buffer, state.p.buffer, state.swirl.buffer]);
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
