/* The engine's vehicles and flapping wing. Loaded after engine.js, in the worker too. */
Tunnel.part(function (Tunnel) {
  const BUILD_UP = 75, AIR_DENSITY = 1.225, near = (at, want, most) => (Math.abs(want - at) < 1e-3 ? want : at + Math.max(-most, Math.min(most, 0.12 * (want - at))));
  Object.assign(Tunnel.Engine.prototype, {
    roadMeshFor(setting) { const key = `${this.scene}/${setting}/${this.detail}`; if (!this.meshes.has(key)) this.meshes.set(key, Tunnel.roadMesh(this.scene, setting, this.detail)); return this.meshes.get(key); },
    beginRoad() {
      const vehicle = Tunnel.VEHICLES[this.scene], { key, hop = 1, unit = 1 } = vehicle, setting = key ? this[key] : 0;
      this.flow = new Tunnel.Flow(this.roadMeshFor(Math.round(setting / hop) * hop), { ...Tunnel.roadOptions(this.scene, this.speed), buildUp: BUILD_UP * Tunnel.STEP });
      this.now = { speed: this.speed, road: 0, ...(key && { [key]: setting }) }; if (key && !vehicle.sudden) this.flow.flap = this.flow.flapTarget = setting * unit;
    },
    advanceRoad() {
      const { flow, now, scene } = this, vehicle = Tunnel.VEHICLES[scene], { key, hop = 1, unit = 1 } = vehicle; let hopped = false;
      now.speed = near(now.speed, this.speed, 4); flow.viscosity = Tunnel.roadOptions(scene, now.speed).viscosity;
      if (key && vehicle.sudden) { if (now[key] !== this[key]) { hopped = true; now[key] = this[key]; flow.changeMesh(this.roadMeshFor(now[key])); } }
      else if (key) { flow.flapTarget = this[key] * unit; const at = flow.flap / unit, nearest = Math.round(at / hop) * hop; hopped = Math.abs(nearest * unit - flow.mesh.flap) > 1e-6 && Math.abs(flow.flap - flow.mesh.flap) > 0.6 * hop * unit; if (hopped) flow.changeMesh(this.roadMeshFor(nearest)); }
      if (hopped) this.announce(); now.road += flow.wind * Tunnel.STEP; flow.step(); this.count++; if (key && !vehicle.sudden) now[key] = flow.flap / unit;
      /* newtons on each metre of the vehicle's width, at the speed shown */
      const push = AIR_DENSITY * (now.speed / 3.6) ** 2, all = flow.forces(), two = scene === 'convoy' ? flow.bodies.map((b) => flow.forces(b).drag) : [all.lift, all.drag];
      if (!Number.isFinite(all.lift + all.drag)) { this.post({ type: 'trouble' }); this.begin(); return; }
      this.force = hopped && this.force ? this.force : { lift: two[0], pressureDrag: two[1] }; this.report({ lift: this.force.lift * push, pressureDrag: this.force.pressureDrag * push }); this.force = { lift: two[0], pressureDrag: two[1] };
    },
    beginFlapping() {
      const detail = Math.min(1.15, this.detail), key = 'fin/' + detail; if (!this.meshes.has(key)) this.meshes.set(key, Tunnel.finMesh(detail));
      this.flow = new Tunnel.Flow(this.meshes.get(key), { viscosity: 2e-6, buildUp: BUILD_UP * Tunnel.STEP }); this.flow.beat = { height: this.height, rate: this.rate, twist: this.twist }; this.now = { height: this.height, rate: this.rate, twist: this.twist, rise: 0, angle: 0 };
    },
    advanceFlapping() {
      const { flow, now } = this; Object.assign(flow.beat, { height: this.height, rate: this.rate, twist: this.twist }); flow.step(); this.count++; const at = flow.beatNow, { lift, drag } = flow.forces();
      if (!Number.isFinite(lift + drag)) { this.post({ type: 'trouble' }); this.begin(); return; }
      Object.assign(now, { rise: at.rise, angle: flow.angle, height: at.height, rate: at.rate, twist: at.twist }); this.report({ lift, pressureDrag: -drag }); // coefficients on the 2-unit chord; thrust is drag turned round
    },
    /* The next mesh a slider could need. */
    roadAhead() {
      const vehicle = Tunnel.VEHICLES[this.scene], { key, hop, unit = 1, least = 0, most = 1 } = vehicle; if (!key) return; const at = vehicle.sudden ? this[key] : this.flow.mesh.flap / unit;
      for (let d = 1; d <= Math.round((most - least) / hop); d++) for (const s of [1, -1]) { const setting = at + s * d * hop; if (setting >= least && setting <= most && !this.meshes.has(`${this.scene}/${setting}/${this.detail}`)) { this.roadMeshFor(setting); return; } }
    },
  });
});
