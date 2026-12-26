/* The solved scenes of the Gases tab, dressed for the page: a diamond wing, a round nose and a nozzle. Loaded in the worker too.
   Every scene here offers x, y, u, v, p, swirl, f, mesh, now, step(values), chart and terms(spot). swirl carries the Mach number and f how sharply the density changes. */
Tunnel.part(function (Tunnel) {
  const G = 1.4, S = Tunnel.GAS_SHAPES, near = (at, want, most) => (Math.abs(want - at) < 1e-4 ? want : at + Math.max(-most, Math.min(most, 0.2 * (want - at)))), RAD = Math.PI / 180;
  Tunnel.MORE = {}; Tunnel.near = near;
  Tunnel.Sheet = class { hold(n, triangles) { for (const k of ['x', 'y', 'u', 'v', 'p', 'swirl', 'f']) this[k] = new Float32Array(n); this.mesh = { triangles }; } };
  const free = (M) => ({ rho: 1, u: 1, v: 0, p: 1 / (G * M * M) });
  class GasScene extends Tunnel.Sheet {
    begin(grid, gas) { this.grid = grid; this.gas = gas; this.twin = Tunnel.mirrored(grid); this.hold(this.twin.from.length, this.twin.triangles); }
    /* Copies the solved half and its mirror image. unit: what a pressure of 1 is shown as. */
    show(unit) {
      const { gas, twin: { from, half } } = this, { x, y, u, v, p, r, slopes: [rx, ry] } = gas; gas.measure();
      const edge = this.edges(rx, ry, r); for (let k = 0; k < from.length; k++) { const i = from[k], s = k < half ? 1 : -1, q = u[i] * u[i] + v[i] * v[i]; this.x[k] = x[i]; this.y[k] = s * y[i]; this.u[k] = u[i]; this.v[k] = s * v[i]; this.p[k] = p[i] * unit; this.swirl[k] = Math.sqrt((q * r[i]) / (G * p[i])); this.f[k] = edge[i]; }
    }
    /* How sharply the density changes, evened out over neighbouring points because a shock crosses the grid in steps. Only the picture uses this. */
    edges(rx, ry, r) {
      const { grid } = this, { columns, rows } = grid; let from = Float64Array.from(r, (v, i) => Math.sqrt(rx[i] * rx[i] + ry[i] * ry[i]) / v), to = new Float64Array(r.length);
      for (const [di, dj] of [[1, 0], [0, 1]]) { for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) to[grid.at(i, j)] = 0.5 * from[grid.at(i, j)] + 0.25 * (from[grid.at(Math.max(0, i - di), Math.max(0, j - dj))] + from[grid.at(Math.min(columns, i + di), Math.min(rows, j + dj))]); [from, to] = [to, from]; } return from;
    }
    /* What moves the gas at the grid point nearest a spot. */
    terms([X, Y]) {
      const { gas } = this, { x, y, u, v, r, uOld, vOld, span, slopes: [, , ux, uy, vx, vy, px, py] } = gas, s = Y < 0 ? -1 : 1; let i = 0, best = 1e9; for (let k = 0; k < gas.n; k++) { const d = (x[k] - X) ** 2 + (y[k] - s * Y) ** 2; if (d < best) { best = d; i = k; } }
      return { change: [(u[i] - uOld[i]) / span, (v[i] - vOld[i]) / span], carried: [u[i] * ux[i] + v[i] * uy[i], u[i] * vx[i] + v[i] * vy[i]], pressure: [-px[i] / r[i], -py[i] / r[i]], friction: [0, 0], speed: [u[i], v[i]], thicker: 1 };
    }
    get broken() { return this.gas.broken; }
    skin(rule) { let sum = 0; for (const { a, b, kind, X, Y } of this.gas.rim) if (kind === 'wall') sum += (this.gas.p[a] + this.gas.p[b]) * rule(X, Y); return sum; }
  }
  Tunnel.MORE.diamond = class extends GasScene {
    constructor({ mach, slope }, detail) { super(); this.detail = Math.min(1.15, detail); this.now = { mach, slope }; const grid = S.wedgeGrid(slope, this.detail); this.begin(grid, new Tunnel.Gas(grid, free(mach))); this.tell(); }
    step({ mach, slope }) {
      const { now } = this, before = now.slope; now.mach = near(now.mach, mach, 0.03); now.slope = near(now.slope, slope, 0.4);
      if (now.slope !== before) { const old = this.gas, grid = S.wedgeGrid(now.slope, this.detail), gas = new Tunnel.Gas(grid, free(now.mach)); for (const k of ['r', 'u', 'v', 'p']) gas[k].set(old[k]); gas.tidy(); gas.time = old.time; this.grid = grid; this.gas = gas; }
      this.gas.free = free(now.mach); this.gas.run(Tunnel.STEP); this.tell();
    }
    /* Drag from the pressure on both halves, over the length of the section. Pressure on the front face, half way along it. */
    tell() {
      const { now, gas, grid } = this, unit = G * now.mach ** 2, law = Tunnel.Laws.diamond(now.mach, now.slope), front = Tunnel.Laws.slanted(now.mach, now.slope * RAD); let k = 0; for (let i = 0; i <= grid.columns; i++) if (Math.abs(grid.x[i] - S.LONG / 4) < Math.abs(grid.x[k] - S.LONG / 4)) k = i;
      const drag = (2 * this.skin((X) => X)) / (0.5 * S.LONG); Object.assign(now, { front: gas.p[k] * unit, wanted: front ? front.p : 0, beta: front ? front.beta / RAD : 0 }); this.chart = [drag, law ? law.drag : 0]; this.show(unit);
    }
  };
  Tunnel.MORE.nose = class extends GasScene {
    constructor({ mach }, detail) { super(); this.now = { mach }; const grid = S.noseGrid(Math.min(1.12, detail)); this.begin(grid, new Tunnel.Gas(grid, free(Math.min(2, mach)))); this.now.mach = Math.min(2, mach); this.tell(); }
    step({ mach }) { this.now.mach = near(this.now.mach, mach, 0.03); this.gas.free = free(this.now.mach); this.gas.run(Tunnel.STEP); this.tell(); }
    tell() {
      const { now, gas, grid } = this, M = now.mach, unit = G * M * M, mid = (gas.free.p * (1 + Tunnel.Laws.shock(M).p)) / 2; let gap = 0; for (let j = 0; j < grid.rows; j++) { const a = grid.at(0, j), b = grid.at(0, j + 1); if (gas.p[a] > mid && gas.p[b] <= mid) { const f = (gas.p[a] - mid) / (gas.p[a] - gas.p[b]); gap = (-S.NOSE - (grid.x[a] + f * (grid.x[b] - grid.x[a]))) / S.NOSE; } }
      Object.assign(now, { gap, heat: Tunnel.Laws.heat(M) }); this.chart = [gas.p[grid.at(0, 0)] * unit, Tunnel.Laws.nose(M)]; this.show(unit);
    }
  };
  Tunnel.MORE.nozzle = class extends GasScene {
    constructor({ squeeze }, detail) { super(); this.now = { squeeze }; const grid = S.ductGrid(Math.min(1.3, detail)), gas = new Tunnel.Gas(grid, { rho: G, u: 0, v: 0, p: 1 }); gas.back = squeeze; gas.fill(S.ductStart(squeeze)); this.begin(grid, gas); this.law(); this.tell(); }
    step({ squeeze }) { const { now, gas } = this; if (now.squeeze !== squeeze) { now.squeeze = near(now.squeeze, squeeze, 0.01); this.law(); } gas.back = now.squeeze; gas.run(Tunnel.STEP); this.tell(); }
    /* The thin-duct law's answer, as numbers the page can read: where the shock stands along the duct, or 0. */
    law() { const { exit, throat, right } = S.DUCT, l = Tunnel.Laws.nozzle(this.now.squeeze, exit / throat); this.wanted = l.exit; Object.assign(this.now, { choked: l.kind === 'slow' ? 0 : 1, shock: l.kind === 'shock' ? 1 : 0, over: l.kind === 'squeezed' ? 1 : 0 }); this.now.stands = l.kind === 'shock' ? Tunnel.Laws.solve((x) => S.duct(x) / throat - l.at, 0, right - 0.6) : 0; this.now.strength = l.M1 || 0; }
    tell() {
      const { gas, grid, now } = this, mean = (i) => { let s = 0; for (let j = 0; j <= grid.rows; j++) { const k = grid.at(i, j); s += Math.sqrt((gas.r[k] * (gas.u[k] ** 2 + gas.v[k] ** 2)) / (G * gas.p[k])) / (grid.rows + 1); } return s; };
      let seen = 0, most = 0; for (let i = 1; i < grid.columns; i++) { const a = grid.at(i - 1, 0), b = grid.at(i + 1, 0), rise = gas.p[b] / gas.p[a]; if (gas.x[b] > 0 && rise > most) { most = rise; seen = gas.x[grid.at(i, 0)]; } } now.seen = most > 1.12 ? seen : 0; this.chart = [mean(grid.columns), this.wanted]; this.show(1);
    }
  };
  Object.assign(Tunnel.Engine.prototype, {
    beginMore() { this.flow = new Tunnel.MORE[this.scene](this, this.detail); this.now = this.flow.now; },
    advanceMore() { const { flow } = this; flow.step(this); this.count++; const [a, b] = flow.chart; if (!Number.isFinite(a + b) || flow.broken) { this.post({ type: 'trouble' }); this.begin(); return; } this.report({ lift: a, pressureDrag: b }); },
  });
});
