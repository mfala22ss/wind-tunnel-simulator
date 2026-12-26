/* Incompressible flow on a triangle mesh that follows the wing.
   Linear elements, second-order time stepping, streamline-upwind stabilisation and a pressure projection.
   Turbulence: mixing length near walls, grid-based eddies elsewhere. Walls: the air slides, held back by the log law of the wall. */
Tunnel.part(function (Tunnel) {
  const FREE = 0, GIVEN = 1, WALL = 2, SIDE = 3;
  const LEAD = 1.5; // weight of the new level in the second-order time formula
  const LOOK_AHEAD = 0.4; // largest velocity change the next step may assume
  const TOP_SPEED = 10; // safety limit, in wind speeds; ordinary flow here stays below about 5
  const KARMAN = 0.41, WALL_CONSTANT = 9.8;
  const SPIN_FROM = 2.95, SPIN_TO = 9.5; // the mesh turns rigidly inside, not at all outside
  Tunnel.STEP = 0.075;
  /* Smooth air that sticks to a cylinder: no turbulence model, nothing tuned. */
  Tunnel.roundOptions = (reynolds) => ({ slip: false, turbulent: false, viscosity: 1 / reynolds });
  /* A brief twitch of the cylinder, so the vortices need not wait for chance to start. */
  Tunnel.nudge = (time) => (time < 6 ? 0.4 * Math.sin((Math.PI * time) / 3) : 0);

  Tunnel.Flow = class {
    constructor(mesh, options = {}) {
      Object.assign(this, { substeps: 2, viscosity: 1e-5, turbulent: true, slip: true, eddy: 0.12, eddyFar: 0.15, layer: 0.02, crosswind: 0, friction: 4, inflow: () => 1, sides: 'slip', turnRate: 0.185, turnPickup: 0.14, buildUp: 0, roll: 0 }, options);
      this.dt = (options.stepSize || Tunnel.STEP) / this.substeps; this.time = 0; this.spin = 0; this.flapSpin = 0; this.flap = this.flapTarget = mesh.flap || 0;
      this.angle = this.target = options.angle || 0;
      const n = mesh.nodeCount;
      this.setMesh(mesh);
      this.place(this.angle);
      for (let i = 0; i < n; i++) this.u[i] = this.wind * this.inflow(this.y[i]);
      this.prepare(); this.holdWalls(this.u, this.v);
      this.project(this.u, this.v, true); this.p.fill(0);
      this.uOld.set(this.u); this.vOld.set(this.v);
      this.measureSwirl();
    }

    setMesh(mesh) {
      this.mesh = mesh; const n = mesh.nodeCount, t = mesh.triangles;
      for (const name of ['u', 'v', 'uOld', 'vOld', 'uOlder', 'vOlder', 'p', 'px', 'py', 'swirl', 'mass', 'bu', 'bv', 'q', 'before', 'wu', 'wv', 'su', 'sv', 'hold', 'nx', 'ny', 'tx', 'ty', 'drag', 'cu', 'cv', 'gx', 'gy']) this[name] = new Float64Array(n);
      this.x = Float64Array.from(mesh.x); this.y = Float64Array.from(mesh.y);
      this.graph = mesh.graph || (mesh.graph = Tunnel.graph(n, t)); this.matrix = new Float64Array(this.graph.column.length); this.stiff = new Float64Array(this.graph.column.length);
      this.solver = mesh.solver || (mesh.solver = new Tunnel.DirectSolver(this.graph, mesh.x, mesh.y));
      this.area = new Float64Array(t.length / 3); this.slope = new Float64Array(2 * t.length); this.calm = new Float64Array(t.length / 3); this.length = new Float64Array(t.length / 3); this.nut = new Float64Array(t.length / 3);
      this.kind = new Uint8Array(n); this.outlet = [];
      const box = mesh.loops.at(-1), left = Math.min(...box.map((i) => mesh.x[i])), right = Math.max(...box.map((i) => mesh.x[i]));
      for (const i of box) { this.kind[i] = mesh.x[i] === left ? GIVEN : mesh.x[i] === right ? FREE : this.sides === 'slip' ? SIDE : GIVEN; if (mesh.x[i] === right) this.outlet.push(i); }
      if (this.sides === 'slip') for (const i of box) if (mesh.x[i] === right && this.onSide(box, i)) this.kind[i] = SIDE;
      this.bodies = mesh.loops.slice(0, -1); this.wallNodes = this.bodies.flat();
      this.still = new Uint8Array(n); for (const i of this.wallNodes) { this.kind[i] = this.slip ? WALL : GIVEN; this.still[i] = 1; }
      this.sweep = Int32Array.from({ length: n }, (_, i) => i).sort((a, b) => mesh.x[a] - mesh.x[b]);
      this.measureFlapShare();
      /* distance from each triangle to the nearest wall point, for the mixing length */
      if (mesh.gap) { this.gap = mesh.gap; return; }
      this.gap = mesh.gap = new Float64Array(t.length / 3);
      for (let e = 0; e < this.gap.length; e++) {
        const x = (mesh.x[t[3 * e]] + mesh.x[t[3 * e + 1]] + mesh.x[t[3 * e + 2]]) / 3, y = (mesh.y[t[3 * e]] + mesh.y[t[3 * e + 1]] + mesh.y[t[3 * e + 2]]) / 3; let best = 1e9;
        for (const i of this.wallNodes) { const d = (mesh.x[i] - x) ** 2 + (mesh.y[i] - y) ** 2; if (d < best) best = d; }
        this.gap[e] = Math.sqrt(best);
      }
    }
    /* How far each node follows the flap when it bends away from the angle the mesh was made for: 1 on the flap, 0 on the main wing and far away. */
    measureFlapShare() {
      const { mesh } = this; if (mesh.flap === undefined || mesh.share) return; const mover = mesh.mover ?? 1, others = this.bodies.filter((_, k) => k !== mover).flat();
      const share = (mesh.share = new Float64Array(mesh.nodeCount)), nearest = (loop, x, y) => { let best = 1e9; for (const i of loop) best = Math.min(best, (mesh.x[i] - x) ** 2 + (mesh.y[i] - y) ** 2); return Math.sqrt(best); };
      for (let i = 0; i < share.length; i++) { const a = nearest(others, mesh.x[i], mesh.y[i]), b = nearest(this.bodies[mover], mesh.x[i], mesh.y[i]); share[i] = Math.max(0, 1 - b / 2) * (a / (a + b)); }
    }
    /* The flap moved: carry the flow over to a new mesh by reading the old one at the new nodes. */
    changeMesh(mesh) {
      const names = ['u', 'v', 'uOld', 'vOld', 'uOlder', 'vOlder', 'p', 'px', 'py'], old = names.map((name) => this[name]), find = new Tunnel.Locator(this.mesh.triangles, this.mesh.nodeCount);
      find.move(this.x, this.y); this.setMesh(mesh); this.place(this.angle);
      for (let i = 0, from = 0; i < mesh.nodeCount; i++) {
        const X = this.x[i], Y = this.y[i]; let e = find.find(X, Y, from), w;
        if (e < 0) { e = find.blocked; w = find.weights(e, X, Y); let sum = 0; for (let k = 3; k < 6; k++) { w[k] = Math.max(0, w[k]); sum += w[k]; } for (let k = 3; k < 6; k++) w[k] /= sum; } else w = find.weights(e, X, Y);
        from = e; names.forEach((name, f) => { this[name][i] = w[3] * old[f][w[0]] + w[4] * old[f][w[1]] + w[5] * old[f][w[2]]; });
      }
      this.prepare(); this.holdWalls(this.u, this.v); this.holdWalls(this.uOld, this.vOld);
    }
    onSide(box, i) { const ys = box.map((k) => this.mesh.y[k]); return this.mesh.y[i] === Math.min(...ys) || this.mesh.y[i] === Math.max(...ys); }

    /* Turn the wing: nodes near it turn with it, nodes near the tunnel walls stay. */
    place(angle, lift = 0) {
      const { mesh, x, y } = this, [px, py] = mesh.pivot || Tunnel.PIVOT, ahead = mesh.slide ? (this.flap - mesh.flap) / mesh.slide : 0, turn = (angle * Math.PI) / 180, scale = 1 / Math.log(SPIN_TO / SPIN_FROM), bend = mesh.share && !mesh.slide ? ((this.flap - mesh.flap) * Math.PI) / 180 : 0;
      for (let i = 0; i < x.length; i++) {
        let X = mesh.x[i], Y = mesh.y[i];
        if (bend && mesh.share[i]) { const b = bend * mesh.share[i], p = X - px, q = Y - py, c = Math.cos(b), s = Math.sin(b); X = px + c * p + s * q; Y = py - s * p + c * q; } else if (ahead) X += ahead * mesh.share[i];
        const r = Math.sqrt(X * X + Y * Y), near = r <= SPIN_FROM ? 1 : r >= SPIN_TO ? 0 : 1 - Math.log(r / SPIN_FROM) * scale, a = turn * near, c = Math.cos(a), s = Math.sin(a);
        x[i] = c * X + s * Y; y[i] = -s * X + c * Y + lift * near;
      }
      this.angle = angle;
    }

    /* Everything that depends only on where the nodes are. */
    prepare() {
      const { x, y, area, slope, mass, nx, ny, tx, ty, stiff, graph: { slot, diagonal }, calm, length, dt } = this, t = this.mesh.triangles;
      mass.fill(0); nx.fill(0); ny.fill(0); stiff.fill(0);
      for (let e = 0, o = 0; e < area.length; e++, o += 3) {
        const a = t[o], b = t[o + 1], c = t[o + 2], twice = (x[b] - x[a]) * (y[c] - y[a]) - (y[b] - y[a]) * (x[c] - x[a]), A = twice / 2, s = 2 * o;
        area[e] = A; length[e] = Math.sqrt(1.1547 * twice);
        slope[s] = (y[b] - y[c]) / twice; slope[s + 1] = (x[c] - x[b]) / twice; slope[s + 2] = (y[c] - y[a]) / twice; slope[s + 3] = (x[a] - x[c]) / twice; slope[s + 4] = (y[a] - y[b]) / twice; slope[s + 5] = (x[b] - x[a]) / twice;
        calm[e] = 1 / Math.sqrt((2 / dt) ** 2 + (2 / length[e]) ** 2);
        for (let i = 0; i < 3; i++) {
          const n = t[o + i]; mass[n] += A / 3; nx[n] += A * slope[s + 2 * i]; ny[n] += A * slope[s + 2 * i + 1];
          for (let j = 0; j < 3; j++) stiff[slot[3 * o + 3 * i + j]] += A * (dt / LEAD + calm[e]) * (slope[s + 2 * i] * slope[s + 2 * j] + slope[s + 2 * i + 1] * slope[s + 2 * j + 1]);
        }
      }
      for (const i of this.outlet) stiff[diagonal[i]] += 1e8;
      this.solver.factor(stiff);
      for (let i = 0; i < x.length; i++) if (this.kind[i] === SIDE) { tx[i] = 1; ty[i] = 0; }
      for (const loop of this.bodies) for (let k = 0; k < loop.length; k++) {
        const i = loop[k], a = loop[(k + loop.length - 1) % loop.length], b = loop[(k + 1) % loop.length];
        let dx = x[b] - x[a], dy = y[b] - y[a];
        const ux = x[i] - x[a], uy = y[i] - y[a], vx = x[b] - x[i], vy = y[b] - y[i], turn = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
        if (turn > 2) { const p = Math.sqrt(ux * ux + uy * uy), q = Math.sqrt(vx * vx + vy * vy); dx = ux / p - vx / q; dy = uy / p - vy / q; } // thin tail: air leaves along the bisector
        else if (turn > 0.9 && this.mesh.boxy) { tx[i] = ty[i] = 0; continue; } // square edge of a boxy body: the air stops there and breaks away
        else if (turn > 0.9) { const along = Math.abs(this.mesh.x[i] - this.mesh.x[a]) > Math.abs(this.mesh.x[b] - this.mesh.x[i]); dx = along ? ux : vx; dy = along ? uy : vy; } // blunt lip: air leaves along the chordwise face
        else { dx = -ny[i]; dy = nx[i]; }
        const l = Math.sqrt(dx * dx + dy * dy); tx[i] = dx / l; ty[i] = dy / l;
      }
    }
    /* Keep only the sliding part of the velocity at walls. */
    holdWalls(u, v) {
      const { kind, tx, ty, su, sv } = this;
      for (let i = 0; i < u.length; i++) {
        if (kind[i] < WALL) { if (kind[i] === GIVEN) { u[i] = this.given(i); v[i] = this.still[i] ? this.roll * this.x[i] : 0; } continue; }
        const s = (u[i] - su[i]) * tx[i] + (v[i] - sv[i]) * ty[i]; u[i] = su[i] + s * tx[i]; v[i] = sv[i] + s * ty[i];
      }
    }
    /* roll: how fast a round body at the origin spins, anticlockwise. */
    given(i) { return this.still[i] ? -this.roll * this.y[i] : this.wind * this.inflow(this.mesh.y[i]); }
    /* The wind rises smoothly from still air over the first buildUp units of time. */
    get wind() { return this.time < this.buildUp ? (1 - Math.cos((Math.PI * this.time) / this.buildUp)) / 2 : 1; }

    /* Speed up and slow down gently, and arrive without overshooting. */
    ease(at, target, spin) {
      const { dt, turnRate, turnPickup } = this, degrees = 180 / Math.PI, left = target - at, change = turnPickup * dt; if (!left && !spin) return { at, spin };
      const wanted = Math.sign(left) * Math.min(turnRate, Math.sqrt((1.6 * turnPickup * Math.abs(left)) / degrees)), next = spin + Math.max(-change, Math.min(change, wanted - spin)), move = next * dt * degrees;
      const arrive = Math.abs(left) < 0.02 || (Math.abs(move) >= Math.abs(left) && Math.abs(next) <= 2 * change);
      return arrive ? { at: target, spin: 0 } : { at: at + move, spin: next };
    }
    advance() {
      const { dt } = this;
      if (this.beat) this.flapWing();
      else if (this.target !== this.angle || this.spin || this.flapTarget !== this.flap || this.flapSpin) {
        const turned = this.ease(this.angle, this.target, this.spin), bent = this.ease(this.flap, this.flapTarget, this.flapSpin), now = turned.at;
        this.spin = turned.spin; this.flap = bent.at; this.flapSpin = bent.spin; this.carry(() => this.place(now));
      } else if (this.moving) { this.wu.fill(0); this.wv.fill(0); this.moving = false; }
      this.su.set(this.wu); this.sv.set(this.wv); this.momentum(); this.limit(); this.project(this.u, this.v, false); this.limit();
      this.time += dt;
    }
    /* Moves the mesh and notes how fast each node went. */
    carry(move) {
      const { dt } = this, oldX = Float64Array.from(this.x), oldY = Float64Array.from(this.y); move();
      for (let i = 0; i < oldX.length; i++) { this.wu[i] = (this.x[i] - oldX[i]) / dt; this.wv[i] = (this.y[i] - oldY[i]) / dt; }
      this.prepare(); this.moving = true;
    }
    /* beat: { height, rate, twist } wanted. The wing goes up and down as a sine; its nose turns up while it rises and down while it falls. */
    flapWing() {
      const { beat, dt } = this, soft = 1 - Math.exp(-dt / 1.5), at = (this.beatNow ||= { height: 0, rate: beat.rate, twist: 0, phase: 0 });
      for (const [key, close] of [['height', 0.003], ['rate', 0.0005], ['twist', 0.08]]) at[key] = Math.abs(beat[key] - at[key]) < close ? beat[key] : at[key] + soft * (beat[key] - at[key]);
      at.phase += 2 * Math.PI * at.rate * dt; at.rise = at.height * Math.sin(at.phase); this.carry(() => this.place(at.twist * Math.cos(at.phase), at.rise));
    }
    limit() {
      const { u, v } = this;
      for (let i = 0; i < u.length; i++) { const fast = Math.sqrt(u[i] * u[i] + v[i] * v[i]) / TOP_SPEED; if (fast > 1) { u[i] /= fast; v[i] /= fast; this.limited = (this.limited || 0) + 1; } }
    }
    step() { for (let k = 0; k < this.substeps; k++) this.advance(); this.measureSwirl(); }

    momentum() {
      const { u, v, uOld, vOld, p, bu, bv, cu, cv, wu, wv, area, slope, matrix, length, gap, nut, dt, graph: { slot, start, column, diagonal } } = this, t = this.mesh.triangles, n = u.length;
      matrix.fill(0); bu.fill(0); bv.fill(0);
      for (let i = 0; i < n; i++) { cu[i] = u[i] + Math.max(-LOOK_AHEAD, Math.min(LOOK_AHEAD, u[i] - uOld[i])); cv[i] = v[i] + Math.max(-LOOK_AHEAD, Math.min(LOOK_AHEAD, v[i] - vOld[i])); }
      const rate = LEAD / dt;
      for (let e = 0, o = 0; e < area.length; e++, o += 3) {
        const A = area[e], s = 2 * o, n0 = t[o], n1 = t[o + 1], n2 = t[o + 2];
        const x0 = slope[s], y0 = slope[s + 1], x1 = slope[s + 2], y1 = slope[s + 3], x2 = slope[s + 4], y2 = slope[s + 5];
        const ux = cu[n0] * x0 + cu[n1] * x1 + cu[n2] * x2, uy = cu[n0] * y0 + cu[n1] * y1 + cu[n2] * y2, vx = cv[n0] * x0 + cv[n1] * x1 + cv[n2] * x2, vy = cv[n0] * y0 + cv[n1] * y1 + cv[n2] * y2;
        const a0 = cu[n0] - wu[n0], a1 = cu[n1] - wu[n1], a2 = cu[n2] - wu[n2], b0 = cv[n0] - wv[n0], b1 = cv[n1] - wv[n1], b2 = cv[n2] - wv[n2];
        const sa = a0 + a1 + a2, sb = b0 + b1 + b2, a = sa / 3, b = sb / 3, speed = Math.sqrt(a * a + b * b) + 1e-9;
        let nu = this.viscosity;
        if (this.turbulent) { const far = Math.min(1, Math.max(0, (gap[e] - 0.2) / 0.4)), l = Math.min(KARMAN * gap[e], Math.max(this.layer, (this.eddy + (this.eddyFar - this.eddy) * far) * length[e])); nut[e] = l * l * Math.sqrt(2 * ux * ux + 2 * vy * vy + (uy + vx) ** 2); nu += nut[e]; }
        const g0 = a * x0 + b * y0, g1 = a * x1 + b * y1, g2 = a * x2 + b * y2, h = (2 * speed) / (Math.abs(g0) + Math.abs(g1) + Math.abs(g2) + 1e-9);
        const tau = 1 / Math.sqrt((2 / dt) ** 2 + ((2 * speed) / h) ** 2 + ((4 * nu) / (h * h)) ** 2), skew = Math.max((ux + vy) / 2, -rate / 2) * (A / 12), m = (rate * A) / 12;
        const pm = (p[n0] + p[n1] + p[n2]) / 3, dpx = p[n0] * x0 + p[n1] * x1 + p[n2] * x2, dpy = p[n0] * y0 + p[n1] * y1 + p[n2] * y2;
        const h0 = (2 * u[n0] - 0.5 * uOld[n0]) / dt, h1 = (2 * u[n1] - 0.5 * uOld[n1]) / dt, h2 = (2 * u[n2] - 0.5 * uOld[n2]) / dt, k0 = (2 * v[n0] - 0.5 * vOld[n0]) / dt, k1 = (2 * v[n1] - 0.5 * vOld[n1]) / dt, k2 = (2 * v[n2] - 0.5 * vOld[n2]) / dt;
        const hs = h0 + h1 + h2, ks = k0 + k1 + k2;
        /* Where the local balance is off, spread momentum across the stream (not along it) to stop ripples beside thin layers. */
        const missU = (rate * (cu[n0] + cu[n1] + cu[n2]) - hs) / 3 + a * ux + b * uy + dpx, missV = (rate * (cv[n0] + cv[n1] + cv[n2]) - ks) / 3 + a * vx + b * vy + dpy;
        const across = Math.min(0.5 * speed * length[e], (this.crosswind * length[e] * Math.sqrt(missU * missU + missV * missV)) / (2 * Math.sqrt(ux * ux + uy * uy + vx * vx + vy * vy) + 0.1)), side = across * A;
        const c0 = (b * x0 - a * y0) / speed, c1 = (b * x1 - a * y1) / speed, c2 = (b * x2 - a * y2) / speed;
        for (let i = 0; i < 3; i++) {
          const ci = side * (i === 0 ? c0 : i === 1 ? c1 : c2), row = i === 0 ? n0 : i === 1 ? n1 : n2, xi = i === 0 ? x0 : i === 1 ? x1 : x2, yi = i === 0 ? y0 : i === 1 ? y1 : y2, gi = i === 0 ? g0 : i === 1 ? g1 : g2, ai = i === 0 ? a0 : i === 1 ? a1 : a2, bi = i === 0 ? b0 : i === 1 ? b1 : b2;
          const push = tau * A * gi, cx = ((sa + ai) * A) / 12, cy = ((sb + bi) * A) / 12, k = 3 * o + 3 * i;
          matrix[slot[k]] += (m + skew) * (i === 0 ? 2 : 1) + cx * x0 + cy * y0 + nu * A * (xi * x0 + yi * y0) + push * (g0 + rate / 3) + ci * c0;
          matrix[slot[k + 1]] += (m + skew) * (i === 1 ? 2 : 1) + cx * x1 + cy * y1 + nu * A * (xi * x1 + yi * y1) + push * (g1 + rate / 3) + ci * c1;
          matrix[slot[k + 2]] += (m + skew) * (i === 2 ? 2 : 1) + cx * x2 + cy * y2 + nu * A * (xi * x2 + yi * y2) + push * (g2 + rate / 3) + ci * c2;
          bu[row] += (A / 12) * (hs + (i === 0 ? h0 : i === 1 ? h1 : h2)) + A * xi * pm + push * (hs / 3 - dpx);
          bv[row] += (A / 12) * (ks + (i === 0 ? k0 : i === 1 ? k1 : k2)) + A * yi * pm + push * (ks / 3 - dpy);
        }
      }
      this.wallFriction();
      this.uOlder.set(uOld); this.vOlder.set(vOld); uOld.set(u); vOld.set(v); u.set(cu); v.set(cv); this.holdWalls(u, v);
      this.relax(4);
    }
    /* Sweep up and down the stream until the implicit momentum equations are satisfied.
       hold[] is the divisor: the diagonal, raised where fast flow would make plain sweeps diverge. */
    relax(rounds) {
      const { u, v, bu, bv, kind, tx, ty, su, sv, drag, matrix, hold, sweep, graph: { start, column, diagonal } } = this, n = u.length;
      for (let i = 0; i < n; i++) { let others = 0; for (let k = start[i]; k < start[i + 1]; k++) others += Math.abs(matrix[k]); const d = matrix[diagonal[i]]; hold[i] = Math.max(d, 0.6 * (others - Math.abs(d))); }
      for (let r = 0; r < 2 * rounds; r++) for (let q = 0; q < n; q++) {
        const i = sweep[r % 2 ? n - 1 - q : q], type = kind[i];
        if (type === GIVEN) continue;
        let a = bu[i], b = bv[i];
        for (let k = start[i]; k < start[i + 1]; k++) { const j = column[k]; a -= matrix[k] * u[j]; b -= matrix[k] * v[j]; }
        if (type === FREE) { u[i] += a / hold[i]; v[i] += b / hold[i]; continue; }
        const X = tx[i], Y = ty[i], slide = (u[i] - su[i]) * X + (v[i] - sv[i]) * Y, s = slide + (a * X + b * Y - drag[i] * slide) / (hold[i] + drag[i]);
        u[i] = su[i] + s * X; v[i] = sv[i] + s * Y;
      }
    }
    /* Log law of the wall: shear stress from the sliding speed one half-cell away. */
    wallFriction() {
      const { cu, cv, su, sv, nx, ny, drag, mass, viscosity } = this; if (!this.slip) return;
      for (const i of this.wallNodes) {
        const span = Math.sqrt(nx[i] ** 2 + ny[i] ** 2), away = mass[i] / span, speed = Math.sqrt((cu[i] - su[i]) ** 2 + (cv[i] - sv[i]) ** 2) + 1e-6;
        let shear = 0.05 * speed; for (let k = 0; k < 3; k++) shear = (KARMAN * speed) / Math.log(WALL_CONSTANT * Math.max(3, (away * shear) / viscosity));
        drag[i] = (this.friction * span * shear * shear) / speed;
      }
    }
    /* Pressure that makes the velocity divergence-free, then the matching velocity correction. */
    project(u, v, fresh) {
      const { p, px, py, q, area, slope, calm, mass, gx, gy, dt } = this, t = this.mesh.triangles, step = dt / LEAD; q.fill(0);
      for (let e = 0, o = 0; e < area.length; e++, o += 3) {
        const A = area[e], s = 2 * o; let div = 0, ax = 0, ay = 0, fx = 0, fy = 0;
        for (let i = 0; i < 3; i++) { const n = t[o + i], X = slope[s + 2 * i], Y = slope[s + 2 * i + 1]; div += u[n] * X + v[n] * Y; ax += p[n] * X; ay += p[n] * Y; fx += px[n]; fy += py[n]; }
        const kx = fresh ? 0 : step * ax + (calm[e] * fx) / 3, ky = fresh ? 0 : step * ay + (calm[e] * fy) / 3;
        for (let i = 0; i < 3; i++) q[t[o + i]] += A * (kx * slope[s + 2 * i] + ky * slope[s + 2 * i + 1] - div / 3);
      }
      const old = this.before; old.set(p); this.solver.solve(q, p);
      gx.fill(0); gy.fill(0); px.fill(0); py.fill(0);
      for (let e = 0, o = 0; e < area.length; e++, o += 3) {
        const A = area[e] / 3, s = 2 * o; let ax = 0, ay = 0, dx = 0, dy = 0;
        for (let i = 0; i < 3; i++) { const n = t[o + i], X = slope[s + 2 * i], Y = slope[s + 2 * i + 1], d = fresh ? p[n] : p[n] - old[n]; ax += p[n] * X; ay += p[n] * Y; dx += d * X; dy += d * Y; }
        for (let i = 0; i < 3; i++) { const n = t[o + i]; px[n] += A * ax; py[n] += A * ay; gx[n] += A * dx; gy[n] += A * dy; }
      }
      for (let i = 0; i < p.length; i++) { px[i] /= mass[i]; py[i] /= mass[i]; u[i] -= (step * gx[i]) / mass[i]; v[i] -= (step * gy[i]) / mass[i]; }
      if (fresh) { px.fill(0); py.fill(0); }
      this.holdWalls(u, v);
    }
    measureSwirl() {
      const { u, v, swirl, area, slope, mass } = this, t = this.mesh.triangles; swirl.fill(0);
      for (let e = 0, o = 0; e < area.length; e++, o += 3) {
        const s = 2 * o; let w = 0; for (let i = 0; i < 3; i++) { const n = t[o + i]; w += v[n] * slope[s + 2 * i] - u[n] * slope[s + 2 * i + 1]; }
        w *= area[e] / 3; swirl[t[o]] += w; swirl[t[o + 1]] += w; swirl[t[o + 2]] += w;
      }
      for (let i = 0; i < swirl.length; i++) swirl[i] /= mass[i];
    }
    /* Force of the air on the wing and flap together, from the momentum balance: what the wall nodes cannot balance, the wall holds. */
    forces(nodes = this.wallNodes) {
      const { u, v, bu, bv, matrix, graph: { start, column } } = this; let fx = 0, fy = 0;
      for (const i of nodes) { fx += bu[i]; fy += bv[i]; for (let k = start[i]; k < start[i + 1]; k++) { fx -= matrix[k] * u[column[k]]; fy -= matrix[k] * v[column[k]]; } }
      return { lift: fy, drag: fx, pressureDrag: this.pressureDrag() };
    }
    pressureDrag() { let sum = 0; for (const i of this.wallNodes) sum += this.p[i] * this.nx[i]; return sum; }
    /* The same force added up over the surface: pressure plus wall friction. Used as a cross-check. */
    surfaceForces() {
      const { p, nx, ny, drag, u, v, su, sv } = this; let pressureX = 0, lift = 0, rubX = 0, rubY = 0;
      for (const i of this.wallNodes) { pressureX += p[i] * nx[i]; lift += p[i] * ny[i]; rubX += drag[i] * (u[i] - su[i]); rubY += drag[i] * (v[i] - sv[i]); }
      return { lift: lift + rubY, drag: pressureX + rubX, friction: rubX };
    }
  };
});
