/* The engine's flapping wing. Loaded after engine.js, in the worker too. */
Tunnel.part(function (Tunnel) {
  const BUILD_UP = 75;
  Object.assign(Tunnel.Engine.prototype, {
    beginFlapping() {
      const detail = Math.min(1.15, this.detail), key = 'fin/' + detail; if (!this.meshes.has(key)) this.meshes.set(key, Tunnel.finMesh(detail));
      this.flow = new Tunnel.Flow(this.meshes.get(key), { viscosity: 2e-6, buildUp: BUILD_UP * Tunnel.STEP }); this.flow.beat = { height: this.height, rate: this.rate, twist: this.twist }; this.now = { height: this.height, rate: this.rate, twist: this.twist, rise: 0, angle: 0 };
    },
    advanceFlapping() {
      const { flow, now, sky } = this; flow.viscosity = 2e-6 * sky.times.thin; flow.gusts = sky.gusts; Object.assign(flow.beat, { height: this.height, rate: this.rate, twist: this.twist }); flow.step(); this.count++; const at = flow.beatNow, { lift, drag } = flow.forces();
      if (!Number.isFinite(lift + drag)) { this.post({ type: 'trouble' }); this.begin(); return; }
      Object.assign(now, { rise: at.rise, angle: flow.angle, height: at.height, rate: at.rate, twist: at.twist }); this.report({ lift, pressureDrag: -drag }); // coefficients on the 2-unit chord; thrust is drag turned round
    },
  });
});
