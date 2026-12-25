/* Things carried by the air: drifting arrows, streaklines, and fixed velocity arrows. */
(function () {
  const ARROWS = 1700, NEAR_WING = 0.42, LINES = 41, LINE_GAP = 0.085, LINE_CENTRE = -0.33, LINE_SPREAD = 1, REACH = 0.21;
  Tunnel.Tracers = class {
    constructor(view) {
      this.view = view; this.list = new Float32Array(5 * 9000);
      this.arrows = Array.from({ length: ARROWS }, () => ({ life: 0 })); this.smoke = []; this.due = 0;
    }
    /* X, Y, U, V: node values at this moment, already blended between two solver steps. */
    use(locator, U, V) { if (this.locator !== locator) { this.locator = locator; for (const p of this.arrows) p.e = 0; for (const p of this.smoke) p.e = 0; } this.U = U; this.V = V; }
    speed(p) {
      const e = this.locator.find(p.x, p.y, p.e || 0); if (e < 0) return false;
      const [a, b, c, q, r, s] = this.locator.weights(e, p.x, p.y); p.e = e; p.u = q * this.U[a] + r * this.U[b] + s * this.U[c]; p.v = q * this.V[a] + r * this.V[b] + s * this.V[c]; return true;
    }
    drift(p, dt) { if (!this.speed(p)) return false; const x = p.x, y = p.y; p.x += p.u * dt * 0.5; p.y += p.v * dt * 0.5; if (!this.speed(p)) return false; p.x = x + p.u * dt; p.y = y + p.v * dt; return true; }
    bounds() { const { view } = this, [left, top] = view.toAir(0, 0), [right, bottom] = view.toAir(view.width, view.height); return { left: Math.max(-9.9, left), right: Math.min(29.9, right), top: Math.min(9.9, top), bottom: Math.max(-9.9, bottom) }; }

    /* Some start anywhere in view, the rest in a random triangle: triangles are small near the wing, so particles gather where the detail is. */
    place(p, box) {
      if (Math.random() < NEAR_WING) { const spot = this.locator.randomSpot(); p.e = spot.e; p.x = spot.x; p.y = spot.y; if (p.x > box.left && p.x < box.right && p.y > box.bottom && p.y < box.top) return; }
      p.x = box.left - 0.2 + Math.random() * (box.right - box.left); p.y = box.bottom + Math.random() * (box.top - box.bottom); p.e = 0;
    }
    driftArrows(dt) {
      const box = this.bounds(), { list } = this, wanted = Math.min(ARROWS, Math.round((this.view.width * this.view.height) / 760)); let n = 0;
      for (let i = 0; i < wanted; i++) {
        const p = this.arrows[i];
        if (p.life <= 0 || p.x > box.right || p.y > box.top || p.y < box.bottom || !this.drift(p, dt)) {
          this.place(p, box); p.age = 0; p.life = 2 + 5 * Math.random();
          if (!this.speed(p)) { p.life = 0; continue; }
        }
        p.life -= dt; p.age += dt; const shown = Math.min(1, p.age * 3, p.life * 3) * 0.95;
        list.set([p.x - p.u * REACH, p.y - p.v * REACH, p.u * REACH, p.v * REACH, Math.max(0, shown)], 5 * n++);
      }
      this.view.drawArrows(list, n, { wide: 1.7, head: -1, tint: [0.08, 0.42, 0.46] });
    }
    driftSmoke(dt) {
      const box = this.bounds(), from = Math.max(-9.5, box.left - 0.3); this.due -= dt;
      /* Each line has its own rhythm, so the dashes read as lines and not as rows. */
      const step = LINE_GAP / LINES;
      while (this.due <= 0) { this.due += step; this.turn = ((this.turn || 0) + 16) % LINES; this.smoke.push({ x: from, y: LINE_CENTRE + 0.62 * LINE_SPREAD * ((2 * this.turn) / (LINES - 1) - 1), e: 0 }); }
      let n = 0; const { list } = this;
      this.smoke = this.smoke.filter((p) => p.x < box.right + 0.3 && this.drift(p, dt)); if (this.smoke.length > 9000) this.smoke.splice(0, this.smoke.length - 9000);
      for (const p of this.smoke) list.set([p.x, p.y, p.u * LINE_GAP * 0.72, p.v * LINE_GAP * 0.72, 0.95], 5 * n++);
      this.view.drawArrows(list, n, { wide: 1.25, head: 0, tint: [0.08, 0.42, 0.46] });
    }
    /* Still arrows at evenly thinned mesh points, longer where the air is faster. */
    showVelocity(X, Y) {
      const { list, U, V } = this, box = this.bounds(), step = Math.max(0.12, 15 / this.view.scale), taken = new Set(); let n = 0;
      for (let i = 0; i < X.length && n < 8900; i++) {
        if (X[i] < box.left || X[i] > box.right || Y[i] < box.bottom || Y[i] > box.top) continue;
        const cell = Math.floor((X[i] + 10) / step) * 4096 + Math.floor((Y[i] + 10) / step); if (taken.has(cell)) continue; taken.add(cell);
        list.set([X[i], Y[i], U[i] * 0.3, V[i] * 0.3, 0.9], 5 * n++);
      }
      this.view.drawArrows(list, n, { wide: 2.8, head: 7, tint: [0.1, 0.16, 0.18] });
    }
  };
})();
